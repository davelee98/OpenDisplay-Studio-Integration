"""A list goes on in its order while its display and others are busy for minutes."""

from __future__ import annotations

import asyncio
import random
from typing import TYPE_CHECKING, Any, override

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.schedule_changes import async_change_schedule
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)

from . import test_list_turns as lists
from .test_auto_refresh import live
from .test_list_turns import LongUploads, Turns, be_in_state, warnings
from .test_send_dashboard import HacsUploadError, add_display, entry_of

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    from custom_components.opendisplay_studio.send_rules import Origin

    from .test_delivery_status import SleepingDisplays

home = lists.home
kept = lists.kept
wall = lists.wall
studio_entry = lists.studio_entry
problems = lists.problems
turns = lists.turns
sleeping = lists.sleeping

NAMES = "ABCDE"


class Busy:
    """A display with a list, two others, and uploads during which time goes on."""

    def __init__(self, turns: Turns, uploads: LongUploads) -> None:
        self.turns = turns
        self.hass = turns.hass
        self.uploads = uploads
        self.others = [add_display(turns.hass, name) for name in ("K", "M")]
        self.sends: list[asyncio.Task[Any]] = []
        # The dashboards that arrived, but not those that somebody else sent.
        self.shown: list[str] = []
        turns.studio.sent_pictures.async_listen(self.note_delivery)
        # An upload that goes on lets nobody wait until everything is done.
        self.settle_all = turns.home.settle
        turns.home.settle = self.settle  # type: ignore[method-assign]

    async def settle(self) -> None:
        for _ in range(3):
            await self.hass.async_add_executor_job(lists.sleep, 0.004)

    def note_delivery(self, delivery: Any, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        names = {one["id"]: name for name, one in self.turns.wall.dashboards.items()}
        if (
            delivery.counts_from is not None
            and delivery.device_id == self.turns.hall
            and delivery.origin in ("turn", "refresh", "switch", "rule")
        ):
            self.shown.append(names[delivery.dashboard_id])

    async def begin(self, *minutes: int) -> None:
        for name in (*NAMES, "X"):
            made = await self.turns.studio.dashboards.async_create(
                live(name, deviceId=None)
            )
            self.turns.wall.dashboards[name] = made
        entries = [
            self.turns.entry(name, one)
            for name, one in zip(NAMES, minutes, strict=False)
        ]
        await async_change_schedule(
            self.hass, self.turns.hall, {"list": entries, "minimumMinutes": 1}
        )

    async def until(self, minute: float) -> None:
        await self.uploads.until(self.turns, minute)

    def send(self, *device_ids: str, origin: Origin = "person") -> None:
        """Send X as a person does, to one display after the other."""
        request = SendRequest(origin, force=False, context=None)
        dashboard = self.turns.wall.dashboards["X"]
        self.sends.append(
            self.hass.async_create_background_task(
                async_send_dashboard(self.hass, dashboard, device_ids, request), "X"
            )
        )

    @property
    def is_sending(self) -> bool:
        return not all(task.done() for task in self.sends)

    async def save(self, name: str) -> None:
        dashboards = self.turns.studio.dashboards
        dashboard_id = self.turns.wall.dashboards[name]["id"]
        dashboard = dashboards.get(dashboard_id)
        assert dashboard is not None
        await dashboards.async_update(dashboard_id, dashboard)

    async def end(self) -> None:
        for task in self.sends:
            task.cancel()
        self.uploads.minutes = 0
        for _, is_over in self.uploads.open:
            is_over.set()
        self.turns.studio.auto_refresh.stop()
        await self.settle_all()

    def left_out(self, begin: int = 0) -> list[str]:
        """Return each step that was not to the next dashboard."""
        names = {one["id"]: name for name, one in self.turns.wall.dashboards.items()}
        order = [names[one["dashboardId"]] for one in self.turns.stored]
        return [
            before + after
            for before, after in lists.pairwise(self.shown[begin:])
            if after != before
            and after != order[(order.index(before) + 1) % len(order)]
        ]


@pytest.fixture
async def busy(turns: Turns) -> Busy:
    return Busy(turns, LongUploads(turns.hass, 0))


@pytest.mark.parametrize("minutes", [1.4, 2, 2.6, 3])
async def test_a_send_to_several_displays(busy: Busy, minutes: float) -> None:
    """The first one goes on while the others still wait for the picture."""
    await busy.begin(1, 1, 1, 1, 1)
    await busy.until(10)
    busy.uploads.minutes = minutes
    busy.send(busy.turns.hall, *busy.others)
    await busy.until(11)
    shown = len(busy.shown)
    while busy.is_sending:
        await busy.until(busy.turns.minute + 0.5)
    # The first display did not wait for the other two, but took a turn of them.
    assert len(busy.shown) > shown
    busy.uploads.minutes = 0
    await busy.until(30)
    await busy.end()

    assert len(busy.shown) > 12
    assert not busy.left_out()


async def test_a_display_that_gets_its_picture_later_is_free(busy: Busy) -> None:
    """In a send to several displays, one for which it is too early waits for nobody."""
    await busy.begin(5, 5)
    await busy.turns.change(minimumMinutes=5)
    await busy.until(3)
    busy.uploads.minutes = 6
    busy.send(busy.turns.hall, *busy.others, origin="automation")
    await busy.until(3.5)
    is_busy = busy.turns.studio.sent_pictures.is_busy
    now = [is_busy(one) for one in (busy.turns.hall, *busy.others)]
    await busy.end()

    assert now == [False, True, True]


async def test_a_long_drawing_that_fails(busy: Busy) -> None:
    """It ends without a word about the display."""
    await busy.begin(1, 1, 1, 1, 1)
    held = busy.turns.home.held["X"] = asyncio.Event()
    draw = busy.turns.home.drawing

    async def fail(name: str) -> None:
        await draw(name)
        if name == "X":
            raise OdlRenderError("odd")

    busy.turns.home.drawing = fail  # type: ignore[method-assign]
    await busy.until(5)
    busy.send(busy.turns.hall)
    await busy.until(9)
    held.set()
    await busy.until(20)
    await busy.end()

    assert isinstance(busy.sends[0].exception(), OdlRenderError)
    assert len(busy.shown) > 10
    assert not busy.left_out()


async def test_a_dashboard_is_saved_during_its_first_upload(busy: Busy) -> None:
    """The drawing for it is stopped, but the upload goes on."""
    await busy.begin(1, 1, 1, 1, 1)
    await busy.until(1)
    busy.uploads.minutes = 2.4
    await busy.until(1.8)
    await busy.save("B")
    await busy.until(30)
    await busy.end()

    assert len(busy.shown) > 6
    assert not busy.left_out()


async def test_a_refresh_lasts_until_after_the_next_turn(busy: Busy) -> None:
    """The refresh is stopped when that begins, but its upload goes on."""
    await busy.begin(5, 1, 1, 1, 1)
    await busy.until(3.5)
    busy.uploads.minutes = 4
    busy.turns.wall.kept.measure(33)
    await busy.until(5)
    busy.uploads.minutes = 0
    await busy.until(20)
    await busy.end()

    assert busy.shown[:4] == ["A", "A", "B", "C"]
    assert not busy.left_out()


async def test_a_long_upload_of_a_rule_does_not_stop_the_list(busy: Busy) -> None:
    """Under a rule the list goes on unseen, whatever is sent for that."""
    await busy.begin(1, 1, 1, 1, 1)
    await busy.turns.wall.add("L", 20)
    await busy.until(2)
    busy.uploads.minutes = 6
    await busy.turns.wall.start("L")
    seen = set()
    while busy.turns.minute < 8:
        await busy.until(busy.turns.minute + 0.5)
        seen.add(busy.turns.place()["name"])
    await busy.end()

    assert seen == set(NAMES)


async def test_a_sleeping_display_answers_after_the_next_turn_began(
    turns: Turns, sleeping: SleepingDisplays
) -> None:
    """The picture waits then, and that is no failure."""
    await turns.show(("A", 1), ("B", 1), ("C", 1), minimumMinutes=1)
    sleeping.asleep.add(turns.hall)
    sleeping.gate = asyncio.Event()

    async def until(minute: float) -> None:
        while turns.minute < minute:
            turns.home.clock.move_to(lists.at(round(turns.minute + 0.1, 1)))
            lists.async_fire_time_changed(turns.hass, dt_util.utcnow())
            for _ in range(4):
                await turns.hass.async_add_executor_job(lists.sleep, 0.004)

    await until(3.5)
    sleeping.gate.set()
    for minute in (3.7, 4.7, 5.7):
        await until(minute)
        waiting = turns.studio.auto_refresh.waiting_for(turns.hall)
        assert waiting is None or waiting.reason != "retry"
    turns.studio.auto_refresh.stop()
    await turns.home.settle()


async def test_a_held_turn_is_not_looked_at_all_the_time(busy: Busy) -> None:
    await busy.begin(1, 1)
    await busy.until(1)
    busy.uploads.minutes = 8
    places = busy.turns.studio.running_rules.places
    while busy.turns.minute < 6:
        await busy.until(busy.turns.minute + 0.1)
        assert all(one > dt_util.utcnow() for one in places.next_turns())
    assert busy.turns.place()["name"] == "B"
    await busy.end()


class AnyUploads(LongUploads):
    """Each takes another time."""

    def __init__(self, hass: HomeAssistant, dice: random.Random) -> None:
        super().__init__(hass, 0)
        self.dice = dice

    @override
    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        self.minutes = self.dice.choice([0, 0.2, 0.5, 0.8, 1.5, 3, 6])
        return await super()._upload(call)


class Story(Busy):
    """What happens by chance, first while the display works and then while it fails."""

    def __init__(self, turns: Turns, seed: int) -> None:
        self.dice = random.Random(seed)  # noqa: S311
        super().__init__(turns, AnyUploads(turns.hass, self.dice))
        self.entry = entry_of(turns.hass, turns.hall)

    async def go_on(self, minutes: float) -> None:
        await self.uploads.until(self.turns, self.turns.minute + minutes, step=0.5)

    async def begin(self, *_minutes: int) -> None:
        await super().begin(*(self.dice.choice([1, 2, 3, 7]) for _ in NAMES))
        changes = {
            "dashboardId": self.turns.wall.dashboards["X"]["id"],
            "minimumMinutes": 1,
            "longestMinutes": 5,
        }
        for other in self.others:
            await async_change_schedule(self.hass, other, changes)
        await self.turns.wall.add("L", 3)

    async def be_busy(self) -> None:
        """Let others send too, but not before the last of their pictures is there."""
        event = self.dice.choice(["one", "all", "save", "save", "measure", "", ""])
        if event in ("one", "all") and not self.is_sending:
            displays = [self.turns.hall, *(self.others if event == "all" else [])]
            self.dice.shuffle(displays)
            self.send(*displays)
        elif event == "save":
            await self.save(self.dice.choice(NAMES))
        elif event == "measure":
            self.turns.wall.kept.measure(self.turns.minute)
        await self.go_on(self.dice.choice([1, 2, 5]))

    async def be_out_of_order(self) -> None:
        event = self.dice.choice(
            ["rule", "end", "away", "there", "send", "fail", "work"]
        )
        if event == "rule":
            await self.turns.wall.start("L")
        elif event == "end":
            self.turns.studio.running_rules.end_all(self.turns.hall)
        elif event == "away":
            await be_in_state(self.turns, self.entry, ConfigEntryState.SETUP_RETRY)
        elif event == "there":
            await be_in_state(self.turns, self.entry, ConfigEntryState.LOADED)
        elif event == "send" and self.entry.state is ConfigEntryState.LOADED:
            self.send(self.turns.hall)
        elif event == "fail":
            self.uploads.errors[self.turns.hall] = HacsUploadError("BLE timeout")
        elif event == "work":
            self.uploads.errors.clear()
        await self.go_on(self.dice.choice([1, 2, 5]))

    async def fail_after_a_rule(self) -> None:
        await be_in_state(self.turns, self.entry, ConfigEntryState.LOADED)
        self.uploads.errors[self.turns.hall] = HacsUploadError("BLE timeout")
        while self.is_sending:
            await self.go_on(1)
        await self.turns.wall.start("L")
        await self.go_on(15)

    @property
    def tries(self) -> int:
        return self.uploads.displays.count(self.turns.hall)


@pytest.mark.parametrize("seed", range(16))
async def test_whatever_happens_no_turn_is_left_out_and_no_try_is_wasted(
    turns: Turns, seed: int, caplog: pytest.LogCaptureFixture
) -> None:
    story = Story(turns, seed)
    await story.begin()
    for _ in range(25):
        await story.be_busy()
    assert len(story.shown) >= 3
    assert not story.left_out()

    for _ in range(10):
        await story.be_out_of_order()
    await story.fail_after_a_rule()
    tries, told = story.tries, warnings(caplog)
    await story.go_on(90)
    # As for one dashboard, whatever the turns were meanwhile.
    assert story.tries - tries <= 4
    assert warnings(caplog) == told

    story.uploads.errors.clear()
    turns.studio.running_rules.end_all(turns.hall)
    # The last retry passes.
    await story.go_on(65)
    begin = len(story.shown)
    await story.go_on(40)
    assert len(story.shown) - begin >= 4
    assert not story.left_out(begin)
    await story.end()
