"""Home Assistant's triggers start the rules of a display."""

from __future__ import annotations

import asyncio
import logging
from dataclasses import replace
from datetime import timedelta
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import (
    EVENT_HOMEASSISTANT_FINAL_WRITE,
    EVENT_HOMEASSISTANT_STARTED,
    EVENT_HOMEASSISTANT_STOP,
)
from homeassistant.core import Context, CoreState, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio import (
    armed_rules,
    rule_limit,
    rule_triggers,
)
from custom_components.opendisplay_studio.delivery_times import DELIVERIES_KEY
from custom_components.opendisplay_studio.rule_checks import RuleChecks
from custom_components.opendisplay_studio.rule_triggers import CAN_ARM_BEFORE_THE_START
from custom_components.opendisplay_studio.running_rules import (
    RUNNING_KEY,
    RunningRules,
)

from . import test_running_rules as rules
from .test_paced_sends import at
from .test_running_rules import HOUR, QUIET, be_off, button_of, load_what_runs
from .test_send_dashboard import HacsUploadError, entry_of
from .test_unchanged_pictures import HacsLatestWins

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant

    from .test_delivery_status import SleepingDisplays
    from .test_display_commands import Panel
    from .test_running_rules import Wall
    from .test_send_dashboard import Uploads
    from .test_send_log import Log
    from .test_update_problems import Problems

home = rules.home
call = rules.call
kept = rules.kept
wall = rules.wall
both = rules.both
uploads = rules.uploads
sleeping = rules.sleeping
studio_entry = rules.studio_entry
problems = rules.problems
log = rules.log
panel = rules.panel

WASHER = "binary_sensor.washer"
DOOR = "binary_sensor.door"
IS_READY = [{"trigger": "state", "entity_id": [WASHER], "from": ["on"], "to": ["off"]}]
FOUR_HOURS = 240
# A second in minutes.
SECOND = 1 / 60
# A trigger that Home Assistant takes, and that cannot be set up.
BROKEN = {"trigger": "event", "event_type": "broken"}


def at_time(*minutes: float) -> list[dict[str, Any]]:
    """Return a trigger for times of the day, in minutes after ten."""
    return [{"trigger": "time", "at": [at(one).strftime("%H:%M") for one in minutes]}]


def go_to(wall: Wall, minute: float) -> None:
    """Set the clock, before any timer that is due by then."""
    wall.home.clock.move_to(at(minute))
    wall.kept.minute = minute


async def wash(wall: Wall, *, is_on: bool = True) -> None:
    """Let the washing machine begin and finish."""
    for state in ("on", "off") if is_on else ("off",):
        wall.hass.states.async_set(WASHER, state)
    await wall.home.settle()


async def told(wall: Wall) -> list[dict[str, Any]]:
    """Return what the panel would be told of the rules now."""
    checks = RuleChecks(wall.hass, lambda: None)
    checks.look_again()
    await wall.home.settle()
    return checks.describe(wall.hall)


