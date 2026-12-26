"""What a display shows after a rule is over, whatever else happens at that time."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.opendisplay_studio.schedule_changes import async_change_schedule
from custom_components.opendisplay_studio.send_history import Cause
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)

from . import test_running_rules as rules
from .test_battery_mark import measure
from .test_display_data import with_strip
from .test_display_entities import AUTOMATION
from .test_paced_sends import at
from .test_resend_picture import History
from .test_running_rules import (
    HOUR,
    QUIET,
    be_off,
    load_what_runs,
    store_what_runs,
    what_ran,
)
from .test_send_dashboard import (
    HacsUploadError,
    add_display,
    entry_of,
    media_picture,
)
from .test_unchanged_pictures import HacsLatestWins, media, outside

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable

    from .test_delivery_status import SleepingDisplays
    from .test_display_entities import Controls
    from .test_paced_sends import Call
    from .test_running_rules import Wall
    from .test_send_dashboard import Uploads
    from .test_send_log import Log
    from .test_update_problems import Problems

home = rules.home
call = rules.call
kept = rules.kept
wall = rules.wall
uploads = rules.uploads
sleeping = rules.sleeping
studio_entry = rules.studio_entry
problems = rules.problems
log = rules.log
panel = rules.panel
controls = rules.controls

FOUR_HOURS = 240
DAY = 1440


def go_to(wall: Wall, minute: float) -> None:
    """Let a time come without waiting for what follows."""
    wall.home.clock.move_to(at(minute))
    wall.kept.minute = minute
    async_fire_time_changed(wall.hass, at(minute))


async def few_steps() -> None:
    for _ in range(20):
        await asyncio.sleep(0)


async def expect_picture(wall: Wall, uploads: Uploads, name: str) -> None:
    assert uploads.pictures[wall.hall] == await wall.picture(name)


class TestOneThatStaysStartsThen:
    """Nothing keeps what is over, although the new one waits for the interval."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, request: pytest.FixtureRequest) -> None:
        request.getfixturevalue("uploads")
        await wall.show_normal(minimumMinutes=FOUR_HOURS)
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(20)
        await wall.start("L")

    async def test_before_the_timer_of_the_end(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        wall.home.clock.move_to(at(30))
        wall.kept.minute = 30
        await wall.start("G")
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (30, "G")]
        await expect_picture(wall, uploads, "G")

    async def test_while_the_normal_one_is_drawn(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        go_to(wall, 30)
        wall.begin("G")
        await wall.home.settle()
        await wall.until(HOUR)

        # The other one ends its drawing first, which takes no time or half a minute.
        assert wall.times[2] == (30, "N")
        assert wall.times[3] in ((30, "G"), (30.5, "G"))
        await expect_picture(wall, uploads, "G")

    async def test_after_the_normal_one_failed(
        self, wall: Wall, uploads: Uploads
    ) -> None:
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(30.5)
        uploads.errors.clear()
        await wall.start("G")
        await wall.until(HOUR)

        assert wall.times[2:] == [(30, "N"), (30.5, "G")]
        await expect_picture(wall, uploads, "G")

    async def test_after_the_normal_one_arrived(self, wall: Wall) -> None:
        """Nothing is over on the display any more, so the interval counts."""
        await wall.until(31)
        await wall.start("G")
        await wall.until(HOUR)
        assert wall.times[2:] == [(30, "N")]
        await wall.until(275)

        assert [name for _, name in wall.times[3:]] == ["G"]


@pytest.mark.usefixtures("uploads")
class TestSomethingElseHappens:
    """That passes no shortest interval."""

    @pytest.mark.parametrize("event", ["dashboard", "setting", "entry", "other entry"])
    async def test_while_one_that_stays_waits(self, wall: Wall, event: str) -> None:
        bath = add_display(wall.hass, "Bath")
        await wall.show_normal()
        await wall.add("G")
        await wall.add("D")
        await wall.until(20)
        await wall.start("G")
        await wall.until(22)
        await wall.start("D")
        await wall.until(23)

        if event == "dashboard":
            await wall.kept.save("Other")
        elif event == "setting":
            changes = {"longestMinutes": 600}
            await async_change_schedule(wall.hass, wall.hall, changes)
        else:
            entry = entry_of(wall.hass, wall.hall if event == "entry" else bath)
            for state in (ConfigEntryState.SETUP_RETRY, ConfigEntryState.LOADED):
                entry.mock_state(wall.hass, state)
                await wall.home.settle()
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20.5, "G"), (35.5, "D")]

    async def test_after_a_pause(self, wall: Wall) -> None:
        await wall.show_normal(minimumMinutes=HOUR)
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(25)
        await wall.pause(10)
        await wall.until(40)
        await wall.kept.save("Other")
        await wall.until(79)
        assert wall.times == [(0.1, "N"), (20, "L")]
        await wall.until(90)

        assert [name for _, name in wall.times[2:]] == ["N"]


