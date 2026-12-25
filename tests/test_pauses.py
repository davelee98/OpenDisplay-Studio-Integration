"""While a display is paused, only what a person sends gets there."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EntityCategory
from homeassistant.core import Context, CoreState
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.pauses import PAUSES_KEY, Pauses
from custom_components.opendisplay_studio.schedules import QuietHours
from custom_components.opendisplay_studio.send_rules import (
    DisplayState,
    Paused,
    Send,
    decide,
)
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)
from custom_components.opendisplay_studio.stored_file import SaveUnconfirmedError

from . import test_auto_refresh as refreshing
from . import test_display_commands as commands
from . import test_display_entities as entities
from . import test_paced_sends as paced
from . import test_update_problems as failing
from .test_delivery_status import SleepingDisplays
from .test_display_entities import AUTOMATION, PERSON
from .test_paced_sends import at, is_waiting
from .test_send_dashboard import HacsUploadError, Uploads, add_display
from .test_send_log import Log
from .test_unchanged_pictures import media, outside

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    from .test_auto_refresh import Kept
    from .test_display_commands import Panel
    from .test_display_entities import Controls
    from .test_paced_sends import Call, Home
    from .test_update_problems import Problems

    type WrongBy = Callable[[float], None]

home = paced.home
call = paced.call
kept = refreshing.kept
panel = commands.panel
controls = entities.controls
studio_entry = failing.studio_entry
problems = failing.problems

HOUR = 60
A_DAY = 24 * HOUR
QUARTER = timedelta(minutes=15)


class Quiet:
    """The hall display, which got its normal dashboard N at ten and is paused then."""

    def __init__(self, kept: Kept) -> None:
        self.kept = kept
        self.home = kept.home
        self.hass = kept.hass
        self.hall = kept.home.hall
        self.normal: dict[str, Any] = {}

    async def show_normal(self, **changes: Any) -> None:
        self.normal = await self.kept.save("N")
        await self.kept.show(self.normal, **{"minimumMinutes": None, **changes})

    async def pause(self, minutes: int | None = HOUR, device_id: str = "") -> None:
        device_id = device_id or self.hall
        await self.kept.studio.pauses.async_pause(device_id, "Hall", minutes)
        await self.home.settle()

    async def resume(self) -> None:
        await self.kept.studio.pauses.async_resume(self.hall, "Hall")
        await self.home.settle()

    async def send_by_hand(self, dashboard: dict[str, Any]) -> Any:
        person = SendRequest("person", force=True, context=None)
        sent = await async_send_dashboard(self.hass, dashboard, [self.hall], person)
        return sent.outcomes[self.hall]

    async def until(self, minute: float) -> None:
        """Let the time pass as it does, with a look in each quarter of an hour."""
        while self.kept.minute + 15 < minute:
            await self.kept.until(self.kept.minute + 15)
        await self.kept.until(minute)

    @property
    def end(self) -> Paused | None:
        paused: Paused | None = self.kept.studio.pauses.current(self.hall)
        return paused

    @property
    def drawn(self) -> list[str]:
        return self.kept.drawn


@pytest.fixture
def quiet(kept: Kept) -> Quiet:
    return Quiet(kept)


@pytest.fixture
def uploads(hass: HomeAssistant, quiet: Quiet) -> Uploads:
    return Uploads(hass)


@pytest.fixture
def sleeping(hass: HomeAssistant, quiet: Quiet) -> SleepingDisplays:
    """OpenDisplay from HACS, with the hall display asleep."""
    stand_in = SleepingDisplays(hass, quiet.home.clock)
    stand_in.add_entities(quiet.hall)
    stand_in.asleep.add(quiet.hall)
    return stand_in


@pytest.fixture
def wrong_by(monkeypatch: pytest.MonkeyPatch) -> WrongBy:
    """Set how many minutes the clock is ahead. The timers do not notice it."""
    right = dt_util.utcnow

    def set_wrong(minutes: float) -> None:
        ahead = timedelta(minutes=minutes)
        monkeypatch.setattr(dt_util, "utcnow", lambda: right() + ahead)

    return set_wrong


@pytest.fixture
def log(home: Home) -> Log:
    return Log(home)


def is_paused(answer: dict[str, Any], device_id: str) -> datetime | None:
    """Return the end of the pause, as the action says."""
    result = dict(answer["results"][device_id])
    assert result.pop("status") == "paused"
    end = result.pop("resumes_at", None)
    assert result == {}
    return end and datetime.fromisoformat(end)


@pytest.mark.parametrize("until", [None, at(60)])
@pytest.mark.parametrize("last", [None, at(0)])
@pytest.mark.parametrize("since", [None, at(4)])
def test_the_decision(
    until: datetime | None, last: datetime | None, since: datetime | None
) -> None:
    paused = Paused(until)
    noon = dt_util.utcnow().replace(hour=12, minute=0).time()
    night = QuietHours(noon, noon.replace(hour=11))
    display = DisplayState(last, QUARTER, since, None, pause=paused, quiet_hours=night)

    for origin in ("automation", "refresh"):
        decided = decide(at(5), origin, display)
        assert (type(decided), decided) == (Paused, paused)
    assert isinstance(decide(at(5), "person", display), Send)


class TestTheNormalDashboard:
    async def test_what_changes_meanwhile_is_one_picture_after_it(
        self, quiet: Quiet, uploads: Uploads, log: Log
    ) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        assert quiet.kept.waits() is None
        await quiet.until(20)
        quiet.kept.measure(21)
        await quiet.kept.settle()
        assert quiet.kept.waits() == ("paused", at(65))
        await quiet.until(40)
        quiet.kept.measure(22)

        await quiet.until(64.9)
        assert quiet.drawn == ["N"]
        # The state of the display, and nothing in the log.
        assert len(await log.sends()) == 1
        await quiet.until(65)
        await quiet.until(80)

        assert quiet.drawn == ["N", "N"]
        assert len(uploads.displays) == 2
        assert quiet.kept.waits() is None

    @pytest.mark.usefixtures("uploads")
    async def test_nothing_is_sent_after_it_if_nothing_changed(
        self, quiet: Quiet
    ) -> None:
        await quiet.show_normal(longestMinutes=6 * HOUR)
        await quiet.until(5)
        await quiet.pause()

        await quiet.until(6 * HOUR)
        assert quiet.drawn == ["N"]
        await quiet.until(6 * HOUR + 0.2)
        assert quiet.drawn == ["N", "N"]

    @pytest.mark.usefixtures("uploads")
    async def test_the_longest_interval_ends_in_it(self, quiet: Quiet) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()

        await quiet.until(64)
        assert quiet.kept.waits() == ("paused", at(65))
        assert quiet.drawn == ["N"]
        await quiet.until(65)
        assert quiet.drawn == ["N", "N"]

    @pytest.mark.usefixtures("uploads")
    async def test_until_it_is_resumed(self, quiet: Quiet) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause(None)
        quiet.kept.measure(21)

        await quiet.until(4 * HOUR)
        assert quiet.kept.waits() == ("paused", None)
        assert quiet.drawn == ["N"]
        await quiet.resume()

        assert quiet.drawn == ["N", "N"]
        assert quiet.kept.waits() is None

    @pytest.mark.usefixtures("uploads")
    async def test_it_is_resumed_in_quiet_hours(self, quiet: Quiet) -> None:
        await quiet.hass.config.async_set_time_zone("UTC")
        hours = {"from": "12:00", "to": "15:00"}
        await quiet.show_normal(quietHours=hours)
        await quiet.until(5)
        await quiet.pause(None)
        quiet.kept.measure(21)
        await quiet.until(4 * HOUR)

        await quiet.resume()
        assert quiet.kept.waits() == ("quiet_hours", at(5 * HOUR))
        await quiet.until(5 * HOUR - 0.1)
        assert quiet.drawn == ["N"]
        await quiet.until(5 * HOUR)

        assert quiet.drawn == ["N", "N"]

    @pytest.mark.usefixtures("uploads")
    async def test_what_the_user_changes_in_it_is_shown_after_it(
        self, quiet: Quiet
    ) -> None:
        """Another dashboard, the refreshing and a save wait, and are stored."""
        await quiet.pause()
        await quiet.show_normal()
        assert quiet.kept.waits() == ("paused", at(HOUR))
        await quiet.kept.show(await quiet.kept.save("Other"))
        [other] = [
            dashboard
            for dashboard in quiet.kept.studio.dashboards.list()
            if dashboard["name"] == "Other"
        ]
        await quiet.until(30)
        await quiet.kept.change(other, name="Newer")
        await quiet.until(59.9)
        assert quiet.drawn == []
        await quiet.until(60)

        assert quiet.drawn == ["Newer"]

    async def test_a_failure_is_not_tried_again_in_it(
        self, quiet: Quiet, uploads: Uploads
    ) -> None:
        """After it the next attempt does not wait for the time that was planned."""
        uploads.errors[quiet.hall] = HacsUploadError("BLE timeout")
        await quiet.show_normal()
        # After 1, 5, 15 and 30 minutes.
        await quiet.kept.every_half_minute_until(52)
        attempts = len(quiet.drawn)
        assert attempts == 5
        assert (quiet.kept.waits() or [None])[0] == "retry"
        await quiet.pause(30)
        await quiet.until(53)
        assert quiet.kept.waits() == ("paused", at(82))
        uploads.errors.clear()

        await quiet.until(81.9)
        assert len(quiet.drawn) == attempts
        await quiet.until(82)

        assert len(quiet.drawn) == attempts + 1
        assert len(uploads.pictures) == 1

    @pytest.mark.usefixtures("uploads")
    async def test_another_end_and_a_pause_that_begins_again(
        self, quiet: Quiet
    ) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause(10)
        quiet.kept.measure(21)
        await quiet.kept.settle()
        assert quiet.kept.waits() == ("paused", at(15))
        await quiet.pause(30)
        assert quiet.kept.waits() == ("paused", at(35.1))

        await quiet.until(35)
        assert quiet.drawn == ["N"]
        await quiet.until(35.2)
        assert quiet.drawn == ["N", "N"]


@pytest.mark.usefixtures("uploads")
class TestAnAutomation:
    async def test_it_hears_of_the_pause_and_nothing_follows(
        self, quiet: Quiet, log: Log
    ) -> None:
        x = await quiet.home.save("X")
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(20)

        answer = await quiet.home.ask(x, force=True)

        assert is_paused(answer, quiet.hall) == at(65)
        assert answer["next_change_at"] is None
        for _ in range(99):
            await quiet.home.ask(x)
        [entry] = await log.sends()
        assert (entry["result"], entry["reason"]) == ("paused", None)
        assert (entry["cause"], entry["count"]) == ("automation", 100)
        assert entry["dashboardName"] == "X"
        await quiet.until(3 * HOUR)
        assert quiet.drawn == []

    async def test_a_pause_without_an_end(self, quiet: Quiet) -> None:
        x = await quiet.home.save("X")
        await quiet.pause(None)

        assert is_paused(await quiet.home.ask(x), quiet.hall) is None

    async def test_what_waits_when_it_begins_is_dropped(
        self, quiet: Quiet, log: Log
    ) -> None:
        x, y = await quiet.home.save("X"), await quiet.home.save("Y")
        await quiet.home.ask(y)
        await quiet.until(4)
        assert is_waiting(await quiet.home.ask(x), quiet.hall) == at(15)
        await quiet.until(5)

        await quiet.pause()

        assert quiet.kept.studio.pending_sends.get(quiet.hall) is None
        sends = await log.sends()
        assert [(send["dashboardName"], send["result"]) for send in sends] == [
            ("X", "paused"),
            ("Y", "unconfirmed"),
        ]
        await quiet.until(3 * HOUR)
        assert quiet.drawn == ["Y"]
        assert len(await log.sends()) == 2

    async def test_what_waits_is_dropped_also_while_studio_is_loaded_again(
        self, quiet: Quiet, log: Log
    ) -> None:
        """Else it would come back, though the pause is over by then."""
        x, y = await quiet.home.save("X"), await quiet.home.save("Y")
        await quiet.home.ask(y)
        await quiet.home.ask(x)
        pending = quiet.kept.studio.pending_sends
        pending.pause()

        await quiet.pause()
        await quiet.resume()
        pending.open()

        assert (await log.results())[0] == ("paused", None)
        await quiet.until(HOUR)
        assert quiet.drawn == ["Y"]

    async def test_a_drawing_that_the_reload_stops_does_not_come_back(
        self, quiet: Quiet, uploads: Uploads, log: Log
    ) -> None:
        x, y = await quiet.home.save("X"), await quiet.home.save("Y")
        await quiet.home.ask(y)
        await quiet.home.ask(x)
        quiet.home.held["X"] = asyncio.Event()
        quiet.home.clock.move_to(at(15))
        async_fire_time_changed(quiet.hass, at(15))
        while await quiet.home.begun.get() != "X":
            pass
        pending = quiet.kept.studio.pending_sends
        await quiet.kept.studio.pauses.async_pause(quiet.hall, "Hall", HOUR)

        pending.pause()
        await quiet.home.settle()
        await quiet.resume()
        pending.open()
        await quiet.until(HOUR)

        assert len(uploads.displays) == 1
        assert await log.results() == [("cancelled", None), ("unconfirmed", None)]

    async def test_the_action_of_opendisplay_itself(
        self, quiet: Quiet, uploads: Uploads
    ) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        quiet.kept.measure(21)
        await quiet.until(20)

        image = media(f"{DOMAIN}/{quiet.normal['id']}.png")
        await outside(quiet.hass, "upload_image", device_id=quiet.hall, image=image)

        assert len(uploads.displays) == 2
        assert quiet.end == Paused(at(65))
        await quiet.kept.settle()
        assert quiet.kept.waits() == ("paused", at(65))
        await quiet.until(64.9)
        assert quiet.drawn == ["N"]
        await quiet.until(65)
        assert quiet.drawn == ["N", "N"]

    async def test_each_display_has_its_own_pause(
        self, hass: HomeAssistant, quiet: Quiet, log: Log
    ) -> None:
        Uploads(hass, "delivered")
        kitchen = add_display(hass, "Kitchen")
        x = await quiet.home.save("X")
        await quiet.pause()

        answer = await quiet.home.ask(x, quiet.hall, kitchen)

        assert is_paused(answer, quiet.hall) == at(HOUR)
        assert answer["results"][kitchen] == {"status": "delivered"}
        assert await log.results() == [("paused", None)]
        assert await log.results(kitchen) == [("delivered", None)]


class TestAPerson:
    async def test_it_goes_at_once_and_the_pause_goes_on(
        self, quiet: Quiet, uploads: Uploads
    ) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(58)
        x = await quiet.home.save("X")

        await quiet.send_by_hand(x)

        assert quiet.drawn == ["N", "X"]
        assert quiet.end == Paused(at(65))
        quiet.kept.measure(21)
        await quiet.until(65)
        assert quiet.kept.waits() == ("minimum_interval", at(73))
        await quiet.until(72.9)
        assert quiet.drawn == ["N", "X"]
        await quiet.until(73)
        assert quiet.drawn == ["N", "X", "N"]
        assert len(uploads.displays) == 3

    async def test_one_that_fails_is_not_tried_again(
        self, quiet: Quiet, uploads: Uploads
    ) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(20)
        uploads.errors[quiet.hall] = HacsUploadError("BLE timeout")

        outcome = await quiet.send_by_hand(quiet.normal)

        assert isinstance(outcome, HomeAssistantError)
        uploads.errors.clear()
        await quiet.until(59)
        assert quiet.drawn == ["N", "N"]
        assert len(uploads.pictures) == 1

    async def test_an_older_request_of_an_automation_is_not_kept(
        self, quiet: Quiet, uploads: Uploads, log: Log
    ) -> None:
        """Without a pause it would go out some time after the picture of the person."""
        x, y = await quiet.home.save("X"), await quiet.home.save("Y")
        quiet.home.held["X"] = asyncio.Event()
        asked = quiet.hass.async_create_task(quiet.home.ask(x))
        assert await quiet.home.begun.get() == "X"
        await quiet.kept.studio.pauses.async_pause(quiet.hall, "Hall", HOUR)
        await quiet.send_by_hand(y)

        quiet.home.held["X"].set()

        assert is_paused(await asked, quiet.hall) == at(HOUR)
        assert sorted(await log.results()) == [("paused", None), ("unconfirmed", None)]
        await quiet.until(3 * HOUR)
        assert len(uploads.displays) == 1


class TestWhatHasBegun:
    @pytest.mark.parametrize("origin", ["automation", "refresh"])
    async def test_a_drawing_stops_before_its_upload(
        self, quiet: Quiet, uploads: Uploads, log: Log, origin: str
    ) -> None:
        quiet.home.held["N"] = asyncio.Event()
        if origin == "refresh":
            normal = await quiet.kept.save("N")
            changes = {"dashboardId": normal["id"], "minimumMinutes": 1}
            await quiet.kept.studio.schedules.async_change(quiet.hall, "Hall", changes)
            quiet.home.clock.move_to(at(0.2))
            async_fire_time_changed(quiet.hass, at(0.2))
        else:
            normal = await quiet.home.save("N")
            asked = quiet.hass.async_create_task(quiet.home.ask(normal))
        assert await quiet.home.begun.get() == "N"

        await quiet.kept.studio.pauses.async_pause(quiet.hall, "Hall", HOUR)
        quiet.home.held.pop("N").set()
        await quiet.home.settle()

        assert uploads.displays == []
        if origin == "refresh":
            assert await log.results() == []
            await quiet.until(2)
            assert quiet.kept.waits() == ("paused", at(HOUR + 0.2))
            await quiet.until(61)
            assert len(uploads.displays) == 1
        else:
            assert is_paused(await asked, quiet.hall) == at(HOUR)
            assert await log.results() == [("paused", None)]
            await quiet.until(61)
            assert uploads.displays == []

    @pytest.mark.usefixtures("uploads")
    async def test_a_refresh_that_comes_too_late_is_no_entry(
        self, quiet: Quiet, log: Log
    ) -> None:
        x = await quiet.home.save("X")
        await quiet.pause()
        refresh = SendRequest("refresh", force=False, context=None)

        sent = await async_send_dashboard(quiet.hass, x, [quiet.hall], refresh)

        assert sent.outcomes == {quiet.hall: Paused(at(HOUR))}
        assert await log.results() == []

    async def test_an_upload_goes_on(
        self, quiet: Quiet, sleeping: SleepingDisplays, log: Log
    ) -> None:
        sleeping.asleep.clear()
        sleeping.gate = asyncio.Event()
        x = await quiet.home.save("X")
        asked = quiet.hass.async_create_task(quiet.home.ask(x))
        await sleeping.started.get()

        await quiet.kept.studio.pauses.async_pause(quiet.hall, "Hall", HOUR)
        sleeping.gate.set()

        answer = await asked
        assert answer["results"][quiet.hall] == {"status": "delivered"}
        assert await log.results() == [("delivered", None)]
        assert quiet.end == Paused(at(HOUR))

    async def test_a_picture_that_waits_arrives_and_counts(
        self, quiet: Quiet, sleeping: SleepingDisplays, log: Log
    ) -> None:
        await quiet.until(4)
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(52)

        sleeping.wake(quiet.hall)
        await quiet.home.settle()
        assert await log.results() == [("delivered", None)]
        quiet.kept.measure(21)
        await quiet.until(65)
        # The arrival begins the shortest interval, as always.
        assert quiet.kept.waits() == ("minimum_interval", at(67))
        assert quiet.drawn == ["N"]
        await quiet.until(67)

        assert quiet.drawn == ["N", "N"]

    async def test_a_picture_that_waits_is_dropped(
        self, quiet: Quiet, sleeping: SleepingDisplays, log: Log
    ) -> None:
        await quiet.until(4)
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(30)

        sleeping.drop(quiet.hall)
        await quiet.home.settle()

        assert (await log.results())[0][0] == "dropped"
        await quiet.kept.settle()
        assert quiet.kept.waits() == ("paused", at(65))
        await quiet.until(64.9)
        assert quiet.drawn == ["N"]
        await quiet.until(65)
        assert quiet.drawn == ["N", "N"]


class TestTheClock:
    async def test_the_change_to_winter_time(self, quiet: Quiet) -> None:
        await quiet.hass.config.async_set_time_zone("Europe/Berlin")
        # It is half past two, and will be so again in an hour.
        begin = datetime(2026, 10, 25, 0, 30, tzinfo=UTC)
        quiet.home.clock.move_to(begin)

        await quiet.pause()

        quiet.home.clock.move_to(begin + timedelta(minutes=59.9))
        assert quiet.end == Paused(begin + timedelta(hours=1))
        quiet.home.clock.move_to(begin + timedelta(minutes=60))
        assert quiet.end is None

    @pytest.mark.usefixtures("uploads")
    async def test_one_that_is_an_hour_ahead_for_a_minute(
        self, quiet: Quiet, wrong_by: WrongBy, log: Log
    ) -> None:
        x, y = await quiet.home.save("X"), await quiet.home.save("Y")
        await quiet.pause()
        await quiet.until(10)
        wrong_by(HOUR)
        # Nobody can know better now.
        assert quiet.end is None
        await quiet.home.ask(x)
        assert is_waiting(await quiet.home.ask(y), quiet.hall) == at(85)

        await quiet.until(11)
        wrong_by(0)
        assert quiet.end == Paused(at(HOUR))
        assert is_paused(await quiet.home.ask(x), quiet.hall) == at(HOUR)
        await quiet.until(HOUR - 0.1)

        # What waited since that minute is not sent in the pause, and not after it.
        assert quiet.end == Paused(at(HOUR))
        assert await log.results() == [
            ("paused", None),
            ("paused", None),
            ("unconfirmed", None),
        ]
        await quiet.until(2 * HOUR)
        assert quiet.end is None
        assert quiet.drawn == ["X"]

    @pytest.mark.usefixtures("uploads")
    async def test_the_display_waits_again_after_such_a_minute(
        self, quiet: Quiet, wrong_by: WrongBy
    ) -> None:
        await quiet.show_normal()
        await quiet.pause()
        end = Paused(at(HOUR + 0.1))
        told: list[Paused | None] = []
        quiet.kept.studio.pauses.async_listen(lambda _: told.append(quiet.end))
        await quiet.until(15)
        wrong_by(HOUR)
        await quiet.until(16)
        assert told == [None]
        drawn = len(quiet.drawn)

        wrong_by(0)
        await quiet.until(31.1)
        assert told == [None, end]
        quiet.kept.measure(21)
        # It was drawn in that minute, and is drawn at most once in one.
        await quiet.until(33)

        assert quiet.kept.waits() == ("paused", end.until)
        assert len(quiet.drawn) == drawn

    async def test_a_clock_that_was_set_ahead_ends_it_within_a_quarter(
        self, quiet: Quiet, uploads: Uploads, wrong_by: WrongBy
    ) -> None:
        await quiet.show_normal()
        await quiet.pause(A_DAY)
        quiet.kept.measure(21)
        await quiet.until(1)

        wrong_by(2 * A_DAY)
        # The timers of Home Assistant do not notice it.
        await quiet.until(16)

        assert len(uploads.displays) == 2


async def restart(problems: Problems) -> None:
    """Let Studio begin again, with the pauses from their file."""
    studio = problems.kept.studio
    # With the clocks of before.
    await studio.delivery_times._store.async_save(studio.delivery_times._data())
    studio.pauses = Pauses(problems.hass)
    await studio.pauses.async_load()
    await problems.restart(is_crash=True)


class TestARestart:
    @pytest.mark.usefixtures("uploads")
    async def test_the_pause_goes_on(self, quiet: Quiet, problems: Problems) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(30)

        await restart(problems)

        assert quiet.end == Paused(at(65))
        assert quiet.kept.waits() == ("paused", at(65))
        x = await quiet.home.save("X")
        assert is_paused(await quiet.home.ask(x), quiet.hall) == at(65)
        await quiet.until(64.9)
        assert quiet.drawn == ["N"]
        await quiet.until(65)
        assert quiet.drawn == ["N", "N"]

    @pytest.mark.usefixtures("uploads")
    async def test_one_without_an_end(self, quiet: Quiet, problems: Problems) -> None:
        await quiet.show_normal()
        await quiet.pause(None)

        await restart(problems)
        await quiet.until(2)
        assert quiet.kept.waits() == ("paused", None)
        await quiet.resume()
        await restart(problems)

        assert quiet.end is None

    @pytest.mark.usefixtures("uploads")
    async def test_its_end_passes_while_home_assistant_is_off(
        self, quiet: Quiet, problems: Problems
    ) -> None:
        await quiet.show_normal()
        await quiet.until(5)
        await quiet.pause()
        await quiet.until(30)
        quiet.kept.studio.auto_refresh.stop()
        quiet.hass.set_state(CoreState.starting)
        quiet.home.clock.move_to(at(90))
        quiet.kept.minute = 90

        await restart(problems)
        quiet.hass.set_state(CoreState.running)
        quiet.hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
        await quiet.home.settle()

        assert quiet.end is None
        await quiet.until(91.9)
        assert quiet.drawn == ["N"]
        await quiet.until(92.2)
        assert quiet.drawn == ["N", "N"]


class TestADisplayThatCannotBeUpdated:
    """Time in a pause does not count for the 24 hours of the repair issue."""

    @pytest.fixture
    def uploads(self, uploads: Uploads, quiet: Quiet) -> Uploads:
        uploads.errors[quiet.hall] = HacsUploadError("BLE timeout")
        return uploads

    @pytest.mark.usefixtures("uploads")
    async def test_the_time_in_the_pause_does_not_count(
        self, quiet: Quiet, problems: Problems
    ) -> None:
        await quiet.show_normal()
        await quiet.until(10 * HOUR)
        await quiet.pause(3 * A_DAY)
        attempts = len(quiet.drawn)

        await quiet.until(10 * HOUR + 3 * A_DAY - 1)
        assert problems.issue() is None
        assert len(quiet.drawn) == attempts
        await quiet.until(3 * A_DAY + A_DAY - 2)
        assert len(quiet.drawn) > attempts
        assert problems.issue() is None
        await quiet.until(3 * A_DAY + A_DAY + 65)

        assert problems.kind == "cannot_update_failed"
        since = dt_util.as_local(at(0.1)).strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] == since

    @pytest.mark.usefixtures("uploads")
    async def test_nor_with_a_restart_in_it(
        self, quiet: Quiet, problems: Problems
    ) -> None:
        await quiet.show_normal()
        await quiet.until(10 * HOUR)
        await quiet.pause(3 * A_DAY)
        await quiet.until(A_DAY)
        await restart(problems)
        await quiet.until(2 * A_DAY)
        await restart(problems)

        await quiet.until(3 * A_DAY + A_DAY - 2)
        assert problems.issue() is None
        await quiet.until(3 * A_DAY + A_DAY + 65)
        assert problems.kind == "cannot_update_failed"

    async def test_a_display_that_is_held_back_is_paused_too(
        self, quiet: Quiet, uploads: Uploads, problems: Problems
    ) -> None:
        """Its dashboard could not go out now, but nobody wants it to."""
        uploads.errors.clear()
        await quiet.show_normal()
        await quiet.pause(3 * A_DAY)
        problems.set_loaded(False)

        await quiet.until(3 * A_DAY - 1)
        assert problems.issue() is None
        await quiet.until(3 * A_DAY + 0.1)
        await quiet.until(3 * A_DAY + 23 * HOUR)
        assert problems.issue() is None
        await quiet.until(3 * A_DAY + 25 * HOUR)
        assert problems.kind == "cannot_update_not_loaded"
        end = dt_util.as_local(at(3 * A_DAY)).strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] == end

    async def test_a_message_that_is_shown_stays_until_it_works(
        self, quiet: Quiet, problems: Problems, uploads: Uploads
    ) -> None:
        await quiet.show_normal()
        await quiet.until(A_DAY + 65)
        assert problems.kind == "cannot_update_failed"
        uploads.errors.clear()

        await quiet.pause(30 * A_DAY)
        await quiet.until(10 * A_DAY)
        assert problems.kind == "cannot_update_failed"
        await restart(problems)
        assert problems.kind == "cannot_update_failed"
        # A person can still find out that the display is fine.
        await quiet.send_by_hand(quiet.normal)

        assert problems.issue() is None

    async def test_a_picture_that_waits_for_the_display_all_the_time(
        self, quiet: Quiet, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """OpenDisplay gives it up in the pause. That says nothing about the display."""
        await quiet.show_normal(longestMinutes=7 * A_DAY)
        await quiet.until(HOUR)
        await quiet.pause(3 * A_DAY)
        await quiet.until(A_DAY + 0.1)

        sleeping.drop(quiet.hall)
        await quiet.home.settle()
        assert problems.issue() is None
        await quiet.until(3 * A_DAY + HOUR + 0.1)
        # The next one waits for the display again.
        assert len(sleeping.uploads) == 2
        await quiet.until(3 * A_DAY + 20 * HOUR)
        assert problems.issue() is None
        await quiet.until(4 * A_DAY + HOUR + 0.2)
        sleeping.drop(quiet.hall)
        await quiet.home.settle()

        assert problems.kind == "cannot_update_not_reached"


class TestTheEntities:
    @pytest.fixture
    def uploads(self, controls: Controls) -> Uploads:
        return Uploads(controls.hass)

    async def pause(self, controls: Controls, minutes: int | None = HOUR) -> None:
        pauses = controls.studio.pauses
        await pauses.async_pause(controls.home.hall, "Hall", minutes)
        await controls.home.settle()

    @pytest.mark.parametrize("who", [AUTOMATION, "nobody known"])
    async def test_send_now_that_no_person_pressed(
        self, controls: Controls, uploads: Uploads, who: str
    ) -> None:
        home = controls.home
        x = await home.save("X")
        await controls.choose("X")
        await self.pause(controls)
        await home.until(58)
        contexts = {AUTOMATION: Context(parent_id="1"), "nobody known": Context()}

        async def press() -> None:
            await controls.hass.services.async_call(
                "button",
                "press",
                {"entity_id": controls.entity_id("send_now")},
                blocking=True,
                context=contexts[who],
            )

        await press()
        assert len(uploads.displays) == 1
        assert await Log(home).results() == [("paused", None), ("unconfirmed", None)]
        await controls.press(PERSON)
        assert len(uploads.displays) == 2
        await home.until(65)
        assert len(uploads.displays) == 2

        # The same without a pause waits for the shortest interval.
        await press()
        waiting = controls.studio.pending_sends.get(home.hall)
        assert waiting is not None
        assert (waiting.dashboard_id, waiting.send_at) == (x["id"], at(73))
        await home.until(73)
        assert len(uploads.displays) == 3

    @pytest.mark.parametrize("who", [AUTOMATION, PERSON])
    async def test_a_choice_is_stored_and_only_that_of_a_person_is_sent(
        self, controls: Controls, uploads: Uploads, who: str
    ) -> None:
        await controls.home.save("X")
        await self.pause(controls)

        await controls.choose("X", who)

        assert controls.state("dashboard") == "X"
        assert len(uploads.displays) == int(who == PERSON)
        assert controls.studio.pauses.current(controls.home.hall) == Paused(at(HOUR))

    async def test_the_switch(self, controls: Controls) -> None:
        pauses, hall = controls.studio.pauses, controls.home.hall
        state = controls.entity("paused")
        assert (state.state, state.name) == ("off", "Hall Pause Studio updates")
        entry = er.async_get(controls.hass).async_get(state.entity_id)
        assert entry is not None
        assert entry.entity_category is EntityCategory.CONFIG

        await controls.act("paused", "turn_on", AUTOMATION)
        assert pauses.current(hall) == Paused(None)
        assert controls.state("paused") == "on"
        await controls.act("paused", "turn_off", AUTOMATION)
        assert pauses.current(hall) is None
        assert controls.state("paused") == "off"

        # It follows one with an end, and takes that end away.
        await self.pause(controls)
        assert controls.state("paused") == "on"
        await controls.act("paused", "turn_on", PERSON)
        assert pauses.current(hall) == Paused(None)
        await self.pause(controls)
        await controls.home.until(59.9)
        assert controls.state("paused") == "on"
        await controls.home.until(60)
        assert controls.state("paused") == "off"

    async def test_the_switch_of_a_display_that_is_not_loaded(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        attic = add_display(hass, "Attic", loaded=False)
        await hass.async_block_till_done()

        await controls.act("paused", "turn_on", PERSON, attic)

        assert controls.state("paused", attic) == "on"
        assert controls.state("paused") == "off"

    async def test_a_pause_that_cannot_be_stored(
        self, controls: Controls, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        async def fail(_store: Store[Any], _data: Any) -> None:
            raise OSError("the disk is full")

        monkeypatch.setattr(Store, "async_save", fail)

        with pytest.raises(HomeAssistantError, match='"Hall" could not be saved'):
            await controls.act("paused", "turn_on", PERSON)

        assert controls.state("paused") == "off"


class TestThePanel:
    @pytest.mark.usefixtures("uploads")
    async def test_it_hears_of_a_pause(
        self, quiet: Quiet, panel: Panel, call: Call
    ) -> None:
        [hall] = await panel.subscribe()
        assert (hall["pause"], hall["pending"]) == (None, None)

        answer = await call("pause_display", device_id=quiet.hall, minutes=HOUR)
        assert answer["result"] == {"pause": {"until": at(HOUR).isoformat()}}
        [hall] = await panel.newest()
        assert hall["pause"] == {"until": at(HOUR).isoformat()}
        await quiet.show_normal()
        [hall] = await panel.newest()
        assert hall["pending"] == {
            "reason": "paused",
            "dashboardId": quiet.normal["id"],
            "sendAt": at(HOUR).isoformat(),
        }

        answer = await call("pause_display", device_id=quiet.hall, minutes=None)
        assert answer["result"] == {"pause": {"until": None}}
        [hall] = await panel.newest()
        assert hall["pause"] == {"until": None}
        assert "sendAt" not in hall["pending"]
        answer = await call("resume_display", device_id=quiet.hall)
        assert answer["result"] == {"pause": None}
        await quiet.home.settle()
        [hall] = await panel.newest()
        assert (hall["pause"], hall["pending"]) == (None, None)

    @pytest.mark.parametrize("minutes", [0, 43201, "60", 1.5, True, -1])
    async def test_minutes_that_make_no_pause(
        self, home: Home, call: Call, minutes: object
    ) -> None:
        answer = await call("pause_display", device_id=home.hall, minutes=minutes)

        assert answer["error"]["code"] == "invalid_pause"
        assert "Hall" in answer["error"]["message"]
        assert home.studio.pauses.current(home.hall) is None

    @pytest.mark.parametrize("minutes", [1, 43200])
    async def test_the_shortest_and_the_longest_one(
        self, home: Home, call: Call, minutes: int
    ) -> None:
        await call("pause_display", device_id=home.hall, minutes=minutes)

        assert home.studio.pauses.current(home.hall) == Paused(at(minutes))

    @pytest.mark.usefixtures("home")
    async def test_a_display_that_nobody_knows(self, call: Call) -> None:
        for command, fields in (
            ("pause_display", {"minutes": 5}),
            ("resume_display", {}),
        ):
            answer = await call(command, device_id="gone", **fields)
            assert answer["error"]["code"] == "display_unknown"

    @pytest.mark.parametrize("command", ["pause_display", "resume_display"])
    async def test_only_for_administrators(
        self,
        studio: OpenDisplayStudioData,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
        command: str,
    ) -> None:
        assert studio
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        fields = {"minutes": 5} if command == "pause_display" else {}

        await client.send_json_auto_id(
            {"type": f"{DOMAIN}/{command}", "device_id": "hall", **fields}
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"

    async def test_a_file_that_cannot_be_read(
        self,
        home: Home,
        call: Call,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    ) -> None:
        Uploads(home.hass)
        damaged = {"version": 1, "data": {"displays": 1}}
        hass_storage[PAUSES_KEY] = damaged
        await home.studio.pauses.async_load()

        assert caplog.text.count("No display counts as paused") == 1
        client = await hass_ws_client()
        await client.send_json_auto_id({"type": f"{DOMAIN}/subscribe_displays"})
        assert (await client.receive_json())["success"]
        event = (await client.receive_json())["event"]
        assert event["pausesError"] == "pauses_unreadable"
        assert "error" not in event
        assert event["displays"][0]["pause"] is None
        for command, fields in (
            ("pause_display", {"minutes": 5}),
            ("resume_display", {}),
        ):
            answer = await call(command, device_id=home.hall, **fields)
            assert answer["error"]["code"] == "save_unconfirmed"
        assert hass_storage[PAUSES_KEY] == damaged
        answer = await home.ask(await home.save("X"))
        assert answer["results"][home.hall]["status"] == "unconfirmed"


class TestTheFile:
    async def test_what_it_holds(
        self, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        """An end that has passed stays there, in case the clock is wrong."""
        pauses = home.studio.pauses
        await pauses.async_pause("hall", "Hall", 5)
        await pauses.async_pause("den", "Den", None)
        stored = {"hall": {"until": at(5).isoformat()}, "den": {"until": None}}
        assert hass_storage[PAUSES_KEY]["data"]["displays"] == stored
        await home.until(30)
        assert hass_storage[PAUSES_KEY]["data"]["displays"] == stored

        await pauses.async_resume("den", "Den")
        await pauses.async_resume("hall", "Hall")

        assert hass_storage[PAUSES_KEY]["data"]["displays"] == {}

    async def test_damaged_entries_are_kept_and_pause_nothing(
        self,
        home: Home,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        damaged = {
            "a": 1,
            "b": {},
            "c": {"until": "soon"},
            "d": {"until": 5},
            "e": {"until": "2030-01-01T00:00:00"},
        }
        good = {"until": at(5).isoformat()}
        hass_storage[PAUSES_KEY] = {
            "version": 1,
            "data": {"displays": {**damaged, "hall": good}},
        }
        pauses = Pauses(home.hass)

        await pauses.async_load()

        assert caplog.text.count("not paused") == len(damaged)
        assert [pauses.current(key) for key in damaged] == [None] * len(damaged)
        assert pauses.current("hall") == Paused(at(5))
        await pauses.async_resume("hall", "Hall")
        assert hass_storage[PAUSES_KEY]["data"]["displays"] == damaged
        await pauses.async_pause("a", "A", None)
        assert pauses.current("a") == Paused(None)

    async def test_nothing_changes_if_it_cannot_be_written(
        self, home: Home, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        async def fail(_store: Store[Any], _data: Any) -> None:
            raise OSError("the disk is full")

        monkeypatch.setattr(Store, "async_save", fail)

        with pytest.raises(SaveUnconfirmedError):
            await home.studio.pauses.async_pause(home.hall, "Hall", 5)

        assert home.studio.pauses.current(home.hall) is None


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_studio_reads_it_when_it_starts(
    hass: HomeAssistant, hass_storage: dict[str, Any]
) -> None:
    displays = {"hall": {"until": None}}
    hass_storage[PAUSES_KEY] = {"version": 1, "data": {"displays": displays}}

    assert await async_setup_component(hass, DOMAIN, {})

    assert hass.data[DOMAIN].pauses.current("hall") == Paused(None)
