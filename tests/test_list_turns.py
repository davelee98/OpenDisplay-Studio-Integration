"""Dashboards take turns on a display, each for its own time."""

from __future__ import annotations

import asyncio
import random
from datetime import datetime, timedelta
from itertools import pairwise
from time import sleep
from typing import TYPE_CHECKING, Any, ClassVar, override
from zoneinfo import ZoneInfo

import pytest
from homeassistant.config_entries import (
    SIGNAL_CONFIG_ENTRY_CHANGED,
    ConfigEntryChange,
    ConfigEntryState,
)
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.core import CoreState
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util
from homeassistant.util.async_ import get_scheduled_timer_handles
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.running_rules import RUNNING_KEY
from custom_components.opendisplay_studio.schedule_changes import async_change_schedule
from custom_components.opendisplay_studio.schedule_store import (
    SCHEDULES_KEY,
    ScheduleStore,
)
from custom_components.opendisplay_studio.send_rules import (
    DisplayState,
    Paused,
    Send,
    Wait,
    decide,
)

from . import test_auto_refresh as refreshing
from . import test_display_commands as commands
from . import test_display_entities as entities
from . import test_paced_sends as paced
from . import test_running_rules as running
from . import test_update_problems as failing
from .test_auto_refresh import live
from .test_delivery_status import SleepingDisplays, outside
from .test_display_entities import AUTOMATION, PERSON
from .test_paced_sends import at, is_waiting
from .test_running_rules import (
    QUIET,
    be_off,
    button_of,
    load_what_runs,
    store_what_runs,
)
from .test_send_dashboard import HacsUploadError, Uploads, add_display, entry_of
from .test_send_log import Log
from .test_unchanged_pictures import HacsUploads, tell_of_picture

if TYPE_CHECKING:
    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    from .test_display_commands import Panel
    from .test_display_entities import Controls
    from .test_paced_sends import Call, Home
    from .test_running_rules import Wall
    from .test_update_problems import Problems

home = paced.home
call = paced.call
kept = refreshing.kept
panel = commands.panel
controls = entities.controls
wall = running.wall
studio_entry = failing.studio_entry
problems = failing.problems

SET = "set_display_schedule"
HOUR = 60
# What each upload of `SlowUploads` takes, in minutes.
UPLOAD = 0.5


class SlowUploads(HacsUploads):
    """OpenDisplay from HACS, which needs half a minute for a picture."""

    def __init__(self, hass: HomeAssistant, clock: FrozenDateTimeFactory) -> None:
        super().__init__(hass)
        self.clock = clock

    @override
    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        # It fetches the picture first.
        answer = await Uploads._upload(self, call)
        self.clock.tick(timedelta(minutes=UPLOAD))
        tell_of_picture(call, f"picture {len(self.calls)}")
        return answer


class LongUploads(HacsUploads):
    """The same, but others go on during an upload."""

    def __init__(self, hass: HomeAssistant, minutes: float) -> None:
        super().__init__(hass)
        self.minutes = minutes
        self.open: list[tuple[datetime, asyncio.Event]] = []

    @override
    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        is_over = asyncio.Event()
        end = dt_util.utcnow() + timedelta(minutes=self.minutes)
        self.open.append((end, is_over))
        await is_over.wait()
        return await super()._upload(call)

    async def until(self, turns: Turns, minute: float, step: float = 0.1) -> None:
        """Let the time pass, and end each upload in its time."""
        while turns.minute < minute:
            turns.home.clock.move_to(at(round(turns.minute + step, 1)))
            async_fire_time_changed(turns.hass, dt_util.utcnow())
            now = dt_util.utcnow()
            for end, is_over in self.open:
                if end <= now:
                    is_over.set()
            self.open = [one for one in self.open if one[0] > now]
            # An upload that goes on lets nobody wait until everything is done.
            for _ in range(4):
                await turns.hass.async_add_executor_job(sleep, 0.004)

    async def end(self, turns: Turns) -> None:
        self.minutes = 0
        for _, is_over in self.open:
            is_over.set()
        turns.studio.auto_refresh.stop()
        await turns.home.settle()


async def be_in_state(turns: Turns, entry: Any, state: ConfigEntryState) -> None:
    """Let Home Assistant load a display, or lose it."""
    entry.mock_state(turns.hass, state)
    async_dispatcher_send(
        turns.hass, SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryChange.UPDATED, entry
    )
    await turns.home.settle()


class Turns:
    """The hall display, where the dashboards of a list take turns."""

    def __init__(self, wall: Wall) -> None:
        self.wall = wall
        self.home = wall.home
        self.hass = wall.hass
        self.studio = wall.studio
        self.hall = wall.hall

    async def show(self, *turns: tuple[str, int | None], **changes: Any) -> None:
        """Let dashboards take turns, as the panel does."""
        for name, _ in turns:
            if name not in self.wall.dashboards:
                self.wall.dashboards[name] = await self.wall.kept.save(name)
        await self.change(
            list=[self.entry(name, minutes) for name, minutes in turns],
            dashboardId=None,
            **{"minimumMinutes": 10, **changes},
        )

    def entry(self, name: str, minutes: int | None) -> dict[str, Any]:
        return {"dashboardId": self.wall.dashboards[name]["id"], "minutes": minutes}

    async def change(self, **changes: Any) -> None:
        await async_change_schedule(self.hass, self.hall, changes)
        await self.home.settle()

    @property
    def stored(self) -> list[dict[str, Any]]:
        schedule = self.studio.schedules.get(self.hall)
        assert schedule is not None
        found: list[dict[str, Any]] = schedule.as_dict()["list"]
        return found

    @property
    def minute(self) -> float:
        # Without the parts of a second that a clock cannot tell.
        return round((dt_util.utcnow() - at(0)) / timedelta(minutes=1), 3)

    async def until(self, minute: float) -> None:
        """Let the time pass in small steps. An upload takes some of it too."""
        while self.minute < round(minute, 3):
            await self.wall.kept.until(min(round(self.minute + 0.1, 1), minute))

    async def quickly_until(self, minute: float) -> None:
        """Let the time pass in steps of half a minute."""
        while self.minute < round(minute, 3):
            await self.wall.kept.until(min(round(self.minute + 0.5, 1), minute))

    async def shows(self, uploads: Any, name: str) -> bool:
        pictures = getattr(uploads, "pictures", None) or uploads.shown
        return bool(pictures[self.hall] == await self.wall.picture(name))

    @property
    def times(self) -> list[tuple[float, str]]:
        return self.wall.times

    def place(self) -> dict[str, Any]:
        """Return whose turn it is, with its name and the minute since when."""
        stored = self.studio.running_rules.places.stored(self.hall)
        assert stored is not None
        names = {one["id"]: name for name, one in self.wall.dashboards.items()}
        [entry] = [one for one in self.stored if one["id"] == stored["entryId"]]
        since = (dt_util.parse_datetime(stored["since"]) - at(0)) / timedelta(minutes=1)
        return {
            "name": names[entry["dashboardId"]],
            "since": round(since, 1),
            "hasArrived": stored["hasArrived"],
        }


@pytest.fixture
def turns(wall: Wall) -> Turns:
    return Turns(wall)


@pytest.fixture
def slow(turns: Turns) -> SlowUploads:
    return SlowUploads(turns.hass, turns.home.clock)


@pytest.fixture
def sleeping(turns: Turns) -> SleepingDisplays:
    stand_in = SleepingDisplays(turns.hass, turns.home.clock)
    stand_in.add_entities(turns.hall)
    return stand_in


@pytest.fixture
def log(home: Home) -> Log:
    return Log(home)


class TestTheDecision:
    BUSY = DisplayState(
        last_delivered_at=at(0),
        minimum_interval=timedelta(minutes=10),
        sending_since=None,
        queued_picture_until=None,
        quiet_hours=running.QuietHours(at(-60).time(), at(120).time()),
    )

    @pytest.mark.parametrize(
        ("known", "expected"),
        [
            ({}, Wait(at(10), "minimum_interval")),
            ({"last_delivered_at": at(-10)}, Send()),
            ({"automation_at": at(8)}, Wait(at(18), "automation")),
            ({"refresh_queued_at": at(3)}, Wait(at(13), "minimum_interval")),
            ({"pause": Paused(None)}, Paused(None)),
        ],
    )
    def test_a_turn_respects_all_but_the_quiet_hours(
        self, known: dict[str, Any], expected: Send | Wait | Paused
    ) -> None:
        decided = decide(at(5), "turn", self.BUSY._replace(**known))

        assert (type(decided), decided) == (type(expected), expected)


