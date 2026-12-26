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
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)

from . import test_running_rules as rules
from .test_paced_sends import at
from .test_running_rules import HOUR, QUIET, be_off, load_what_runs, store_what_runs
from .test_send_dashboard import HacsUploadError, add_display, entry_of
from .test_unchanged_pictures import HacsLatestWins, media, outside

if TYPE_CHECKING:
    from .test_delivery_status import SleepingDisplays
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
    async def _rules(self, wall: Wall) -> None:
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
        assert await store_what_runs(wall) == {"displays": {}}
        uploads.errors.clear()
        wall.times.clear()
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(36, "N")]
        assert (await log.causes())[0] == ("rule_ended", "L")

    @pytest.mark.usefixtures("uploads")
    async def test_home_assistant_crashed(self, wall: Wall, problems: Problems) -> None:
        """What runs is stored soon, but the last sends only each 15 minutes."""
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
        await wall.until(40)
        await wall.start("G")
        await wall.until(HOUR)

        assert [name for _, name in wall.times] == ["N", "G", "X", "G"]

    @pytest.mark.usefixtures("uploads")
    async def test_no_rule_ever_ran(self, wall: Wall, problems: Problems) -> None:
        await self.restart(wall, problems)
        await wall.until(HOUR)

        assert wall.times == [(0.1, "N")]