class TestAPictureThatWaits:
    """Whatever is lost, the right dashboard comes."""

    @pytest.mark.parametrize("automatic", [True, False])
    @pytest.mark.parametrize("shown", ["N", "L"])
    async def test_a_person_replaces_it_and_that_is_dropped(
        self, wall: Wall, sleeping: SleepingDisplays, shown: str, *, automatic: bool
    ) -> None:
        await wall.show_normal(
            quietHours=QUIET, automatic=automatic, longestMinutes=DAY
        )
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", HOUR if shown == "L" else 10)
        await wall.until(20)
        if shown == "L":
            sleeping.asleep.add(wall.hall)
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        await wall.until(31)
        await wall.send("X")
        await wall.until(35)
        assert wall.times[-1][1] == "X"
        sleeping.drop(wall.hall)
        await wall.until(70)

        assert wall.times[-1] == (35, shown)

    async def test_the_picture_of_the_person_arrives(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        await wall.until(31)
        await wall.send("X")
        await wall.until(35)
        sleeping.wake(wall.hall)
        await wall.until(HOUR)

        assert wall.times[-1][1] == "X"
        assert not wall.studio.running_rules._changes

    async def test_it_is_dropped_after_another_start(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """The user ends the rules while the normal dashboard waits already."""
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(20)
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        await wall.until(31)
        await wall.start("G")
        wall.studio.running_rules.end_all(wall.hall)
        await wall.until(35)
        sleeping.drop(wall.hall)
        await wall.until(HOUR)

        assert wall.times[-1] == (36, "N")

    async def test_the_user_chooses_another_dashboard(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """In quiet hours too, because the display still shows what is over."""
        await wall.show_normal(quietHours=QUIET)
        wall.dashboards["O"] = await wall.kept.save("O")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        await wall.until(31)
        assert wall.times[-1] == (30, "N")
        await wall.choose("O")
        sleeping.wake(wall.hall)
        await wall.until(35)

        # A choice of the user waits for a few seconds, because others often follow.
        assert wall.times[-1] == (31.5, "O")
        assert sleeping.shown[wall.hall] == await wall.picture("O")

    async def test_another_dashboard_looks_the_same(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """What waits already brings it. If that is dropped, it is sent again."""
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["L"] = await wall.kept.save("N")
        await wall.add("K", 5)
        await wall.add("L", HOUR)
        await wall.until(20)
        await wall.start("K")
        sleeping.asleep.add(wall.hall)
        await wall.until(26)
        await wall.start("L")
        await wall.until(30)
        assert len(sleeping.uploads) == 3
        sleeping.drop(wall.hall)
        await wall.until(40)

        assert len(sleeping.uploads) == 4

    async def test_it_starts_again_while_its_picture_waits(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal(quietHours=QUIET)
        await wall.add("L", HOUR)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.start("L")
        await wall.until(25)
        await wall.start("L")
        await wall.until(30)

        assert wall.times == [(0.1, "N"), (20, "L")]

    @pytest.mark.parametrize("minutes", [HOUR, None])
    async def test_a_press_failed_and_then_a_trigger_fires(
        self, wall: Wall, sleeping: SleepingDisplays, minutes: int | None
    ) -> None:
        """Somebody stood there, so it still replaces what a person sent before."""
        await wall.show_normal(quietHours=QUIET)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", minutes)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.until(22)
        sleeping.error = HacsUploadError("BLE timeout")
        await wall.start("L", is_press=True)
        sleeping.error = None
        await wall.start("L")
        await wall.until(30)

        assert wall.times[1:] == [(20, "X"), (22, "L"), (23, "L")]

    async def test_somebody_sends_past_studio(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """Studio hears only that its own picture was replaced."""
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        await wall.add("L", HOUR)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.start("L")
        await wall.until(25)
        cat = media("local/cat.png")
        await outside(wall.hass, "upload_image", device_id=wall.hall, image=cat)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L")]
        assert not wall.studio.running_rules._changes


class TestAPressBeforeThat:
    @pytest.mark.parametrize("is_press", [True, False])
    @pytest.mark.parametrize("fails", [True, False])
    async def test_an_ordinary_start_leaves_what_a_person_sent_since(
        self, wall: Wall, sleeping: SleepingDisplays, *, is_press: bool, fails: bool
    ) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 3 * HOUR)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        sleeping.error = HacsUploadError("BLE timeout") if fails else None
        await wall.start("L", is_press=is_press)
        sleeping.error = None
        await wall.until(20.5)
        await wall.send("X")
        # Within an hour the same rule only lasts longer.
        await wall.until(81)
        await wall.start("L")
        await wall.until(90)
        assert wall.times[-1] == (20.5, "X")
        sleeping.wake(wall.hall)
        await wall.until(95)

        assert wall.times[-1] == (90, "L")


class TestAPersonAsksAgain:
    """The picture is there or waits already, but it is what the person wants now."""

    async def test_while_the_picture_waits(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", HOUR)
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.until(22)
        await wall.start("L")
        await wall.until(24)
        await wall.send("X")
        await wall.until(26)
        sleeping.wake(wall.hall)
        await wall.until(40)

        assert wall.times == [(0.1, "N"), (20, "X"), (24, "X")]
        assert not wall.studio.running_rules._changes

    @pytest.mark.usefixtures("uploads")
    async def test_while_the_picture_is_there(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G")
        await wall.until(20)
        await wall.send("X")
        await wall.until(22)
        await wall.start("G")
        await wall.until(24)
        await wall.send("X")
        assert not wall.studio.running_rules._changes
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "X"), (24, "X")]


class TestNothingIsOverOnTheDisplay:
    """Then a rule without an end keeps the shortest interval."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, request: pytest.FixtureRequest) -> None:
        request.getfixturevalue("uploads")
        await wall.show_normal(minimumMinutes=FOUR_HOURS, longestMinutes=DAY)
        await wall.add("G")
        await wall.add("H")
        await wall.add("E", 5)
        await wall.until(20)
        await wall.start("G")
        await wall.until(22)

    async def test_its_dashboard_is_a_draft_for_a_while(self, wall: Wall) -> None:
        await wall.draft("G")
        await wall.until(23)
        await wall.draft("G", "ready")
        await wall.until(HOUR)
        assert wall.times == [(0.1, "N")]
        await wall.until(245)

        assert [name for _, name in wall.times] == ["N", "G"]

    async def test_it_gets_another_dashboard(self, wall: Wall) -> None:
        await wall.change("G", dashboard_id=wall.dashboards["H"]["id"])
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N")]

    async def test_a_short_one_ends_out_of_reach(
        self, wall: Wall, problems: Problems
    ) -> None:
        problems.set_loaded(False)
        await wall.start("E")
        await wall.until(28)
        problems.set_loaded(True)
        await wall.home.settle()
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N")]


class TestTheUserEndsOrChooses:
    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("has_rule", [True, False])
    async def test_an_automation_chooses_another_one(
        self, wall: Wall, controls: Controls, *, has_rule: bool
    ) -> None:
        """What a person sent stays as long as without a rule."""
        await wall.show_normal(minimumMinutes=HOUR, longestMinutes=DAY)
        for name in "XO":
            wall.dashboards[name] = await wall.kept.save(name)
        await wall.add("G", is_urgent=True)
        await wall.until(20)
        if has_rule:
            await wall.start("G")
        await wall.until(22)
        await wall.send("X")
        await wall.until(24)
        await controls.act("dashboard", "select_option", AUTOMATION, option="O")
        await wall.until(81)
        assert wall.times[-1] == (22, "X")
        await wall.until(90)

        assert wall.times[-1] == (82, "O")

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("is_other_there", [True, False])
    async def test_the_rule_shows_the_normal_dashboard(
        self, wall: Wall, *, is_other_there: bool
    ) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("D", HOUR, shows=None)
        await wall.until(20)
        await wall.start("D")
        await wall.until(22)
        if is_other_there:
            await wall.send("X")
        await wall.until(25)
        sent = len(wall.times)
        wall.studio.running_rules.end_all(wall.hall)
        await wall.until(40)

        assert wall.times[sent:] == ([(25, "N")] if is_other_there else [])


class TestAnAutomationWaits:
    """What it asked for goes out later, unless a rule shows something else."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, request: pytest.FixtureRequest) -> None:
        request.getfixturevalue("uploads")
        await wall.show_normal(longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 30)
        await wall.draft("L")
        await wall.until(2)
        await wall.home.ask(wall.dashboards["X"])
        await wall.until(4)
        await wall.start("L")

    async def test_the_dashboard_of_the_rule_is_a_draft(self, wall: Wall) -> None:
        await wall.until(30)

        assert wall.times == [(0.1, "N"), (15.5, "X")]

    async def test_it_becomes_ready_in_time(self, wall: Wall) -> None:
        """Then the start is newer than what the automation asked for."""
        await wall.until(6)
        await wall.draft("L", "ready")
        await wall.until(30)

        assert wall.times == [(0.1, "N"), (6, "L")]


class TestAPersonSendsAtTheEnd:
    """What a person sent last stays until the next refresh."""

    @pytest.mark.usefixtures("uploads")
    async def test_it_is_there_already(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(22)
        await wall.send("X")
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (22, "X")]
        assert not wall.studio.running_rules._changes

    async def test_it_is_still_drawn(self, wall: Wall, uploads: Uploads) -> None:
        await wall.show_normal(minimumMinutes=FOUR_HOURS)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        wall.home.clock.move_to(at(29.9))
        wall.home.held["X"] = asyncio.Event()
        sending = wall.hass.async_create_task(wall.send("X"))
        await wall.home.wait_for(lambda: wall.times[-1][1] == "X")
        go_to(wall, 30)
        await few_steps()
        wall.home.held["X"].set()
        await sending
        await wall.until(HOUR)

        await expect_picture(wall, uploads, "X")

    async def test_it_goes_to_another_display_first(self, wall: Wall) -> None:
        """The upload to the display of the rule begins after the end."""
        uploads = HacsLatestWins(wall.hass)
        bath = add_display(wall.hass, "Bath")
        uploads.finish(wall.hall)
        await wall.show_normal()
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.until(20)
        await wall.start("L")
        await wall.until(29)
        while not uploads._starts.empty():
            uploads._starts.get_nowait()
        request = SendRequest("person", force=False, context=None)
        sending = wall.hass.async_create_task(
            async_send_dashboard(
                wall.hass, wall.dashboards["X"], [bath, wall.hall], request
            )
        )
        assert await uploads.next_start() == bath
        go_to(wall, 30)
        await few_steps()
        uploads.finish(bath)
        await sending
        await wall.home.settle()

        latest = wall.studio.sent_pictures.latest(wall.hall)
        assert latest is not None
        assert (latest.origin, latest.status) == ("person", "delivered")
        await wall.until(35)
        assert wall.studio.sent_pictures.latest(wall.hall) is latest

    async def test_an_earlier_rule_started_after_that(
        self, wall: Wall, sleeping: SleepingDisplays
    ) -> None:
        """It never got to the display so far, but it is newer than the picture."""
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(20)
        sleeping.asleep.add(wall.hall)
        await wall.send("X")
        await wall.until(22)
        await wall.start("G")
        await wall.pause()
        await wall.until(25)
        await wall.start("L")
        sleeping.wake(wall.hall)
        await wall.resume()
        await wall.until(HOUR)

        assert [name for _, name in wall.times] == ["N", "X", "G"]

    @pytest.mark.usefixtures("uploads")
    async def test_the_user_ends_the_rules_after_that(self, wall: Wall) -> None:
        """That is what the user wants now, so it does not wait."""
        await wall.show_normal(minimumMinutes=FOUR_HOURS)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G", is_urgent=True)
        await wall.until(20)
        await wall.start("G")
        await wall.until(22)
        await wall.send("X")
        await wall.until(25)
        wall.studio.running_rules.end_all(wall.hall, "end_display_rules")
        await wall.home.settle()

        assert wall.times[-1] == (25, "N")


class TestAPersonSendsAnEarlierPictureAgain:
    """It counts as what somebody sends from the editor, whatever the picture shows."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, uploads: Uploads) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("M", 600)
        await wall.add("L", 10)
        await wall.until(20)
        await wall.send("X")
        self.picture = uploads.pictures[wall.hall]
        await wall.until(22)
        await wall.start("M")

    @pytest.fixture(params=["again", "from the editor"])
    async def send(
        self, wall: Wall, log: Log, call: Call, request: pytest.FixtureRequest
    ) -> Callable[[], Awaitable[object]]:
        [entry] = [one for one in await log.sends() if one["dashboardName"] == "X"]
        history = History(wall.home, log, call)

        async def send() -> None:
            if request.param == "again":
                await history.resend(entry["id"])
                await wall.home.settle()
            else:
                await wall.send("X")

        return send

    async def test_while_a_rule_runs(
        self, wall: Wall, uploads: Uploads, send: Callable[[], Awaitable[object]]
    ) -> None:
        """It stays at the end, because the one below is older."""
        await wall.until(30)
        await wall.start("L")
        await wall.until(33)
        await send()
        await wall.until(HOUR)

        assert uploads.pictures[wall.hall] == self.picture

    async def test_before_a_rule_starts(
        self, wall: Wall, uploads: Uploads, send: Callable[[], Awaitable[object]]
    ) -> None:
        """The rule replaces it, and then the user gets the normal one at once."""
        await wall.until(25)
        await send()
        assert uploads.pictures[wall.hall] == self.picture
        await wall.until(30)
        await wall.start("L")
        await expect_picture(wall, uploads, "L")
        await wall.until(35)
        await send()
        wall.studio.running_rules.end_all(wall.hall)
        await wall.home.settle()

        await expect_picture(wall, uploads, "N")


class TestTheNewsComeEarly:
    @pytest.mark.parametrize("steps", range(6))
    async def test_a_picture_arrives_before_the_answer(
        self, wall: Wall, sleeping: SleepingDisplays, steps: int
    ) -> None:
        """Nothing is left to do then, and the next rule waits for the interval."""
        await wall.show_normal(minimumMinutes=30, longestMinutes=DAY)
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(40)
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        queue = sleeping.queue

        def wake_after(left: int) -> None:
            if left:
                wall.hass.loop.call_soon(wake_after, left - 1)
            elif wall.hall in sleeping.waiting:
                sleeping.wake(wall.hall)

        def queue_and_wake(device_id: str, picture: Any) -> Any:
            waiting = queue(device_id, picture)
            wake_after(steps)
            return waiting

        sleeping.queue = queue_and_wake  # type: ignore[method-assign]
        await wall.until(51)
        assert not wall.studio.running_rules._changes
        await wall.start("G")
        await wall.until(70)

        assert [name for _, name in wall.times] == ["N", "L", "N"]


class TestAReload:
    """What was started and has not gone out yet is not forgotten."""

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("automatic", [True, False])
    @pytest.mark.parametrize("minutes", [None, 120])
    async def test_a_start_after_what_a_person_sent(
        self, wall: Wall, problems: Problems, minutes: int | None, *, automatic: bool
    ) -> None:
        await wall.show_normal(
            quietHours=QUIET, longestMinutes=DAY, automatic=automatic
        )
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G", minutes)
        await wall.until(20)
        await wall.send("X")
        await wall.until(22)
        problems.set_loaded(False)
        await wall.start("G")
        await wall.until(25)
        wall.studio.auto_refresh.stop()
        wall.studio.auto_refresh.start()
        await wall.home.settle()
        problems.set_loaded(True)
        await wall.until(HOUR)

        assert wall.times[-1][1] == "G"

    async def test_nothing_ever_arrived(self, wall: Wall, uploads: Uploads) -> None:
        """A picture that failed is not on the display, so it does not wait."""
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        await wall.add("G", is_urgent=True)
        await wall.until(20)
        await wall.start("G")
        await wall.until(21)
        wall.studio.auto_refresh.stop()
        uploads.errors.clear()
        wall.studio.auto_refresh.start()
        await wall.until(40)

        await expect_picture(wall, uploads, "G")


class TestTheReturnFindsADraft:
    """Then the next dashboard takes its place, and what is over goes at once too."""

    @pytest.mark.usefixtures("uploads")
    async def test_after_it_failed(self, wall: Wall, problems: Problems) -> None:
        await wall.show_normal(longestMinutes=DAY, minimumMinutes=FOUR_HOURS)
        await wall.add("M", 600)
        await wall.add("L", 10)
        await wall.until(1)
        await wall.start("M")
        await wall.until(2)
        await wall.start("L")
        await wall.until(10)
        problems.set_loaded(False)
        await wall.until(13)
        await wall.draft("M")
        await wall.until(14)
        problems.set_loaded(True)
        await wall.until(HOUR)

        assert wall.times[-2:] == [(2, "L"), (14, "N")]


class TestTheReturnFailedBefore:
    """That was another return, so it does not delay the next one."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall) -> None:
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        for name, minutes in {"M": 600, "L": 10, "K": 5}.items():
            await wall.add(name, minutes)

    async def test_to_the_normal_dashboard(self, wall: Wall, uploads: Uploads) -> None:
        await wall.until(1)
        await wall.start("K")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(70)
        uploads.errors.clear()
        await wall.start("L")
        await wall.until(81)

        assert wall.times[-2:] == [(70, "L"), (80, "N")]

    async def test_to_an_earlier_rule(self, wall: Wall, uploads: Uploads) -> None:
        await wall.until(1)
        await wall.start("M")
        await wall.until(2)
        await wall.start("K")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(35)
        uploads.errors.clear()
        await wall.start("L")
        await wall.until(46)

        assert wall.times[-2:] == [(35, "L"), (45, "M")]


@pytest.mark.parametrize("shown", [None, "N"])
class TestTheNormalDashboardForAWhile:
    """A rule can show it too, and ends as any other."""

    @pytest.fixture(autouse=True)
    async def _rules(
        self, wall: Wall, shown: str | None, request: pytest.FixtureRequest
    ) -> None:
        request.getfixturevalue("uploads")
        await wall.show_normal(
            quietHours=QUIET, longestMinutes=DAY, minimumMinutes=FOUR_HOURS
        )
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("G")
        await wall.add("H")
        await wall.add("K", 10, shows=shown)
        await wall.until(1)
        await wall.start("G")
        await wall.until(300)
        assert [name for _, name in wall.times] == ["N", "G"]

    async def test_the_one_below_returns_at_once(self, wall: Wall) -> None:
        await wall.start("K")
        await wall.until(HOUR * 6)

        assert wall.times[-2:] == [(300, "N"), (310, "G")]

    async def test_another_one_starts_at_the_end(self, wall: Wall) -> None:
        """Before the timer of the end."""
        await wall.start("K")
        await wall.until(309.5)
        wall.home.clock.move_to(at(310))
        wall.kept.minute = 310
        await wall.start("H")
        await wall.until(HOUR * 6)

        assert wall.times[-2:] == [(300, "N"), (310, "H")]

    @pytest.mark.parametrize("back", [304, 312])
    async def test_home_assistant_restarts(
        self, wall: Wall, problems: Problems, back: float
    ) -> None:
        """Before the end, or after it."""
        await wall.start("K")
        await be_off(wall, problems, 303, back)
        await wall.until(HOUR * 6)

        minute, name = wall.times[-1]
        assert (int(minute), name) == (max(back, 310), "G")

    async def test_the_return_failed_before_a_restart(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        await wall.start("K")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(310.5)
        uploads.errors.clear()
        await be_off(wall, problems, 310.7, 315)
        await wall.until(HOUR * 6)

        assert wall.times[-1] == (315, "G")

    async def test_it_gets_a_draft(self, wall: Wall) -> None:
        """Then it shows nothing, although it is not over."""
        await wall.start("K")
        await wall.until(303)
        await wall.draft("H")
        await wall.change("K", dashboard_id=wall.dashboards["H"]["id"])
        await wall.until(HOUR * 6)

        assert wall.times[-2:] == [(300, "N"), (303, "G")]

    @pytest.mark.parametrize("restarts", [False, True])
    @pytest.mark.parametrize("is_automation", [False, True])
    async def test_what_somebody_sent_meanwhile_stays(
        self, wall: Wall, problems: Problems, *, is_automation: bool, restarts: bool
    ) -> None:
        await wall.start("K")
        await wall.until(305)
        if is_automation:
            changes = {"minimumMinutes": 1}
            await async_change_schedule(wall.hass, wall.hall, changes)
            await wall.home.ask(wall.dashboards["X"])
        else:
            await wall.send("X")
        assert wall.times[-1] == (305, "X")
        if restarts:
            await be_off(wall, problems, 306, 312)
        await wall.until(HOUR * 6)

        assert wall.times[-1] == (305, "X")


class TestTheNormalDashboardWasThereAlready:
    """Nothing is sent when a rule asks for it, but its end counts all the same."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, request: pytest.FixtureRequest) -> None:
        request.getfixturevalue("uploads")
        await wall.show_normal(longestMinutes=DAY, minimumMinutes=FOUR_HOURS)
        await wall.add("G")
        await wall.add("K", 10, shows=None)
        await wall.until(20)

    @pytest.mark.parametrize("restarts", [False, True])
    async def test_it_began_after_one_that_waits(
        self, wall: Wall, problems: Problems, *, restarts: bool
    ) -> None:
        await wall.start("G")
        await wall.until(30)
        await wall.start("K")
        if restarts:
            await be_off(wall, problems, 33, 42)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (42 if restarts else 40, "G")]

    async def test_it_began_before_one_that_waits(self, wall: Wall) -> None:
        await wall.start("K")
        await wall.until(25)
        await wall.start("G")
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (30, "G")]


@pytest.mark.usefixtures("uploads")
async def test_a_rule_that_starts_again_at_its_end_asks_for_nothing(wall: Wall) -> None:
    """Its dashboard is there, also before the timer of the end."""
    await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
    await wall.add("L", 10)
    await wall.until(20)
    assert await wall.start("L")
    await wall.until(29.5)
    wall.home.clock.move_to(at(30))
    wall.kept.minute = 30

    assert not await wall.start("L")
    await wall.until(39)
    assert wall.times == [(0.1, "N"), (20, "L")]


class TestTheClockJumps:
    async def test_without_any_refresh(
        self, wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """No timer hears of it, so Studio looks each 15 minutes."""
        await wall.show_normal(automatic=False)
        await wall.add("L", 90)
        await wall.until(20)
        await wall.start("L")
        await wall.until(21)
        right = dt_util.utcnow
        ahead = timedelta(hours=2)
        monkeypatch.setattr(dt_util, "utcnow", lambda: right() + ahead)
        await wall.until(35.5)

        assert [name for _, name in wall.times] == ["L", "N"]
        await expect_picture(wall, uploads, "N")

    async def test_there_is_no_normal_dashboard(
        self, wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """What is over by the time it was drawn is not sent."""
        await wall.show_normal()
        await wall.add("L", 10)
        await wall.until(20)
        changes = {"dashboardId": None, "automatic": False}
        await async_change_schedule(wall.hass, wall.hall, changes)
        wall.home.held["L"] = asyncio.Event()
        wall.begin("L")
        await wall.home.wait_for(lambda: wall.times[-1][1] == "L")
        sent = len(uploads.displays)
        right = dt_util.utcnow
        ahead = timedelta(hours=1)
        monkeypatch.setattr(dt_util, "utcnow", lambda: right() + ahead)
        wall.home.held["L"].set()
        await wall.home.settle()

        assert len(uploads.displays) == sent


class TestAfterARestart:
    """Nothing tells what was still to do. It follows from the last sends."""

    @pytest.fixture(autouse=True)
    async def _rules(self, wall: Wall, request: pytest.FixtureRequest) -> None:
        is_asleep = "sleeping" in request.fixturenames
        request.getfixturevalue("sleeping" if is_asleep else "uploads")
        await wall.show_normal(quietHours=QUIET, longestMinutes=DAY)
        wall.dashboards["X"] = await wall.kept.save("X")
        await wall.add("L", 10)
        await wall.add("G")
        await wall.until(20)

    async def restart(self, wall: Wall, problems: Problems) -> dict[str, Any]:
        """Restart five minutes later, and return what was stored."""
        begin = wall.kept.minute + 1
        await be_off(wall, problems, begin, begin + 4)
        return await store_what_runs(wall)

    async def test_the_normal_dashboard_could_not_be_sent(
        self, wall: Wall, uploads: Uploads, problems: Problems, log: Log
    ) -> None:
        await wall.start("L")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(31)
        assert what_ran(await store_what_runs(wall)) == {}
        uploads.errors.clear()
        wall.times.clear()
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(36, "N")]
        assert (await log.causes())[0] == ("rule_ended", "L")

    @pytest.mark.usefixtures("uploads")
    async def test_home_assistant_crashed(self, wall: Wall, problems: Problems) -> None:
        """The power failed right before the last sends were stored."""
        old = wall.studio.delivery_times._data()
        await wall.start("L")
        await wall.until(22)
        await wall.studio.delivery_times._store.async_save(old)
        await store_what_runs(wall)
        wall.studio.auto_refresh.stop()
        await load_what_runs(wall)
        wall.home.clock.move_to(at(40))
        wall.kept.minute = 40
        await problems.restart(is_crash=True)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20, "L"), (40, "N")]

    async def test_the_rule_was_deleted(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        """Only the last sends tell that the dashboard was that of a rule."""
        await wall.start("L")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(22)
        await wall.change("L")
        await wall.until(22.5)
        uploads.errors.clear()
        await be_off(wall, problems, 22.7, 24)
        await wall.until(HOUR)

        assert wall.times[-1] == (24, "N")

    async def test_the_normal_dashboard_waited_for_the_display(
        self, wall: Wall, sleeping: SleepingDisplays, problems: Problems
    ) -> None:
        await wall.start("L")
        sleeping.asleep.add(wall.hall)
        await wall.until(31)
        assert wall.times[-1] == (30, "N")
        sleeping.waiting.clear()
        sleeping.asleep.clear()
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times[-1] == (36, "N")

    async def test_one_that_stays_was_still_to_come(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        """Nothing is over, so it still waits for the interval."""
        await wall.start("L")
        await wall.until(31)
        await wall.start("G")
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert [name for _, name in wall.times] == ["N", "L", "N", "G"]
        assert wall.times[-1][0] >= 45
        await expect_picture(wall, uploads, "G")

    async def test_one_that_stays_had_failed_after_the_end_of_another(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        await wall.start("L")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(30.5)
        await wall.start("G")
        uploads.errors.clear()
        assert wall.times[-1] == (30.5, "G")
        await be_off(wall, problems, 31, 34)
        await wall.until(HOUR)

        assert wall.times[4:] == [(34, "G")]
        await expect_picture(wall, uploads, "G")

    @pytest.mark.usefixtures("uploads")
    async def test_the_right_one_is_there(self, wall: Wall, problems: Problems) -> None:
        await wall.start("G")
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20.5, "G")]

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("name", ["G", "L"])
    async def test_a_person_sent_something_since(
        self, wall: Wall, problems: Problems, name: str
    ) -> None:
        """
        It stays, in quiet hours until they are over.

        Only a rule with an end that still runs goes out once more after each restart.
        """
        await wall.start(name)
        await wall.until(22)
        await wall.send("X")
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times[-1][1] == "X"

    @pytest.mark.usefixtures("uploads")
    async def test_the_rule_starts_again_after_that(
        self, wall: Wall, problems: Problems
    ) -> None:
        await wall.start("G")
        await wall.until(22)
        await wall.send("X")
        await self.restart(wall, problems)
        await wall.until(81)
        await wall.start("G")
        await wall.until(2 * HOUR)

        assert [name for _, name in wall.times] == ["N", "G", "X", "G"]

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("restart_at", [21, 27])
    async def test_a_rule_that_was_never_shown_ended(
        self, wall: Wall, problems: Problems, restart_at: int
    ) -> None:
        """What a person sent before stays, whether it ended before or after."""
        await wall.send("X")
        if restart_at == 21:
            await be_off(wall, problems, 21, 23)
        await wall.until(25)
        problems.set_loaded(False)
        await wall.start("L")
        if restart_at == 27:
            await be_off(wall, problems, 27, 38)
        await wall.until(40)
        problems.set_loaded(True)
        await wall.until(100)

        assert wall.times == [(0.1, "N"), (20, "X")]

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("is_enabled", [True, False])
    async def test_a_rule_that_never_ran_has_the_same_dashboard(
        self, wall: Wall, problems: Problems, *, is_enabled: bool
    ) -> None:
        """The display shows what was the normal one before."""
        wall.dashboards["O"] = await wall.kept.save("O")
        await wall.add("R", shows="N", is_enabled=is_enabled)
        await wall.choose("O")
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_the_user_ends_a_rule_with_the_normal_dashboard(
        self, wall: Wall, problems: Problems
    ) -> None:
        """It is there since before the restart, so nothing is sent."""
        await wall.add("D", shows=None)
        await wall.start("D")
        await self.restart(wall, problems)
        wall.studio.running_rules.end_all(wall.hall)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N")]

    @pytest.mark.usefixtures("uploads")
    async def test_one_that_stays_waited_for_the_interval(
        self, wall: Wall, problems: Problems
    ) -> None:
        """The other one had no end either, so the new one goes on waiting."""
        await wall.add("H")
        await wall.start("H")
        await wall.until(22)
        await wall.start("G")
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N"), (20.5, "H"), (35.6, "G")]

    async def test_it_came_with_a_retry_and_when_another_one_ended(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        """Then the log says of it what it says of a normal one that returns."""
        await wall.add("H")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.start("H")
        # The log keeps one line for all failures, with the cause of the last.
        await wall.until(22)
        uploads.errors.clear()
        await wall.until(30)
        await wall.start("L")
        await wall.until(41)
        await expect_picture(wall, uploads, "H")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        wall.studio.running_rules.end_all(wall.hall)
        await wall.home.settle()
        uploads.errors.clear()
        # Before it is tried again.
        await be_off(wall, problems, 41.5, 46)
        await wall.until(HOUR)

        assert wall.times[-1] == (46, "N")

    async def test_the_start_is_not_in_the_log_any_more(
        self, wall: Wall, uploads: Uploads, problems: Problems
    ) -> None:
        """It has only the last sends. So a rule that is on tells that it was one."""
        await wall.start("L")
        for send in wall.studio.send_log.sends(wall.hall):
            send.cause = Cause("entity")
        uploads.errors[wall.hall] = HacsUploadError("BLE timeout")
        await wall.until(31)
        uploads.errors.clear()
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times[-1] == (36, "N")

    @pytest.mark.usefixtures("uploads")
    async def test_no_rule_ever_ran(self, wall: Wall, problems: Problems) -> None:
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N")]


class TestTwoDisplaysWithAStatusStrip:
    """Its dashboard is drawn for each display, because each has its own battery."""

    @pytest.fixture
    async def bath(self, wall: Wall, uploads: Uploads) -> str:
        """Show N on both displays, and give both a rule with the strip."""
        bath = add_display(wall.hass, "Bath")
        measure(wall.hass, "Hall", 80)
        measure(wall.hass, "Bath", 12)
        await wall.show_normal(quietHours=QUIET)
        await wall.kept.show(wall.dashboards["N"], bath, quietHours=QUIET)
        create = wall.studio.dashboards.async_create
        wall.dashboards["S"] = await create(with_strip(deviceId=wall.hall))
        await wall.add("in hall", 10, shows="S")
        await wall.add("in bath", 10, shows="S", device_id=bath)
        await wall.until(20)
        self.normal = dict(uploads.pictures)
        return bath

    async def expected(self, wall: Wall, bath: str) -> dict[str, bytes]:
        """Return the dashboard of the rules as each display has to show it."""
        value = with_strip(deviceId=bath)
        in_bath = await wall.studio.dashboards.async_create(value)
        pictures = {
            wall.hall: await wall.picture("S"),
            bath: await media_picture(wall.hass, in_bath["id"]),
        }
        assert pictures[wall.hall] != pictures[bath]
        return pictures

    async def test_each_one_shows_its_own_and_then_the_normal_one(
        self, wall: Wall, uploads: Uploads, bath: str
    ) -> None:
        wall.begin("in hall")
        wall.begin("in bath", bath)
        await wall.home.settle()
        assert uploads.pictures == await self.expected(wall, bath)
        await wall.until(31)

        assert uploads.pictures.keys() == self.normal.keys()
        assert uploads.pictures == self.normal

    async def test_one_send_to_both_brings_what_both_still_have_to_get(
        self, wall: Wall, uploads: Uploads, bath: str
    ) -> None:
        for device_id in (wall.hall, bath):
            uploads.errors[device_id] = HacsUploadError("BLE timeout")
        wall.begin("in hall")
        wall.begin("in bath", bath)
        await wall.home.settle()
        uploads.errors.clear()
        displays = [wall.hall, bath]
        request = SendRequest("person", force=False, context=None)
        await async_send_dashboard(wall.hass, wall.dashboards["S"], displays, request)
        await wall.home.settle()
        assert uploads.pictures == await self.expected(wall, bath)
        rules = wall.studio.running_rules
        assert [rules.change(device_id) for device_id in displays] == [None, None]
        wall.times.clear()
        await wall.until(29)

        assert wall.times == []