class TestTheEvents:
    """Each line of the plan: A for 30 minutes, B for 10, a minimum of 10."""

    async def test_1_no_turn_is_left_out_in_a_day(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 10), ("B", 10))
        await turns.quickly_until(24 * HOUR)

        minutes = [minute for minute, _ in turns.times]
        names = [name for _, name in turns.times]
        assert minutes[:3] == [0.5, 11, 21.5]
        assert names == (["A", "B"] * len(names))[: len(names)]
        gaps = [later - one for one, later in pairwise(minutes)]
        assert max(gaps) <= 11
        assert len(slow.displays) == len(names) >= 24 * HOUR // 11

    async def test_2_somebody_goes_to_another_one(
        self, turns: Turns, slow: SlowUploads, controls: Controls
    ) -> None:
        """A button for that comes with 15.7b. Until then somebody can choose it."""
        await turns.show(("A", 10), ("B", 10))
        await turns.until(4)

        await controls.choose("B")
        await turns.home.settle()
        assert turns.times == [(0.1, "A"), (4, "B")]
        assert await turns.shows(slow, "B")
        await turns.until(26)

        assert turns.times == [(0.1, "A"), (4, "B"), (14.5, "A"), (25, "B")]
        assert controls.state("dashboard") == "B"

    async def test_3_turns_go_on_in_quiet_hours(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        await turns.show(
            ("A", 30), ("B", 10), quietHours={"from": "10:05", "to": "18:00"}
        )
        await turns.until(29)
        # What a sensor changes waits, also while B is there.
        turns.wall.kept.measure(21)
        await turns.until(32)
        turns.wall.kept.measure(22)
        await turns.until(42)

        assert turns.times == [(0.1, "A"), (30.6, "B"), (41.1, "A")]
        assert await log.causes() == [("turn", None), ("turn", None), ("chosen", None)]
        assert await turns.shows(slow, "A")

    async def test_4_nothing_is_refreshed_right_before_a_turn(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(12)
        turns.wall.kept.measure(21)
        await turns.until(23)
        assert turns.times == [(0.1, "A"), (12.1, "A")]

        turns.wall.kept.measure(22)
        await turns.until(29)
        assert turns.wall.kept.waits() is None
        await turns.until(31)

        # Its time counts from its first picture, not from the second.
        assert turns.times[2:] == [(30.6, "B")]
        assert len(slow.displays) == 3

    @pytest.mark.usefixtures("slow")
    async def test_4_the_shortest_interval_is_not_over_yet(self, turns: Turns) -> None:
        """When the content could go, the next turn would be too near."""
        await turns.show(("A", 15), ("B", 10))
        await turns.until(2)
        turns.wall.kept.measure(21)
        await turns.until(3)
        assert turns.wall.kept.waits() is None
        await turns.until(16)

        assert turns.times == [(0.1, "A"), (15.6, "B")]

    async def test_5_a_rule_shows_something_else(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.add("L", 15)
        await turns.until(20)
        await turns.wall.start("L")
        await turns.until(34)
        assert turns.wall.target == "L"
        await turns.until(47)

        assert turns.times == [(0.1, "A"), (20, "L"), (35, "B"), (45.5, "A")]
        assert await turns.shows(slow, "A")

    @pytest.mark.parametrize("quiet", [None, QUIET])
    @pytest.mark.parametrize("how", ["asleep", "failing"])
    async def test_5_a_person_sends_something_after_the_rule(
        self, turns: Turns, sleeping: SleepingDisplays, quiet: Any, how: str
    ) -> None:
        """What comes back after a rule has its turn, also after that picture."""
        await turns.show(("A", 30), ("B", 40), quietHours=quiet)
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await turns.wall.add("L", 15)
        await turns.until(20)
        await turns.wall.start("L")
        await turns.until(31)
        if how == "asleep":
            sleeping.asleep.add(turns.hall)
        else:
            sleeping.error = HacsUploadError("BLE timeout")
        await turns.until(35.5)
        sleeping.error = None
        await turns.wall.send("X")
        await turns.until(37)
        if how == "asleep":
            sleeping.wake(turns.hall)
            await turns.home.settle()
        assert await turns.shows(sleeping, "X")
        await turns.until(90)

        begin = 47 if how == "asleep" else 45.5
        assert turns.times[4:] == [(begin, "B"), (begin + 40, "A")]
        assert await turns.shows(sleeping, "A")

    @pytest.mark.parametrize("quiet", [None, QUIET])
    async def test_5_a_person_sends_something_after_a_choice_ended_the_rule(
        self,
        turns: Turns,
        sleeping: SleepingDisplays,
        controls: Controls,
        quiet: Any,
    ) -> None:
        await turns.show(("A", 30), ("B", 40), quietHours=quiet)
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await turns.wall.add("L", 60)
        await turns.until(10)
        await turns.wall.start("L")
        await turns.until(21)
        sleeping.asleep.add(turns.hall)
        await controls.choose("B")
        await turns.until(22)
        await turns.wall.send("X")
        await turns.until(23)
        sleeping.wake(turns.hall)
        await turns.home.settle()
        assert await turns.shows(sleeping, "X")
        await turns.until(80)

        assert turns.times[-2:] == [(33, "B"), (73, "A")]

    async def test_5_a_rule_that_is_over_in_the_same_turn(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.add("L", 5)
        await turns.until(3)
        await turns.wall.start("L")
        await turns.until(31)

        assert turns.times == [(0.1, "A"), (3, "L"), (8, "A"), (30.6, "B")]
        assert len(slow.displays) == 4

    @pytest.mark.parametrize(
        ("end", "expected"),
        [
            # A is drawn once more, because a sensor changed. Its time goes on.
            (17.9, [(20, "A"), (30.6, "B"), (41.1, "A")]),
            # The time of B counts from its picture.
            (32.9, [(35, "B"), (45.5, "A")]),
            (24 * HOUR + 32.9, [(24 * HOUR + 35, "B"), (24 * HOUR + 45.5, "A")]),
        ],
    )
    @pytest.mark.usefixtures("slow")
    async def test_6_home_assistant_was_off(
        self, turns: Turns, problems: Problems, end: float, expected: Any
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(7)
        turns.hass.set_state(CoreState.starting)
        await store_what_runs(turns.wall)
        turns.studio.auto_refresh.stop()
        await load_what_runs(turns.wall)
        await problems.be_off(7, end)
        turns.wall.kept.measure(end)
        turns.hass.set_state(CoreState.running)
        turns.hass.bus.async_fire("homeassistant_started")
        await turns.home.settle()
        await turns.until(expected[-1][0] + 1)

        assert turns.times[0] == (0.1, "A")
        assert [name for _, name in turns.times[1:]] == [name for _, name in expected]
        for (minute, _), (wanted, _) in zip(turns.times[1:], expected, strict=True):
            assert minute == pytest.approx(wanted, abs=0.3)

    async def test_7_the_display_sleeps(
        self, turns: Turns, sleeping: SleepingDisplays
    ) -> None:
        sleeping.asleep.add(turns.hall)
        await turns.show(("A", 30), ("B", 10), quietHours=QUIET)
        for minute in range(10, 2 * HOUR, 10):
            await turns.until(minute + 5)
            assert len(turns.studio.sent_pictures.waiting(turns.hall)) == 1
        # A from 0, B from 30, A from 40, and so on.
        assert [name for _, name in turns.times] == ["A", "B", "A", "B", "A", "B"]
        assert turns.place()["name"] == "B"
        assert not turns.place()["hasArrived"]

        await turns.until(115.5)
        sleeping.wake(turns.hall)
        sleeping.asleep.clear()
        await turns.home.settle()
        assert await turns.shows(sleeping, "B")
        assert turns.place() == {"name": "B", "since": 115.5, "hasArrived": True}
        await turns.until(126)

        assert turns.times[-1] == (125.5, "A")
        assert await turns.shows(sleeping, "A")

    async def test_7_what_a_person_sent_waits_for_the_display(
        self, turns: Turns, sleeping: SleepingDisplays
    ) -> None:
        """OpenDisplay keeps one picture, so a turn would replace it."""
        await turns.show(("A", 30), ("B", 10))
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await turns.until(25)
        sleeping.asleep.add(turns.hall)
        await turns.wall.send("X")
        await turns.until(35)
        sleeping.wake(turns.hall)
        await turns.home.settle()

        assert turns.times == [(0.1, "A"), (25, "X")]
        assert await turns.shows(sleeping, "X")
        await turns.until(46)
        assert turns.times[2:] == [(45, "B")]
        assert await turns.shows(sleeping, "B")

    async def test_7_something_else_past_studio_stays_for_the_turn(
        self, turns: Turns, sleeping: SleepingDisplays
    ) -> None:
        """It took the place of the picture that waited, and nobody wants a contest."""
        await turns.show(("A", 30), ("B", 25))
        await turns.until(30)
        sleeping.asleep.add(turns.hall)
        await turns.until(33)
        assert turns.hall in sleeping.waiting
        await outside(turns.hass, turns.hall)
        sleeping.wake(turns.hall)
        await turns.home.settle()
        await turns.until(38)
        assert turns.times == [(0.1, "A"), (30.1, "B")]

        # Its content brings it back, but its time counts from before.
        turns.wall.kept.measure(21)
        await turns.until(56)
        assert turns.times[2:] == [(38.1, "B"), (55.1, "A")]

    async def test_8_one_becomes_a_draft(self, turns: Turns, slow: SlowUploads) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(33)
        assert turns.wall.target == "B"

        await turns.wall.draft("B")
        assert turns.wall.target == "A"
        await turns.until(60)
        # After the interval, from the arrival of B on.
        assert turns.times == [(0.1, "A"), (30.6, "B"), (41.1, "A")]

        await turns.wall.draft("B", "ready")
        await turns.until(73)
        assert turns.times[3:] == [(71.6, "B")]
        assert await turns.shows(slow, "B")

    async def test_8_one_alone_goes_on_with_its_own_time(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(5)
        await turns.wall.draft("B")
        await turns.until(65)
        turns.wall.kept.measure(21)
        await turns.until(66)
        # Nothing comes soon, so it is refreshed as if it were the only one.
        assert turns.times == [(0.1, "A"), (60.1, "A"), (65.1, "A")]

        await turns.wall.draft("B", "ready")
        await turns.until(92)
        assert turns.times[3:] == [(90.6, "B")]
        assert await turns.shows(slow, "B")

    @pytest.mark.usefixtures("slow")
    async def test_9_one_without_a_time_stays(
        self, turns: Turns, controls: Controls
    ) -> None:
        await turns.show(("A", None), ("B", 10))
        await turns.until(90)
        turns.wall.kept.measure(21)
        await turns.until(120)
        assert {name for _, name in turns.times} == {"A"}
        # As for one dashboard alone, each hour and when something changes.
        assert [minute for minute, _ in turns.times] == [0.1, 60.1, 90.1]

        await controls.choose("B")
        await turns.until(134)

        assert turns.times[3:] == [(120, "B"), (130.5, "A")]

    async def test_10_a_person_sends_something_else(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await turns.until(29)
        await turns.wall.send("X")
        assert await turns.shows(slow, "X")
        await turns.until(51)

        # B has all its time, although its turn was due at 30.6.
        assert turns.times == [(0.1, "A"), (29, "X"), (39.5, "B"), (50, "A")]

    @pytest.mark.parametrize("quiet", [None, QUIET])
    async def test_10_it_was_the_turn_of_one_already(
        self, turns: Turns, slow: SlowUploads, quiet: Any
    ) -> None:
        """The display still gets that dashboard, but not before the interval."""
        await turns.show(("A", 30), ("B", 10), quietHours=quiet)
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await turns.until(27)
        await turns.wall.send("X")
        await turns.until(33)
        await turns.wall.send("X")
        await turns.until(36)
        turns.wall.kept.measure(21)
        await turns.wall.send("X")
        await turns.until(48)

        assert turns.times[-1] == (46.5, "B")
        assert await turns.shows(slow, "B")

    @pytest.mark.parametrize("quiet", [None, QUIET])
    async def test_11_an_automation_waits_with_something_else(
        self, turns: Turns, slow: SlowUploads, quiet: Any
    ) -> None:
        await turns.show(("A", 30), ("B", 10), quietHours=quiet)
        x = turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await turns.until(21.5)
        await turns.home.ask(turns.wall.dashboards["A"], force=True)
        # The interval is counted from the last picture, so X waits beyond the turn.
        answer = await turns.home.ask(x)
        assert is_waiting(answer, turns.hall) == at(32)
        await turns.until(55)

        assert turns.times[-3:] == [(32, "X"), (42.5, "B"), (53, "A")]
        assert await turns.shows(slow, "A")

    async def test_12_both_give_the_same_picture(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        store = turns.studio.dashboards
        for name in ("A", "B"):
            value = refreshing.live("Same", deviceId=turns.hall)
            made = await store.async_create({**value, "name": name})
            turns.wall.dashboards[name] = made
        await turns.show(("A", 30), ("B", 10), quietHours=QUIET)
        await turns.until(42)

        assert len(slow.displays) == 1
        assert turns.times == [(0.1, "A"), (30.6, "B")]
        assert (await log.results())[0] == ("unchanged", None)
        # Its time ran from then, and A is there already.
        assert turns.place() == {"name": "A", "since": 40.6, "hasArrived": True}

    async def test_13_one_cannot_be_drawn(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10), quietHours=QUIET)
        await turns.until(30)

        def fail(name: str) -> None:
            if name == "B":
                raise OdlRenderError("odd")

        turns.wall.note = fail
        await turns.until(40)
        assert len(slow.displays) == 1
        # A is still there, so nothing has to be sent.
        await turns.until(42)
        assert turns.place() == {"name": "A", "since": 40.6, "hasArrived": True}
        assert await turns.shows(slow, "A")
        turns.wall.note = lambda _name: None
        await turns.until(72)

        # The next time it is tried at once, whatever was before.
        assert turns.times == [(0.1, "A"), (70.6, "B")]
        assert await turns.shows(slow, "B")

    async def test_13_the_first_one_cannot_be_drawn(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        def fail(name: str) -> None:
            if name == "A":
                raise OdlRenderError("odd")

        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", 10), ("B", 30))
        await turns.until(1)
        slow.errors.clear()
        turns.wall.note = fail
        await turns.until(11)

        # The display is not to blame, so B does not wait until A would be tried again.
        assert turns.times == [(0.1, "A"), (10, "B")]
        assert await turns.shows(slow, "B")

    async def test_13_a_picture_of_a_person_shows_that_the_display_works(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", 10), ("B", 10))
        # It was tried at 111 minutes, and would be again an hour later.
        await turns.quickly_until(115)
        slow.errors.clear()
        await turns.wall.send("X")
        await turns.until(137)

        # So nothing waits for the next try after an hour, and no turn is lost.
        later = [one for one in turns.times if one[0] > 116]
        assert later == [(125.5, "B"), (136, "A")]

    async def test_13_one_cannot_be_sent(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        await turns.show(("A", 30), ("B", 10), quietHours=QUIET)
        await turns.until(30)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.until(39)
        # It is tried again until its time is over.
        assert [name for _, name in turns.times] == ["A", "B", "B", "B"]
        await turns.until(42)
        slow.errors.clear()
        await turns.until(72)

        # The failed upload may have left anything there, so A is sent again. But the
        # display fails and not B, so A is not tried earlier than B would be.
        assert turns.times[4:] == [(51.6, "A")]
        assert (await log.causes())[0] == ("turn", None)
        await turns.until(83)
        assert turns.times[5:] == [(82.1, "B")]
        assert await turns.shows(slow, "B")

    @pytest.mark.parametrize("zone", ["Europe/Berlin", "Asia/Kathmandu"])
    @pytest.mark.usefixtures("slow")
    async def test_14_the_clock_goes_back_an_hour(
        self, turns: Turns, zone: str
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(20)
        await turns.hass.config.async_set_time_zone(zone)
        turns.home.clock.move_to(at(-40))
        turns.wall.kept.minute = -40
        await turns.until(-30)
        # A timer does not follow the clock. No one runs for longer than 15 minutes.
        async_fire_time_changed(turns.hass, at(-30), fire_all=True)
        await turns.until(80)

        after = [minute for minute, _ in turns.times[1:]]
        assert [name for _, name in turns.times[1:5]] == ["B", "A", "B", "A"]
        # The look that notices it came 10 minutes after the change.
        assert after[0] <= -30 + 30 + 1
        assert after[1] - after[0] == pytest.approx(10.5, abs=0.2)
        assert after[2] - after[1] == pytest.approx(30.5, abs=0.2)

    @pytest.mark.usefixtures("slow")
    async def test_14_the_clock_is_ahead_for_a_minute(self, turns: Turns) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(20)
        turns.home.clock.move_to(at(20 + 24 * HOUR))
        await turns.wall.kept.until(21 + 24 * HOUR)
        turns.home.clock.move_to(at(22))
        turns.wall.kept.minute = 22
        await turns.until(30)
        async_fire_time_changed(turns.hass, at(30), fire_all=True)
        await turns.until(120)

        times = [one for one in turns.times if 22 < one[0] <= 120]
        names = [name for _, name in times]
        assert names[-3:] in (["A", "B", "A"], ["B", "A", "B"])
        for (minute, name), (later, _) in pairwise(times):
            assert later - minute <= {"A": 30.5, "B": 10.5}[name] + 0.1

    async def test_14_summer_time_ends(self, turns: Turns, slow: SlowUploads) -> None:
        """The clock on the wall shows an hour twice, and nothing else happens."""
        await turns.hass.config.async_set_time_zone("Europe/Berlin")
        change = dt_util.parse_datetime("2026-10-25T01:00:00+00:00")
        assert change is not None
        begin = (change - at(0)) / timedelta(minutes=1) - 20
        turns.home.clock.move_to(at(begin))
        turns.wall.kept.minute = begin
        # Else its last change would lie ahead.
        turns.wall.kept.measure(21)
        local = dt_util.utcnow().astimezone(ZoneInfo("Europe/Berlin"))
        assert (local.hour, local.minute) == (2, 40)
        await turns.show(("A", 30), ("B", 10))
        await turns.until(begin + 80)

        passed = [round(minute - begin, 1) for minute, _ in turns.times]
        assert passed == [0.1, 30.6, 41.1, 71.6]
        assert len(slow.displays) == 4

    @pytest.mark.parametrize(
        ("end", "expected"),
        [
            # A is there since before the pause, and it is its turn again.
            (65, [(0.1, "A"), (70.6, "B")]),
            (75, [(0.1, "A"), (75, "B"), (85.5, "A")]),
        ],
    )
    async def test_15_a_pause(
        self, turns: Turns, slow: SlowUploads, end: int, expected: Any
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(5)
        await turns.wall.pause(end - 5)
        await turns.until(87 if end == 75 else 72)

        assert turns.times == expected
        assert len(slow.displays) == len(expected)

    async def test_16_the_shortest_interval_grew(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """The display was on a cable, and now it has a battery: 15 minutes."""
        await turns.show(("A", 10), ("B", 10))
        store = turns.studio.schedules
        stored = {**store._data["displays"][turns.hall], "minimumMinutes": None}
        await store._store.async_save({"displays": {turns.hall: stored}})
        turns.studio.schedules = new = ScheduleStore(turns.hass)
        await new.async_load()
        assert new.error(turns.hall) is None
        await turns.quickly_until(100)

        gaps = [round(later[0] - one[0], 1) for one, later in pairwise(turns.times)]
        names = [name for _, name in turns.times]
        # Late, but nothing is left out.
        assert set(gaps[1:]) == {15.5}
        assert names == (["A", "B"] * 10)[: len(names)]
        assert len(slow.displays) == len(names)
        # Everything else can still be changed.
        await turns.change(quietHours=QUIET)


class TestLongUploads:
    """Each dashboard has its turn, also if others end before their picture is there."""

    @staticmethod
    def names(turns: Turns, device_id: str, arrived: list[tuple[str, str]]) -> str:
        names = {one["id"]: name for name, one in turns.wall.dashboards.items()}
        return "".join(
            names[shown] for display, shown in arrived if display == device_id
        )

    @staticmethod
    def listen(turns: Turns) -> list[tuple[str, str]]:
        """Return a list that gets each display and dashboard that arrives."""
        arrived: list[tuple[str, str]] = []

        def note(delivery: Any, _has_ended_waiting: bool) -> None:  # noqa: FBT001
            if delivery.counts_from is not None:
                arrived.append((delivery.device_id, delivery.dashboard_id))

        turns.studio.sent_pictures.async_listen(note)
        return arrived

    @pytest.mark.parametrize(
        ("count", "minutes", "upload"),
        [(4, 1, 1), (4, 1, 2.2), (3, 1, 1.3), (3, 2, 2.3)],
    )
    async def test_an_upload_lasts_longer_than_a_turn(
        self, turns: Turns, count: int, minutes: int, upload: float
    ) -> None:
        uploads = LongUploads(turns.hass, 0)
        arrived = self.listen(turns)
        for name in "ABCD"[:count]:
            turns.wall.dashboards[name] = await turns.wall.kept.save(name)
        entries = [turns.entry(name, minutes) for name in "ABCD"[:count]]
        await async_change_schedule(
            turns.hass, turns.hall, {"list": entries, "minimumMinutes": 1}
        )
        uploads.minutes = upload
        await uploads.until(turns, 30)
        await uploads.end(turns)

        shown = self.names(turns, turns.hall, arrived)
        assert len(shown) >= 6
        assert shown == ("ABCD"[:count] * 30)[: len(shown)]

    async def test_other_displays_take_longer_than_a_turn(self, turns: Turns) -> None:
        """Their pictures go one after the other."""
        uploads = LongUploads(turns.hass, 0)
        arrived = self.listen(turns)
        for name in "ABC":
            size = {"deviceId": None}
            made = await turns.studio.dashboards.async_create(live(name, **size))
            turns.wall.dashboards[name] = made
        halls = [turns.hall, *(add_display(turns.hass, name) for name in ("K", "M"))]
        entries = [turns.entry(name, 1) for name in "ABC"]
        for device_id in halls:
            changes = {"list": entries, "minimumMinutes": 1}
            await async_change_schedule(turns.hass, device_id, changes)
        uploads.minutes = 0.9
        await uploads.until(turns, 40)
        await uploads.end(turns)

        for device_id in halls:
            shown = self.names(turns, device_id, arrived)
            assert len(shown) >= 9
            assert shown == ("ABC" * 30)[: len(shown)]

    async def test_the_last_picture_arrives_after_the_next_turn_began(
        self, turns: Turns
    ) -> None:
        """The first tries had failed. The next one has all its time after it."""
        uploads = LongUploads(turns.hass, 0)
        arrived = self.listen(turns)
        uploads.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", 23), ("B", 5), ("C", 30), minimumMinutes=5)
        uploads.minutes = 0.5
        await uploads.until(turns, 20.5)
        uploads.errors.clear()
        uploads.minutes = 0.9
        await uploads.until(turns, 60)
        await uploads.end(turns)

        assert self.names(turns, turns.hall, arrived)[:3] == "ABC"

    async def test_an_upload_fails_after_more_than_a_turn(self, turns: Turns) -> None:
        """The time stood still during it, so the dashboard has another try."""
        uploads = LongUploads(turns.hass, 0)
        arrived = self.listen(turns)
        await turns.show(("A", 3), ("B", 3), ("C", 3), minimumMinutes=3)
        await uploads.until(turns, 2)
        uploads.minutes = 7
        uploads.errors[turns.hall] = HacsUploadError("BLE timeout")
        await uploads.until(turns, 8)
        assert turns.place()["name"] == "B"
        # Nobody knows when it will be over.
        told = turns.studio.running_rules.places.describe(turns.hall)["turn"]
        assert told == {"entryId": turns.stored[1]["id"]}
        await uploads.until(turns, 10.5)
        uploads.minutes = 0
        uploads.errors.clear()
        await uploads.until(turns, 18)
        await uploads.end(turns)

        assert turns.times[1:4] == [(3.2, "B"), (11.2, "B"), (14.3, "C")]
        assert self.names(turns, turns.hall, arrived)[:3] == "ABC"

    async def test_the_first_try_fails_after_a_wait_for_others(
        self, turns: Turns
    ) -> None:
        """The time of the dashboard begins after the wait, so it is tried again."""
        uploads = LongUploads(turns.hass, 0)
        arrived = self.listen(turns)
        await turns.show(("A", 3), ("B", 3), ("C", 3), minimumMinutes=3)
        await uploads.until(turns, 2)
        other = add_display(turns.hass, "Kitchen")
        made = await turns.studio.dashboards.async_create(live("K", deviceId=None))
        uploads.minutes = 5
        await async_change_schedule(turns.hass, other, {"dashboardId": made["id"]})
        await uploads.until(turns, 5)
        uploads.minutes = 0
        uploads.errors[turns.hall] = HacsUploadError("BLE timeout")
        await uploads.until(turns, 7.6)
        uploads.errors.clear()
        await uploads.until(turns, 12)
        await uploads.end(turns)

        assert self.names(turns, turns.hall, arrived)[:3] == "ABC"

    async def test_an_upload_that_never_ends_holds_no_turn_for_good(
        self, turns: Turns
    ) -> None:
        uploads = LongUploads(turns.hass, 0)
        await turns.show(("A", 10), ("B", 10))
        await uploads.until(turns, 5)
        uploads.minutes = 1000
        await uploads.until(turns, 80)
        await uploads.end(turns)

        # Each is a failure of the display after 15 minutes. It is tried again 1, 5 and
        # 15 minutes later. A had a turn meanwhile.
        assert turns.times == [
            (0.1, "A"),
            *((10.2, "B"), (26.2, "B"), (46.2, "B")),
            (76.2, "B"),
        ]


def warnings(caplog: pytest.LogCaptureFixture) -> int:
    """Return how often the log warned that a display could not be updated."""
    text = "could not be kept up to date"
    told = [one for one in caplog.records if text in one.message]
    return len([one for one in told if one.levelname == "WARNING"])


class TestADisplayThatFails:
    @pytest.mark.parametrize("minutes", [1, 10])
    async def test_its_turns_are_no_reason_to_try_more_often(
        self,
        turns: Turns,
        slow: SlowUploads,
        minutes: int,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """As for one dashboard: after 1, 5, 15 and 30 minutes and then each hour."""
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", minutes), ("B", minutes), minimumMinutes=minutes)
        await turns.quickly_until(4 * HOUR)

        assert len(slow.displays) == 8
        assert warnings(caplog) == 1

    @pytest.mark.parametrize("minutes", [1, 10, 30])
    @pytest.mark.parametrize("dies_at", [2, 10])
    async def test_nor_after_a_rule(
        self,
        turns: Turns,
        slow: SlowUploads,
        minutes: int,
        dies_at: float,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """The return after a rule is tried at once, but the turns after it are not."""
        await turns.show(("A", minutes), ("B", minutes), minimumMinutes=minutes)
        await turns.wall.add("L", 15)
        await turns.until(dies_at)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.until(max(dies_at, 3))
        if dies_at < 3:
            await turns.wall.start("L")
        else:
            slow.errors.clear()
            await turns.wall.start("L")
            await turns.until(13)
            slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.until(17)
        tries, told = len(slow.displays), warnings(caplog)
        await turns.quickly_until(17 + 4 * HOUR)

        assert len(slow.displays) - tries <= 8
        assert warnings(caplog) - told <= 1

    @pytest.mark.parametrize("minutes", [1, 10])
    async def test_it_was_away(
        self, turns: Turns, slow: SlowUploads, minutes: int
    ) -> None:
        """Each turn has its own refresher, and none saw it away for long enough."""
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", minutes), ("B", minutes), minimumMinutes=minutes)
        await turns.quickly_until(115)
        entry = entry_of(turns.hass, turns.hall)
        await be_in_state(turns, entry, ConfigEntryState.SETUP_RETRY)
        slow.errors.clear()
        await turns.quickly_until(135)
        tried = len(turns.times)
        await be_in_state(turns, entry, ConfigEntryState.LOADED)
        await turns.quickly_until(136)

        assert len(turns.times) == tried + 1

    async def test_it_also_waits_for_others(self, turns: Turns) -> None:
        """The time stands still only while it waits for them."""
        uploads = LongUploads(turns.hass, 0)
        await turns.show(("A", 3), ("B", 3), ("C", 3), minimumMinutes=3)
        other = add_display(turns.hass, "Kitchen")
        made = await turns.studio.dashboards.async_create(live("K", deviceId=None))
        uploads.errors[turns.hall] = HacsUploadError("BLE timeout")
        changes = {"dashboardId": made["id"], "minimumMinutes": 1, "longestMinutes": 5}
        await async_change_schedule(turns.hass, other, changes)
        uploads.minutes = 3
        seen = set()
        while turns.minute < 60:
            await uploads.until(turns, turns.minute + 1)
            turns.wall.kept.measure(turns.minute)
            seen.add(turns.place()["name"])
        await uploads.end(turns)

        assert seen == {"A", "B", "C"}

    async def test_nor_if_each_try_takes_longer_than_a_turn(
        self, turns: Turns, caplog: pytest.LogCaptureFixture
    ) -> None:
        uploads = LongUploads(turns.hass, 1.3)
        uploads.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", 1), ("B", 1), ("C", 1), minimumMinutes=1)
        await uploads.until(turns, 60)
        await uploads.end(turns)

        assert len(uploads.displays) == 5
        assert warnings(caplog) == 1

    @pytest.mark.parametrize("who", [None, AUTOMATION])
    @pytest.mark.parametrize("name", ["A", "B"])
    async def test_a_choice_is_tried_at_once(
        self, turns: Turns, slow: SlowUploads, controls: Controls, name: str, who: Any
    ) -> None:
        await turns.show(("A", 30), ("B", 30))
        await turns.until(29)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.until(58)
        assert turns.wall.kept.waits() == ("retry", at(81.6))
        slow.errors.clear()

        await controls.choose(name, *([who] if who else []))
        await turns.until(59)

        assert await turns.shows(slow, name)
        assert turns.times[-1] == (58, name)


class TestWhatIsLeftAlone:
    """What a list must not do besides."""

    @pytest.mark.parametrize("how", ["rule", "pause", "off"])
    async def test_nothing_is_drawn_for_a_turn_that_nobody_sees(
        self, turns: Turns, slow: SlowUploads, how: str
    ) -> None:
        await turns.show(("A", 10), ("B", 10))
        await turns.wall.add("G", is_urgent=True)
        await turns.until(2)
        if how == "rule":
            await turns.wall.start("G")
        elif how == "pause":
            await turns.wall.pause(None)
        else:
            await turns.change(automatic=False)
        drawn = len(turns.times)
        await turns.until(55)

        assert len(turns.times) == len(slow.displays) == drawn
        # The list has gone on, except while nothing is kept up to date.
        assert turns.place()["name"] == ("A" if how == "off" else "B")

    async def test_it_is_seldom_written(
        self, turns: Turns, slow: SlowUploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """The file may be on an SD card, and it follows from an older one too."""
        await turns.show(("A", 1), ("B", 1), minimumMinutes=1)
        # So the last sends would be written soon, if a rule had brought them.
        await turns.wall.add("G")
        await turns.until(5)
        places: list[float] = []
        deliveries: list[float] = []
        rules, times = turns.studio.running_rules, turns.studio.delivery_times
        get_data = rules._save._get_data

        def note() -> dict[str, Any]:
            places.append(turns.minute)
            return get_data()

        monkeypatch.setattr(rules._save, "_get_data", note)
        monkeypatch.setattr(times, "save_soon", lambda: deliveries.append(turns.minute))
        await turns.until(125)

        assert len(slow.displays) > 70
        assert 7 <= len(places) <= 9
        assert min(b - a for a, b in pairwise(places)) >= 15
        assert deliveries == []

    async def test_a_place_that_was_not_written_is_so_at_the_end(
        self, turns: Turns, slow: SlowUploads, hass_storage: dict[str, Any]
    ) -> None:
        await turns.show(("A", 5), ("B", 10), minimumMinutes=5)
        await turns.until(7)
        place = turns.studio.running_rules.places.stored(turns.hall)
        assert place is not None
        assert self.stored_place(hass_storage) != place

        turns.studio.running_rules.close()
        turns.hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)
        await turns.home.settle()

        assert len(slow.displays) == 2
        assert self.stored_place(hass_storage) == place

    @staticmethod
    def stored_place(hass_storage: dict[str, Any]) -> dict[str, Any]:
        [entry] = hass_storage[RUNNING_KEY]["data"]["displays"].values()
        place: dict[str, Any] = entry["place"]
        return place

    @pytest.mark.usefixtures("slow")
    async def test_what_a_user_moved_is_written_soon(
        self, turns: Turns, controls: Controls, hass_storage: dict[str, Any]
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(5)
        await controls.choose("B")
        await turns.until(6.1)

        assert self.stored_place(hass_storage)["entryId"] == turns.stored[1]["id"]

    @staticmethod
    def timers(hass: HomeAssistant) -> int:
        handles = get_scheduled_timer_handles(hass.loop)
        return len([handle for handle in handles if not handle.cancelled()])

    @pytest.mark.usefixtures("slow")
    async def test_more_dashboards_need_no_more_timers(self, turns: Turns) -> None:
        await turns.show(("A", 10), ("B", 10))
        await turns.until(1)
        timers = self.timers(turns.hass)

        await turns.show(*[(name, 10) for name in "ABCDEFGH"])
        await turns.until(2)

        assert self.timers(turns.hass) == timers

    async def test_a_dead_display_is_reported_in_spite_of_its_turns(
        self, turns: Turns, slow: SlowUploads, problems: Problems
    ) -> None:
        """The next dashboard is no new choice, which would begin to count again."""
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.show(("A", 30), ("B", 10))
        await problems.until(24 * HOUR - 10)
        assert problems.issue() is None
        await problems.until(26 * HOUR)

        assert problems.kind == "cannot_update_failed"

        await turns.change(list=[turns.entry("A", 30), turns.entry("A", 10)])
        assert problems.issue() is None


class TestWhatIsStored:
    async def test_nothing_is_added_without_a_list(self, turns: Turns) -> None:
        await turns.wall.show_normal()
        schedule = turns.studio.schedules.get(turns.hall)
        assert schedule is not None

        assert schedule.as_dict().keys() == {
            "dashboardId",
            "automatic",
            "minimumMinutes",
            "longestMinutes",
            "quietHours",
        }
        assert "list" not in turns.studio.schedules._data["displays"][turns.hall]
        assert "place" not in (await store_what_runs(turns.wall))["displays"].get(
            turns.hall, {}
        )

    async def load(self, turns: Turns, **damage: Any) -> dict[str, Any]:
        """Load a schedule again that was damaged on the disk, and return that."""
        store = turns.studio.schedules
        entry = {**store._data["displays"][turns.hall], **damage}
        await store._store.async_save({"displays": {turns.hall: entry}})
        turns.studio.schedules = ScheduleStore(turns.hass)
        await turns.studio.schedules.async_load()
        turns.studio.schedules.async_listen(turns.studio.auto_refresh._note_choice)
        turns.studio.running_rules.look_at_all()
        return entry

    @pytest.mark.usefixtures("slow")
    async def test_a_damaged_entry_is_kept_and_passed_over(
        self, turns: Turns, hass_storage: dict[str, Any]
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.add("G", is_urgent=True)
        good = {**turns.stored[0], "color": "red"}
        damaged = [good, {"id": "x"}, 5, turns.stored[1]]
        await self.load(turns, list=damaged)

        assert [one["id"] for one in turns.stored] == [good["id"], damaged[3]["id"]]  # type: ignore[index]
        assert await turns.wall.start("G")
        await turns.change(quietHours=QUIET)
        [entry] = hass_storage[SCHEDULES_KEY]["data"]["displays"].values()
        assert entry["list"] == damaged
        assert len(entry["rules"]) == 1

        # What the user sets right is stored without the damage, but with the rest.
        await turns.change(list=turns.stored)
        [entry] = hass_storage[SCHEDULES_KEY]["data"]["displays"].values()
        assert entry["list"] == [good, damaged[3]]

    @pytest.mark.parametrize("damage", ["?", 7, [], [{}], {"a": 1}])
    async def test_a_damaged_list_takes_nothing_else_with_it(
        self, turns: Turns, slow: SlowUploads, damage: Any, hass_storage: dict[str, Any]
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.add("G", is_urgent=True)
        await turns.until(1)
        await turns.wall.start("G")
        await self.load(turns, list=damage, quietHours=QUIET)

        assert turns.wall.target == "G"
        await turns.change(longestMinutes=120)
        [entry] = hass_storage[SCHEDULES_KEY]["data"]["displays"].values()
        assert entry["list"] == damage
        assert entry["quietHours"] == QUIET
        assert len(entry["rules"]) == 1
        # A dashboard can be chosen again.
        await turns.wall.choose("B")
        assert turns.wall.target == "B"
        await turns.until(20)
        assert await turns.shows(slow, "B")

    async def test_other_damage_does_not_take_the_list_with_it(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        entries = turns.stored
        await self.load(turns, minimumMinutes="soon")
        assert turns.studio.schedules.error(turns.hall)

        await turns.change(automatic=True, minimumMinutes=10)

        assert turns.stored == entries
        await turns.until(2)
        assert await turns.shows(slow, "A")

    @pytest.mark.parametrize(
        "damage", [None, 5, {}, {"entryId": 3}, {"entryId": "x", "since": "soon"}]
    )
    async def test_a_damaged_place_begins_with_the_first_one(
        self,
        turns: Turns,
        slow: SlowUploads,
        damage: Any,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.add("G", is_urgent=True)
        await turns.until(1)
        await turns.wall.start("G")
        rules = turns.studio.running_rules
        data = rules._data()
        data["displays"][turns.hall]["place"] = damage
        await rules._store.async_save(data)
        turns.studio.auto_refresh.stop()
        await load_what_runs(turns.wall)
        turns.studio.auto_refresh.start()
        await turns.until(3)

        assert turns.wall.target == "G"
        assert "whose turn it is" in caplog.text
        assert turns.place()["name"] == "A"
        assert await turns.shows(slow, "G")

    @pytest.mark.usefixtures("slow")
    async def test_what_a_newer_studio_stored_is_kept(
        self, turns: Turns, hass_storage: dict[str, Any]
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        entries = [{**one, "days": ["mon"]} for one in turns.stored]
        await self.load(turns, list=entries)
        rules = turns.studio.running_rules
        data = rules._data()
        data["displays"][turns.hall]["place"]["group"] = "g"
        await rules._store.async_save(data)
        turns.studio.auto_refresh.stop()
        await load_what_runs(turns.wall)
        turns.studio.auto_refresh.start()
        await turns.until(33)

        # The panel does not send what it does not know.
        known = [turns.entry("A", 40) | {"id": entries[0]["id"]}, turns.entry("B", 9)]
        await turns.change(list=known, minimumMinutes=9)
        [entry] = hass_storage[SCHEDULES_KEY]["data"]["displays"].values()
        assert [one.get("days") for one in entry["list"]] == [["mon"], None]
        assert rules._data is not None
        stored = turns.studio.running_rules.places.stored(turns.hall)
        assert stored is not None
        assert stored["group"] == "g"

    async def test_the_problem_report_only_counts(
        self, turns: Turns, studio_entry: Any
    ) -> None:
        await turns.show(("A", 30), ("B", 10))

        report = await async_get_config_entry_diagnostics(turns.hass, studio_entry)

        [display] = report["displays"]["list"]
        assert display["listEntries"] == 2
        assert turns.stored[0]["id"] not in str(report)


class TestWhatTheUserChanges:
    async def test_the_panel_stores_a_list_and_hears_whose_turn_it_is(
        self, turns: Turns, slow: SlowUploads, call: Call, panel: Panel
    ) -> None:
        for name in "AB":
            turns.wall.dashboards[name] = await turns.wall.kept.save(name)
        entries = [turns.entry("A", 30), turns.entry("B", 10)]
        [before] = await panel.subscribe()
        assert "turn" not in before
        made = await call(SET, device_id=turns.hall, list=entries, minimumMinutes=10)
        await turns.home.settle()

        assert made["success"], made
        [told] = await panel.newest()
        assert told["schedule"]["automatic"]
        assert told["schedule"]["dashboardId"] is None
        stored = told["schedule"]["list"]
        assert [{**one, "id": 0} for one in stored] == [
            {**one, "id": 0} for one in entries
        ]
        assert told["turn"].keys() == {"entryId", "endsAt"}
        assert told["turn"]["entryId"] == stored[0]["id"]
        assert told["dashboard"]["name"] == "A"
        await turns.until(1)
        assert len(slow.displays) == 1

        # The same with a change keeps its ID. All others get one from here.
        again = [turns.entry("B", 10) | {"id": "mine"}, {**stored[0], "minutes": 20}]
        changed = await call(SET, device_id=turns.hall, list=again)
        new = changed["result"]["schedule"]["list"]
        assert new[1] == {**stored[0], "minutes": 20}
        assert new[0]["id"] not in ("mine", stored[1]["id"])
        # The one of now stays where it is, with its time.
        assert turns.place() == {"name": "A", "since": 0.6, "hasArrived": True}

    async def test_the_panel_hears_of_the_next_turn(
        self, turns: Turns, panel: Panel
    ) -> None:
        await turns.show(("A", 30), ("B", None))
        await panel.subscribe()

        b = turns.wall.dashboards["B"]["id"]
        assert turns.studio.running_rules.places.go_to(turns.hall, b)
        await turns.home.settle()

        [told] = await panel.newest()
        # It stays, so nobody knows an end.
        assert told["turn"] == {"entryId": turns.stored[1]["id"]}
        assert told["dashboard"]["name"] == "B"

    @pytest.mark.parametrize(
        ("change", "code", "words"),
        [
            ({"list": []}, "invalid_schedule", "2 to 20 dashboards"),
            ({"list": "A"}, "invalid_schedule", "2 to 20 dashboards"),
            ({"list": [5, 5]}, "invalid_schedule", "list[0] must be an object"),
            ({"minutes": 0}, "invalid_schedule", "minutes"),
            ({"minutes": 10081}, "invalid_schedule", "minutes"),
            ({"minutes": True}, "invalid_schedule", "minutes"),
            ({"minutes": 9}, "turn_too_short", "9 minutes are too short for A"),
            ({"dashboardId": "gone"}, "dashboard_unknown", ""),
            ({"minutes": 9, "minimum": 9}, None, ""),
            ({"minutes": None}, None, ""),
        ],
    )
    async def test_what_a_list_can_be(
        self, turns: Turns, call: Call, change: Any, code: str | None, words: str
    ) -> None:
        for name in "AB":
            turns.wall.dashboards[name] = await turns.wall.kept.save(name)
        minimum = change.pop("minimum", 10)
        entries = [{**turns.entry("A", 30), **change}, turns.entry("B", 10)]

        answer = await call(
            SET,
            device_id=turns.hall,
            list=change.get("list", entries),
            minimumMinutes=minimum,
        )

        assert answer["success"] is (code is None), answer
        if code is not None:
            assert answer["error"]["code"] == code
            assert words in answer["error"]["message"]
            assert turns.studio.schedules.get(turns.hall) is None

    async def test_only_new_ones_have_to_be_ready(
        self, turns: Turns, call: Call
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.draft("B")

        kept = await call(SET, device_id=turns.hall, list=turns.stored[::-1])
        assert kept["success"]
        another = [*turns.stored, turns.entry("B", 20)]
        refused = await call(SET, device_id=turns.hall, list=another)
        assert refused["error"]["code"] == "dashboard_draft"

    async def test_the_shortest_interval_must_leave_time_for_each(
        self, turns: Turns, call: Call
    ) -> None:
        await turns.show(("A", 30), ("B", 10))

        async def error(**changes: Any) -> str | None:
            answer = await call(SET, device_id=turns.hall, **changes)
            return None if answer["success"] else answer["error"]["code"]

        assert await error(minimumMinutes=11) == "turn_too_short"
        # The default for an unknown power source is 15 minutes.
        assert await error(minimumMinutes=None) == "turn_too_short"
        assert await error(minimumMinutes=5) is None
        # Beside one dashboard the list is not in the way, until it is used again.
        a = turns.wall.dashboards["A"]["id"]
        assert await error(minimumMinutes=60, dashboardId=a) is None
        assert await error(dashboardId=None) == "turn_too_short"
        assert await error(dashboardId=None, minimumMinutes=10) is None

    async def test_one_dashboard_alone_and_the_list_again(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        entries = turns.stored
        await turns.until(33)
        assert turns.wall.target == "B"

        turns.wall.dashboards["C"] = await turns.wall.kept.save("C")
        await turns.wall.choose("C")
        await turns.until(120)
        assert turns.stored == entries
        assert {name for minute, name in turns.times if minute > 33} == {"C"}
        assert turns.studio.running_rules.places.stored(turns.hall) is None

        # It begins with its first one, and what a rule shows ends.
        await turns.wall.add("G", is_urgent=True)
        await turns.wall.start("G")
        await turns.change(dashboardId=None)
        assert turns.wall.target == "A"
        await turns.until(131)
        assert await turns.shows(slow, "A")

    async def test_the_list_is_deleted(self, turns: Turns, call: Call) -> None:
        await turns.show(("A", 30), ("B", 10))
        # Nothing would be left to keep the display up to date with.
        refused = await call(SET, device_id=turns.hall, list=None)
        assert refused["error"]["code"] == "invalid_schedule"

        changed = await call(
            SET,
            device_id=turns.hall,
            list=None,
            dashboardId=turns.wall.dashboards["B"]["id"],
        )

        assert "list" not in changed["result"]["schedule"]

    @pytest.mark.usefixtures("slow")
    async def test_the_one_of_now_is_removed(self, turns: Turns) -> None:
        await turns.show(("A", 30), ("B", 10), ("C", 10))
        await turns.until(32)
        assert turns.wall.target == "B"

        await turns.change(list=[turns.stored[0], turns.stored[2]])

        assert turns.wall.target == "C"
        await turns.until(53)
        assert turns.times[2:] == [(41.1, "C"), (51.6, "A")]

    @pytest.mark.parametrize("has_list", [True, False])
    async def test_another_choice_does_not_turn_the_refreshing_on(
        self, turns: Turns, slow: SlowUploads, *, has_list: bool
    ) -> None:
        await turns.show(("A", 30), ("B", 10), automatic=False)
        a = turns.wall.dashboards["A"]["id"]
        if not has_list:
            await turns.change(dashboardId=a)

        await turns.change(dashboardId=None if not has_list else a)

        schedule = turns.studio.schedules.get(turns.hall)
        assert schedule is not None
        assert not schedule.is_automatic
        await turns.until(50)
        assert slow.displays == []

    async def test_refreshing_off_and_on(self, turns: Turns, slow: SlowUploads) -> None:
        """The time stands still, and then the dashboard of now gets all of it."""
        await turns.show(("A", 30), ("B", 10))
        await turns.until(20)
        await turns.change(automatic=False)
        await turns.until(300)
        assert len(slow.displays) == 1
        await turns.change(automatic=True)
        await turns.until(331)

        # A is drawn again, but it is there already.
        assert turns.times == [(0.1, "A"), (300, "A"), (330, "B")]


class TestTheEntities:
    @pytest.mark.parametrize("who", [PERSON, AUTOMATION])
    async def test_one_of_the_list_is_chosen(
        self, turns: Turns, slow: SlowUploads, controls: Controls, who: str
    ) -> None:
        await turns.show(("A", 30), ("B", 10), ("C", 10))
        await turns.until(12)
        entries = turns.stored
        assert controls.state("dashboard") == "A"

        await controls.choose("C", who)
        await turns.until(24)

        # The others follow it.
        assert turns.times[:3] == [(0.1, "A"), (12, "C"), (22.5, "A")]
        assert controls.state("dashboard") == "A"
        assert turns.stored == entries
        assert len(slow.displays) == 3

    @pytest.mark.parametrize("who", [PERSON, AUTOMATION])
    async def test_one_of_the_list_is_chosen_while_a_rule_shows_another(
        self, turns: Turns, slow: SlowUploads, controls: Controls, who: str
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.wall.add("G", is_urgent=True)
        await turns.until(12)
        await turns.wall.start("G")
        await turns.until(24)

        await controls.choose("B", who)
        await turns.until(25)

        assert turns.wall.target == "B"
        assert await turns.shows(slow, "B")
        assert turns.times[-1] == (24, "B")

    async def test_another_one_stops_the_turns(
        self, turns: Turns, slow: SlowUploads, controls: Controls
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        turns.wall.dashboards["C"] = await turns.wall.kept.save("C")
        entries = turns.stored
        await turns.until(12)

        await controls.choose("C")
        await turns.until(80)

        assert {name for _, name in turns.times[1:]} == {"C"}
        assert controls.state("dashboard") == "C"
        assert turns.stored == entries
        assert await turns.shows(slow, "C")

    async def test_the_state_changes_with_each_turn(
        self, turns: Turns, slow: SlowUploads, controls: Controls
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(29)
        assert controls.state("dashboard") == "A"
        await turns.until(31)
        assert controls.state("dashboard") == "B"
        await turns.until(42)
        assert controls.state("dashboard") == "A"
        assert len(slow.displays) == 3

    async def test_send_now_does_not_move_the_list(
        self, turns: Turns, slow: SlowUploads, controls: Controls
    ) -> None:
        await turns.show(("A", 30), ("B", 10))
        await turns.until(12)
        turns.wall.kept.measure(21)
        await controls.press()
        place = turns.place()
        assert place == {"name": "A", "since": 0.6, "hasArrived": True}
        await turns.until(32)

        assert turns.times == [(0.1, "A"), (12, "A"), (30.6, "B")]
        assert len(slow.displays) == 3

    async def test_what_an_automation_asked_for_is_void_with_the_next_turn(
        self, turns: Turns, slow: SlowUploads, controls: Controls
    ) -> None:
        """It asked for the usual one, and that is another one now."""
        await turns.show(("A", 12), ("B", 20))
        await turns.until(5)
        turns.wall.kept.measure(21)
        await turns.wall.send("A")
        await turns.until(7)
        turns.wall.kept.measure(22)
        await controls.press(AUTOMATION)
        assert turns.studio.pending_sends.get(turns.hall) is not None
        await turns.until(18)

        assert turns.studio.pending_sends.get(turns.hall) is None
        assert turns.times == [(0.1, "A"), (5, "A"), (15.5, "B")]
        assert await turns.shows(slow, "B")


class TestAfterARestart:
    async def restart(self, turns: Turns, problems: Problems, end: float) -> None:
        begin = turns.wall.kept.minute = round(turns.minute, 1)
        await be_off(turns.wall, problems, begin, end)

    async def test_one_that_had_not_arrived_does_so_in_quiet_hours(
        self, turns: Turns, slow: SlowUploads, problems: Problems
    ) -> None:
        await turns.show(("A", 30), ("B", 25), quietHours=QUIET)
        await turns.until(30)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.until(32)
        await self.restart(turns, problems, 35)
        slow.errors.clear()
        await turns.until(41)

        assert turns.wall.target == "B"
        assert await turns.shows(slow, "B")

    async def test_one_that_is_there_is_not_sent_again(
        self, turns: Turns, slow: SlowUploads, problems: Problems
    ) -> None:
        await turns.show(("A", 30), ("B", 25), quietHours=QUIET)
        await turns.until(33)
        await self.restart(turns, problems, 36)
        await turns.until(57)

        assert turns.times == [(0.1, "A"), (30.6, "B"), (56.1, "A")]
        assert len(slow.displays) == 3

    @pytest.mark.parametrize("minutes", [10, None])
    async def test_a_dashboard_that_a_rule_shows_too(
        self, turns: Turns, slow: SlowUploads, problems: Problems, minutes: int | None
    ) -> None:
        """Nobody can tell from the log for whom it was sent."""
        await turns.show(("A", 30), ("B", 20), quietHours=QUIET)
        await turns.wall.add("R", minutes, shows="B")
        await turns.until(33)
        await self.restart(turns, problems, 40)
        assert turns.wall.target == "B"
        await turns.until(53)

        assert turns.times == [(0.1, "A"), (30.6, "B"), (51.1, "A")]
        assert await turns.shows(slow, "A")

    async def test_a_turn_after_it_is_no_end_of_a_rule(
        self, turns: Turns, slow: SlowUploads, problems: Problems, log: Log
    ) -> None:
        """A rule has the same dashboard, but the list had sent it."""
        await turns.show(("A", 30), ("B", 20), quietHours=QUIET)
        await turns.wall.add("R", 10, shows="B")
        await turns.until(40)
        await self.restart(turns, problems, 54)
        await turns.until(58)

        assert await turns.shows(slow, "A")
        assert (await log.causes())[0] == ("turn", None)


class Story:
    """What happens by chance at a display with a list."""

    MINUTES: ClassVar = {"A": 30, "B": 10, "C": 12, "D": 45}
    MINIMUM = 10

    def __init__(
        self, turns: Turns, sleeping: SleepingDisplays, problems: Problems, seed: int
    ) -> None:
        self.turns = turns
        self.wall = turns.wall
        self.sleeping = sleeping
        self.problems = problems
        self.dice = random.Random(seed)  # noqa: S311
        self.is_quiet = self.dice.random() < 0.5
        self.drafts: set[str] = set()
        self.value = 100
        # Each picture that the display got from Studio, with who asked for it.
        self.pictures: list[tuple[float, str]] = []
        self.too_soon: list[tuple[float, str]] = []
        self.drawn_in_a_pause: list[tuple[float, str]] = []
        self.wall.note = self.note_drawing
        self.is_person = False

    def note_drawing(self, name: str) -> None:
        paused = self.wall.studio.pauses.current(self.wall.hall)
        if paused is not None and not self.is_person:
            self.drawn_in_a_pause.append((self.turns.minute, name))

    def note_delivery(self, delivery: Any, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        if delivery.counts_from is None:
            return
        if delivery.origin in ("turn", "refresh") and self.pictures:
            last = self.pictures[-1][0]
            if round(self.turns.minute - last, 1) < self.MINIMUM:
                self.too_soon.append((self.turns.minute, delivery.origin))
        self.pictures.append((self.turns.minute, delivery.origin))

    async def begin(self) -> None:
        for name in ("L", "G"):
            self.wall.hass.states.async_set(button_of(name), "unknown")
        entries = [(name, minutes) for name, minutes in self.MINUTES.items()]
        self.dice.shuffle(entries)
        self.wall.studio.sent_pictures.async_listen(self.note_delivery)
        await self.turns.show(*entries, quietHours=QUIET if self.is_quiet else None)
        await self.wall.add("L", self.dice.randint(1, 40))
        await self.wall.add("G", is_urgent=self.dice.random() < 0.5)
        self.wall.dashboards["X"] = await self.wall.kept.save("X")

    async def go_on(self) -> None:
        steps = {
            self._wait: 30,
            self._start: 15,
            self._end: 10,
            self._pause: 8,
            self._person: 8,
            self._measure: 20,
            self._draft: 8,
            self._display: 20,
            self._restart: 5,
            self._change: 6,
            self._set_clock: 4,
        }
        [step] = self.dice.choices(list(steps), list(steps.values()))
        await step()
        await self.turns.home.settle()
        await self.turns.until(self.turns.minute + self.dice.choice([0.5, 2, 5, 9]))
        self.check()

    def check(self) -> None:
        """Compare with the place, which follows from the clock alone."""
        rules = self.wall.studio.running_rules
        shown = self.wall.target
        if rules.describe(self.wall.hall) is None:
            place = self.turns.place()
            assert shown == place["name"]
            assert place["name"] not in self.drafts or len(self.drafts) == 4
            # A turn that is over never lasts.
            end = rules.places.next_turn_at(self.wall.hall)
            assert end is None or end > dt_util.utcnow() - timedelta(minutes=1)

    async def _wait(self) -> None:
        await self.turns.until(self.turns.minute + self.dice.choice([15, 40]))

    async def _start(self) -> None:
        await self.wall.fire(self.dice.choice("LG"), is_press=self.dice.random() < 0.2)

    async def _end(self) -> None:
        self.wall.studio.running_rules.end_all(self.wall.hall)

    async def _pause(self) -> None:
        if self.dice.random() < 0.5:
            await self.wall.pause(self.dice.randint(1, 60))
        else:
            await self.wall.resume()

    async def _person(self) -> None:
        if self.sleeping.error is None:
            self.is_person = True
            await self.wall.send(self.dice.choice("XAB"))
            self.is_person = False

    async def _measure(self) -> None:
        self.value += 1
        self.wall.kept.measure(self.value)

    async def _draft(self) -> None:
        name = self.dice.choice("ABCD")
        is_draft = name not in self.drafts
        (self.drafts.add if is_draft else self.drafts.discard)(name)
        await self.wall.draft(name, "draft" if is_draft else "ready")

    async def _change(self) -> None:
        """The user changes the order, and so the time of now stays."""
        entries = self.turns.stored
        self.dice.shuffle(entries)
        before = self.turns.place()
        await self.turns.change(list=entries)
        if before["name"] not in self.drafts:
            assert self.turns.place()["name"] == before["name"]

    async def _display(self) -> None:
        hall = self.wall.hall
        event = self.dice.choice(["fail", "work", "work", "sleep", "wake", "drop"])
        if event == "fail":
            self.sleeping.error = HacsUploadError("BLE timeout")
        elif event == "work":
            self.sleeping.error = None
        elif event == "sleep":
            self.sleeping.asleep.add(hall)
        elif event == "wake":
            self.wake()
        elif hall in self.sleeping.waiting:
            self.sleeping.drop(hall)

    async def _restart(self) -> None:
        self.sleeping.waiting.clear()
        begin = self.wall.kept.minute = round(self.turns.minute, 1)
        await be_off(
            self.wall, self.problems, begin, begin + self.dice.choice([0.4, 7, 45, 500])
        )
        self.wall.studio.sent_pictures.async_listen(self.note_delivery)

    async def _set_clock(self) -> None:
        """Set the clock. Timers go on, and each ends within a quarter of an hour."""
        minute = self.turns.minute + self.dice.choice([-60, -20, 60, 24 * HOUR])
        self.turns.home.clock.move_to(at(minute))
        self.wall.kept.minute = minute
        await self.turns.until(minute + self.dice.choice([1, 14]))
        async_fire_time_changed(self.turns.hass, at(self.turns.minute), fire_all=True)
        await self.turns.home.settle()
        # The interval to those cannot be known.
        self.pictures.clear()

    def wake(self) -> None:
        if self.wall.hall in self.sleeping.waiting:
            self.sleeping.wake(self.wall.hall)
        self.sleeping.asleep.discard(self.wall.hall)


@pytest.mark.parametrize("seed", range(40))
async def test_whatever_happens_the_list_goes_on_and_the_right_one_is_there(
    turns: Turns, sleeping: SleepingDisplays, problems: Problems, seed: int
) -> None:
    story = Story(turns, sleeping, problems, seed)
    await story.begin()
    for _ in range(40):
        await story.go_on()
    # Everything works again, and all are ready.
    sleeping.error = None
    story.wake()
    await turns.wall.resume()
    for name in sorted(story.drafts):
        await turns.wall.draft(name, "ready")
    turns.studio.running_rules.end_all(turns.hall)
    # The last retry and the last interval pass.
    await turns.until(turns.minute + 70)
    begin = turns.minute
    for _ in range(12):
        await turns.until(turns.minute + 13)
        place = turns.place()
        since = turns.minute - place["since"]
        if since > 0.2 and place["hasArrived"]:
            assert await turns.shows(sleeping, place["name"]), place
        assert place["hasArrived"] or since <= Story.MINIMUM

    # No turn was left out since. A dashboard may be refreshed during its turn.
    by_id = {one["id"]: name for name, one in turns.wall.dashboards.items()}
    order = [by_id[one["dashboardId"]] for one in turns.stored]
    later = [name for minute, name in turns.times if minute > begin]
    changes = [
        one for one, before in zip(later[1:], later, strict=False) if one != before
    ]
    assert len(changes) >= 4
    for one, following in pairwise(changes):
        assert following == order[(order.index(one) + 1) % len(order)]
    assert not story.too_soon
    assert not story.drawn_in_a_pause
    assert turns.studio.pending_sends.get(turns.hall) is None