def warnings_about_triggers(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [one for one in caplog.messages if "refuses a trigger" in one]


@pytest.fixture
def breaking(monkeypatch: pytest.MonkeyPatch) -> list[Exception]:
    """Raise what is in this list each time that `BROKEN` is set up."""
    errors: list[Exception] = [HomeAssistantError("no {{ secret }} here")]
    listen = rule_triggers.async_initialize_triggers

    async def fail(hass: HomeAssistant, triggers: Any, *args: Any, **more: Any) -> Any:
        if errors and "broken" in str(triggers[0].get("event_type")):
            raise errors[0]
        return await listen(hass, triggers, *args, **more)

    monkeypatch.setattr(rule_triggers, "async_initialize_triggers", fail)
    return errors


class TestTheStory:
    """What 15.6 of the roadmap asks for, from the trigger to the display."""

    async def test_laundry_in_quiet_hours(
        self, wall: Wall, both: Uploads, log: Log
    ) -> None:
        """The usual one was refreshed right before them, one minute earlier."""
        await wall.show_normal(quietHours=QUIET, minimumMinutes=15)
        await wall.add("L", 10, triggers=IS_READY)
        await wall.until(2)
        await wash(wall)
        assert both.pictures[wall.hall] == await wall.picture("L")
        wall.kept.measure(21)
        await wall.until(HOUR)

        # The content waits, the rule and its end do not.
        assert wall.times == [(0.1, "N"), (2, "L"), (12, "N")]
        assert both.pictures[wall.hall] == await wall.picture("N")
        assert (await log.causes())[:2] == [("rule_ended", "L"), ("rule", "L")]

    async def test_the_picture_cannot_be_sent(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        await wall.show_normal(quietHours=QUIET, minimumMinutes=15)
        await wall.add("L", 10, triggers=IS_READY)
        await wall.until(2)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wash(wall)
        await wall.until(11.5)
        uploads.errors.clear()
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (2, "L"), (3, "L"), (8, "L"), (12, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_a_burst_is_one_picture(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 10, triggers=IS_READY)
        await wall.until(20)
        for _ in range(5):
            wall.hass.states.async_set(WASHER, "on")
            wall.hass.states.async_set(WASHER, "off")
        await wall.home.settle()
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (30, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_morning_and_laundry(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        end = at(90).time()
        await wall.add("M", until=end, triggers=at_time(30))
        await wall.add("L", 10, triggers=IS_READY)
        for minute in (30, 50):
            await wall.until(minute)
        await wash(wall)
        await wall.until(2 * HOUR)

        assert wall.times == [(0.1, "N"), (30, "M"), (50, "L"), (60, "M"), (90, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_a_restart_in_the_middle(
        self, wall: Wall, problems: Problems
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10, triggers=IS_READY)
        await wall.until(20)
        await wash(wall)
        await be_off(wall, problems, 22, 25)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (25, "L"), (30.1, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_a_trigger_that_fires_each_second(self, wall: Wall) -> None:
        """Line 28. The dashboard is sent once, and only its end moves."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.until(20)
        for second in range(600):
            await wall.kept.until(20 + second * SECOND)
            await wall.fire("L")
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (40, "N")]

    async def test_a_display_that_sleeps_until_it_is_over(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10, triggers=IS_READY)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wash(wall)
        await wall.until(HOUR)
        sleeping.wake(wall.hall)
        await wall.until(70)

        assert sleeping.shown[wall.hall] == await wall.picture("N")
        assert [name for _, name in wall.times].count("L") == 1

    @pytest.mark.usefixtures("uploads")
    async def test_in_a_pause(self, wall: Wall) -> None:
        """A rule that ends in it is never shown. One that still runs waits."""
        await wall.show_normal(minimumMinutes=FOUR_HOURS)
        await wall.add("L", 10, triggers=IS_READY)
        await wall.add("G", triggers=at_time(28), is_urgent=True)
        wall.hass.states.async_set(button_of("L"), "unknown")
        await wall.until(20)
        await wall.pause()
        await wash(wall)
        await wall.fire("L", is_press=True)
        await wall.until(35)
        await wall.resume()
        await wall.until(FOUR_HOURS + 1)

        # The end of a pause passes no interval.
        assert wall.times == [(0.1, "N"), (240.5, "G")]

    @pytest.mark.usefixtures("uploads")
    async def test_the_logbook_knows_what_it_came_from(self, wall: Wall) -> None:
        contexts = []

        @callback
        def note(event: Any) -> None:
            if event.data["domain"] == "opendisplay":
                contexts.append(event.context)

        wall.hass.bus.async_listen("call_service", note)
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(20)
        cause = Context(user_id="somebody")
        wall.hass.bus.async_fire(rules.event_of("L"), context=cause)
        await wall.home.settle()

        # As for an automation, so this is no send of that person.
        assert (contexts[-1].parent_id, contexts[-1].user_id) == (cause.id, None)


class TestAPersonSentSomething:
    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, uploads: Uploads) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=1440)
        assert uploads.displays == [wall.hall]
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.until(20)

    @pytest.mark.parametrize("minutes", [HOUR, None])
    async def test_a_trigger_that_fires_all_the_time_leaves_it_alone(
        self, wall: Wall, minutes: int | None
    ) -> None:
        await wall.add("L", minutes, is_urgent=True)
        for minute in range(20, 50):
            if minute in (25, 40):
                await wall.send("X")
            await wall.fire("L")
            await wall.until(minute + 1)

        assert wall.times == [(0.1, "N"), (20, "L"), (25, "X"), (40, "X")]

    async def test_also_after_a_restart(self, wall: Wall, problems: Problems) -> None:
        """What is stored says since when the rule is shown, not only its last start."""
        await wall.add("L", HOUR)
        await wall.fire("L")
        await wall.until(25)
        await wall.send("X")
        await wall.until(30)
        await wall.fire("L")
        await be_off(wall, problems, 31, 40)
        await wall.until(89)
        assert wall.times[-1] == (25, "X")
        await wall.until(91)

        # Nor does its end, because that person sent it after the rule began.
        assert wall.times[-1] == (25, "X")

    async def test_a_new_start_replaces_it(self, wall: Wall) -> None:
        """At half past ten each day, or after the rule was quiet for an hour."""
        await wall.add("G", is_urgent=True)
        await wall.fire("G")
        await wall.until(30)
        await wall.send("X")
        await wall.until(79)
        await wall.fire("G")
        await wall.until(130)
        assert wall.times[-1] == (30, "X")
        await wall.until(139)
        await wall.fire("G")

        assert wall.times[-1] == (139, "G")

    async def test_a_press_replaces_it(self, wall: Wall) -> None:
        wall.hass.states.async_set(button_of("L"), "unknown")
        await wall.add("L", 10)
        await wall.fire("L")
        await wall.until(20 + 5 * SECOND)
        await wall.send("X")
        await wall.kept.until(20 + 8 * SECOND)
        await wall.fire("L", is_press=True)

        assert [name for _, name in wall.times[1:]] == ["L", "X", "L"]


class TestAButton:
    BUTTON = "event.hall_button"

    async def press(self, wall: Wall, kind: str = "press_start") -> None:
        pressed_at = dt_util.utcnow().isoformat(timespec="milliseconds")
        await self.become(wall, pressed_at, event_type=kind)

    async def become(self, wall: Wall, state: str, **attributes: Any) -> None:
        wall.hass.states.async_set(self.BUTTON, state, attributes)
        await wall.home.settle()

    def triggers(self, kind: str) -> list[dict[str, Any]]:
        if kind == "state":
            return [{"trigger": "state", "entity_id": [self.BUTTON]}]
        return [
            {
                "trigger": "event.received",
                "target": {"entity_id": self.BUTTON},
                "options": {"event_type": ["press_start"]},
            }
        ]

    @pytest.fixture(params=["state", "event.received"])
    async def kind(self, wall: Wall, request: pytest.FixtureRequest) -> str:
        """Prepare a rule that stays and that waits for the interval otherwise."""
        assert await async_setup_component(wall.hass, "event", {})
        await self.become(wall, "unknown", event_type=None)
        await wall.show_normal(quietHours=QUIET, minimumMinutes=FOUR_HOURS)
        await wall.add("G", triggers=self.triggers(request.param))
        await wall.until(20)
        return str(request.param)

    @pytest.mark.usefixtures("uploads", "kind")
    async def test_it_waits_for_nothing(self, wall: Wall) -> None:
        """Also the first press ever."""
        await self.press(wall)

        assert wall.times == [(0.1, "N"), (20, "G")]

    @pytest.mark.usefixtures("uploads", "kind")
    async def test_a_display_that_comes_back_is_no_press(self, wall: Wall) -> None:
        await wall.until(10)
        await wall.until(20)
        last = at(5).isoformat()
        for state in (last, "unavailable", last, "unavailable", "unknown"):
            await self.become(wall, state, event_type="press_start")
            if state == last and len(wall.times) == 2:
                # The first of them was a press.
                wall.studio.running_rules.end_all(wall.hall)
                await wall.home.settle()
        assert wall.target == "N"
        # Its attributes may change too.
        await self.become(wall, "unavailable")
        await self.become(wall, last, event_type="press_start")
        await self.become(wall, last, event_type="press_start", friendly_name="B")

        assert wall.target == "N"
        assert [name for _, name in wall.times] == ["N", "G", "N"]

    @pytest.mark.usefixtures("kind")
    async def test_it_replaces_the_picture_of_a_person_that_waits(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        wall.dashboards["X"] = await wall.kept.save("X")
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.until(25)
        sleeping.asleep.clear()
        await self.press(wall)
        await wall.until(30)

        assert sleeping.shown[wall.hall] == await wall.picture("G")

    @pytest.mark.usefixtures("kind")
    async def test_again_shows_the_data_of_now(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        """What is sent is counted from the first press on."""
        await self.press(wall)
        await wall.until(25)
        await self.press(wall)
        # Nothing looks different, so nothing is sent.
        assert (wall.times[-1], len(uploads.displays)) == ((25, "G"), 1)
        wall.kept.measure(30)
        await wall.until(27)
        assert len(uploads.displays) == 1
        await self.press(wall)

        assert (wall.times[-1], len(uploads.displays)) == ((27, "G"), 2)
        assert uploads.pictures[wall.hall] == await wall.picture("G")
        assert not wall.studio.running_rules._changes

    @pytest.mark.usefixtures("uploads", "kind")
    async def test_a_finger_that_moves_draws_once(self, wall: Wall) -> None:
        """OpenDisplay tells of a touch many times a second."""
        for step in range(48):
            await wall.kept.until(20 + step * SECOND / 4)
            await self.press(wall)

        # The picture of the last ones is ten seconds newer.
        assert [name for _, name in wall.times] == ["N", "G", "G"]

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("is_paused", [True, False], ids=["pause", "late timer"])
    async def test_its_picture_is_still_there_but_the_rule_is_over(
        self, wall: Wall, *, is_paused: bool
    ) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=1440)
        wall.hass.states.async_set(button_of("L"), "unknown")
        await wall.add("L", 10)
        await wall.until(10)
        await wall.fire("L")
        await wall.until(15)
        if is_paused:
            await wall.pause(HOUR)
            await wall.until(25)
        else:
            go_to(wall, 25)
        await wall.fire("L", is_press=True)
        if is_paused:
            assert wall.times[-1] == (10, "L")
            await wall.until(30)
            await wall.resume()
        await wall.until(40)

        drawn = 30 if is_paused else 25
        assert wall.times[1:] == [(10, "L"), (drawn, "L"), (35, "N")]

    def test_a_trigger_without_a_state(self) -> None:
        pressed = {"trigger": {"entity_id": "button.bell"}}
        assert rule_triggers.press_in(pressed) == "pressed"
        light = {"trigger": {"entity_id": "light.hall", "to_state": None}}
        for other in ({}, {"trigger": None}, {"trigger": {"id": "0"}}, light):
            assert rule_triggers.press_in(other) is None


class TestTooOften:
    @pytest.fixture(autouse=True)
    async def _normal(self, wall: Wall, uploads: Uploads) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=1440)
        assert uploads.displays == [wall.hall]
        await wall.add("L", 1)

    async def fire_until(self, wall: Wall, *names: str, end: float) -> None:
        """Let rules take turns, one each minute."""
        minute = wall.kept.minute
        while minute < end:
            await wall.fire(names[int(minute) % len(names)])
            minute += 1
            await wall.until(minute)

    async def test_it_is_ignored_until_the_hour_is_over(
        self,
        wall: Wall,
        uploads: Uploads,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """A sensor jumps to and fro. It is quiet for a minute each time."""
        heard: list[str] = []
        wall.studio.running_rules.limit.async_listen(heard.append)
        wall.hass.states.async_set(button_of("L"), "unknown")
        for minute in range(20, 78, 2):
            await wall.until(minute)
            [rule] = await told(wall)
            assert ("problem" in rule) == (minute > 44)
            await wall.fire("L")

        drawn = [minute for minute, name in wall.times if name == "L"]
        assert drawn == list(range(20, 44, 2))
        # The display is not left with it.
        assert wall.times[-1] == (43, "N")
        assert uploads.pictures[wall.hall] == await wall.picture("N")
        [rule] = await told(wall)
        assert rule["problem"] == "too_often"
        assert rule["ignoredUntil"] == at(80).isoformat()
        text = 'The rule "L" changed the display "Hall" 12 times within an hour'
        assert caplog.text.count(text) == 1

        await wall.until(80)
        assert "problem" not in (await told(wall))[0]
        assert heard == [wall.hall] * 2
        await wall.fire("L")
        assert wall.times[-1] == (80, "L")
        # Twelve in each hour, not twelve in a row.
        await wall.until(81.5)
        await wall.fire("L")
        assert wall.times[-1] == (81, "N")
        assert caplog.text.count(text) == 1

    @pytest.mark.usefixtures("uploads")
    async def test_the_panel_hears_of_it(self, wall: Wall, panel: Panel) -> None:
        await wall.add("K", 1)
        for name in "KL":
            wall.hass.states.async_set(button_of(name), "unknown")
        await panel.subscribe()
        for _ in range(13):
            for name in "KL":
                await wall.fire(name)
        await wall.until(1)

        [hall] = await panel.newest()
        # L is shown now and lasts longer. That changes nothing on the display.
        problems = [rule.get("problem") for rule in hall["rules"]]
        assert problems == [None, "too_often"]

    async def test_rules_that_take_turns_while_nothing_can_be_sent(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        """Each return is tried at once, and only the limit ends that."""
        await wall.add("K", 1)
        await wall.until(20)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await self.fire_until(wall, "K", "L", end=79)

        attempts = [name for minute, name in wall.times if minute >= 20]
        assert (attempts.count("K"), attempts.count("L")) == (12, 12)
        # The other half are the returns.
        assert len(attempts) < 5 * 12

    @pytest.fixture
    async def door(self, wall: Wall) -> str:
        """
        Open and close a door 13 times, with a rule for each.

        It is closed since 10:29, but Studio ignored that, so the display says open.
        The rule may start again at 11:05.
        """
        wall.hass.states.async_set(DOOR, "on")
        for name, state in (("G", "on"), ("H", "off")):
            door = {"trigger": "state", "entity_id": [DOOR], "to": [state]}
            await wall.add(name, is_urgent=True, triggers=[door])
        for minute in range(5, 30):
            await wall.until(minute)
            state = "off" if minute % 2 else "on"
            wall.hass.states.async_set(DOOR, state)
            await wall.home.settle()
        assert (wall.target, wall.times[-1]) == ("G", (28, "G"))
        return DOOR

    @pytest.mark.usefixtures("door", "uploads")
    async def test_the_last_start_is_made_up_for(self, wall: Wall) -> None:
        """Else the display would say for good that the door is open."""
        await wall.until(64)
        assert wall.target == "G"
        await wall.until(2 * HOUR)

        assert wall.times[-1] == (65, "H")
        assert wall.studio.running_rules._running[wall.hall][0].started_at == at(29)
        limit = wall.studio.running_rules.limit
        # It counts like any other.
        assert limit._changes[wall.hall, wall.rules["H"].id][-1] == at(65)

    @pytest.mark.usefixtures("door", "uploads")
    async def test_the_door_was_opened_again(self, wall: Wall) -> None:
        await wall.until(35)
        wall.hass.states.async_set(DOOR, "on")
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("G", (28, "G"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_a_rule_with_an_end_ran_meanwhile(self, wall: Wall) -> None:
        """It hides the start that was ignored, but it does not replace it."""
        await wall.add("K", 30)
        await wall.until(50)
        await wall.fire("K")
        await wall.until(70)
        assert (wall.target, wall.times[-1]) == ("K", (50, "K"))
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("H", (80, "H"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_a_newer_picture_of_a_person_stays(self, wall: Wall) -> None:
        """As it would if the rule had started when it fired."""
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.until(40)
        await wall.send("X")
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("H", (40, "X"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_an_older_picture_of_a_person_does_not(self, wall: Wall) -> None:
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.send("X")
        for state in ("on", "off"):
            wall.hass.states.async_set(DOOR, state)
            await wall.home.settle()
        await wall.until(2 * HOUR)

        assert wall.times[-2:] == [(29, "X"), (65, "H")]

    @pytest.mark.usefixtures("door", "uploads")
    @pytest.mark.parametrize(
        "changes",
        [
            # Turned on again it waits for its trigger.
            [{"is_enabled": False}, {"is_enabled": True}],
            [{"triggers": at_time(FOUR_HOURS)}],
            [{"for_minutes": 60}],
            [{}],
        ],
        ids=["off", "triggers", "end", "deleted"],
    )
    async def test_it_is_another_rule_since(
        self, wall: Wall, changes: list[dict[str, Any]]
    ) -> None:
        await wall.until(40)
        for fields in changes:
            await wall.change("H", **fields)
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("G", (28, "G"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_it_is_the_same_rule_with_another_name(self, wall: Wall) -> None:
        await wall.until(40)
        renamed = replace(wall.rules["H"], name="The door is closed")
        await wall.studio.schedules.async_replace_rule(
            wall.hall, "Hall", renamed.id, renamed
        )
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("H", (65, "H"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_the_rule_counts_as_it_is_by_then(self, wall: Wall) -> None:
        """It shows another dashboard now, and it may wait for the next look."""
        wall.dashboards["Z"] = await wall.kept.save("Z")
        await wall.until(40)
        shown = wall.dashboards["Z"]["id"]
        await wall.change("H", dashboard_id=shown, is_urgent=False)
        await wall.until(70)

        assert (wall.target, wall.times[-1]) == ("Z", (65.5, "Z"))

    @pytest.mark.usefixtures("door", "uploads")
    @pytest.mark.parametrize(("how", "minute"), [("chosen", 40.5), ("ended", 40)])
    async def test_the_user_wants_the_normal_one_since(
        self, wall: Wall, how: str, minute: float
    ) -> None:
        await wall.until(40)
        if how == "chosen":
            await wall.choose("N")
        else:
            wall.studio.running_rules.end_all(wall.hall)
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("N", (minute, "N"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_studio_is_loaded_again_meanwhile(self, wall: Wall) -> None:
        await wall.until(40)
        wall.studio.auto_refresh.stop()
        assert not wall.studio.running_rules._ignored_starts
        wall.studio.auto_refresh.start()
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("G", (28, "G"))

    @pytest.mark.usefixtures("door", "uploads")
    async def test_the_clock_goes_back_meanwhile(self, wall: Wall) -> None:
        """Else what began since would seem to be older than the ignored start."""
        await wall.add("K", 90)
        await wall.until(35)
        go_to(wall, 15)
        await wall.until(16)
        await wall.fire("K")
        # The limit is over by then, and H waits below K.
        await wall.until(105)
        assert (wall.target, wall.times[-1]) == ("K", (16, "K"))
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("H", (106, "H"))

    @pytest.mark.usefixtures("uploads")
    async def test_the_clock_goes_back_after_it_was_made_up_for(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """What ran on top stays there when another rule comes and goes."""
        monkeypatch.setattr(rule_limit, "MOST_CHANGES", 1)
        for name in "GH":
            await wall.add(name, is_urgent=True)
        await wall.add("L", 300)
        await wall.add("C", 5)
        for minute, name in [(2, "H"), (3, "G"), (4, "L"), (5, "H"), (20, "L")]:
            await wall.until(minute)
            await wall.fire(name)
        await wall.until(70)
        assert wall.target == "L"
        [below, _] = wall.studio.running_rules._running[wall.hall]
        assert below.rule_id == wall.rules["H"].id
        go_to(wall, 1)
        await wall.until(3)
        await wall.fire("C")
        await wall.until(20)

        assert (wall.target, wall.times[-2:]) == ("L", [(3, "C"), (8, "L")])

    @pytest.mark.usefixtures("uploads")
    async def test_another_one_that_ran_meanwhile_is_over(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """L was shown when G fired, so G did not only last longer."""
        monkeypatch.setattr(rule_limit, "MOST_CHANGES", 1)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G", is_urgent=True)
        await wall.add("L", 20)
        await wall.until(10)
        await wall.fire("G")
        await wall.until(20)
        await wall.fire("L")
        await wall.until(25)
        await wall.send("X")
        await wall.until(30)
        await wall.fire("G")
        await wall.until(2 * HOUR)

        assert wall.times[-3:] == [(20, "L"), (25, "X"), (70, "G")]

    @pytest.mark.usefixtures("uploads")
    async def test_another_one_ends_late_when_it_is_ignored(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Its timer finds nothing to end by then, so nobody else would say so."""
        monkeypatch.setattr(rule_limit, "MOST_CHANGES", 1)
        await wall.add("K", 5)
        await wall.add("L", 10)
        await wall.until(20)
        await wall.fire("K")
        await wall.until(30)
        await wall.fire("L")
        await wall.until(35)
        go_to(wall, 45)
        await wall.fire("K")
        await wall.until(60)

        assert wall.times[-2:] == [(30, "L"), (45, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_another_one_ends_late_when_the_limit_does(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(rule_limit, "MOST_CHANGES", 1)
        await wall.add("K", 2)
        await wall.add("L", 10)
        await wall.until(10)
        await wall.fire("K")
        await wall.until(20)
        await wall.fire("K")
        await wall.until(65)
        await wall.fire("L")
        await wall.until(69)
        # Both are due now, and the timer of the limit comes first.
        go_to(wall, 77)
        limit = wall.studio.running_rules.limit
        source = (wall.hall, wall.rules["K"].id)
        limit._timers.pop(source)()
        del limit._ignored[source]
        limit._listeners.tell(wall.hall)
        await wall.home.settle()
        await wall.until(90)

        assert wall.times[-2:] == [(65, "L"), (77, "N")]

    @pytest.mark.usefixtures("door", "uploads")
    async def test_its_button_was_pressed_since(self, wall: Wall) -> None:
        await wall.until(40)
        await wall.start("H", is_press=True)
        await wall.until(2 * HOUR)

        assert (wall.target, wall.times[-1]) == ("H", (40, "H"))
        assert wall.studio.running_rules._running[wall.hall][0].started_at == at(40)

    @pytest.mark.usefixtures("door", "uploads")
    async def test_only_the_last_of_several_is_made_up_for(self, wall: Wall) -> None:
        """And not before its own hour is over."""
        wall.studio.running_rules.end_all(wall.hall)
        for state in ("on", "off", "on"):
            wall.hass.states.async_set(DOOR, state)
            await wall.home.settle()
        assert wall.target == "N"
        await wall.until(2 * HOUR)

        assert wall.times[-2:] == [(29, "N"), (66, "G")]

    @pytest.mark.usefixtures("uploads")
    async def test_one_with_an_end_is_not_made_up_for(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(rule_limit, "MOST_CHANGES", 1)
        await wall.add("K", 62)
        await wall.until(20)
        await wall.fire("K")
        await wall.until(21)
        await wall.fire("L")
        await wall.fire("K")
        await wall.until(2 * HOUR)

        # It ends as if it had not fired again.
        assert wall.times[1:] == [(20, "K"), (21, "L"), (22, "K"), (82, "N")]

    @pytest.mark.usefixtures("door", "uploads")
    async def test_the_display_is_removed_meanwhile(self, wall: Wall) -> None:
        dr.async_get(wall.hass).async_remove_device(wall.hall)
        await wall.home.settle()

        assert not wall.studio.running_rules._ignored_starts

    @pytest.mark.usefixtures("door", "uploads")
    async def test_in_a_pause_it_waits_like_any_other(self, wall: Wall) -> None:
        await wall.until(HOUR)
        await wall.pause(HOUR)
        await wall.until(119)
        assert (wall.target, wall.times[-1]) == ("H", (28, "G"))
        await wall.until(122)

        assert wall.times[-1][1] == "H"

    @pytest.mark.usefixtures("uploads")
    async def test_what_is_never_drawn_does_not_count(self, wall: Wall) -> None:
        """A switch that bounces, and rules that wait for the shortest interval."""
        await wall.kept.show(wall.dashboards["N"], wall.hall, minimumMinutes=FOUR_HOURS)
        await wall.add("G")
        await wall.add("H")
        await wall.until(20)
        for _ in range(20):
            await wall.fire("G")
            await wall.fire("H")
        await wall.until(FOUR_HOURS + 1)

        assert wall.times[-1] == (240.5, "H")

    @pytest.mark.usefixtures("uploads")
    async def test_a_button_is_never_ignored(self, wall: Wall) -> None:
        wall.hass.states.async_set(button_of("L"), "unknown")
        for minute in range(20, 76, 2):
            await wall.until(minute)
            await wall.fire("L", is_press=True)

        assert [name for _, name in wall.times].count("L") == 28
        # Nor do its presses count for the other trigger of the rule.
        await wall.until(77)
        await wall.fire("L")
        assert wall.times[-1] == (77, "L")
        assert (await told(wall))[0].get("problem") is None

    async def test_retries_are_no_changes(
        self, wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(rule_limit, "MOST_CHANGES", 2)
        await wall.add("K", 10)
        await wall.until(20)
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.fire("K")
        await wall.until(35)
        assert wall.times[1:4] == [(20, "K"), (21, "K"), (26, "K")]
        uploads.errors.clear()
        await wall.fire("K")

        assert wall.times[-1] == (35, "K")

    @pytest.mark.usefixtures("uploads")
    async def test_nothing_is_left_of_it_after_unloading(self, wall: Wall) -> None:
        for minute in range(20, 50, 2):
            await wall.until(minute)
            await wall.fire("L")
        limit = wall.studio.running_rules.limit
        key = (wall.hall, wall.rules["L"].id)
        assert limit.ignored_until(key) == at(80)

        wall.studio.auto_refresh.stop()

        assert limit.ignored_until(key) is None
        assert not limit._timers


@pytest.mark.usefixtures("uploads")
class TestWhichRulesListen:
    def listeners(self, wall: Wall) -> int:
        return wall.hass.bus.async_listeners().get(rules.event_of("L"), 0)

    async def test_only_those_that_can_run(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        assert self.listeners(wall) == 1
        await wall.change("L", is_enabled=False)
        assert self.listeners(wall) == 0
        await wall.change("L", is_enabled=True)
        assert self.listeners(wall) == 1

        wall.studio.auto_refresh.stop()
        assert self.listeners(wall) == 0
        wall.studio.auto_refresh.start()
        await wall.home.settle()
        assert self.listeners(wall) == 1

        await wall.change("L")
        assert self.listeners(wall) == 0

    async def test_the_display_is_removed(self, wall: Wall) -> None:
        await wall.show_normal()
        await wall.add("L", 10)

        dr.async_get(wall.hass).async_remove_device(wall.hall)
        await wall.home.settle()

        assert self.listeners(wall) == 0

    async def test_a_time_that_runs_in_one_rule_goes_on_when_others_change(
        self, wall: Wall
    ) -> None:
        """And when only something else about the rule itself changes."""
        await wall.show_normal()
        off = [{**IS_READY[0], "for": {"minutes": 10}}]
        await wall.add("L", 10, triggers=off)
        await wall.add("K", 5)
        await wall.until(20)
        await wash(wall)
        await wall.until(25)
        await wall.change("K", triggers=at_time(200))
        await wall.change("L", for_minutes=20)
        await wall.until(HOUR)

        assert wall.times[1:] == [(30, "L"), (50, "N")]

    @pytest.mark.parametrize("change", ["triggers", "deleted", "unloaded"])
    async def test_it_changes_while_home_assistant_looks_at_it(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch, change: str
    ) -> None:
        """What comes too late does not listen for ever."""
        await wall.show_normal()
        may_go_on = asyncio.Event()
        listen = rule_triggers.async_initialize_triggers

        async def wait(*args: Any, **more: Any) -> Any:
            await may_go_on.wait()
            return await listen(*args, **more)

        monkeypatch.setattr(rule_triggers, "async_initialize_triggers", wait)
        adding = wall.hass.async_create_task(wall.add("L", 10))
        await wall.home.wait_for(lambda: "L" in wall.rules)
        await wall.home.wait_for(lambda: wall.studio.armed_rules._armed)
        # Nobody may say yet that no start was missed.
        assert wall.hall not in wall.studio.running_rules._watched
        rule, schedules = wall.rules["L"], wall.studio.schedules
        if change == "unloaded":
            wall.studio.auto_refresh.stop()
        else:
            new = (
                rules.replace(rule, triggers=IS_READY) if change != "deleted" else None
            )
            await schedules.async_replace_rule(wall.hall, "Hall", rule.id, new)
        may_go_on.set()
        await adding
        await wall.home.settle()

        assert self.listeners(wall) == 0
        expected = 1 if change == "triggers" else 0
        assert sum(
            len(one.stops) for one in wall.studio.armed_rules._armed.values()
        ) == (expected)


@pytest.mark.usefixtures("uploads")
class TestATriggerDoesNotWork:
    async def test_the_others_do(
        self,
        wall: Wall,
        breaking: list[Exception],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        await wall.show_normal()
        await wall.add("L", 10, triggers=[BROKEN, *IS_READY])
        await wall.add("K", 5)
        for entity_id in (WASHER, button_of("K")):
            wall.hass.states.async_set(entity_id, "unknown")
        first, second = await told(wall)
        assert first["problem"] == "invalid_trigger"
        assert first["problemText"] == "no {{ secret }} here"
        assert "problem" not in second
        # It is said once, without the words, which can have a template in them.
        [line] = warnings_about_triggers(caplog)
        assert '"L"' in line
        assert "secret" not in caplog.text

        await wall.until(20)
        await wash(wall)
        await wall.until(40)
        await wall.fire("K")
        assert wall.times == [(0.1, "N"), (20, "L"), (30, "N"), (40, "K")]

        breaking.clear()
        entry = entry_of(wall.hass, wall.hall)
        for state in (ConfigEntryState.NOT_LOADED, ConfigEntryState.LOADED):
            entry.mock_state(wall.hass, state)
        await wall.until(40 + 4 * SECOND)
        wall.hass.bus.async_fire("broken")
        await wall.home.settle()
        assert wall.target == "K"
        await wall.until(40 + 6 * SECOND)
        assert "problem" not in (await told(wall))[0]
        wall.hass.bus.async_fire("broken")
        await wall.home.settle()
        assert wall.target == "L"
        assert len(warnings_about_triggers(caplog)) == 1

    async def test_the_panel_hears_of_it(
        self, wall: Wall, breaking: list[Exception], panel: Panel
    ) -> None:
        await wall.show_normal()
        await panel.subscribe()
        await wall.add("L", 10, triggers=[BROKEN])
        [hall] = await panel.newest()
        assert hall["rules"][0]["problem"] == "invalid_trigger"

        breaking.clear()
        await wall.change("L", for_minutes=11)
        [hall] = await panel.newest()
        assert "problem" not in hall["rules"][0]

    async def test_it_is_tried_again_when_the_rule_is_saved(
        self, wall: Wall, breaking: list[Exception], caplog: pytest.LogCaptureFixture
    ) -> None:
        await wall.show_normal()
        breaking[0] = KeyError("nonsense")
        await wall.add("L", 10, triggers=[BROKEN])
        await wall.change("L", for_minutes=11)
        assert len(warnings_about_triggers(caplog)) == 1
        breaking.clear()
        await wall.change("L", for_minutes=12)

        assert wall.studio.armed_rules.problem(wall.hall, wall.rules["L"].id) is None
        assert wall.hass.bus.async_listeners()["broken"] == 1

    async def test_home_assistant_only_writes_it_in_the_log(self, wall: Wall) -> None:
        """So it does if an integration raises while it sets the trigger up."""
        trigger = "homeassistant.components.homeassistant.triggers.event"
        with patch(f"{trigger}.async_attach_trigger", side_effect=ValueError("why")):
            await wall.show_normal()
            await wall.add("L", 10)

        assert wall.studio.armed_rules.problem(wall.hall, wall.rules["L"].id) == "why"

    async def test_one_never_answers(
        self,
        wall: Wall,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """It is refused like any other, and stopped if it works after all."""
        may_go_on = asyncio.Event()
        listen = rule_triggers.async_initialize_triggers

        async def hang(
            hass: HomeAssistant, triggers: Any, *args: Any, **more: Any
        ) -> Any:
            if "broken" in str(triggers[0].get("event_type")):
                await may_go_on.wait()
            return await listen(hass, triggers, *args, **more)

        await wall.show_normal()
        # Home Assistant has loaded both kinds of triggers then.
        await wall.add("K", 5, triggers=[*rules.triggers_of("K"), *IS_READY])
        with monkeypatch.context() as patched:
            patched.setattr(rule_triggers, "async_initialize_triggers", hang)
            # The clock of the loop stands still, so this has passed.
            patched.setattr(rule_triggers, "CHECK_SECONDS", -1)
            adding = wall.hass.async_create_task(
                wall.add("L", 10, triggers=[BROKEN, *IS_READY])
            )
            armed = wall.studio.armed_rules
            await wall.home.wait_for(
                lambda: (
                    "L" in wall.rules and armed.problem(wall.hall, wall.rules["L"].id)
                )
            )
        text = armed.problem(wall.hall, wall.rules["L"].id)
        assert text == "Home Assistant did not answer within -1 seconds"
        # So what is missed from now on is known.
        assert wall.hall in wall.studio.running_rules._watched
        assert len(warnings_about_triggers(caplog)) == 1

        may_go_on.set()
        await adding
        assert "broken" not in wall.hass.bus.async_listeners()
        await wall.change("L", for_minutes=11)
        assert wall.hass.bus.async_listeners()["broken"] == 1
        assert armed.problem(wall.hall, wall.rules["L"].id) is None

    async def test_one_cannot_be_ended(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def fail() -> None:
            raise ValueError

        async def listen(*_args: Any, **_more: Any) -> Any:
            return fail

        await wall.show_normal()
        await wall.add("K", 10)
        monkeypatch.setattr(rule_triggers, "async_initialize_triggers", listen)
        await wall.add("L", 10)

        wall.studio.auto_refresh.stop()

        assert rules.event_of("K") not in wall.hass.bus.async_listeners()

    async def test_its_variables_are_of_no_use(
        self, wall: Wall, caplog: pytest.LogCaptureFixture
    ) -> None:
        """Else a template that fails would be logged each time."""
        await wall.show_normal()
        variables = {"text": "{{ 1 / 0 }}"}
        [trigger, _] = rules.triggers_of("L")
        await wall.add("L", 10, triggers=[{**trigger, "variables": variables}])
        await wall.until(20)
        caplog.clear()
        await wall.fire("L")

        assert wall.times[-1] == (20, "L")
        assert not [one for one in caplog.records if one.levelno >= logging.WARNING]

    async def test_all_are_turned_off_by_a_template(self, wall: Wall) -> None:
        await wall.show_normal()
        triggers = [{**IS_READY[0], "enabled": "{{ false }}"}]
        await wall.add("L", 10, triggers=triggers)
        await wash(wall)

        assert wall.target == "N"
        assert wall.studio.armed_rules.problem(wall.hall, wall.rules["L"].id) is None


class TestHomeAssistantStarts:
    START: tuple[dict[str, Any], ...] = (
        {"trigger": "homeassistant", "event": "start"},
    )

    async def boot(self, wall: Wall, before_the_end: Callable[[], None]) -> None:
        """Let Studio be loaded before Home Assistant starts, as it is."""
        wall.studio.auto_refresh.stop()
        await load_what_runs(wall)
        wall.hass.set_state(CoreState.not_running)
        wall.studio.auto_refresh.start()
        await wall.home.settle()
        assert not wall.studio.armed_rules._armed

        @callback
        def note(_event: Any) -> None:
            before_the_end()

        wall.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, note)
        await wall.hass.async_start()
        await wall.home.settle()

    @pytest.mark.usefixtures("uploads")
    async def test_a_rule_for_that(
        self, wall: Wall, caplog: pytest.LogCaptureFixture
    ) -> None:
        await wall.show_normal()
        await wall.add("L", 10, triggers=list(self.START))
        await wall.until(20)
        assert wall.target == "N"

        await self.boot(wall, lambda: None)

        # It does not wait for the entities, and nobody is told of a deprecated option.
        assert wall.times == [(0.1, "N"), (20, "L")]
        assert "home_assistant_start" not in caplog.text
        await wall.until(HOUR)
        assert wall.times[2:] == [(30, "N")]

        # Loading Studio again is no start of Home Assistant.
        wall.studio.auto_refresh.stop()
        wall.studio.auto_refresh.start()
        await wall.until(HOUR + 1)
        assert wall.target == "N"

    @pytest.mark.usefixtures("uploads")
    async def test_an_integration_that_is_late(
        self, wall: Wall, breaking: list[Exception], caplog: pytest.LogCaptureFixture
    ) -> None:
        await wall.show_normal()
        breaking.clear()
        await wall.add("L", 10, triggers=[BROKEN])
        breaking.append(HomeAssistantError("not yet"))
        await self.boot(wall, breaking.clear)
        if CAN_ARM_BEFORE_THE_START:
            assert warnings_about_triggers(caplog) == []
        await wall.until(20)
        wall.hass.bus.async_fire("broken")
        await wall.home.settle()

        assert wall.target == "L"

    @pytest.mark.usefixtures("uploads")
    async def test_one_that_never_ends_does_not_hold_it_up(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await wall.show_normal()
        await wall.add("L", 10)
        # The clock of the loop stands still, so this has passed.
        monkeypatch.setattr(armed_rules, "START_SECONDS", -1)
        may_go_on = asyncio.Event()

        async def wait(*_args: Any, **_more: Any) -> None:
            await may_go_on.wait()

        monkeypatch.setattr(rule_triggers, "async_initialize_triggers", wait)
        wall.studio.auto_refresh.stop()
        wall.hass.set_state(CoreState.not_running)
        wall.studio.auto_refresh.start()

        await wall.hass.async_start()

        assert wall.hass.state is CoreState.running
        assert wall.hall not in wall.studio.running_rules._watched
        may_go_on.set()


class TestWhatWasMissed:
    @pytest.mark.usefixtures("uploads")
    async def test_morning_began_meanwhile(
        self, wall: Wall, problems: Problems
    ) -> None:
        """Line 21, and 23: nobody makes up for an event."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", until=at(90).time(), triggers=at_time(30))
        await wall.add("L", HOUR, triggers=IS_READY)
        wall.hass.states.async_set(WASHER, "on")
        await be_off(wall, problems, 25, 35)
        await wall.until(90)
        await wall.until(2 * HOUR)

        assert wall.times == [(0.1, "N"), (35.1, "M"), (90, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_night_began_and_the_newest_one_counts(
        self, wall: Wall, problems: Problems
    ) -> None:
        """Line 22."""
        await wall.show_normal(minimumMinutes=1)
        await wall.add("H", triggers=at_time(40))
        await wall.add("G", triggers=at_time(30, 35))
        await wall.add("L", 10, triggers=at_time(31))
        await be_off(wall, problems, 25, HOUR)
        await wall.until(HOUR + 2)
        assert wall.target == "H"
        [running] = wall.studio.running_rules._running[wall.hall]
        assert running.started_at == at(40)

        # Later nothing of that comes again.
        await wall.choose("N")
        await be_off(wall, problems, 70, 80)
        assert wall.target == "N"

    @pytest.mark.usefixtures("uploads")
    async def test_the_power_fails(self, wall: Wall, problems: Problems) -> None:
        """What was stored last is from the last start or change of a rule."""
        await wall.show_normal()
        await wall.add("M", 5, triggers=at_time(30))
        await wall.add("G", triggers=at_time(100))
        await wall.until(50)
        wall.studio.auto_refresh.stop()
        # Nothing is written then.
        stored = wall.studio.running_rules._store
        data = stored._data
        assert data is None or data
        await load_what_runs(wall)
        assert wall.studio.running_rules.checked_at(wall.hall) is not None
        await problems.be_off(50, 120)

        assert wall.target == "G"

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("checked_at", [None, "soon", "0001-01-01T00:00:00+00:00"])
    async def test_nobody_knows_since_when(
        self, wall: Wall, problems: Problems, checked_at: str | None
    ) -> None:
        """After an update to this version, or if the file is damaged."""
        await wall.show_normal()
        await wall.add("G", triggers=at_time(30))
        await wall.until(20)
        data = await rules.store_what_runs(wall)
        entry = data["displays"][wall.hall]
        entry["checkedAt"] = checked_at
        wall.studio.auto_refresh.stop()
        await wall.studio.running_rules._store.async_save(data)
        await load_what_runs(wall)
        await problems.be_off(20, 40)
        assert wall.target == "N"

        # From now on it is known.
        await be_off(wall, problems, 1465, 1475)
        assert wall.target == "G"

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("minutes", [15, HOUR])
    async def test_it_was_shown_before_already(
        self, wall: Wall, problems: Problems, minutes: int
    ) -> None:
        """Then it only lasts longer, also if it would have ended meanwhile."""
        await wall.show_normal(quietHours=QUIET)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("M", minutes, triggers=at_time(30, 40))
        await wall.until(30)
        await wall.until(31)
        await wall.send("X")
        await be_off(wall, problems, 35, 50)
        assert wall.target == "M"
        await wall.until(54)
        assert (wall.target, wall.times[-1]) == ("M", (31, "X"))
        await wall.until(40 + minutes)

        # A person has sent it after the rule began, so it stays at its end too.
        assert (wall.target, wall.times[-1]) == ("N", (31, "X"))

    @pytest.mark.usefixtures("uploads")
    async def test_it_is_renamed_before_that_is_made_up_for(
        self, wall: Wall, problems: Problems, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """M was shown at 10:30, so it only lasts longer, and X stays."""
        await wall.show_normal(quietHours=QUIET, longestMinutes=1440)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("M", 15, triggers=at_time(20, 30))
        await wall.until(22)
        await wall.send("X")
        # Its triggers take a while.
        monkeypatch.setattr(RunningRules, "note_watched", lambda *_, **__: None)
        monkeypatch.setattr(wall.studio.armed_rules, "_make_up", lambda *_: None)
        await be_off(wall, problems, 25, 40)
        renamed = replace(wall.rules["M"], name="Morning")
        await wall.studio.schedules.async_replace_rule(
            wall.hall, "Hall", renamed.id, renamed
        )
        await wall.home.settle()
        await wall.start("M", at=at(30))
        await wall.until(41)

        assert (wall.target, wall.times[-1]) == ("M", (22, "X"))

    @pytest.mark.usefixtures("uploads")
    async def test_studio_was_not_loaded(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", HOUR, triggers=at_time(30))
        await wall.until(25)
        wall.studio.auto_refresh.stop()
        await wall.until(40)
        wall.studio.auto_refresh.start()
        await wall.until(2 * HOUR)

        # It begins half a minute after it was loaded.
        assert wall.times == [(0.1, "N"), (40.5, "M"), (90, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_studio_is_loaded_again_right_after_a_time(self, wall: Wall) -> None:
        """The rule has begun already, and a person has sent something since."""
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G", triggers=at_time(30), is_urgent=True)
        await wall.until(30)
        await wall.send("X")
        wall.studio.auto_refresh.stop()
        wall.studio.auto_refresh.start()
        await wall.until(33)

        assert wall.times == [(0.1, "N"), (30, "G"), (30, "X")]

    @pytest.mark.usefixtures("uploads")
    async def test_home_assistant_stops_and_that_is_stored(
        self, wall: Wall, hass_storage: dict[str, Any]
    ) -> None:
        await wall.show_normal()
        await wall.add("G", triggers=at_time(30))
        await wall.until(20)
        wall.hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
        wall.hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)
        await wall.home.settle()

        stored = hass_storage[RUNNING_KEY]["data"]["displays"][wall.hall]
        assert stored == {"checkedAt": (at(20) - timedelta(seconds=2)).isoformat()}


class TestSomeTriggersAreStillTried:
    """Until then the times are made up for that were missed."""

    @pytest.fixture(autouse=True)
    async def _not_watched(
        self,
        wall: Wall,
        uploads: Uploads,
        problems: Problems,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Run M, which comes at 10:20 and 10:30, and be off from 10:25 to 10:35."""
        await wall.show_normal(quietHours=QUIET, longestMinutes=1440)
        assert uploads.displays == [wall.hall]
        wall.dashboards["X"] = await wall.kept.save("X")
        triggers = [*rules.triggers_of("M"), *at_time(20, 30)]
        await wall.add("M", 50, triggers=triggers)
        await wall.until(22)
        await wall.send("X")
        monkeypatch.setattr(RunningRules, "note_watched", lambda *_, **__: None)
        await be_off(wall, problems, 25, 35)
        await wall.until(40)
        # M only lasts longer.
        assert wall.times == [(0.1, "N"), (20.1, "M"), (22, "X")]
        assert wall.target == "M"
        assert wall.studio.running_rules._ran[wall.hall]

    async def test_the_user_ends_it_and_it_fires(self, wall: Wall) -> None:
        """What ran before that does not matter then."""
        wall.studio.running_rules.end_all(wall.hall)
        await wall.home.settle()
        await wall.send("X")
        await wall.until(41)
        await wall.fire("M")

        assert wall.times[-3:] == [(40, "N"), (40, "X"), (41, "M")]
        assert wall.hall not in wall.studio.running_rules._ran

    async def test_it_is_turned_off_and_on(self, wall: Wall) -> None:
        """A rule that would run now starts then, and that is a new start."""
        await wall.change("M", is_enabled=False)
        assert wall.times[-1] == (22, "X")
        await wall.change("M", is_enabled=True)

        assert wall.times[-1] == (40, "M")
        [running] = wall.studio.running_rules._running[wall.hall]
        assert running.shown_since == at(30)

    async def test_the_display_is_removed(self, wall: Wall) -> None:
        dr.async_get(wall.hass).async_remove_device(wall.hall)
        await wall.home.settle()

        assert not wall.studio.running_rules._ran

    async def test_all_were_tried(
        self, wall: Wall, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.undo()
        wall.studio.running_rules.note_watched(wall.hall, is_watched=True)

        assert not wall.studio.running_rules._ran


@pytest.mark.usefixtures("uploads")
class TestARuleThatWouldRunNow:
    """Morning, from six to nine, made at seven."""

    async def test_it_starts_when_it_is_made(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.until(40)
        await wall.add("M", HOUR, triggers=at_time(30))
        # One that stays is meant for the next time, and one is over.
        await wall.add("G", triggers=at_time(35))
        await wall.add("L", 5, triggers=at_time(30))
        await wall.until(2 * HOUR)

        assert wall.times == [(0.1, "N"), (40, "M"), (90, "N")]

    async def test_it_ran_when_studio_was_loaded(
        self, wall: Wall, problems: Problems
    ) -> None:
        """Whoever makes it longer wants to see it, whatever was sent since."""
        await wall.show_normal(quietHours=QUIET)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("M", 5, triggers=at_time(30))
        for minute in (30, 31):
            await wall.until(minute)
        await be_off(wall, problems, 31, 32)
        await wall.until(36)
        await wall.send("X")
        await wall.until(40)
        await wall.change("M", for_minutes=HOUR)

        assert (wall.target, wall.times[-1]) == ("M", (40, "M"))

    async def test_another_time_or_length_counts_as_new(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", 5, triggers=at_time(200))
        await wall.until(40)
        await wall.change("M", triggers=at_time(30))
        assert wall.target == "N"
        wall.rules["M"] = rules.replace(wall.rules["M"], triggers=at_time(30))
        await wall.change("M", for_minutes=30)
        assert wall.target == "M"

    async def test_what_the_user_ended_does_not_begin_again(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("M", HOUR, triggers=at_time(30))
        await wall.until(40)
        assert wall.target == "M"
        wall.studio.running_rules.end_all(wall.hall)
        await wall.change("M", is_urgent=True)
        assert wall.target == "N"

        # But turning it off and on asks for it.
        for is_enabled in (False, True):
            await wall.change("M", is_enabled=is_enabled)
        assert wall.target == "M"


class TestThePowerFails:
    async def test_right_after_the_dashboard_of_a_rule_arrived(
        self,
        wall: Wall,
        uploads: Uploads,
        problems: Problems,
        hass_storage: dict[str, Any],
    ) -> None:
        """The last sends are stored by then, so nothing keeps it on the wall."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        # The file was written a short time ago, and would wait now.
        await wall.until(1)
        assert DELIVERIES_KEY in hass_storage
        await wall.fire("L")
        await wall.kept.until(1 + 3 * SECOND)
        [entry] = hass_storage[DELIVERIES_KEY]["data"]["displays"].values()
        shown = wall.dashboards["L"]["id"]
        assert entry["sends"][-1]["dashboardId"] == shown

        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(12)
        wall.studio.auto_refresh.stop()
        wall.studio.pending_sends.close()
        await load_what_runs(wall)
        uploads.errors.clear()
        hass_storage[DELIVERIES_KEY]["data"]["displays"][wall.hall] = entry
        wall.home.clock.move_to(at(30))
        wall.kept.minute = 30
        await problems.restart(is_crash=True)
        await wall.until(33)

        assert wall.times[-1] == (30, "N")

    async def test_without_rules_it_is_written_as_seldom_as_before(
        self, wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        written = []
        monkeypatch.setattr(
            wall.studio.delivery_times, "save_soon", lambda: written.append(1)
        )
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.choose("X")
        await wall.until(HOUR)

        assert (len(uploads.displays), written) == (2, [])

    async def test_it_is_not_written_for_each_refresh(
        self, wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await wall.show_normal(minimumMinutes=1)
        await wall.add("G", is_urgent=True)
        await wall.until(20)
        await wall.fire("G")
        written = []
        monkeypatch.setattr(
            wall.studio.delivery_times, "save_soon", lambda: written.append(1)
        )
        for minute in range(21, 40):
            wall.kept.measure(minute)
            await wall.until(minute)

        assert len(uploads.displays) > 10
        assert written == []


async def test_a_picture_that_is_still_drawn_when_the_button_is_pressed_again(
    wall: Wall,
) -> None:
    """It is drawn once more with the data of then, and sent only if that differs."""
    uploads = HacsLatestWins(wall.hass)
    showing = wall.hass.async_create_task(wall.show_normal())
    await uploads.next_start()
    uploads.finish(wall.hall)
    await showing
    await wall.add("L", 10)
    await wall.kept.until(20)
    wall.hass.states.async_set(button_of("L"), "unknown")
    wall.hass.states.async_set(button_of("L"), "a")
    await uploads.next_start()
    for second in (3, 12):
        wall.home.clock.move_to(at(20 + second * SECOND))
        now = dt_util.utcnow().isoformat()
        wall.hass.states.async_set(button_of("L"), now)
        for _ in range(20):
            await asyncio.sleep(0)
    uploads.finish(wall.hall)
    await wall.home.settle()

    assert [name for _, name in wall.times] == ["N", "L", "L"]
    assert uploads.started == [wall.hall] * 2
