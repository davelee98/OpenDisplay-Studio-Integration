"""A rule moves the list of a display to the next or the previous dashboard."""

from __future__ import annotations

import asyncio
import random
from datetime import timedelta
from typing import TYPE_CHECKING, Any, ClassVar, override

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.rule_checks import RuleChecks
from custom_components.opendisplay_studio.schedule_store import SCHEDULES_KEY

from . import test_display_commands as commands
from . import test_list_turns as lists
from .test_armed_rules import at_time, go_to
from .test_list_turns import LongUploads, Turns, be_in_state
from .test_paced_sends import at
from .test_running_rules import QUIET, be_off, button_of
from .test_send_dashboard import HacsUploadError, entry_of
from .test_unchanged_pictures import HacsLatestWins, HacsUploads

if TYPE_CHECKING:
    from collections.abc import Sequence

    from custom_components.opendisplay_studio.send_history import Cause, LoggedSend

    from .test_delivery_status import SleepingDisplays
    from .test_display_commands import Panel
    from .test_list_turns import SlowUploads
    from .test_paced_sends import Call
    from .test_send_log import Log
    from .test_update_problems import Problems

home = lists.home
call = lists.call
kept = lists.kept
panel = commands.panel
controls = lists.controls
wall = lists.wall
studio_entry = lists.studio_entry
problems = lists.problems
turns = lists.turns
slow = lists.slow
sleeping = lists.sleeping
log = lists.log

SET = "set_display_rule"
SECOND = 1 / 60
DOOR = "binary_sensor.door"
ALL_DAY = {"longestMinutes": 1440}


async def add(turns: Turns, move: str = "next", **fields: Any) -> None:
    """Add a rule with its name that moves the list. A press or an event starts it."""
    turns.hass.states.async_set(button_of(move), "unknown")
    await turns.wall.add(move, shows=None, move=move, **fields)


async def press(turns: Turns, move: str = "next") -> None:
    await turns.wall.fire(move, is_press=True)


async def fire(turns: Turns, move: str = "next") -> None:
    """Let something fire that nobody can tell from an automation."""
    await turns.wall.fire(move)


async def wait(turns: Turns, seconds: float) -> None:
    """Let some seconds pass, and all timers with them."""
    await turns.wall.kept.until(turns.minute + seconds * SECOND)


def place(turns: Turns) -> str:
    name: str = turns.place()["name"]
    return name


async def problem(turns: Turns) -> str | None:
    """Return what the panel would be told about the last rule."""
    checks = RuleChecks(turns.hass, lambda: None)
    checks.look_again()
    await turns.home.settle()
    found: str | None = checks.describe(turns.hall)[-1].get("problem")
    return found


