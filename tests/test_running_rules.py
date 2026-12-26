"""A rule shows its dashboard, for a while if wanted, and then the right one returns."""

from __future__ import annotations

import asyncio
import random
from collections import Counter
from copy import copy, deepcopy
from dataclasses import replace
from datetime import time, timedelta
from typing import TYPE_CHECKING, Any, ClassVar
from uuid import uuid4

import pytest
from homeassistant.const import (
    EVENT_HOMEASSISTANT_FINAL_WRITE,
    EVENT_HOMEASSISTANT_STARTED,
)
from homeassistant.core import CoreState
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    async_fire_time_changed,
)

from custom_components.opendisplay_studio.rules import Rule
from custom_components.opendisplay_studio.running_rules import RUNNING_KEY, RunningRules
from custom_components.opendisplay_studio.schedule_changes import async_change_schedule
from custom_components.opendisplay_studio.schedules import QuietHours
from custom_components.opendisplay_studio.send_rules import (
    DisplayState,
    Paused,
    Send,
    Wait,
    decide,
)
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)

from . import test_auto_refresh as refreshing
from . import test_display_commands as commands
from . import test_display_entities as entities
from . import test_paced_sends as paced
from . import test_update_problems as failing
from .test_delivery_status import SleepingDisplays
from .test_display_entities import AUTOMATION, PERSON
from .test_paced_sends import at, is_waiting
from .test_resend_picture import History
from .test_send_dashboard import (
    HacsUploadError,
    LatestWins,
    Uploads,
    add_display,
    break_dashboard,
    media_picture,
)
from .test_send_log import Log
from .test_unchanged_pictures import HacsLatestWins, HacsUploads

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio.send_rules import Origin

    from .test_auto_refresh import Kept
    from .test_display_commands import Panel
    from .test_display_entities import Controls
    from .test_paced_sends import Call, Home
    from .test_update_problems import Problems

home = paced.home
call = paced.call
kept = refreshing.kept
panel = commands.panel
controls = entities.controls
studio_entry = failing.studio_entry
problems = failing.problems

HOUR = 60
QUARTER = timedelta(minutes=15)
END = "end_display_rules"
# Nearly the whole day, so that only a rule changes the display in it.
QUIET = {"from": "10:01", "to": "09:00"}

# Times that cannot be told in each time zone.
LONG_AGO = {
    "kind": "rule",
    "ruleId": "known",
    "startedAt": "0001-01-01T00:00:00+00:00",
}
LATEST = "9999-12-31T23:59:59+00:00"


def event_of(name: str) -> str:
    return f"test_{name.lower()}"


def button_of(name: str) -> str:
    return f"event.{name.lower()}"


def triggers_of(name: str) -> list[dict[str, Any]]:
    """Return a trigger that anything may fire, and one that somebody presses."""
    return [
        {"trigger": "event", "event_type": event_of(name)},
        {"trigger": "state", "entity_id": [button_of(name)]},
    ]


class Wall:
    """The hall display with rules, and when which dashboard was drawn for it."""

    def __init__(self, kept: Kept) -> None:
        self.kept = kept
        self.home = kept.home
        self.hass = kept.hass
        self.studio = kept.studio
        self.hall = kept.home.hall
        self.dashboards: dict[str, dict[str, Any]] = {}
        self.rules: dict[str, Rule] = {}
        # Each drawing with its minute after ten.
        self.times: list[tuple[float, str]] = []
        # Hears of each drawing before it begins.
        self.note: Callable[[str], None] = lambda _name: None
        # Those that no rule asked for at that moment. A person may send them.
        self.not_wanted: list[tuple[float, str]] = []
        draw = self.home.drawing

        async def note(name: str) -> None:
            self.note(name)
            self.times.append((self.minute, name))
            if name != self.target:
                self.not_wanted.append((self.minute, name))
            await draw(name)

        self.home.drawing = note  # type: ignore[method-assign]

    @property
    def minute(self) -> float:
        """The minute after ten, without what a change has to settle."""
        passed = (dt_util.utcnow() - at(0)) / timedelta(minutes=1)
        return round(passed, 1)

    async def show_normal(self, **changes: Any) -> None:
        """Show N from a minute before ten on. It changes with the temperature."""
        self.dashboards["N"] = await self.kept.save("N")
        changes = {"minimumMinutes": None, **changes}
        await self.kept.show(self.dashboards["N"], self.hall, **changes)

    async def add(
        self,
        name: str,
        minutes: int | None = None,
        *,
        shows: str | None = "",
        device_id: str = "",
        **fields: Any,
    ) -> None:
        """Add a rule that shows the dashboard with its name, or another one."""
        shown = name if shows == "" else shows
        if shown is not None and shown not in self.dashboards:
            self.dashboards[shown] = await self.kept.save(shown)
        known = {"until": None, "is_urgent": False, "is_enabled": True, **fields}
        self.rules[name] = Rule(
            id=known.pop("id", uuid4().hex),
            name=name,
            triggers=known.pop("triggers", None) or triggers_of(name),
            dashboard_id=shown and self.dashboards[shown]["id"],
            for_minutes=minutes,
            **known,
        )
        schedules = self.studio.schedules
        await schedules.async_add_rule(device_id or self.hall, "Hall", self.rules[name])
        await self.home.settle()

    async def change(self, name: str, **fields: Any) -> None:
        """Change a rule as the panel does. Without fields it is deleted."""
        old = self.rules[name]
        new = replace(old, **fields) if fields else None
        schedules = self.studio.schedules
        await schedules.async_replace_rule(self.hall, "Hall", old.id, new)
        await self.home.settle()

    def begin(self, name: str, device_id: str = "", **options: Any) -> bool:
        """Start a rule and do not wait for what follows."""
        device_id = device_id or self.hall
        started: bool = self.studio.running_rules.start(
            device_id, self.rules[name].id, **options
        )
        return started

    async def start(self, name: str, **options: Any) -> bool:
        is_new = self.begin(name, **options)
        await self.home.settle()
        return is_new

    async def fire(self, name: str, *, is_press: bool = False) -> None:
        """Let Home Assistant start a rule, because of its event or its button."""
        if is_press:
            now = dt_util.utcnow().isoformat()
            self.hass.states.async_set(button_of(name), now)
        else:
            self.hass.bus.async_fire(event_of(name))
        await self.home.settle()

    async def until(self, minute: float) -> None:
        """Let the time pass with a look in each half minute."""
        await self.kept.every_half_minute_until(minute)

    async def send(self, name: str, origin: Origin = "person") -> Any:
        dashboard = self.dashboards[name]
        request = SendRequest(origin, force=False, context=None)
        sent = await async_send_dashboard(self.hass, dashboard, [self.hall], request)
        await self.home.settle()
        return sent.outcomes[self.hall]

    async def choose(self, name: str) -> None:
        """Choose the normal dashboard as the panel does."""
        changes = {"dashboardId": self.dashboards[name]["id"]}
        await async_change_schedule(self.hass, self.hall, changes)
        await self.home.settle()

    async def draft(self, name: str, status: str = "draft") -> None:
        self.dashboards[name] = await self.kept.change(
            self.dashboards[name], status=status
        )
        await self.home.settle()

    async def pause(self, minutes: int | None = HOUR) -> None:
        await self.studio.pauses.async_pause(self.hall, "Hall", minutes)
        await self.home.settle()

    async def resume(self) -> None:
        await self.studio.pauses.async_resume(self.hall, "Hall")
        await self.home.settle()

    @property
    def target(self) -> str | None:
        """The name of the dashboard that the display should show."""
        target = self.studio.running_rules.target(self.hall)
        names = {one["id"]: name for name, one in self.dashboards.items()}
        return target and names[target.dashboard_id]

    async def picture(self, name: str) -> bytes:
        """Return how a dashboard looks now on a display."""
        return await media_picture(self.hass, self.dashboards[name]["id"])


@pytest.fixture
async def wall(kept: Kept) -> AsyncIterator[Wall]:
    zone = kept.hass.config.time_zone
    await kept.hass.config.async_set_time_zone("UTC")
    yield Wall(kept)
    await kept.hass.config.async_set_time_zone(zone)


@pytest.fixture(params=[Uploads, HacsUploads], ids=["core", "hacs"])
def both(hass: HomeAssistant, wall: Wall, request: pytest.FixtureRequest) -> Uploads:
    """Both OpenDisplay integrations. Home Assistant's own one says nothing."""
    stand_in: Uploads = request.param(hass)
    return stand_in


@pytest.fixture
def uploads(hass: HomeAssistant, wall: Wall) -> Uploads:
    return HacsUploads(hass)


@pytest.fixture
def sleeping(hass: HomeAssistant, wall: Wall) -> SleepingDisplays:
    """OpenDisplay from HACS, with the hall display asleep."""
    stand_in = SleepingDisplays(hass, wall.home.clock)
    stand_in.add_entities(wall.hall)
    return stand_in


@pytest.fixture
def log(home: Home) -> Log:
    return Log(home)


async def store_what_runs(wall: Wall) -> dict[str, Any]:
    """Write the file as Home Assistant does when it stops, and return its content."""
    rules = wall.studio.running_rules
    data = rules._data()
    await rules._store.async_save(data)
    return data


def what_ran(stored: dict[str, Any]) -> dict[str, Any]:
    """Return what runs on each display in the file, if anything does."""
    displays = stored["displays"].items()
    return {key: entry["running"] for key, entry in displays if "running" in entry}


async def load_what_runs(wall: Wall) -> None:
    wall.studio.running_rules.close()
    wall.studio.running_rules = RunningRules(wall.hass)
    await wall.studio.running_rules.async_load()


async def be_off(wall: Wall, problems: Problems, begin: float, end: float) -> None:
    """Let Home Assistant be off, and let Studio begin with what is in its files."""
    await wall.until(begin)
    await store_what_runs(wall)
    wall.studio.auto_refresh.stop()
    await load_what_runs(wall)
    await problems.be_off(begin, end)


class TestTheDecision:
    """Another dashboard does not wait as its content does."""

    BUSY = DisplayState(
        last_delivered_at=at(0),
        minimum_interval=QUARTER,
        sending_since=None,
        queued_picture_until=None,
        quiet_hours=QuietHours(time(9), time(12)),
    )

    @pytest.mark.parametrize(
        ("origin", "known", "expected"),
        [
            ("switch", {}, Send()),
            ("switch", {"automation_at": at(15)}, Send()),
            ("switch", {"refresh_queued_at": at(4)}, Send()),
            ("switch", {"sending_since": at(4)}, Wait(at(19), "uploading")),
            ("switch", {"sending_since": at(-20)}, Send()),
            (
                "switch",
                {"queued_picture_until": at(HOUR)},
                Wait(at(HOUR), "queued_picture"),
            ),
            (
                "switch",
                {"queued_picture_until": at(5)},
                Wait(at(6), "queued_picture"),
            ),
            # Somebody stands at the display.
            ("switch", {"queued_picture_until": at(HOUR), "is_press": True}, Send()),
            (
                "switch",
                {"sending_since": at(4), "is_press": True},
                Wait(at(19), "uploading"),
            ),
            ("switch", {"pause": Paused(at(30)), "is_press": True}, Paused(at(30))),
            ("rule", {}, Wait(at(15), "minimum_interval")),
            ("rule", {"last_delivered_at": None}, Send()),
            ("rule", {"pause": Paused(None)}, Paused(None)),
            (
                "rule",
                {"queued_picture_until": at(HOUR)},
                Wait(at(HOUR), "queued_picture"),
            ),
            ("rule", {"refresh_queued_at": at(4)}, Wait(at(19), "minimum_interval")),
            ("refresh", {}, Wait(at(120), "quiet_hours")),
        ],
    )
    def test_when_it_may_go(
        self, origin: Origin, known: dict[str, Any], expected: Send | Wait | Paused
    ) -> None:
        decided = decide(at(5), origin, self.BUSY._replace(**known))

        assert (type(decided), decided) == (type(expected), expected)