class TestAPress:
    async def test_the_next_one_is_there_at_once_and_has_its_full_time(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        """Inside the shortest interval and in quiet hours."""
        await turns.show(("A", 30), ("B", 20), quietHours=QUIET, minimumMinutes=15)
        await add(turns)
        await turns.until(4)
        await press(turns)
        assert await turns.shows(slow, "B")
        assert turns.place() == {"name": "B", "since": 4.5, "hasArrived": True}
        await turns.until(26)

        assert turns.times == [(0.1, "A"), (4, "B"), (24.5, "A")]
        assert await log.causes() == [
            ("turn", None),
            ("next", "next"),
            ("chosen", None),
        ]

    async def test_back_and_over_both_ends(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        await turns.show(("A", 30), ("B", 30), ("C", 30))
        await add(turns)
        await add(turns, "previous")
        shown = []
        for move in ("previous", "previous", "next", "next", "next"):
            await turns.until(turns.minute + 1)
            await press(turns, move)
            assert await turns.shows(slow, place(turns))
            shown.append(place(turns))

        assert shown == ["C", "B", "C", "A", "B"]
        assert (await log.causes())[-2] == ("previous", "previous")
        assert len(slow.displays) == 6

    @pytest.mark.usefixtures("slow")
    async def test_a_dashboard_that_is_in_the_list_twice(self, turns: Turns) -> None:
        """It goes on from the place, and not from the dashboard."""
        await turns.show(("A", 30), ("B", 30), ("A", 30), ("C", 30))
        await add(turns)
        ids = [one["id"] for one in turns.stored]
        found = []
        for _ in range(5):
            await turns.until(turns.minute + 1)
            await press(turns)
            stored = turns.studio.running_rules.places.stored(turns.hall)
            assert stored is not None
            found.append(ids.index(stored["entryId"]))

        assert found == [1, 2, 3, 0, 1]

    async def test_the_same_dashboard_follows_itself(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """Somebody who presses wants to see another one."""
        await turns.show(("A", 30), ("A", 30), ("B", 30))
        await add(turns)
        await turns.until(1)
        await press(turns)

        assert await turns.shows(slow, "B")

    async def test_what_cannot_be_shown_is_passed_over(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 30), ("B", 30), ("C", 30), ("D", 30))
        await add(turns)
        await add(turns, "previous")
        await turns.wall.draft("B")
        await turns.studio.dashboards.async_delete(turns.wall.dashboards["D"]["id"])
        for move in ("next", "previous", "previous", "next"):
            await turns.until(turns.minute + 1)
            await press(turns, move)
        assert [name for _, name in turns.times] == list("ACACA")
        await turns.wall.draft("C")
        count = len(slow.displays)
        await turns.until(10)
        drawn = len(turns.times)
        await press(turns)
        await wait(turns, 5)
        await press(turns, "previous")
        await turns.until(12)

        # Nothing else can be shown, so it stays, and nothing is drawn.
        assert (place(turns), len(turns.times)) == ("A", drawn)
        assert len(slow.displays) == count
        assert await turns.shows(slow, "A")

    @pytest.mark.usefixtures("slow")
    async def test_nothing_can_be_shown(self, turns: Turns) -> None:
        """A press must not take away what a rule shows."""
        await turns.show(("A", 30), ("B", 30))
        await add(turns)
        await turns.wall.add("L", 60)
        await turns.until(2)
        await turns.wall.start("L")
        for name in "AB":
            await turns.wall.draft(name)
        await press(turns)
        await turns.until(5)

        assert turns.wall.target == "L"
        assert turns.times[-1] == (2, "L")

    @pytest.mark.parametrize("name", ["L", "G"])
    async def test_a_rule_that_runs_is_over(
        self, turns: Turns, slow: SlowUploads, log: Log, name: str
    ) -> None:
        await turns.show(("A", 60), ("B", 60), quietHours=QUIET)
        await add(turns)
        await turns.wall.add("G", is_urgent=True)
        await turns.wall.add("L", 30)
        await turns.until(2)
        await turns.wall.start("G")
        if name == "L":
            await turns.wall.start("L")
        await turns.until(5)
        await press(turns)

        assert await turns.shows(slow, "B")
        assert turns.studio.running_rules.describe(turns.hall) is None
        assert turns.times[-1] == (5, "B")
        assert (await log.causes())[0] == ("next", "next")
        await turns.until(50)
        # Neither comes back.
        assert turns.times[-1] == (5, "B")

    async def test_a_rule_is_over_although_only_one_can_be_shown(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 60), ("B", 60))
        await add(turns)
        await turns.wall.draft("B")
        await turns.wall.add("L", 30)
        await turns.until(2)
        await turns.wall.start("L")
        await turns.until(5)
        await press(turns)

        assert await turns.shows(slow, "A")
        assert turns.times[-1] == (5, "A")

    @pytest.mark.parametrize("move", ["next", "previous"])
    @pytest.mark.parametrize("why", ["draft", "deleted", "equal"])
    async def test_nowhere_to_go_while_something_else_is_shown(
        self, turns: Turns, slow: SlowUploads, why: str, move: str
    ) -> None:
        """The picture of a person stays, and so does what an automation asked for."""
        await turns.show(("A", 900), ("A" if why == "equal" else "B", 900))
        for name in "XY":
            turns.wall.dashboards[name] = await turns.wall.kept.save(name)
        await add(turns, move)
        await turns.until(2)
        if why == "draft":
            await turns.wall.draft("B")
        if why == "deleted":
            await turns.studio.dashboards.async_delete(turns.wall.dashboards["B"]["id"])
        await turns.until(20)
        await turns.wall.send("X")
        await turns.wall.send("Y", "automation")
        waiting = turns.studio.pending_sends.get(turns.hall)
        assert waiting is not None
        count = len(slow.displays)
        await press(turns, move)
        await wait(turns, 5)

        assert place(turns) == "A"
        assert len(slow.displays) == count
        assert await turns.shows(slow, "X")
        assert turns.studio.pending_sends.get(turns.hall) is waiting
        await turns.until(40)
        assert await turns.shows(slow, "Y")

    async def test_nowhere_to_go_and_a_person_sent_something_after_a_rule(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """The rule is over, but what the person sent is newer."""
        await turns.show(("A", 900), ("B", 900))
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await add(turns)
        await turns.wall.draft("B")
        await turns.wall.add("L", 30)
        await turns.until(2)
        await turns.wall.start("L")
        await turns.until(4)
        await turns.wall.send("X")
        await turns.until(6)
        count = len(slow.displays)
        await press(turns)
        await turns.until(8)

        assert turns.wall.target == "A"
        assert len(slow.displays) == count
        assert await turns.shows(slow, "X")

    @pytest.mark.parametrize("has_news", [False, True])
    async def test_the_dashboard_of_the_rule_is_the_next_one(
        self, turns: Turns, slow: SlowUploads, *, has_news: bool
    ) -> None:
        """It has its time from now, and is only sent if its data are new."""
        await turns.show(("A", 60), ("B", 20), minimumMinutes=10)
        await add(turns)
        await turns.wall.add("R", 30, shows="B")
        await turns.until(2)
        await turns.wall.start("R")
        await turns.until(5)
        if has_news:
            turns.wall.kept.measure(21)
        await press(turns)
        assert await turns.shows(slow, "B")
        since = 5.5 if has_news else 5
        assert turns.place() == {"name": "B", "since": since, "hasArrived": True}
        assert len(slow.displays) == (3 if has_news else 2)
        await turns.until(27)

        assert turns.times[-1] == (since + 20, "A")

    @pytest.mark.parametrize("is_running", [True, False])
    async def test_in_a_pause_nothing_moves(
        self, turns: Turns, slow: SlowUploads, *, is_running: bool
    ) -> None:
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        await add(turns)
        await turns.wall.add("L", 40)
        await turns.until(2)
        if is_running:
            await turns.wall.start("L")
        await turns.wall.pause(20)
        for minute in (4, 5, 6, 7, 8):
            await turns.until(minute)
            await press(turns)
            await fire(turns)
        assert turns.wall.target == ("L" if is_running else "A")
        await turns.until(40)

        assert place(turns) == "A"
        assert {name for _, name in turns.times} == (
            {"A", "L"} if is_running else {"A"}
        )
        await turns.until(55)
        assert await turns.shows(slow, "A")

    async def test_a_pause_begins_before_it_is_there(
        self, turns: Turns, sleeping: SleepingDisplays
    ) -> None:
        """The press came before, so the list has moved."""
        await turns.show(("A", 60), ("B", 60))
        await add(turns)
        await turns.until(2)
        sleeping.error = HacsUploadError("BLE timeout")
        await press(turns)
        await turns.wall.pause(20)
        sleeping.error = None
        await turns.until(21)
        assert len(turns.times) == 2
        await turns.until(24)

        assert await turns.shows(sleeping, "B")

    async def test_a_person_sent_the_next_one_before(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """It is drawn at once, so its time begins then and not after the interval."""
        await turns.show(("A", 60), ("B", 20), minimumMinutes=10)
        await add(turns)
        await turns.until(20)
        await turns.wall.send("B")
        await turns.until(22)
        await press(turns)

        assert await turns.shows(slow, "B")
        assert turns.place() == {"name": "B", "since": 22, "hasArrived": True}
        await turns.until(43)
        assert turns.times == [(0.1, "A"), (20, "B"), (22, "B"), (42, "A")]

    async def test_a_person_sent_something_else(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 60), ("B", 60))
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await add(turns)
        await turns.until(2)
        await turns.wall.send("X")
        await turns.until(3)
        await press(turns)

        assert await turns.shows(slow, "B")

    @pytest.mark.parametrize("quiet", [None, QUIET])
    @pytest.mark.parametrize("is_running", [True, False])
    async def test_a_person_sends_something_before_it_arrives(
        self,
        turns: Turns,
        sleeping: SleepingDisplays,
        log: Log,
        quiet: Any,
        *,
        is_running: bool,
    ) -> None:
        """That is newer and stays for the interval. Then the entry has its turn."""
        await turns.show(("A", 60), ("B", 40), quietHours=quiet)
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await add(turns)
        await turns.wall.add("L", 60)
        await turns.until(2)
        if is_running:
            await turns.wall.start("L")
        await turns.until(12)
        sleeping.asleep.add(turns.hall)
        await press(turns)
        await turns.until(13)
        await turns.wall.send("X")
        await turns.until(14)
        sleeping.wake(turns.hall)
        await turns.home.settle()
        assert await turns.shows(sleeping, "X")
        await turns.until(80)

        assert turns.times[-2:] == [(24, "B"), (64, "A")]
        assert (await log.causes())[1] == ("next", "next")
        assert await turns.shows(sleeping, "A")

    async def test_the_request_of_an_automation_is_older(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 60), ("B", 60))
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await add(turns)
        await turns.until(2)
        await turns.wall.send("X", "automation")
        assert turns.studio.pending_sends.get(turns.hall) is not None
        await press(turns)
        await turns.until(30)

        assert "X" not in {name for _, name in turns.times}
        assert await turns.shows(slow, "B")

    async def test_the_display_sleeps(
        self, turns: Turns, sleeping: SleepingDisplays
    ) -> None:
        await turns.show(("A", 60), ("B", 60), ("C", 60), ("D", 60))
        await add(turns)
        await turns.until(2)
        sleeping.asleep.add(turns.hall)
        for _ in range(3):
            await press(turns)
            await wait(turns, 2)
        await turns.until(7)
        sleeping.wake(turns.hall)
        await turns.home.settle()

        assert await turns.shows(sleeping, "D")
        assert turns.place() == {"name": "D", "since": 7, "hasArrived": True}
        await turns.until(60)
        assert await turns.shows(sleeping, "D")

    async def test_each_is_another_attempt_after_a_failure(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        await add(turns)
        await turns.until(2)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await press(turns)
        await wait(turns, 5)
        slow.errors.clear()
        await press(turns)

        assert await turns.shows(slow, "C")
        assert [name for _, name in turns.times] == ["A", "B", "C"]

    async def test_it_did_not_arrive_before_its_time_was_over(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        """The one after it is an ordinary turn, and nobody waits for that."""
        await turns.show(("A", 60), ("B", 12), ("C", 60))
        turns.wall.dashboards["X"] = await turns.wall.kept.save("X")
        await add(turns)
        await turns.until(2)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await press(turns)
        await turns.until(9)
        slow.errors.clear()
        await turns.wall.send("X")
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await turns.until(19)
        assert turns.times[-1][1] == "X"
        await turns.until(33)
        slow.errors.clear()
        await turns.until(60)

        assert await turns.shows(slow, "C")
        assert (await log.causes())[0][0] in {"turn", "retry"}

    @pytest.mark.usefixtures("slow")
    async def test_nobody_is_ever_refused(self, turns: Turns) -> None:
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        await add(turns)
        for minute in range(2, 32):
            await turns.until(minute)
            await press(turns)

        assert len(turns.times) == 31
        assert "".join(name for _, name in turns.times) == "ABC" * 10 + "A"
        assert await problem(turns) is None


class TestFastPresses:
    async def test_three_during_an_upload(self, turns: Turns) -> None:
        """Each replaces the upload of the one before, and only the last arrives."""
        uploads = HacsLatestWins(turns.hass)
        await turns.show(*((name, 60) for name in "ABCD"))
        await add(turns)
        beginning = turns.hass.async_create_task(turns.until(1))
        await uploads.next_start()
        uploads.finish_one(0)
        await beginning
        await turns.until(20)
        # New content of A is on its way.
        turns.wall.kept.measure(30)
        now = turns.hass.async_create_task(turns.until(21))
        await uploads.next_start()
        for _ in range(3):
            await wait_without_an_end(turns, 1.5)
            pressed_at = dt_util.utcnow().isoformat()
            turns.hass.states.async_set(button_of("next"), pressed_at)
            for _ in range(200):
                await asyncio.sleep(0)
        assert place(turns) == "D"
        uploads.finish(turns.hall)
        await now
        await turns.home.settle()
        await turns.until(22)

        # No more than one upload for each.
        assert len(uploads.started) <= 5
        shown = turns.studio.sent_pictures.latest(turns.hall)
        assert shown is not None
        assert shown.dashboard_id == turns.wall.dashboards["D"]["id"]
        assert shown.status == "delivered"
        assert turns.place()["hasArrived"]
        assert not turns.studio.running_rules._changes

    async def test_back_to_the_one_that_is_there(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """Before anything is drawn for the other one."""
        await turns.show(("A", 60), ("B", 60))
        await add(turns)
        await turns.until(2)
        held = turns.home.held["B"] = asyncio.Event()
        now = dt_util.utcnow().isoformat()
        turns.hass.states.async_set(button_of("next"), now)
        for _ in range(20):
            await asyncio.sleep(0)
        assert turns.times[-1] == (2, "B")
        await wait_without_an_end(turns, 2)
        now = dt_util.utcnow().isoformat()
        turns.hass.states.async_set(button_of("next"), now)
        held.set()
        await turns.home.settle()
        await turns.until(5)

        assert place(turns) == "A"
        assert turns.place()["hasArrived"]
        assert len(slow.displays) == 1

    @pytest.mark.usefixtures("slow")
    async def test_at_most_once_a_second(self, turns: Turns) -> None:
        await turns.show(*((name, 60) for name in "ABCDE"))
        await add(turns)
        await turns.until(2)
        # Seconds 0 to 2.4.
        for _ in range(13):
            await press(turns)
            await wait(turns, 0.2)

        assert place(turns) == "D"

    @pytest.mark.usefixtures("slow")
    async def test_two_rules_do_not_get_in_the_way_of_each_other(
        self, turns: Turns
    ) -> None:
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        await add(turns)
        await add(turns, "previous")
        await turns.until(2)
        await press(turns)
        await press(turns, "previous")
        await turns.home.settle()

        assert place(turns) == "A"


async def wait_without_an_end(turns: Turns, seconds: float) -> None:
    turns.home.clock.tick(timedelta(seconds=seconds))
    for _ in range(20):
        await asyncio.sleep(0)


HUE = ("initial_press", "repeat", "short_release", "long_press", "long_release")
SHELLY = (
    *("btn_down", "btn_up", "single_push", "double_push", "triple_push"),
    "long_push",
)
# What the integrations of other makers tell of one press, the seconds after each, and
# what they can tell at all.
PRESSES: dict[str, tuple[tuple[str, ...], list[list[tuple[str, float]]]]] = {
    "Hue": (
        HUE,
        [
            [("initial_press", 0.3), ("short_release", 0)],
            [
                *[("initial_press", 0.8), ("repeat", 0.8), ("repeat", 0.8)],
                *[("long_press", 0.8), ("long_release", 0)],
            ],
        ],
    ),
    "Shelly": (
        SHELLY,
        [
            [("btn_down", 0.9), ("btn_up", 0.6), ("single_push", 0)],
            [("btn_down", 1.2), ("long_push", 2), ("btn_up", 0)],
            [
                *[("btn_down", 0.2), ("btn_up", 0.2), ("btn_down", 0.9)],
                *[("btn_up", 0.5), ("double_push", 0)],
            ],
        ],
    ),
    "Matter": (
        ("initial_press", "short_release", "long_press", "long_release"),
        [
            [("initial_press", 1.5), ("short_release", 0)],
            [("initial_press", 1.2), ("long_press", 2), ("long_release", 0)],
        ],
    ),
    "Matter without a release": (("initial_press",), [[("initial_press", 0)]]),
    "Matter with several presses": (
        ("multi_press_1", "multi_press_2", "long_press", "long_release"),
        [
            [("multi_press_1", 0)],
            [("long_press", 3), ("long_release", 0)],
            [("multi_press_2", 0)],
        ],
    ),
    "Lutron": (("press", "release"), [[("press", 1.5), ("release", 0)]]),
    "Home Assistant": (
        (),
        [
            [("press_start", 1.2), ("long_press_start", 1.5), ("long_press_end", 0)],
            [
                *[("press_start", 0.3), ("press_end", 0.3), ("press_start", 0.2)],
                *[("multi_press_ongoing", 0.9), ("press_end", 0.6)],
                ("multi_press_end", 0),
            ],
        ],
    ),
    # Such a button tells of no begin.
    "HomematicIP": (
        ("short_release", "long_press", "long_release"),
        [
            [("short_release", 0)],
            [("long_press", 3), ("long_release", 0)],
            # The end of the long one got lost, or the rule leaves it out.
            [("long_press", 0)],
        ],
    ),
    "with an end of long ones only": (
        ("press", "long_press", "long_release"),
        [[("press", 0)], [("long_press", 3), ("long_release", 0)]],
    ),
    # Whatever such a button tells is a press of its own.
    "BTHome": (
        ("press", "double_press", "long_press"),
        [[("press", 0)], [("long_press", 0)], [("double_press", 0)]],
    ),
}


class TestOnePress:
    """OpenDisplay tells of a press and of its end, and of a finger that moves."""

    BUTTON = "event.hall_button"

    @pytest.fixture(autouse=True)
    async def _list(self, turns: Turns) -> None:
        # Uploads take no time here, because the seconds between the events count.
        uploads = HacsUploads(turns.hass)
        assert await async_setup_component(turns.hass, "event", {})
        turns.hass.states.async_set(self.BUTTON, "unknown", {"event_type": None})
        await turns.show(*((name, 60) for name in "ABCDEFG"))
        await turns.until(2)
        assert len(uploads.displays) == 1

    async def happen(
        self, turns: Turns, kind: str, seconds: float = 0, kinds: Sequence[str] = ()
    ) -> None:
        """Let the button tell of one of the `kinds` that it knows."""
        now = dt_util.utcnow().isoformat(timespec="milliseconds")
        values = {"event_type": kind, "event_types": list(kinds)}
        turns.hass.states.async_set(self.BUTTON, now, values)
        await turns.home.settle()
        await wait(turns, seconds)

    def state(self) -> dict[str, Any]:
        return {"trigger": "state", "entity_id": [self.BUTTON]}

    def received(self, *kinds: str) -> dict[str, Any]:
        return {
            "trigger": "event.received",
            "target": {"entity_id": self.BUTTON},
            "options": {"event_type": list(kinds)},
        }

    @pytest.mark.parametrize("seconds", [0.2, 3])
    @pytest.mark.parametrize(
        "types", [("press_start", "press_end"), ("button_down", "button_up")]
    )
    async def test_a_short_and_a_long_one(
        self, turns: Turns, types: tuple[str, str], seconds: float
    ) -> None:
        """A trigger for any state fires at its begin and at its end."""
        await add(turns, triggers=[self.state()])
        for name in "BCD":
            await self.happen(turns, types[0], seconds)
            await self.happen(turns, types[1], 5)
            assert place(turns) == name

    @pytest.mark.parametrize("also", ["press_start", "press_end"])
    async def test_two_triggers_for_it(self, turns: Turns, also: str) -> None:
        await add(turns, triggers=[self.state(), self.received(also)])
        for name in "BCD":
            await self.happen(turns, "press_start", 3)
            await self.happen(turns, "press_end", 5)
            assert place(turns) == name

    @pytest.mark.parametrize("told", PRESSES)
    async def test_one_of_another_maker(self, turns: Turns, told: str) -> None:
        """Each tells in its own words how a press begins, goes on and ends."""
        kinds, presses = PRESSES[told]
        await add(turns, triggers=[self.state()])
        for count, press_told in enumerate(presses * 2, start=1):
            for kind, seconds in press_told:
                await self.happen(turns, kind, seconds, kinds)
            await wait(turns, 4)
            assert place(turns) == "ABCDEFG"[count % 7], press_told

    @pytest.mark.parametrize("kind", ["state", "event.received"])
    async def test_the_begin_is_not_told(self, turns: Turns, kind: str) -> None:
        """
        OpenDisplay tells only the end if another button was pressed before.

        That is a press like any other, also for a rule that heard a begin earlier.
        """
        other = "event.hall_other_button"
        turns.hass.states.async_set(other, "unknown", {"event_type": None})
        received = self.received("button_down", "button_up")
        await add(turns, triggers=[self.state() if kind == "state" else received])
        await add(
            turns, "previous", triggers=[{"trigger": "state", "entity_id": other}]
        )
        await self.happen(turns, "button_down", 0.3)
        await self.happen(turns, "button_up", 5)
        assert place(turns) == "B"
        now = dt_util.utcnow().isoformat(timespec="milliseconds")
        turns.hass.states.async_set(other, now, {"event_type": "button_up"})
        await turns.home.settle()
        assert place(turns) == "A"
        for name in "BCD":
            await self.happen(turns, "button_up", 1.1)
            assert place(turns) == name

    async def test_the_end_of_a_press_got_lost(self, turns: Turns) -> None:
        """The next one is a new one, whatever is told of it."""
        await add(turns, triggers=[self.state()])
        await self.happen(turns, "button_down", 2)
        await self.happen(turns, "button_down", 60)
        assert place(turns) == "C"
        await self.happen(turns, "button_up", 5)
        assert place(turns) == "D"

    async def test_a_finger_that_stays_and_moves(self, turns: Turns) -> None:
        await add(turns, triggers=[self.state()])
        for name in "BC":
            await self.happen(turns, "touch_down", 0.3)
            for _ in range(10):
                await self.happen(turns, "touch_move", 0.5)
            await self.happen(turns, "touch_up", 2)
            assert place(turns) == name

    @pytest.mark.parametrize(
        ("kind", "kinds"),
        [("touch_move", ("touch_down", "touch_move", "touch_up")), ("repeat", HUE)],
    )
    async def test_only_how_it_goes_on_is_told(
        self, turns: Turns, kind: str, kinds: tuple[str, ...]
    ) -> None:
        """The begin got lost, or the trigger leaves it out."""
        await add(turns, triggers=[self.received(kind)])
        for name in "BCD":
            for _ in range(4):
                await self.happen(turns, kind, 1.5, kinds)
            assert place(turns) == name
            await wait(turns, 15)

    @pytest.mark.parametrize("kinds", [("press", "long_press"), HUE])
    async def test_only_long_ones_are_told(
        self, turns: Turns, kinds: tuple[str, ...]
    ) -> None:
        """Each is told once, so the next one is another press."""
        await add(turns, triggers=[self.received("long_press")])
        for name in "BCD":
            await self.happen(turns, "long_press", 3, kinds)
            assert place(turns) == name

    async def test_somebody_chose_the_end(self, turns: Turns) -> None:
        await add(turns, triggers=[self.received("press_end")])
        for name in "BCD":
            await self.happen(turns, "press_start", 0.5)
            await self.happen(turns, "press_end", 3)
            assert place(turns) == name

    @pytest.mark.parametrize("kind", ["state", "event.received"])
    async def test_a_display_that_comes_back(self, turns: Turns, kind: str) -> None:
        trigger = self.state() if kind == "state" else self.received("press_start")
        await add(turns, triggers=[trigger])
        await self.happen(turns, "press_start", 5)
        assert place(turns) == "B"
        last = turns.hass.states.get(self.BUTTON)
        assert last is not None
        for _ in range(3):
            for state in ("unavailable", last.state):
                turns.hass.states.async_set(self.BUTTON, state, last.attributes)
                await turns.home.settle()
                await wait(turns, 5)
        await be_in_state(
            turns, entry_of(turns.hass, turns.hall), ConfigEntryState.SETUP_RETRY
        )
        await be_in_state(
            turns, entry_of(turns.hass, turns.hall), ConfigEntryState.LOADED
        )
        await turns.until(20)

        assert place(turns) == "B"
        assert turns.times[-1][1] == "B"

    async def test_after_a_rule_was_changed_the_end_still_belongs_to_it(
        self, turns: Turns
    ) -> None:
        """The triggers are the same, so nothing begins anew."""
        await add(turns, triggers=[self.state()])
        await self.happen(turns, "press_start", 2)
        await turns.wall.change("next", is_urgent=True)
        await self.happen(turns, "press_end", 2)

        assert place(turns) == "B"


class TestOtherTriggers:
    async def test_it_waits_for_the_shortest_interval(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        """And not for the end of the quiet hours."""
        await turns.show(("A", 60), ("B", 25), quietHours=QUIET, minimumMinutes=20)
        await add(turns, triggers=at_time(5))
        await turns.until(19)
        assert await turns.shows(slow, "A")
        assert place(turns) == "B"
        await turns.until(50)

        assert turns.times == [(0.1, "A"), (20.6, "B"), (46.1, "A")]
        assert (await log.causes())[1] == ("next", "next")

    async def test_in_a_hurry_it_does_not(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        await turns.show(("A", 60), ("B", 25), quietHours=QUIET, minimumMinutes=20)
        await add(turns, triggers=at_time(5), is_urgent=True)
        await turns.until(6)

        assert turns.times == [(0.1, "A"), (5, "B")]
        assert await turns.shows(slow, "B")

    async def test_what_a_rule_shows_goes_at_once(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """Nothing may keep what is over."""
        await turns.show(("A", 60), ("B", 60), minimumMinutes=20)
        await turns.wall.add("L", 30)
        await add(turns, triggers=at_time(12))
        await turns.until(10)
        await turns.wall.start("L")
        await turns.until(13)

        assert turns.times[1:] == [(10, "L"), (12, "B")]
        assert await turns.shows(slow, "B")

    async def test_the_time_of_a_short_one_begins_after_the_interval(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """Else it would be over before it may go out."""
        await turns.show(("A", 60), ("B", 10), ("C", 60), minimumMinutes=10)
        await add(turns)
        await turns.until(9)
        await turns.wall.send("A")
        turns.wall.kept.measure(40)
        await turns.wall.send("A")
        await fire(turns)
        await turns.until(21)

        assert turns.times[-1][1] == "B"
        assert await turns.shows(slow, "B")

    @pytest.mark.usefixtures("slow")
    @pytest.mark.parametrize("state", ["unavailable", "unknown", None])
    async def test_a_sensor_that_comes_back(
        self, turns: Turns, state: str | None
    ) -> None:
        turns.hass.states.async_set(DOOR, "off")
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        triggers = [
            {"trigger": "state", "entity_id": [DOOR], "to": ["on"]},
            {"trigger": "state", "entity_id": [DOOR]},
        ]
        await add(turns, triggers=triggers)
        await turns.until(2)
        for now in (state, "on", state, "on"):
            if now is None:
                turns.hass.states.async_remove(DOOR)
            else:
                turns.hass.states.async_set(DOOR, now)
            await turns.home.settle()
            await wait(turns, 5)
        assert place(turns) == "A"

        turns.hass.states.async_set(DOOR, "off")
        await turns.home.settle()
        assert place(turns) == "B"

    @pytest.mark.usefixtures("slow")
    @pytest.mark.parametrize("kind", ["state", "scene.activated"])
    async def test_a_scene(self, turns: Turns, kind: str) -> None:
        """Its state is unknown until somebody activates it for the first time."""
        scene = "scene.movie"
        assert await async_setup_component(turns.hass, "scene", {})
        turns.hass.states.async_set(scene, "unknown")
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        trigger: dict[str, Any] = {"trigger": "state", "entity_id": [scene]}
        if kind != "state":
            trigger = {"trigger": kind, "target": {"entity_id": scene}}
        await add(turns, triggers=[trigger])
        await turns.until(2)
        for name in "BC":
            now = dt_util.utcnow().isoformat()
            turns.hass.states.async_set(scene, now)
            await turns.home.settle()
            assert place(turns) == name
            await wait(turns, 5)
        for state in ("unavailable", now):
            turns.hass.states.async_set(scene, state)
            await turns.home.settle()
            await wait(turns, 5)
        assert place(turns) == "C"

    @pytest.mark.usefixtures("slow")
    @pytest.mark.parametrize("attribute", [None, "temperature"])
    async def test_only_an_attribute_changes(
        self, turns: Turns, attribute: str | None
    ) -> None:
        """It moves the list only if the user chose the attribute."""
        room = "climate.room"
        turns.hass.states.async_set(room, "heat", {"temperature": 20})
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        named = {"attribute": attribute} if attribute else {}
        trigger = {"trigger": "state", "entity_id": [room], **named}
        await add(turns, triggers=[trigger])
        await turns.until(2)
        turns.hass.states.async_set(room, "heat", {"temperature": 21})
        await turns.home.settle()
        assert place(turns) == ("B" if attribute else "A")
        await wait(turns, 5)

        turns.hass.states.async_set(room, "off", {"temperature": 22})
        await turns.home.settle()
        assert place(turns) == ("C" if attribute else "B")

    @pytest.mark.usefixtures("slow")
    async def test_a_template_without_an_entity(self, turns: Turns) -> None:
        """It tells of no state, and that is nothing that came back."""
        await turns.show(("A", 60), ("B", 60))
        value = "{{ now().minute >= 3 }}"
        await add(turns, triggers=[{"trigger": "template", "value_template": value}])
        await turns.until(4)

        assert place(turns) == "B"

    async def test_too_often_only_takes_the_hurry_away(
        self, turns: Turns, slow: SlowUploads, caplog: pytest.LogCaptureFixture
    ) -> None:
        """The press of a remote may look like this, and nobody may be refused."""
        await turns.show(("A", 60), ("B", 60), ("C", 60), minimumMinutes=30, **ALL_DAY)
        await add(turns, is_urgent=True)
        for minute in range(2, 22):
            await turns.until(minute)
            await fire(turns)

        # Twelve at once. Of the other eight only the place is noted.
        assert [minute for minute, _ in turns.times] == [0.1, *range(2, 14)]
        assert place(turns) == "ABC"[20 % 3]
        assert await problem(turns) is None
        assert "ignores it" not in caplog.text
        await turns.until(45)
        assert turns.times[-1] == (43.5, "C")
        assert await turns.shows(slow, "C")
        await turns.until(65)
        await fire(turns)
        assert turns.times[-1] == (65, "A")

    @pytest.mark.usefixtures("slow")
    async def test_a_press_is_at_once_although_others_were_too_often(
        self, turns: Turns
    ) -> None:
        await turns.show(("A", 60), ("B", 60), minimumMinutes=30, **ALL_DAY)
        await add(turns, is_urgent=True)
        for minute in range(2, 16):
            await turns.until(minute)
            await fire(turns)
        assert turns.times[-1][0] == 13
        await turns.until(18)
        await press(turns)

        assert turns.times[-1] == (18, place(turns))

    @pytest.mark.usefixtures("slow")
    async def test_what_was_ignored_before_a_step_is_over_too(
        self, turns: Turns
    ) -> None:
        await turns.show(("A", 900), ("B", 900), minimumMinutes=30, **ALL_DAY)
        await add(turns)
        await turns.wall.add("N", shows=None, is_urgent=True)
        await turns.wall.add("G", is_urgent=True)
        for minute in range(2, 27):
            await turns.until(minute)
            await turns.wall.fire("GN"[minute % 2])
        await turns.until(29)
        await press(turns)
        await turns.until(180)

        assert turns.times[-1] == (29, "B")
        assert turns.wall.target == "B"

    async def test_a_display_that_fails_is_not_tried_more_often(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """Nobody waits for these steps, other than for those of a button."""
        await turns.show(("A", 900), ("B", 900), minimumMinutes=1, **ALL_DAY)
        await add(turns)
        await turns.until(3)
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        for minute in range(4, 64, 2):
            await turns.until(minute)
            await fire(turns)
        count = len(slow.displays)
        await turns.until(63)
        await press(turns)

        assert count < 10
        assert len(slow.displays) == count + 1

    @pytest.mark.usefixtures("slow")
    async def test_one_that_waits_is_never_too_often(self, turns: Turns) -> None:
        await turns.show(("A", 60), ("B", 60), minimumMinutes=1, **ALL_DAY)
        await add(turns)
        for minute in range(2, 50, 2):
            await turns.until(minute)
            await fire(turns)
        await turns.until(49)

        assert len(turns.times) == 25

    @pytest.mark.usefixtures("slow")
    async def test_a_rule_that_was_ignored_moves_the_list_now(
        self, turns: Turns
    ) -> None:
        """It is not ignored any more, and the panel does not say so."""
        await turns.show(("A", 60), ("B", 60), minimumMinutes=30, **ALL_DAY)
        turns.hass.states.async_set(button_of("G"), "unknown")
        await turns.wall.add("N", shows=None, is_urgent=True)
        await turns.wall.add("G", is_urgent=True)
        for minute in range(2, 28):
            await turns.until(minute)
            await turns.wall.fire("GN"[minute % 2])
        assert await problem(turns) == "too_often"
        await turns.wall.change("G", dashboard_id=None, move="next")
        assert await problem(turns) is None
        await turns.until(29)
        before = place(turns)
        await turns.wall.fire("G")

        assert place(turns) != before


class TestARestart:
    async def restart(self, turns: Turns, problems: Problems, end: float) -> None:
        begin = turns.wall.kept.minute = round(turns.minute, 1)
        await be_off(turns.wall, problems, begin, end)

    @pytest.mark.parametrize("has_arrived", [True, False])
    async def test_after_a_press(
        self,
        turns: Turns,
        slow: SlowUploads,
        problems: Problems,
        *,
        has_arrived: bool,
    ) -> None:
        await turns.show(("A", 60), ("B", 60), ("C", 60), quietHours=QUIET)
        await add(turns)
        await turns.until(12)
        if not has_arrived:
            slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await press(turns)
        slow.errors.clear()
        await self.restart(turns, problems, 14)
        await turns.until(30)

        assert place(turns) == "B"
        assert await turns.shows(slow, "B")
        # One more if the first one failed.
        assert len(slow.displays) == (2 if has_arrived else 3)

    async def test_its_time_came_while_home_assistant_was_off(
        self, turns: Turns, slow: SlowUploads, problems: Problems
    ) -> None:
        await turns.show(("A", 60), ("B", 60))
        await add(turns, triggers=at_time(12), is_urgent=True)
        await turns.until(10)
        await self.restart(turns, problems, 14)
        await turns.until(30)

        assert place(turns) == "A"
        assert await turns.shows(slow, "A")

    @pytest.mark.usefixtures("slow")
    async def test_a_new_rule_for_an_earlier_time(self, turns: Turns) -> None:
        await turns.show(("A", 60), ("B", 60))
        await turns.until(20)
        await add(turns, triggers=at_time(10), is_urgent=True)
        await turns.until(22)

        assert place(turns) == "A"

    async def test_the_usual_one_is_not_that_of_the_rule(
        self, turns: Turns, slow: SlowUploads, problems: Problems
    ) -> None:
        """What a press brought is no end of a rule after a restart."""
        await turns.show(("A", 60), ("B", 60), quietHours=QUIET)
        await turns.wall.add("R", 10, shows="B")
        await add(turns)
        await turns.until(12)
        await press(turns)
        turns.wall.kept.measure(50)
        await self.restart(turns, problems, 14)
        await turns.until(30)

        assert turns.times == [(0.1, "A"), (12, "B")]
        assert len(slow.displays) == 2

    async def test_an_earlier_send_of_a_rule_does_not_count(
        self, turns: Turns, slow: SlowUploads, problems: Problems, log: Log
    ) -> None:
        """The last one was that of a press, so what follows is an ordinary turn."""
        await turns.show(("A", 60), ("B", 20), quietHours=QUIET)
        await turns.wall.add("R", 5, shows="B")
        await add(turns)
        await turns.until(2)
        await turns.wall.start("R")
        await turns.until(12)
        assert await turns.shows(slow, "A")
        await press(turns)
        await turns.until(14)
        await self.restart(turns, problems, 40)
        await turns.until(45)

        assert await turns.shows(slow, "A")
        # Else it would be in a hurry, as after a rule.
        assert (await log.causes())[0] == ("turn", None)


class TestWithoutTurns:
    async def test_no_list_is_in_use(self, turns: Turns, slow: SlowUploads) -> None:
        await turns.wall.show_normal()
        await turns.wall.add("L", 30)
        await add(turns)
        await turns.until(2)
        await turns.wall.start("L")
        await turns.until(3)
        await press(turns)
        await fire(turns)
        assert turns.wall.target == "L"
        assert await problem(turns) == "no_list"
        assert [name for _, name in turns.times] == ["N", "L"]

        await turns.show(("A", 30), ("B", 30))
        assert await problem(turns) is None
        await turns.until(5)
        await press(turns)
        assert await turns.shows(slow, "B")

        await turns.wall.choose("N")
        assert await problem(turns) == "no_list"
        await turns.until(8)
        await press(turns)
        assert turns.wall.target == "N"
        assert place_is_forgotten(turns)

    async def test_keep_up_to_date_is_off(
        self, turns: Turns, slow: SlowUploads, log: Log
    ) -> None:
        await turns.show(("A", 20), ("B", 20), ("C", 20))
        await add(turns)
        await turns.until(2)
        await turns.change(automatic=False)
        await turns.until(50)
        assert len(turns.times) == 1
        slow.errors[turns.hall] = HacsUploadError("BLE timeout")
        await press(turns)
        await turns.until(50.6)
        slow.errors.clear()
        await turns.until(60)
        # It is tried again as for any rule.
        assert await turns.shows(slow, "B")
        assert (await log.causes())[1] == ("next", "next")
        drawn = len(turns.times)
        await turns.until(120)
        # And then nothing moves on.
        assert len(turns.times) == drawn
        await press(turns)
        assert await turns.shows(slow, "C")
        await turns.change(automatic=True)
        await turns.until(121)
        assert await turns.shows(slow, "C")
        await turns.until(142)

        assert await turns.shows(slow, "A")

    async def test_keep_up_to_date_is_off_and_it_is_there_already(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """Whoever presses wants the data of now."""
        await turns.show(("A", 60), ("B", 60))
        await add(turns)
        await turns.until(2)
        await turns.change(automatic=False)
        await turns.wall.send("B")
        await turns.until(21)
        assert len(slow.displays) == 2
        turns.wall.kept.measure(55)
        await press(turns)

        assert place(turns) == "B"
        assert len(slow.displays) == 3
        assert await turns.shows(slow, "B")

    async def test_a_rule_ends_as_nothing_can_move(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """The end is taken in at that very moment, before its timer."""
        await turns.wall.show_normal()
        await turns.wall.add("L", 30)
        await add(turns)
        await turns.until(2)
        await turns.wall.start("L")
        await turns.until(31.9)
        turns.home.clock.move_to(at(32.02))
        await press(turns)
        await turns.until(60)

        assert await turns.shows(slow, "N")

    @pytest.mark.usefixtures("slow")
    async def test_a_rule_that_runs_becomes_one_that_moves(self, turns: Turns) -> None:
        await turns.show(("A", 60), ("B", 60))
        await turns.wall.add("G", is_urgent=True)
        await turns.until(2)
        await turns.wall.start("G")
        await turns.until(4)
        await turns.wall.change("G", dashboard_id=None, move="next")
        await turns.until(5)

        assert turns.wall.target == "A"
        assert turns.studio.running_rules.describe(turns.hall) is None

    async def test_a_clock_that_goes_back(
        self, turns: Turns, slow: SlowUploads
    ) -> None:
        """The last press lies ahead then, and keeps nobody waiting."""
        await turns.show(("A", 60), ("B", 60), ("C", 60))
        await add(turns)
        await turns.until(20)
        await press(turns)
        go_to(turns.wall, 5)
        await press(turns)

        assert place(turns) == "C"
        assert await turns.shows(slow, "C")


def place_is_forgotten(turns: Turns) -> bool:
    return turns.studio.running_rules.places.stored(turns.hall) is None


class TestTheCommand:
    MOVE: ClassVar[dict[str, Any]] = {
        "name": "Button",
        "enabled": True,
        "triggers": [{"trigger": "event", "event_type": "pressed"}],
        "show": {"move": "next"},
        "forMinutes": None,
        "until": None,
        "urgent": False,
    }

    async def test_it_is_stored_and_told_as_it_came(
        self,
        turns: Turns,
        call: Call,
        panel: Panel,
        hass_storage: dict[str, Any],
    ) -> None:
        await turns.wall.show_normal()
        await panel.subscribe()

        answer = await call(SET, device_id=turns.hall, rule=self.MOVE)

        rule = answer["result"]["rule"]
        assert rule == {**self.MOVE, "id": rule["id"]}
        entry = hass_storage[SCHEDULES_KEY]["data"]["displays"][turns.hall]
        assert entry["rules"] == [rule]
        await turns.home.settle()
        [hall] = await panel.newest()
        assert hall["rules"] == [{**rule, "problem": "no_list"}]
        await turns.show(("A", 30), ("B", 30))
        [hall] = await panel.newest()
        assert hall["rules"] == [rule]

    @pytest.mark.parametrize(
        ("changes", "field"),
        [({"forMinutes": 5}, "forMinutes"), ({"until": "09:00"}, "until")],
    )
    async def test_it_has_no_end(
        self, turns: Turns, call: Call, changes: dict[str, Any], field: str
    ) -> None:
        await turns.wall.show_normal()
        answer = await call(SET, device_id=turns.hall, rule={**self.MOVE, **changes})

        assert answer["error"]["code"] == "invalid_rule"
        assert f"rule.{field}" in answer["error"]["message"]


class Story(lists.Story):
    """The same by chance, and somebody presses the buttons for next and previous."""

    @override
    async def begin(self) -> None:
        await super().begin()
        await add(self.turns)
        await add(self.turns, "previous", is_urgent=self.dice.random() < 0.5)
        # The pictures of a press may come at any time.
        self.pressed = 0

    @override
    async def go_on(self) -> None:
        if self.dice.random() < 0.4:
            for _ in range(self.dice.choice([1, 1, 2, 3])):
                await self._step()
                await wait(self.turns, self.dice.choice([0.3, 1.5, 20]))
            self.check()
        await super().go_on()

    async def _step(self) -> None:
        rules = self.wall.studio.running_rules
        rules.look_again(self.wall.hall)
        move = self.dice.choice(["next", "previous"])
        before, order = place(self.turns), self.turns.stored
        names = {one["id"]: name for name, one in self.wall.dashboards.items()}
        listed = [names[one["dashboardId"]] for one in order]
        # It may be the second one within a second.
        rule = self.wall.rules[move].id
        last = rules._moved_at.get((self.wall.hall, rule))
        passed = abs(dt_util.utcnow() - last) if last else timedelta(hours=1)
        is_ignored = passed < timedelta(seconds=1)
        is_paused = self.wall.studio.pauses.current(self.wall.hall) is not None
        others = [name for name in listed if name not in self.drafts or name == before]
        # An event of a remote moves the list too.
        await self.wall.fire(move, is_press=self.dice.random() < 0.7)
        self.pressed += 1
        if is_ignored or is_paused or before in self.drafts:
            assert place(self.turns) == before
            return
        there = others.index(before) + (1 if move == "next" else -1)
        assert place(self.turns) == others[there % len(others)]
        assert rules.describe(self.wall.hall) is None


@pytest.mark.parametrize("seed", range(40))
async def test_whatever_happens_each_press_moves_the_list_by_one(
    turns: Turns, sleeping: SleepingDisplays, problems: Problems, seed: int
) -> None:
    story = Story(turns, sleeping, problems, seed)
    await story.begin()
    for _ in range(30):
        await story.go_on()
    # Everything works again, and all are ready.
    sleeping.error = None
    story.wake()
    await turns.wall.resume()
    for name in sorted(story.drafts):
        await turns.wall.draft(name, "ready")
    story.drafts.clear()
    assert story.pressed > 5
    await turns.until(turns.minute + 1)
    for move in ("next", "previous", "previous"):
        await press(turns, move)
        assert await turns.shows(sleeping, place(turns))
        assert turns.place()["hasArrived"]
        await wait(turns, 2)

    # From then on the list goes on by itself.
    arrived = turns.place()
    [entry] = [
        one
        for one in turns.stored
        if turns.entry(arrived["name"], 0)["dashboardId"] == one["dashboardId"]
    ]
    await turns.until(arrived["since"] + entry["minutes"] + 1)
    names = {one["id"]: name for name, one in turns.wall.dashboards.items()}
    order = [names[one["dashboardId"]] for one in turns.stored]
    following = order[(order.index(arrived["name"]) + 1) % len(order)]
    assert await turns.shows(sleeping, following)
    assert not story.too_soon
    assert not story.drawn_in_a_pause
    assert turns.studio.pending_sends.get(turns.hall) is None


@pytest.mark.parametrize("seed", range(12))
async def test_presses_while_uploads_take_long(
    turns: Turns, monkeypatch: pytest.MonkeyPatch, seed: int
) -> None:
    """The last one always counts, and none causes more than one picture."""
    dice = random.Random(seed)  # noqa: S311
    uploads = LongUploads(turns.hass, 0)
    await turns.show(
        *((name, dice.choice([1, 3, 60])) for name in "ABCD"), minimumMinutes=1
    )
    for move in ("next", "previous"):
        await add(turns, move)
    causes: list[str] = []
    begin = turns.studio.send_log.begin

    def note(device_id: str, cause: Cause, *args: Any) -> LoggedSend:
        causes.append(cause.kind)
        return begin(device_id, cause, *args)

    monkeypatch.setattr(turns.studio.send_log, "begin", note)
    pressed = 0
    # An upload that goes on lets nobody wait until everything is done.
    settle_all = turns.home.settle
    turns.home.settle = turns.home.settle_beside_uploads  # type: ignore[method-assign]
    for _ in range(10):
        uploads.minutes = dice.choice([0.3, 0.8, 2.5])
        for _ in range(dice.choice([1, 3])):
            await press(turns, dice.choice(["next", "next", "previous"]))
            pressed += 1
            await uploads.until(turns, turns.minute + 0.1)
            assert causes.count("next") + causes.count("previous") <= pressed
        await uploads.until(turns, turns.minute + dice.choice([0.2, 1, 4]))
    assert causes.count("next") + causes.count("previous") <= pressed
    # Each upload is of a picture that was drawn for a cause of its own.
    count = len(uploads.displays) + len(uploads.open)
    assert count <= len(causes) + 1
    pressed_at = turns.minute
    uploads.minutes = 0
    await press(turns)
    wanted = place(turns)
    await uploads.until(turns, pressed_at + 0.3)
    shown = turns.studio.sent_pictures.latest(turns.hall)
    assert shown is not None
    assert shown.dashboard_id == turns.wall.dashboards[wanted]["id"]
    assert shown.counts_from is not None
    assert len(uploads.displays) + len(uploads.open) <= count + 1
    turns.home.settle = settle_all  # type: ignore[method-assign]
    await uploads.end(turns)