class TestARuleForAWhile:
    async def test_it_shows_its_dashboard_and_the_normal_one_returns(
        self, wall: Wall, both: Uploads, log: Log
    ) -> None:
        """Line 1 and 18: in quiet hours and inside the shortest interval."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)

        assert await wall.start("L")
        assert both.pictures[wall.hall] == await wall.picture("L")
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N")]
        assert both.pictures[wall.hall] == await wall.picture("N")
        assert wall.kept.waits() is None
        assert await log.causes() == [
            ("rule_ended", "L"),
            ("rule", "L"),
            ("chosen", None),
        ]

    async def test_a_failure_is_tried_again_only_as_long_as_it_runs(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        """Line 2, with the data of each time."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.start("L")
        assert wall.kept.waits() == ("retry", at(2))
        await wall.until(8)
        uploads.errors.clear()
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (2, "L"), (7, "L"), (11, "N")]

    async def test_the_normal_one_is_tried_again_too(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("L")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(11.5)
        uploads.errors.clear()
        await wall.until(30)

        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N"), (12, "N")]
        assert uploads.pictures[wall.hall] == await wall.picture("N")

    async def test_a_trigger_that_fires_all_the_time_is_no_new_attempt(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        for _ in range(60):
            await wall.start("L")
            await wall.kept.until(wall.kept.minute + 0.1)

        assert wall.times == [(0.1, "N"), (1, "L"), (2, "L"), (7, "L")]

    async def test_somebody_who_presses_a_button_waits_for_no_attempt(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.start("L", is_press=True)
        await wall.until(3)
        uploads.errors.clear()
        await wall.start("L", is_press=True)

        assert wall.times[-1] == (3, "L")
        assert uploads.pictures[wall.hall] == await wall.picture("L")

    async def test_a_drawing_that_is_over_is_stopped(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        """Line 3."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        wall.home.held["L"] = asyncio.Event()
        wall.begin("L")
        await wall.home.wait_for(lambda: wall.times[-1] == (1, "L"))
        wall.home.clock.move_to(at(11))
        async_fire_time_changed(wall.hass, at(11))
        await wall.home.wait_for(lambda: not wall.studio.pending_sends.turns._turns)
        wall.home.held["L"].set()
        await wall.kept.until(12)

        assert wall.times == [(0.1, "N"), (1, "L")]
        assert len(uploads.displays) == 1

    async def test_its_upload_is_replaced_at_the_end(
        self, hass: HomeAssistant, wall: Wall
    ) -> None:
        """Line 3: the upload had begun already."""
        uploads = HacsLatestWins(hass)
        uploads.finish(wall.hall)
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        uploads._finished.clear()
        for name in ("N", "L"):
            assert await uploads.next_start() == wall.hall
            if name == "N":
                wall.begin("L")
        wall.home.clock.move_to(at(11))
        async_fire_time_changed(hass, at(11))
        assert await uploads.next_start() == wall.hall
        uploads.finish(wall.hall)
        await wall.home.settle()

        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N")]
        assert len(uploads.arrived) == 2

    @pytest.mark.usefixtures("uploads")
    async def test_it_counts_again_when_it_fires_again(self, wall: Wall) -> None:
        """Line 4."""
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(1)
        assert await wall.start("L")
        await wall.until(7)
        assert not await wall.start("L")
        await wall.until(HOUR)

        assert wall.times[:3] == [(0.1, "N"), (1, "L"), (17, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_its_content_is_refreshed_while_it_runs(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("M", until=time(13))
        await wall.until(1)
        await wall.start("M")
        await wall.until(5)
        wall.kept.measure(21)
        await wall.until(20)
        assert wall.times == [(0.1, "N"), (1, "M"), (16, "M")]

        await wall.until(180.5)
        assert wall.times[-1] == (180, "N")


@pytest.mark.usefixtures("uploads")
class TestSeveralRules:
    async def test_one_within_another(self, wall: Wall) -> None:
        """Line 5."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", until=time(13))
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("M")
        await wall.until(120)
        await wall.start("L")
        await wall.until(200)

        assert wall.times == [
            (0.1, "N"),
            (1, "M"),
            (120, "L"),
            (130, "M"),
            (180, "N"),
        ]

    async def test_the_older_one_ends_first(self, wall: Wall) -> None:
        """Line 6."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", until=time(13))
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("M")
        await wall.until(175)
        await wall.start("L")
        await wall.until(200)

        assert wall.times == [(0.1, "N"), (1, "M"), (175, "L"), (185, "N")]

    async def test_one_that_stays_waits_at_most_for_the_end_of_another(
        self, wall: Wall
    ) -> None:
        """Line 7."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(20)
        await wall.start("L")
        await wall.until(25)
        await wall.start("G")
        await wall.kept.settle()
        assert wall.kept.waits() == ("minimum_interval", at(35))
        await wall.until(90)

        assert wall.times == [(0.1, "N"), (20, "L"), (30.1, "G")]

    async def test_one_that_stays_takes_the_place_of_another(self, wall: Wall) -> None:
        """Line 8. It keeps the shortest interval, and quiet hours do not hold it."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("G")
        await wall.add("D", shows=None)
        await wall.until(20)
        await wall.start("G")
        await wall.until(25)
        await wall.start("D")
        await wall.until(100)

        assert wall.times == [(0.1, "N"), (20.5, "G"), (35.5, "N")]
        [running] = wall.studio.running_rules._running[wall.hall]
        assert running.rule_id == wall.rules["D"].id

    async def test_an_urgent_one_that_stays(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("G", is_urgent=True)
        await wall.until(5)
        await wall.start("G")
        await wall.until(100)

        assert wall.times == [(0.1, "N"), (5, "G")]

    async def test_two_with_the_same_dashboard(self, wall: Wall) -> None:
        """Line 12."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10, shows="L")
        await wall.add("K", 10, shows="L")
        await wall.until(1)
        await wall.start("L")
        await wall.until(6)
        await wall.start("K")
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (16, "N")]


@pytest.mark.usefixtures("uploads")
class TestSomebodyElseSends:
    async def test_a_person_sends_while_it_runs(self, wall: Wall) -> None:
        """Line 9: the normal dashboard returns with its next refresh."""
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(24)
        await wall.send("X")
        assert wall.times[-1] == (24, "X")
        await wall.until(26)
        wall.kept.measure(21)
        await wall.until(50)

        assert wall.times == [(0.1, "N"), (20, "L"), (24, "X"), (39, "N")]

    async def test_and_nothing_changed(self, wall: Wall) -> None:
        """Line 9: then it is the longest interval."""
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(24)
        await wall.send("X")
        await wall.until(80)

        assert wall.times[:3] == [(0.1, "N"), (20, "L"), (24, "X")]
        [(minute, name)] = wall.times[3:]
        assert name == "N"
        assert HOUR <= minute <= 80

    async def test_what_an_automation_asked_for_before_is_void(
        self, wall: Wall
    ) -> None:
        """Line 10."""
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(4)
        answer = await wall.home.ask(wall.dashboards["X"])
        assert is_waiting(answer, wall.hall) == at(15.1)
        await wall.until(5)
        await wall.start("L")
        assert wall.studio.pending_sends.get(wall.hall) is None
        await wall.until(50)

        assert wall.times == [(0.1, "N"), (5, "L"), (15, "N")]

    async def test_what_an_automation_asks_for_later_comes(self, wall: Wall) -> None:
        """Line 11."""
        await wall.show_normal(minimumMinutes=5)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(23)
        await wall.home.ask(wall.dashboards["X"])
        await wall.until(27)
        wall.kept.measure(21)
        await wall.until(45)

        assert wall.times == [(0.1, "N"), (20, "L"), (25, "X"), (30, "N")]

    @pytest.mark.parametrize("sends_again", ["N", "L"])
    async def test_a_person_sends_an_earlier_picture_again(
        self, wall: Wall, uploads: Uploads, log: Log, call: Call, sends_again: str
    ) -> None:
        """That is newer than the rule, whatever the picture shows."""
        history = History(wall.home, log, call)
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        place = {"L": 0, "N": 1}[sends_again]
        wall.kept.measure(21)
        await history.resend((await log.sends())[place]["id"])
        await wall.home.settle()
        sent = uploads.pictures[wall.hall]
        await wall.until(34)
        assert uploads.pictures[wall.hall] == sent
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (35, "N")]
        assert uploads.pictures[wall.hall] == await wall.picture("N")

    async def test_the_upload_of_a_person_goes_first(
        self, hass: HomeAssistant, wall: Wall
    ) -> None:
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        stand_in = SleepingDisplays(hass, wall.home.clock)
        stand_in.gate = asyncio.Event()
        sending = hass.async_create_task(wall.send("X"))
        await stand_in.started.get()

        wall.begin("L", is_press=True)
        await asyncio.sleep(0)
        assert wall.kept.waits() == ("uploading", at(15.1))
        stand_in.gate.set()
        await sending
        await wall.home.settle()

        assert [name for _, name in wall.times] == ["N", "X", "L"]


class TestASleepingDisplay:
    async def test_the_end_counts_from_the_start(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """Line 13."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        sleeping.asleep.add(wall.hall)
        await wall.until(1)
        await wall.start("L")
        await wall.until(6)
        sleeping.wake(wall.hall)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N")]
        assert sleeping.shown[wall.hall] == await wall.picture("N")

    async def test_it_wakes_up_to_what_should_be_shown(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """Line 14."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        sleeping.asleep.add(wall.hall)
        await wall.until(1)
        await wall.start("L")
        await wall.until(30)
        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N")]
        sleeping.wake(wall.hall)
        await wall.until(HOUR)

        assert len(wall.times) == 3
        assert sleeping.shown[wall.hall] == await wall.picture("N")

    async def test_it_gets_the_old_one_while_the_new_one_is_handed_over(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """Line 15."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        sleeping.asleep.add(wall.hall)
        await wall.until(1)
        await wall.start("L")
        while not sleeping.started.empty():
            sleeping.started.get_nowait()
        sleeping.gate = asyncio.Event()
        wall.home.clock.move_to(at(11))
        async_fire_time_changed(wall.hass, at(11))
        await sleeping.started.get()
        sleeping.wake(wall.hall)
        sleeping.gate.set()
        await wall.home.settle()
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N")]
        assert sleeping.shown[wall.hall] == await wall.picture("N")

    async def test_opendisplay_drops_it(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """Line 16."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        sleeping.asleep.add(wall.hall)
        await wall.start("L")
        await wall.until(8)
        sleeping.drop(wall.hall)
        assert wall.kept.waits() == ("retry", at(9))
        await wall.until(9.5)
        sleeping.drop(wall.hall)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (9, "L"), (11, "N")]

    async def test_one_that_stays_is_not_lost_in_quiet_hours(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("G")
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.start("G")
        await wall.until(25)
        sleeping.drop(wall.hall)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20.5, "G"), (26, "G")]

    @pytest.mark.parametrize("arrives", [True, False])
    async def test_the_picture_of_a_person_waits_for_it(
        self, wall: Wall, sleeping: SleepingDisplays, *, arrives: bool
    ) -> None:
        """Line 17: that one goes first, and then the rule if it still runs."""
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.until(21)
        await wall.start("L")
        assert (wall.kept.waits() or [None])[0] == "queued_picture"
        await wall.until(25)
        assert wall.times == [(0.1, "N"), (20, "X")]
        if arrives:
            sleeping.wake(wall.hall)
        else:
            sleeping.drop(wall.hall)
        await wall.home.settle()

        assert wall.times[2:] == [(25, "L")]

    async def test_and_the_rule_is_over_by_then(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.start("L")
        assert wall.target == "L"
        await wall.until(40)
        sleeping.wake(wall.hall)
        await wall.until(45)

        assert wall.times == [(0.1, "N"), (20, "X")]
        assert sleeping.shown[wall.hall] == await wall.picture("X")

    async def test_and_that_picture_never_arrives(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """The display still shows what is over, so nothing holds the right one."""
        await wall.show_normal(quietHours=QUIET)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        await wall.until(25)
        await wall.send("X")
        await wall.until(40)
        assert wall.times == [(0.1, "N"), (20, "L"), (25, "X")]
        sleeping.drop(wall.hall)
        await wall.home.settle()

        assert wall.times[3:] == [(40, "N")]

    async def test_somebody_who_presses_a_button_gets_an_answer(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """Line 17: it replaces the picture that waits."""
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.start("L", is_press=True)
        assert wall.times[-1] == (20, "L")
        sleeping.wake(wall.hall)
        await wall.home.settle()

        assert sleeping.shown[wall.hall] == await wall.picture("L")


class TestARestart:
    async def test_it_still_runs(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        """Line 19."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("L")
        await be_off(wall, problems, 4, 6)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (6, "L"), (11.1, "N")]
        assert uploads.pictures[wall.hall] == await wall.picture("N")

    @pytest.mark.usefixtures("uploads")
    async def test_it_is_over(self, wall: Wall, problems: Problems, log: Log) -> None:
        """Line 20."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("L")
        await be_off(wall, problems, 4, 30)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (1, "L"), (30, "N")]
        assert (await log.causes())[0] == ("rule_ended", "L")

    @pytest.mark.usefixtures("uploads")
    async def test_a_time_that_was_missed(self, wall: Wall, problems: Problems) -> None:
        """Lines 21 and 22. Who finds out what was missed says when it was."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", until=time(13))
        await be_off(wall, problems, 5, 25)
        assert await wall.start("M", at=at(10))
        await wall.until(200)
        assert wall.times == [(0.1, "N"), (25.1, "M"), (180.1, "N")]

        # Its end has passed as well.
        assert not await wall.start("M", at=at(100))
        assert wall.target == "N"

    async def test_a_picture_that_waits_is_sent_again(
        self, wall: Wall, sleeping: SleepingDisplays, problems: Problems
    ) -> None:
        """OpenDisplay forgot it, and quiet hours must not keep the next one."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("G")
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.start("G")
        await wall.until(21)
        sleeping.waiting.clear()
        await be_off(wall, problems, 25, 30)
        await wall.until(HOUR)

        assert wall.times[:2] == [(0.1, "N"), (20.5, "G")]
        assert [name for _, name in wall.times[2:]] == ["G"]

    @pytest.mark.usefixtures("uploads")
    async def test_studio_is_only_loaded_again(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("L")
        await wall.until(5)
        wall.studio.auto_refresh.stop()
        assert not await wall.start("L")
        assert wall.studio.running_rules._cancel_timer is None
        await wall.until(30)
        assert len(wall.times) == 2

        wall.studio.auto_refresh.start()
        await wall.home.settle()

        assert wall.times[2:] == [(30, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_home_assistant_starts(self, wall: Wall) -> None:
        """What a trigger wants does not wait, but other displays do."""
        await wall.show_normal()
        await wall.add("L", 10)
        bath = add_display(wall.hass, "Bath")
        await wall.kept.show(wall.dashboards["N"], bath)
        await wall.until(20)
        wall.times.clear()
        wall.studio.auto_refresh.stop()
        wall.hass.set_state(CoreState.starting)
        wall.studio.auto_refresh.start()
        await wall.until(21)
        await wall.start("L")
        assert wall.times == []

        wall.hass.set_state(CoreState.running)
        wall.hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
        await wall.home.settle()
        assert wall.times == [(21, "L")]
        assert wall.kept.waits(bath) == ("starting", at(23))
        await wall.until(24)

        assert wall.times == [(21, "L"), (23.5, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_what_is_only_caught_up_waits_for_the_entities(
        self, wall: Wall
    ) -> None:
        await wall.show_normal()
        await wall.add("M", until=time(13))
        await wall.until(20)
        wall.studio.auto_refresh.stop()
        wall.hass.set_state(CoreState.starting)
        wall.studio.auto_refresh.start()
        wall.hass.set_state(CoreState.running)
        wall.hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
        await wall.start("M", at=at(10))
        await wall.until(21.5)
        assert wall.times == [(0.1, "N")]
        await wall.until(23)

        assert wall.times == [(0.1, "N"), (22, "M")]


class TestTheFile:
    @pytest.mark.usefixtures("uploads")
    async def test_it_holds_only_what_runs_and_since_when(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(20)
        await wall.start("L")
        assert await store_what_runs(wall) == {
            "displays": {
                wall.hall: {
                    "running": [
                        {
                            "kind": "rule",
                            "ruleId": wall.rules["L"].id,
                            "startedAt": at(20).isoformat(),
                        }
                    ],
                    # A timer may be late by a moment.
                    "checkedAt": (at(20) - timedelta(seconds=2)).isoformat(),
                }
            }
        }
        await wall.until(22)
        await wall.start("G")
        [stored] = what_ran(await store_what_runs(wall)).values()
        assert len(stored) == 2
        await wall.until(HOUR)
        await wall.change("G")

        assert what_ran(await store_what_runs(wall)) == {}
        # Without a rule there is nothing to remember.
        await wall.change("L")
        assert await store_what_runs(wall) == {"displays": {}}

    @pytest.mark.usefixtures("uploads")
    async def test_that_of_a_newer_version_is_never_written_over(
        self, wall: Wall, hass_storage: dict[str, Any], caplog: pytest.LogCaptureFixture
    ) -> None:
        """Rules run all the same, but a restart forgets them."""
        await wall.show_normal()
        await wall.add("L", 10)
        newer = {
            "version": 2,
            "minor_version": 1,
            "key": RUNNING_KEY,
            "data": {"displays": {wall.hall: "something"}},
        }
        wall.studio.auto_refresh.stop()
        await store_what_runs(wall)
        hass_storage[RUNNING_KEY] = deepcopy(newer)
        await load_what_runs(wall)
        wall.studio.auto_refresh.start()
        await wall.until(20)
        assert await wall.start("L")
        await wall.until(25)
        wall.studio.running_rules.end_all(wall.hall)
        await wall.until(HOUR)
        wall.hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)
        await wall.home.settle()

        assert wall.times[-2:] == [(20, "L"), (25, "N")]
        assert hass_storage[RUNNING_KEY] == newer
        assert caplog.text.count("Could not read which rules run") == 1

    @pytest.mark.usefixtures("uploads")
    async def test_it_is_seldom_written(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Line 28: a trigger that fires each second."""
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(20)
        save = wall.studio.running_rules._save
        data = save._get_data
        written = []

        def count() -> dict[str, Any]:
            written.append(wall.minute)
            return data()

        monkeypatch.setattr(save, "_get_data", count)
        for second in range(600):
            wall.begin("L")
            await wall.kept.until(20 + second / HOUR)
        assert wall.times == [(0.1, "N"), (20, "L")]
        assert 5 <= len(written) <= 11
        await wall.until(45)

        assert wall.times[1:] == [(20, "L"), (40, "N")]

    @pytest.mark.parametrize(
        "damaged",
        [
            [],
            {},
            {"displays": []},
            {"displays": {"HALL": []}},
            {"displays": {"HALL": {"running": {}}}},
            {"displays": {"HALL": {"running": [{"ruleId": 1}]}}},
            {"displays": {"HALL": {"running": [LONG_AGO]}}},
            {"displays": {"HALL": {"running": [{**LONG_AGO, "startedAt": LATEST}]}}},
        ],
    )
    @pytest.mark.usefixtures("uploads")
    async def test_a_damaged_one_runs_nothing(
        self,
        wall: Wall,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        damaged: Any,
    ) -> None:
        await wall.show_normal()
        await wall.add("L", until=time(13), id="known")
        if isinstance(damaged, dict) and "HALL" in damaged.get("displays", {}):
            damaged = {"displays": {wall.hall: damaged["displays"]["HALL"]}}
        await wall.hass.config.async_set_time_zone("America/New_York")
        hass_storage[RUNNING_KEY] = {
            "version": 1,
            "minor_version": 1,
            "key": RUNNING_KEY,
            "data": damaged,
        }
        wall.studio.auto_refresh.stop()
        await load_what_runs(wall)
        wall.studio.auto_refresh.start()
        await wall.home.settle()

        assert wall.target == "N"
        assert caplog.text.count("Could not read which rules run") == 1
        # And the next one works.
        assert await wall.start("L")
        assert wall.target == "L"

    @pytest.mark.usefixtures("uploads")
    async def test_what_only_a_newer_studio_knows_stays(
        self, wall: Wall, hass_storage: dict[str, Any]
    ) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        message = {"kind": "message", "text": "Hello"}
        rule = {
            "kind": "rule",
            "ruleId": wall.rules["L"].id,
            "startedAt": at(0).isoformat(),
            "step": 2,
        }
        entry = {"change": {"step": 1}, "running": [message, rule]}
        content = {"displays": {wall.hall: entry}, "groups": {"a": 1}}
        hass_storage[RUNNING_KEY] = {
            "version": 1,
            "minor_version": 1,
            "key": RUNNING_KEY,
            "data": content,
        }
        wall.studio.auto_refresh.stop()
        await load_what_runs(wall)
        assert wall.studio.running_rules._data() == content

        wall.studio.auto_refresh.start()
        await wall.home.settle()
        await wall.until(30)
        stored = await store_what_runs(wall)

        assert stored["groups"] == {"a": 1}
        assert stored["displays"][wall.hall] == {
            "checkedAt": (at(30) - timedelta(seconds=2)).isoformat(),
            "change": {"step": 1},
            "running": [message],
        }

        # The normal dashboard is chosen, so nothing of it may come back later.
        await wall.choose("N")
        await wall.until(32)
        [left] = hass_storage[RUNNING_KEY]["data"]["displays"].values()
        assert (left["change"], "running" in left) == ({"step": 1}, False)


@pytest.mark.usefixtures("uploads")
class TestTheUserChangesSomething:
    async def test_its_dashboard_cannot_be_shown_for_a_while(self, wall: Wall) -> None:
        """Line 24."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 30)
        await wall.until(1)
        await wall.start("L")
        await wall.until(5)
        await wall.draft("L")
        assert wall.times[-1] == (5, "N")
        await wall.until(10)
        await wall.draft("L", "ready")
        assert wall.times[-1] == (10, "L")
        await wall.until(12)
        await wall.studio.dashboards.async_delete(wall.dashboards["L"]["id"])
        await wall.until(HOUR)

        assert [name for _, name in wall.times] == ["N", "L", "N", "L", "N"]
        assert wall.times[-1] == (12, "N")

    async def test_its_dashboard_breaks(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 30)
        await wall.until(1)
        await wall.start("L")
        with monkeypatch.context() as patch:
            break_dashboard(wall.studio, patch)
            assert wall.target == "N"
        wall.studio.dashboards.revalidate(wall.studio.widgets)

        assert wall.target == "L"

    @pytest.mark.parametrize(
        ("fields", "expected"),
        [
            ({}, "N"),
            ({"is_enabled": False}, "N"),
            ({"dashboard_id": None}, "N"),
            ({"for_minutes": 3}, "N"),
            ({"for_minutes": 30}, "L"),
        ],
    )
    async def test_the_rule_itself(
        self, wall: Wall, fields: dict[str, Any], expected: str
    ) -> None:
        """Line 25."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("L")
        await wall.until(5)
        await wall.change("L", **fields)
        assert wall.times[-1][1] == expected
        await wall.until(20)

        changed = [(5, "N")] if expected == "N" else []
        assert wall.times == [(0.1, "N"), (1, "L"), *changed]

    async def test_the_content_of_the_normal_one(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        """Line 30."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        before = uploads.pictures[wall.hall]
        await wall.start("L")
        await wall.until(5)
        wall.kept.measure(35)
        wall.dashboards["N"] = await wall.kept.change(wall.dashboards["N"], name="N")
        await wall.until(20)

        assert wall.times == [(0.1, "N"), (1, "L"), (11, "N")]
        assert uploads.pictures[wall.hall] == await wall.picture("N") != before

    @pytest.mark.parametrize("other", ["N", "O"])
    async def test_another_normal_dashboard_ends_what_runs(
        self, wall: Wall, other: str, log: Log
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 30)
        if other == "O":
            wall.dashboards["O"] = await wall.kept.save("O")
        await wall.until(1)
        await wall.start("L")
        await wall.until(5)

        await wall.choose(other)
        assert wall.target == other
        await wall.until(HOUR)

        assert [name for _, name in wall.times] == ["N", "L", other]
        assert wall.times[-1][0] <= 5.5
        assert (await log.causes())[0] == ("chosen", None)

    async def test_other_settings_end_nothing(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 30)
        await wall.until(20)
        await wall.start("L")
        await async_change_schedule(wall.hass, wall.hall, {"longestMinutes": 120})

        assert wall.target == "L"

    async def test_the_content_is_not_refreshed(self, wall: Wall) -> None:
        """A rule still works then, also after a failure."""
        await wall.show_normal(automatic=False)
        await wall.add("L", 90)
        assert wall.times == []
        await wall.until(20)
        await wall.start("L")
        for step in range(8):
            wall.kept.measure(step)
            await wall.until(30 + 10 * step)
        assert wall.times == [(20, "L")]
        assert wall.kept.waits() is None
        await wall.until(200)

        assert wall.times == [(20, "L"), (110, "N")]

    async def test_and_it_is_refreshed_from_now_on(self, wall: Wall) -> None:
        await wall.show_normal(automatic=False, minimumMinutes=1)
        await wall.add("L", 90)
        await wall.until(20)
        await wall.start("L")
        await wall.until(30)
        await async_change_schedule(wall.hass, wall.hall, {"automatic": True})
        await wall.until(31)
        wall.kept.measure(40)
        await wall.until(35)
        assert [name for _, name in wall.times] == ["L", "L", "L"]

        await async_change_schedule(wall.hass, wall.hall, {"automatic": False})
        wall.kept.measure(41)
        await wall.until(45)
        assert len(wall.times) == 3

    async def test_there_is_no_normal_dashboard_any_more(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        changes = {"dashboardId": None, "automatic": False}
        await async_change_schedule(wall.hass, wall.hall, changes)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L")]


class TestADisplayThatFails:
    """What happens to the normal dashboard under a rule is no reason to try it."""

    @pytest.fixture
    async def tries(self, wall: Wall, uploads: Uploads) -> list[tuple[float, str]]:
        """Let a rule without an end run on a display that no longer answers."""
        await wall.show_normal(minimumMinutes=1)
        await wall.add("S")
        await wall.until(2)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.start("S")
        await wall.until(100)
        wall.times.clear()
        return wall.times

    @staticmethod
    def warnings(caplog: pytest.LogCaptureFixture) -> int:
        told = [one for one in caplog.records if "kept up to date" in one.message]
        return len([one for one in told if one.levelname == "WARNING"])

    async def test_the_normal_dashboard_is_saved(
        self,
        wall: Wall,
        tries: list[tuple[float, str]],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        told = self.warnings(caplog)
        for minute in range(101, 111):
            await wall.draft("N", status="ready")
            await wall.until(minute)

        assert tries == []
        assert self.warnings(caplog) == told

    async def test_the_dashboard_of_the_rule_is_saved(
        self, wall: Wall, tries: list[tuple[float, str]]
    ) -> None:
        await wall.draft("S", status="ready")
        await wall.until(101)

        assert tries == [(100, "S"), (101, "S")]

    async def test_the_inklets_are_loaded_again(
        self, wall: Wall, tries: list[tuple[float, str]]
    ) -> None:
        """They may change what is shown, so it is tried, but once for both."""
        wall.studio.widgets = copy(wall.studio.widgets)
        wall.studio.dashboards.revalidate(wall.studio.widgets)
        await wall.until(110)

        assert tries == [(100, "S"), (101.5, "S"), (106.5, "S")]


@pytest.mark.usefixtures("uploads")
class TestTheDisplay:
    @pytest.mark.parametrize(
        ("back", "expected"), [(6, [(6, "L"), (11, "N")]), (13, [])]
    )
    async def test_it_is_out_of_reach(
        self,
        wall: Wall,
        problems: Problems,
        back: int,
        expected: list[tuple[float, str]],
    ) -> None:
        """Line 26."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(0.5)
        problems.set_loaded(False)
        await wall.until(1)
        await wall.start("L")
        assert (wall.kept.waits() or [None])[0] == "display_unavailable"
        assert wall.target == "L"
        await wall.until(back)
        problems.set_loaded(True)
        await wall.home.settle()
        await wall.until(30)

        assert wall.times == [(0.1, "N"), *expected]

    async def test_it_is_removed(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        assert wall.studio.running_rules._running
        dr.async_get(wall.hass).async_remove_device(wall.hall)
        await wall.home.settle()

        assert await store_what_runs(wall) == {"displays": {}}
        assert wall.studio.running_rules._running == {}
        assert not await wall.start("L")
        schedule = wall.studio.schedules.get(wall.hall)
        assert schedule is not None
        assert schedule.rules == (wall.rules["L"],) or list(schedule.rules) == [
            wall.rules["L"]
        ]

    async def test_one_that_hangs_holds_the_other_for_a_minute(
        self, hass: HomeAssistant, wall: Wall
    ) -> None:
        """Line 27."""
        uploads = LatestWins(hass)
        bath = add_display(hass, "Bath")
        for device_id in (wall.hall, bath):
            uploads.finish(device_id)
        await wall.show_normal(quietHours=QUIET)
        await wall.kept.show(wall.dashboards["N"], bath, quietHours=QUIET)
        await wall.add("L", 10)
        await wall.add("K", 10, device_id=bath)
        await wall.until(1)
        uploads._finished.clear()
        assert [await uploads.next_start() for _ in range(2)] == [wall.hall, bath]

        wall.begin("L")
        assert await uploads.next_start() == wall.hall
        wall.begin("K", bath)
        await asyncio.sleep(0)
        assert wall.kept.waits(bath) == ("other_display", None)
        wall.home.clock.move_to(at(2))
        async_fire_time_changed(hass, at(2))
        assert await uploads.next_start() == bath
        for device_id in (wall.hall, bath):
            uploads.finish(device_id)
        await wall.home.settle()

        assert wall.times[-2:] == [(1, "L"), (2, "K")]


class TestTheClock:
    @pytest.mark.usefixtures("uploads")
    async def test_it_goes_forward(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Line 29. The timers do not notice it."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("L")
        right = dt_util.utcnow
        monkeypatch.setattr(dt_util, "utcnow", lambda: right() + timedelta(hours=1))
        await wall.until(16)

        assert [name for _, name in wall.times][:3] == ["N", "L", "N"]
        assert wall.target == "N"

    async def test_it_goes_forward_while_a_dashboard_is_drawn(
        self, wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """No timer ends the drawing, so its picture must not go out."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(1)
        wall.home.held["L"] = asyncio.Event()
        wall.begin("L")
        await wall.home.wait_for(lambda: wall.times[-1] == (1, "L"))
        right = dt_util.utcnow
        monkeypatch.setattr(dt_util, "utcnow", lambda: right() + timedelta(hours=1))
        wall.home.held["L"].set()
        await wall.home.settle()

        assert uploads.pictures[wall.hall] == await wall.picture("N")
        assert len(uploads.displays) == 1

    @pytest.mark.usefixtures("uploads")
    async def test_it_goes_back(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Line 29: ten more minutes at most, and not an hour."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(70)
        await wall.start("L")
        await wall.until(75)
        right = dt_util.utcnow
        monkeypatch.setattr(dt_util, "utcnow", lambda: right() - timedelta(hours=1))
        await wall.until(80)
        assert wall.target == "L"
        await wall.until(100)

        assert wall.target == "N"
        assert wall.times[-1][1] == "N"


@pytest.mark.usefixtures("uploads")
class TestAPause:
    async def test_it_runs_on_and_ends_in_it(self, wall: Wall) -> None:
        """What ended in it goes out after it, without regard to quiet hours."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(25)
        await wall.pause()
        await wall.until(50)
        assert wall.target == "N"
        assert wall.kept.waits() == ("paused", at(85))
        await wall.until(100)

        assert wall.times == [(0.1, "N"), (20, "L"), (85, "N")]

    @pytest.mark.parametrize("is_press", [True, False])
    async def test_nothing_that_starts_passes_it(
        self, wall: Wall, *, is_press: bool
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.add("G", is_urgent=True)
        await wall.until(5)
        await wall.pause(30)
        await wall.start("L", is_press=is_press)
        await wall.until(8)
        await wall.start("G", is_press=is_press)
        await wall.until(34.5)
        assert wall.times == [(0.1, "N")]
        await wall.until(50)

        assert wall.times == [(0.1, "N"), (35, "G")]

    async def test_after_it_the_shortest_interval_counts(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G", is_urgent=True)
        await wall.until(20)
        await wall.pause(None)
        await wall.send("X")
        await wall.until(22)
        await wall.start("G", is_press=True)
        await wall.resume()
        await wall.kept.settle()
        assert wall.kept.waits() == ("minimum_interval", at(35))
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "X"), (35.1, "G")]

    async def test_a_picture_that_is_over_arrives_in_it(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.start("L")
        await wall.pause(30)
        await wall.until(35)
        sleeping.wake(wall.hall)
        await wall.until(45)
        assert len(wall.times) == 2
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (50, "N")]
        assert sleeping.shown[wall.hall] == await wall.picture("N")

    @pytest.mark.parametrize("resume_at", [None, 25, 40])
    async def test_a_picture_that_is_over_is_dropped(
        self, wall: Wall, sleeping: SleepingDisplays, resume_at: int | None
    ) -> None:
        """In the pause, and after one that ended before or after the rule did."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.fire("L")
        await wall.pause(None)
        if resume_at is not None:
            await wall.until(resume_at)
            await wall.resume()
        await wall.until(45)
        sleeping.drop(wall.hall)
        await wall.until(46)
        in_pause = wall.times[2:] if resume_at is None else []
        assert in_pause == []
        await wall.resume()
        await wall.until(50)
        sleeping.wake(wall.hall)
        await wall.until(HOUR)

        # What is over is never sent again.
        assert [name for _, name in wall.times].count("L") == 1
        assert sleeping.shown[wall.hall] == await wall.picture("N")


class TestThePanel:
    async def test_what_runs_is_told_and_can_be_ended(
        self, wall: Wall, uploads: Uploads, call: Call, log: Log
    ) -> None:
        def told() -> Any:
            return wall.studio.running_rules.describe(wall.hall)

        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.add("G")
        assert told() is None
        await wall.until(20)
        await wall.start("G")
        dashboard_id = wall.dashboards["G"]["id"]
        rule_id = wall.rules["G"].id
        assert told() == {
            "kind": "rule",
            "ruleId": rule_id,
            "dashboardId": dashboard_id,
        }
        await wall.start("L")
        assert told() == {
            "kind": "rule",
            "ruleId": wall.rules["L"].id,
            "dashboardId": wall.dashboards["L"]["id"],
            "endsAt": at(30).isoformat(),
        }

        assert (await call(END, device_id=wall.hall))["success"]
        await wall.home.settle()

        assert told() is None
        assert wall.times[-1] == (20, "N")
        assert uploads.pictures[wall.hall] == await wall.picture("N")
        assert (await log.causes())[0] == ("rule_ended", "L")
        # Without anything that runs it is no error.
        assert (await call(END, device_id=wall.hall))["success"]

    @pytest.mark.usefixtures("uploads")
    async def test_an_open_page_hears_of_it(self, wall: Wall, panel: Panel) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        [hall] = await panel.subscribe()
        assert hall["running"] is None
        await wall.start("L")

        [hall] = await panel.newest()

        assert hall["running"]["ruleId"] == wall.rules["L"].id
        assert hall["dashboard"]["id"] == wall.dashboards["N"]["id"]

    @pytest.mark.usefixtures("wall")
    async def test_a_display_that_is_not_there(self, call: Call) -> None:
        answer = await call(END, device_id="nobody")

        assert answer["error"]["code"] == "display_unknown"

    async def test_only_for_administrators(
        self, wall: Wall, hass_ws_client: Any, hass_read_only_access_token: str
    ) -> None:
        client = await hass_ws_client(wall.hass, hass_read_only_access_token)
        message = {"type": f"opendisplay_studio/{END}", "device_id": wall.hall}
        await client.send_json_auto_id(message)

        assert (await client.receive_json())["error"]["code"] == "unauthorized"


@pytest.mark.usefixtures("uploads")
class TestTheEntities:
    @pytest.mark.parametrize(("who", "ends"), [(PERSON, True), (AUTOMATION, False)])
    async def test_the_same_dashboard_is_chosen(
        self, wall: Wall, controls: Controls, who: str, *, ends: bool
    ) -> None:
        await wall.show_normal(automatic=False)
        await wall.add("L", 10)
        await wall.start("L")
        assert wall.target == "L"

        await controls.act("dashboard", "select_option", who, option="N")
        await wall.home.settle()

        assert wall.target == ("N" if ends else "L")

    @pytest.mark.parametrize("who", [PERSON, AUTOMATION])
    async def test_another_dashboard_is_chosen(
        self, wall: Wall, controls: Controls, who: str
    ) -> None:
        await wall.show_normal(automatic=False)
        wall.dashboards["O"] = await wall.kept.save("O")
        await wall.add("L", 10)
        await wall.start("L")
        assert wall.target == "L"

        await controls.act("dashboard", "select_option", who, option="O")
        await wall.home.settle()

        assert wall.target == "O"


class Story:
    """What happens by chance at one display, and what it should show by then."""

    # All other rules show the dashboard with their name. These two show the normal one,
    # without saying which that is and by its name.
    OTHER_DASHBOARDS: ClassVar = {"D": None, "E": "N"}
    # One rule starts at these times, also if Home Assistant is off then.
    TIMES: ClassVar = [40, 75, 95, 100, 160, 230, 235, 300]

    def __init__(
        self, wall: Wall, sleeping: SleepingDisplays, problems: Problems, seed: int
    ) -> None:
        self.wall = wall
        self.sleeping = sleeping
        self.problems = problems
        self.dice = random.Random(seed)  # noqa: S311
        # How long the rules run that have an end, and when each rule started last.
        self.minutes = {name: self.dice.randint(1, 20) for name in "LKJDET"}
        self.starts: dict[str, float] = {}
        # The same, but not if a rule that was shown only lasts longer since.
        self.begins: dict[str, float] = {}
        # When a person sent X last.
        self.person_at = -1.0
        # Whether X is to stay, and whether only a press may replace it.
        self.is_person_there = False
        self.may_press = False
        self.replaced_too_early: list[tuple[float, str]] = []
        wall.note = self.note_drawing
        self.is_draft = False
        self.is_in_reach = True
        self.is_quiet = self.dice.random() < 0.5

    async def begin(self) -> None:
        # Nothing but the rules may bring the right dashboard back.
        quiet = QUIET if self.is_quiet else None
        await self.wall.show_normal(
            quietHours=quiet,
            longestMinutes=24 * HOUR,
            minimumMinutes=self.dice.choice([None, 4 * HOUR]),
        )
        for name, minutes in self.minutes.items():
            shown = self.OTHER_DASHBOARDS.get(name, name)
            self.wall.hass.states.async_set(button_of(name), "unknown")
            times = [at(minute).strftime("%H:%M") for minute in self.TIMES]
            triggers = [{"trigger": "time", "at": times}] if name == "T" else None
            await self.wall.add(name, minutes, shows=shown, triggers=triggers)
        for name in "GH":
            self.wall.hass.states.async_set(button_of(name), "unknown")
            await self.wall.add(name, is_urgent=self.dice.random() < 0.5)
        self.wall.dashboards["X"] = await self.wall.kept.save("X")

    def expected(self) -> str:
        """Return the dashboard that should be shown, from the list of all starts."""
        rule = self.newest_rule()
        return "N" if rule is None else self.dashboard_of(rule)

    def dashboard_of(self, rule: str) -> str:
        return self.OTHER_DASHBOARDS.get(rule, rule) or "N"

    def newest_rule(self, minute: float | None = None) -> str | None:
        """Return the rule that started last, of those that are not over."""
        minute = round(self.wall.minute if minute is None else minute, 1)
        untimed = [name for name in "GH" if name in self.starts]
        running = sorted(untimed, key=lambda name: self.starts[name])[-1:]
        running += [
            name
            for name, minutes in self.minutes.items()
            if name in self.starts
            and minute < round(self.starts[name] + minutes, 1)
            and not (name == "K" and self.is_draft)
        ]
        return max(running, key=lambda name: self.starts[name], default=None)

    def begin_of(self, dashboard: str) -> float:
        """Return when a rule started last that shows this dashboard and still runs."""
        rule = self.newest_rule()
        if rule is None or self.expected() != dashboard:
            return -1.0
        return self.begins[rule]

    def note_drawing(self, name: str) -> None:
        """
        Check that only a rule that started later replaces what a person sent.

        In quiet hours nothing else may, because all refreshes wait. While X waits for
        the display, only a press goes first. If it was lost, everything may.
        """
        if name == "X":
            self.is_person_there = True
            return
        is_waiting = self.wall.hall in self.sleeping.waiting
        latest = self.wall.studio.sent_pictures.latest(self.wall.hall)
        is_lost = latest is not None and latest.has_failed
        if self.is_quiet and self.is_person_there and not is_lost:
            is_later = self.begin_of(name) > self.person_at
            if not is_later or (is_waiting and not self.may_press):
                self.replaced_too_early.append((self.wall.minute, name))
        self.is_person_there = False

    def may_show(self) -> set[str]:
        """
        Return what the display may show once everything works and all is sent.

        What a person sent since the start of a rule stays until the next refresh.
        """
        expected = self.expected()
        is_newest = self.person_at > self.begin_of(expected)
        return {expected, "X"} if is_newest else {expected}

    async def go_on(self) -> None:
        """Let some time pass, and then let one thing happen."""
        await self.until(self.wall.kept.minute + self.dice.choice([0.5, 1, 3, 7]))
        assert self.wall.target == self.expected()
        steps = [self._start, self._pause, self._person, self._draft, self._restart]
        [step] = self.dice.choices([*steps, self._display], [45, 10, 5, 5, 5, 30])
        await step()
        await self.wall.home.settle()
        assert self.wall.target == self.expected()

    async def until(self, minute: float) -> None:
        """Let the time pass, and look when each fixed time comes."""
        # Else a sum of fractions ends right before the time, and the clock at it.
        minute = round(minute, 1)
        begin = self.wall.kept.minute
        for time_of_t in self.TIMES:
            if begin < time_of_t <= minute:
                # Something else may end before.
                await self.wall.until(round(time_of_t - 0.1, 1))
                self.note_start("T", time_of_t)
                await self.wall.until(time_of_t)
        await self.wall.until(minute)

    def note_start(self, name: str, minute: float, *, is_press: bool = False) -> None:
        """Note a start, also if Home Assistant was off then."""
        last = self.starts.get(name)
        is_shown = self.newest_rule(minute) == name and not (
            name == "K" and self.is_draft
        )
        goes_on = last is not None and is_shown and minute - last < HOUR
        self.starts[name] = minute
        if not goes_on or is_press:
            self.begins[name] = minute

    async def _start(self) -> None:
        name = self.dice.choice("LKJGHDE")
        is_press = self.dice.random() < 0.2
        self.note_start(name, self.wall.minute, is_press=is_press)
        # It goes out later if the display cannot be reached now.
        self.may_press = self.may_press or is_press
        await self.wall.fire(name, is_press=is_press)

    async def _pause(self) -> None:
        if self.dice.random() < 0.5:
            await self.wall.pause(self.dice.randint(1, 20))
        else:
            await self.wall.resume()

    async def _person(self) -> None:
        if self.sleeping.error is None and self.is_in_reach:
            self.person_at = self.wall.minute
            self.may_press = False
            await self.wall.send("X")

    async def _draft(self) -> None:
        self.is_draft = self.dice.random() < 0.5
        await self.wall.draft("K", "draft" if self.is_draft else "ready")

    async def _restart(self) -> None:
        """OpenDisplay loses what waits for the display."""
        if self.sleeping.waiting:
            self.is_person_there = False
        self.sleeping.waiting.clear()
        begin = self.wall.kept.minute
        # It takes a moment until Studio is loaded.
        end = begin + self.dice.choice([0.4, 4.9, 29.9])
        started_at = round(end + 0.1, 1)
        for time_of_t in self.TIMES:
            if begin < time_of_t <= started_at:
                self.note_start("T", time_of_t)
        await be_off(self.wall, self.problems, begin, end)

    async def _display(self) -> None:
        """The display sleeps or wakes up, sending fails or works, or it is away."""
        hall = self.wall.hall
        events = ["fail", "work", "work", "sleep", "wake", "drop", "leave", "return"]
        event = self.dice.choice(events)
        if event == "fail":
            self.sleeping.error = HacsUploadError("BLE timeout")
        elif event == "work":
            self.sleeping.error = None
        elif event == "sleep":
            self.sleeping.asleep.add(hall)
        elif event == "wake":
            self.wake()
        elif event == "drop":
            if hall in self.sleeping.waiting:
                self.sleeping.drop(hall)
        elif not self.sleeping.waiting:
            self.is_in_reach = event == "return"
            self.problems.set_loaded(self.is_in_reach)

    async def show_one_more_for_a_while(self) -> None:
        """
        Let a rule begin and end while everything works.

        Then the right dashboard is there at once, whatever failed or waited before.
        """
        await self.until(self.wall.kept.minute + 0.5)
        # The start of one with the same dashboard would be no new attempt.
        others = [one for one in "LJDE" if self.dashboard_of(one) != self.expected()]
        name = self.dice.choice(others)
        self.note_start(name, self.wall.minute)
        await self.wall.fire(name)
        await self.until(self.wall.kept.minute + self.minutes[name] + 0.5)
        expected = await self.wall.picture(self.expected())
        assert self.sleeping.shown[self.wall.hall] == expected

    def wake(self) -> None:
        if self.wall.hall in self.sleeping.waiting:
            self.sleeping.wake(self.wall.hall)
        self.sleeping.asleep.discard(self.wall.hall)


@pytest.mark.parametrize("seed", range(40))
async def test_nothing_that_is_over_is_sent_and_the_right_one_stays(
    wall: Wall, sleeping: SleepingDisplays, problems: Problems, seed: int
) -> None:
    """Rules start and fail, the display sleeps, and Studio restarts, in any order."""
    story = Story(wall, sleeping, problems, seed)
    await story.begin()
    for _ in range(40):
        await story.go_on()
    # Everything works again, and the last retry and interval pass.
    sleeping.error = None
    problems.set_loaded(True)
    story.wake()
    await wall.resume()
    await story.show_one_more_for_a_while()
    await story.until(wall.kept.minute + 90)

    assert wall.target == story.expected()
    # Only a person sent X.
    assert {name for _, name in wall.not_wanted} <= {"X"}
    assert not story.replaced_too_early
    # Nothing is sent again and again.
    assert max(Counter(minute for minute, _ in wall.times).values()) <= 6
    possible = [await wall.picture(name) for name in story.may_show()]
    assert sleeping.shown[wall.hall] in possible
    # Nothing is left that would be due at some time.
    assert not wall.studio.running_rules._changes
    waiting = wall.kept.waits()
    # An ordinary refresh may wait, as after T started again right when it ended.
    assert waiting is None or waiting[0] in {"quiet_hours", "minimum_interval"}
