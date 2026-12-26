"""Home Assistant tells when a display could not be updated for a day, and why."""

from __future__ import annotations

import asyncio
import json
import random
import re
import time
from datetime import timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import (
    SOURCE_IGNORE,
    ConfigEntryDisabler,
    ConfigEntryState,
)
from homeassistant.core import CoreState
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import issue_registry as ir
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.opendisplay_studio import send_failures
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery_news import async_watch_deliveries
from custom_components.opendisplay_studio.delivery_times import (
    DELIVERIES_KEY,
    DeliveryTimes,
)
from custom_components.opendisplay_studio.pending_sends import (
    PendingSends,
    async_pace_sends,
)
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)
from custom_components.opendisplay_studio.sent_pictures import SentPictures

from . import test_auto_refresh as refreshing
from . import test_paced_sends as paced
from .test_delivery_status import SleepingDisplays
from .test_paced_sends import at, by_hand
from .test_send_dashboard import (
    DOWNLOAD,
    SMALL,
    HacsUploadError,
    LatestWins,
    Uploads,
    add_display,
    break_dashboard,
    entry_of,
)
from .test_unchanged_pictures import media, outside

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant

    from .test_auto_refresh import Kept
    from .test_paced_sends import Call, Home

home = paced.home
call = paced.call
kept = refreshing.kept

HOUR = 60
A_DAY = 24 * HOUR
COMPONENT = Path(__file__).parent.parent / "custom_components/opendisplay_studio"

# As it is stored for a display.
A_FAILURE = {
    "since": at(-2 * A_DAY).isoformat(),
    "lasts": 2 * A_DAY * 60.0,
    "reason": "upload_failed",
    "words": None,
    "repeated": True,
    "reported": True,
}


class Problems:
    """The hall display as `Kept` has it, and what the page Repairs says about it."""

    def __init__(self, kept: Kept) -> None:
        self.kept = kept
        self.hass = kept.hass
        self.hall = kept.home.hall
        self.issue_id = f"cannot_update_{self.hall}"

    def issue(self) -> ir.IssueEntry | None:
        return ir.async_get(self.hass).async_get_issue(DOMAIN, self.issue_id)

    @property
    def kind(self) -> str | None:
        issue = self.issue()
        return issue and issue.translation_key

    @property
    def placeholders(self) -> dict[str, str]:
        issue = self.issue()
        assert issue is not None
        return issue.translation_placeholders or {}

    async def until(
        self, minute: float, each: Callable[[], None] = lambda: None
    ) -> None:
        """Let the time pass in quarters of an hour, and do something in each."""
        while self.kept.minute + 15 < minute:
            await self.kept.until(self.kept.minute + 15)
            each()
        await self.kept.until(minute)

    def go_to(self, minute: float) -> None:
        """Let a time come beside something that hangs. Nothing waits for the end."""
        self.kept.home.clock.move_to(at(minute))
        async_fire_time_changed(self.hass, at(minute))

    def note_failure(self, minute: float, reason: str) -> None:
        problems = self.kept.studio.update_problems
        problems.note_failure(self.hall, at(minute), reason)

    async def ask_each_hour(self, dashboard: dict[str, Any], hours: range) -> None:
        for hour in hours:
            await self.until(hour * HOUR)
            await self.kept.home.ask(dashboard)
            await self.kept.home.settle()

    async def restart(self, *, is_crash: bool = False) -> None:
        """Let Studio begin again with what is in its files."""
        studio = self.kept.studio
        studio.auto_refresh.stop()
        studio.pending_sends.close()
        # Nothing goes on from before.
        for delivery in studio.sent_pictures.all_waiting():
            delivery.settle("dropped", dt_util.utcnow())
        studio.sent_pictures._displays.clear()
        if not is_crash:
            old = studio.delivery_times
            await old._store.async_save(old._data())
        ir.async_delete_issue(self.hass, DOMAIN, self.issue_id)
        studio.delivery_times = DeliveryTimes(self.hass)
        studio.sent_pictures = SentPictures()
        studio.pending_sends = PendingSends(self.hass)
        studio.update_problems = type(studio.update_problems)(self.hass)
        await async_pace_sends(self.hass)
        async_watch_deliveries(self.hass)
        studio.auto_refresh.start()
        await self.kept.settle()

    async def be_off(self, begin: float, end: float) -> None:
        """Let Home Assistant be off for this time."""
        await self.until(begin)
        times = self.kept.studio.delivery_times
        await times._store.async_save(times._data())
        # Nothing may happen in between.
        self.kept.studio.auto_refresh.stop()
        self.kept.studio.pending_sends.close()
        self.kept.home.clock.move_to(at(end))
        self.kept.minute = end
        await self.restart(is_crash=True)

    async def send_by_hand(self, dashboard: dict[str, Any]) -> None:
        person = SendRequest("person", force=True, context=None)
        await async_send_dashboard(self.hass, dashboard, [self.hall], person)

    def set_loaded(self, is_loaded: bool) -> None:  # noqa: FBT001
        states = {True: ConfigEntryState.LOADED, False: ConfigEntryState.NOT_LOADED}
        entry_of(self.hass, self.hall).mock_state(self.hass, states[is_loaded])


@pytest.fixture
def studio_entry(hass: HomeAssistant, home: Home) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, version=2)
    entry.add_to_hass(hass)
    return entry


@pytest.fixture
def problems(studio_entry: MockConfigEntry, kept: Kept) -> Problems:
    return Problems(kept)


@pytest.fixture
def uploads(hass: HomeAssistant, problems: Problems) -> Uploads:
    """OpenDisplay, whose uploads to the hall display fail."""
    uploads = Uploads(hass)
    uploads.errors[problems.hall] = HacsUploadError("BLE timeout")
    return uploads


@pytest.fixture
def sleeping(hass: HomeAssistant, problems: Problems) -> SleepingDisplays:
    """OpenDisplay from HACS, with the hall display asleep."""
    stand_in = SleepingDisplays(hass, problems.kept.home.clock)
    stand_in.add_entities(problems.hall)
    stand_in.asleep.add(problems.hall)
    return stand_in


class TestADisplayThatIsKeptUpToDate:
    async def test_after_a_day_until_it_works(
        self, problems: Problems, uploads: Uploads
    ) -> None:
        await problems.kept.show(await problems.kept.save())

        await problems.until(A_DAY - 1)
        assert problems.issue() is None
        # The next attempt comes within the hour.
        await problems.until(A_DAY + 65)

        issue = problems.issue()
        assert issue is not None
        assert issue.severity is ir.IssueSeverity.WARNING
        assert not issue.is_fixable
        assert not issue.is_persistent
        assert issue.translation_key == "cannot_update_failed"
        assert problems.placeholders["display"] == "Hall"
        since = dt_util.as_local(at(0.1)).strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] == since
        assert "BLE timeout" in problems.placeholders["words"]

        uploads.errors.clear()
        await problems.until(A_DAY + 3 * HOUR)
        assert problems.issue() is None

    async def test_one_that_works_begins_the_day_again(
        self, problems: Problems, uploads: Uploads
    ) -> None:
        kept = problems.kept
        await kept.show(await kept.save())
        await problems.until(20 * HOUR)
        error = uploads.errors.pop(problems.hall)
        await problems.until(22 * HOUR)
        assert len(uploads.pictures) == 1
        uploads.errors[problems.hall] = error

        kept.measure(21)
        await problems.until(45 * HOUR)
        assert problems.issue() is None
        await problems.until(47.5 * HOUR)
        assert problems.issue() is not None

    @pytest.mark.parametrize(
        ("error", "kind"),
        [
            (HacsUploadError(DOWNLOAD), "cannot_update_unknown"),
            (ValueError("odd"), "cannot_update_unknown"),
            (OdlRenderError("odd"), "cannot_update_not_drawn"),
        ],
    )
    async def test_the_reason(
        self,
        problems: Problems,
        uploads: Uploads,
        monkeypatch: pytest.MonkeyPatch,
        error: Exception,
        kind: str,
    ) -> None:
        async def fail(_name: str) -> None:
            raise error

        if isinstance(error, OdlRenderError):
            monkeypatch.setattr(problems.kept.home, "drawing", fail)
        uploads.errors[problems.hall] = error
        await problems.kept.show(await problems.kept.save())
        await problems.until(A_DAY + 65)

        assert problems.kind == kind
        assert "authSig" not in str(problems.issue())

    async def test_an_upload_that_never_ends(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        displays = LatestWins(hass)
        kept = problems.kept
        dashboard = await kept.save()
        await kept.studio.schedules.async_change(
            problems.hall, "Hall", {"dashboardId": dashboard["id"]}
        )

        async def go_to(minute: float) -> None:
            """Let a time come, and the upload begin that Studio tries then."""
            problems.go_to(minute)
            # An older upload counts as stuck by now, so without a reason to wait Studio
            # has just begun a new attempt.
            if kept.waits() is None:
                await displays.next_start()

        for quarter in range(4 * 24):
            await go_to(quarter * 15 + 0.2)
        assert problems.issue() is None
        for quarter in range(4 * 24, 4 * 27):
            await go_to(quarter * 15 + 0.2)

        assert problems.kind == "cannot_update_unknown"
        displays.finish(problems.hall)
        await kept.home.settle()
        assert problems.issue() is None

    async def test_a_drawing_that_never_ends(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        uploads = Uploads(hass)
        home = problems.kept.home
        home.held["X"] = asyncio.Event()
        dashboard = await problems.kept.save()
        await problems.kept.studio.schedules.async_change(
            problems.hall, "Hall", {"dashboardId": dashboard["id"]}
        )
        for quarter in range(4 * 26):
            problems.go_to(quarter * 15 + 0.2)
            await asyncio.sleep(0)

        assert not uploads.calls
        assert problems.kind == "cannot_update_unknown"

    async def test_quiet_hours_are_no_failure(
        self, problems: Problems, uploads: Uploads
    ) -> None:
        zone = dt_util.get_default_time_zone()
        # All day long, but for a minute an hour ago.
        times = [at(minute).astimezone(zone).time() for minute in (-60, -61)]
        begin, end = (moment.isoformat("minutes") for moment in times)
        quiet = {"from": begin, "to": end}
        problems.set_loaded(False)
        await problems.kept.show(await problems.kept.save(), quietHours=quiet)
        await problems.until(22 * HOUR)
        await problems.kept.studio.schedules.async_change(
            problems.hall, "Hall", {"quietHours": None}
        )

        await problems.until(30 * HOUR)

        assert problems.issue() is None
        assert not uploads.calls


def tell(
    failures: send_failures.DisplayFailures,
    ran: timedelta,
    *,
    is_automatic: bool,
) -> None:
    """Note after a failure that the user was told, if it is time."""
    if failures.is_worth_telling(ran, is_automatic=is_automatic):
        assert failures.failing is not None
        failures.failing = failures.failing._replace(is_reported=True)


def stored_and_read(
    failures: send_failures.DisplayFailures, ran: timedelta, start: timedelta
) -> send_failures.DisplayFailures:
    """Return what is left after a restart, on the clock of the next start."""
    entry = json.loads(json.dumps(failures.as_dict(ran)))
    restored = send_failures.restored_failures(entry, start)
    assert restored is not None
    return restored


class Minutes:
    """What the user should be told. It only adds up minutes in which Studio ran."""

    def __init__(self, *, is_automatic: bool) -> None:
        self.is_automatic = is_automatic
        self.forget()

    def forget(self) -> None:
        """Begin again after a picture that got there."""
        self.waits = False
        self.waited = self.quiet = 0
        self.forget_failures()

    def forget_failures(self) -> None:
        # Since the first failure.
        self.lasts: int | None = None
        self.sends = 0
        self.is_told = False

    def let_pass(self, minutes: int) -> None:
        if self.lasts is not None:
            self.lasts += minutes
        self.waited += minutes if self.waits else 0
        self.quiet = 0 if self.waits else self.quiet + minutes

    def begin(self) -> None:
        if self.quiet > (A_DAY if self.is_automatic else 8 * A_DAY):
            self.waited = 0
            if not (self.is_told and self.is_automatic):
                self.forget_failures()
        self.quiet = 0

    def fail(self, *, lasts: int = 0, sends: int = 1) -> None:
        self.begin()
        self.lasts = max(self.lasts or 0, lasts)
        self.sends += sends
        if self.lasts >= A_DAY and (self.is_automatic or self.sends > 1):
            self.is_told = True

    def wait(self) -> bool:
        self.begin()
        self.waits = True
        has_failed = self.waited >= A_DAY
        if has_failed:
            self.expire(sends=2)
        return has_failed

    def expire(self, *, sends: int = 1) -> None:
        self.fail(lasts=self.waited, sends=sends)
        self.waited = 0


def compare_a_course(chance: random.Random, *, is_automatic: bool) -> bool:
    """Return whether the user was told in a random course, as the model says too."""
    failures = send_failures.DisplayFailures()
    model = Minutes(is_automatic=is_automatic)
    ran = timedelta()
    was_told = False
    usual = chance.choice([30, 6 * HOUR, 20 * HOUR])
    kinds = chance.choice(
        ["failed", "waits", "failed waits", "waits waits lost", "waits restart"]
    ).split()
    for _ in range(25):
        longest = 9 * A_DAY if chance.random() < 0.03 else 2 * usual
        minutes = 10 * chance.randint(0, longest // 10)
        kind = chance.choice([*kinds, *kinds, "restart", "lost", "expired"])
        kind = "delivered" if chance.random() < 0.06 else kind
        ran += timedelta(minutes=minutes)
        model.let_pass(minutes)

        has_failed = kind == "failed" or (kind == "expired" and model.waits)
        if has_failed:
            reason = "upload_failed" if kind == "failed" else kind
            failures.note_failure(ran, at(0), reason, is_automatic=is_automatic)
        if kind == "failed":
            model.fail()
        elif has_failed:
            model.expire()
            model.waits = False
        elif kind == "waits":
            has_failed = failures.note_waiting(ran, at(0), is_automatic=is_automatic)
            assert has_failed is model.wait()
        elif kind == "delivered":
            failures = send_failures.DisplayFailures(tried=ran)
            model.forget()
        elif kind == "lost":
            failures.note_lost(ran)
            model.waits = False
        elif kind == "restart":
            # The clock of the next start shows anything.
            start = timedelta(minutes=chance.randint(0, 9999))
            failures = stored_and_read(failures, ran, start)
            ran = start
            model.waits = False
        if has_failed:
            tell(failures, ran, is_automatic=is_automatic)

        failing = failures.failing
        assert (failing is None) is (model.lasts is None)
        assert bool(failing and failing.is_reported) is model.is_told
        was_told = was_told or model.is_told
    return was_told


class TestHowLongAFailureCounts:
    """The rules alone, in hours in which Studio ran."""

    @pytest.mark.parametrize(
        ("is_automatic", "steps", "since", "is_told"),
        [
            (True, [("failed", 0)], 0, False),
            (True, [("failed", 0), ("failed", 23.9)], 0, False),
            (True, [("failed", 0), ("failed", 24)], 0, True),
            # The next attempt has to come soon enough.
            (True, [("failed", 0), ("failed", 24.1)], 24.1, False),
            (False, [("failed", 0), ("failed", 8 * 24)], 0, True),
            (False, [("failed", 0), ("failed", 8 * 24 + 1)], 8 * 24 + 1, False),
            # What the user was told stays, but not for good without refreshing.
            (True, [("failed", 0), ("failed", 24), ("failed", 99)], 0, True),
            (True, [("failed", 0), ("failed", 24), ("waits", 99)], 0, True),
            (False, [("failed", 0), ("failed", 24), ("waits", 216)], 0, True),
            (False, [("failed", 0), ("failed", 24), ("failed", 217)], 217, False),
            (False, [("failed", 0), ("failed", 24), ("waits", 217)], None, False),
            # A picture that waits is an attempt.
            (True, [("failed", 0), ("waits", 1), ("failed", 24.9)], 0, True),
            (True, [("failed", 0), ("waits", 1), ("expired", 25)], 0, True),
            # A day of waiting is a failure, with one picture or with many.
            (True, [("waits", 0), ("expired", 24)], 0, True),
            (True, [("waits", 0), ("expired", 23.99)], 0, True),
            (False, [("waits", 0), ("expired", 24)], 0, False),
            (True, [("waits", 0), ("failed", 5), ("expired", 24)], 0, True),
            (True, [("waits", 0), ("waits", 23)], None, False),
            (False, [("waits", 0), ("waits", 20), ("waits", 24)], 0, True),
            # The time in which none waits does not count.
            (True, [("waits", 0), ("lost", 1), ("waits", 24)], None, False),
            (True, [("waits", 0), ("lost", 12), ("waits", 14), ("waits", 24)], None, 0),
            (True, [("waits", 0), ("lost", 12), ("waits", 14), ("waits", 26)], 0, True),
            (
                False,
                [("waits", 0), ("lost", 1), ("waits", 99), ("waits", 121)],
                None,
                0,
            ),
            (
                False,
                [("waits", 0), ("lost", 1), ("waits", 99), ("waits", 122)],
                0,
                True,
            ),
            (
                False,
                [("waits", 0), ("lost", 9), ("waits", 999), ("waits", 1022)],
                None,
                0,
            ),
            (
                True,
                [("waits", 0), ("lost", 1), ("failed", 9), ("failed", 26)],
                9,
                False,
            ),
        ],
    )
    @pytest.mark.parametrize("is_restarted", [False, True])
    def test_since_when(
        self,
        is_automatic: bool,  # noqa: FBT001
        steps: list[tuple[str, float]],
        since: float | None,
        is_told: bool,  # noqa: FBT001
        is_restarted: bool,  # noqa: FBT001
    ) -> None:
        failures = send_failures.DisplayFailures()
        begin = timedelta(hours=5)
        for kind, hour in steps:
            ran, now = begin + timedelta(hours=hour), at(hour * HOUR)
            has_failed = kind in ("failed", "expired")
            if kind == "waits":
                has_failed = failures.note_waiting(ran, now, is_automatic=is_automatic)
            elif kind == "lost":
                failures.note_lost(ran)
            else:
                reason = "expired" if kind == "expired" else "upload_failed"
                failures.note_failure(ran, now, reason, is_automatic=is_automatic)
            if has_failed:
                tell(failures, ran, is_automatic=is_automatic)
            # A picture that waits would not outlive it.
            is_waiting = failures.waiting and failures.waiting.resumed is not None
            if is_restarted and not is_waiting:
                failures = stored_and_read(failures, ran, timedelta(hours=1))
                begin = timedelta(hours=1 - hour)

        failing = failures.failing
        expected = None if since is None else at(since * HOUR)
        assert (failing and failing.since) == expected
        assert bool(failing and failing.is_reported) is bool(is_told)

    def test_many_courses(self) -> None:
        """Compare them with a model that only adds up minutes."""
        chance = random.Random(15)  # noqa: S311 - it has to be the same each time
        told = 0
        for _ in range(1000):
            told += compare_a_course(chance, is_automatic=chance.random() < 0.5)
        assert 200 < told < 800

    def test_what_is_worth_a_write(self) -> None:
        failures = send_failures.DisplayFailures()
        written = []
        for minute, reason in [
            (0, "display_unavailable"),
            # The second one is news, since a single one may not count.
            (15, "display_unavailable"),
            (30, "display_unavailable"),
            (45, "dashboard_broken"),
            (60, "dashboard_broken"),
            (105, "dashboard_broken"),
        ]:
            ran = timedelta(minutes=minute)
            failures.note_failure(ran, at(minute), reason, is_automatic=True)
            if failures.needs_storing(ran):
                written.append(minute)

        assert written == [0, 15, 45, 105]


class TestWhatKeepsAPictureBack:
    async def test_a_display_that_is_not_loaded(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        uploads = Uploads(hass)
        problems.set_loaded(False)
        await problems.kept.show(await problems.kept.save())

        await problems.until(A_DAY - 1)
        assert problems.issue() is None
        await problems.until(A_DAY + 20)
        assert problems.kind == "cannot_update_not_loaded"

        problems.set_loaded(True)
        await problems.until(A_DAY + 40)
        assert uploads.pictures
        assert problems.issue() is None

    async def test_one_that_was_away_twice_and_shows_the_same_all_the_time(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        """The picture did not change, so nothing is delivered in between."""
        uploads = Uploads(hass)
        await problems.kept.show(await problems.kept.save())
        await problems.until(HOUR - 1)
        for day in range(3):
            problems.set_loaded(False)
            await problems.until(day * A_DAY + 2 * HOUR)
            problems.set_loaded(True)
            await problems.until((day + 1) * A_DAY)

        assert len(uploads.calls) == 1
        assert problems.issue() is None

    async def test_a_broken_dashboard(
        self,
        hass: HomeAssistant,
        problems: Problems,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        Uploads(hass)
        kept = problems.kept
        await kept.show(await kept.save())
        with monkeypatch.context() as broken:
            break_dashboard(kept.studio, broken)
            await problems.until(A_DAY + 90)
            assert problems.kind == "cannot_update_not_drawn"
        kept.studio.dashboards.revalidate(kept.studio.widgets)
        kept.measure(21)
        await problems.until(A_DAY + 120)

        assert problems.issue() is None

    async def test_a_dashboard_that_was_deleted(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        Uploads(hass)
        kept = problems.kept
        dashboard = await kept.save()
        await kept.show(dashboard)
        await kept.studio.dashboards.async_delete(dashboard["id"])
        await problems.until(A_DAY + 90)

        assert problems.kind == "cannot_update_no_dashboard"

    async def test_a_dashboard_of_another_size(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        Uploads(hass)
        kept = problems.kept
        dashboard = await kept.save()
        await kept.show(dashboard)
        width, height = SMALL
        display = {"width": width, "height": height, "rotation": 0, "palette": "bw"}
        await kept.change(dashboard, display=display, items=[])
        await problems.until(A_DAY + 90)

        assert problems.kind == "cannot_update_wrong_size"

    async def test_a_draft_is_no_failure(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        Uploads(hass)
        dashboard = await problems.kept.save()
        await problems.kept.show(dashboard)
        await problems.kept.change(dashboard, status="draft")
        await problems.until(2 * A_DAY)

        assert problems.issue() is None


async def test_a_display_that_is_held_back_is_seldom_written(
    hass: HomeAssistant, problems: Problems, monkeypatch: pytest.MonkeyPatch
) -> None:
    Uploads(hass)
    times = problems.kept.studio.delivery_times
    data = times._data
    written: list[dict[str, Any]] = []

    def count() -> dict[str, Any]:
        written.append(data())
        return written[-1]

    monkeypatch.setattr(times._save, "_get_data", count)
    await problems.kept.show(await problems.kept.save())
    problems.set_loaded(False)
    await problems.until(3 * HOUR)
    written.clear()
    await problems.until(23 * HOUR)
    # Nothing is new, but a crash should not lose more than an hour.
    assert 10 <= len(written) <= 20
    written.clear()

    # The message itself is stored at once, so a crash does not take it away.
    while problems.issue() is None:
        await problems.until(problems.kept.minute + 1)
    await problems.until(problems.kept.minute + 16)

    assert problems.issue() is not None
    stored = written[-1]["displays"][problems.hall]
    assert stored["failing"]["reported"] is True
    assert len(written) <= 5


class TestASleepingDisplay:
    async def test_newer_pictures_all_the_time(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """None of them ever expires, because the next one replaces it."""
        kept = problems.kept
        await kept.show(await kept.save())
        values = iter(range(1000))

        def change() -> None:
            kept.measure(next(values))

        await problems.until(A_DAY - 1, change)
        assert len(sleeping.uploads) > 20
        assert problems.issue() is None
        await problems.until(A_DAY + 65, change)
        assert problems.kind == "cannot_update_not_reached"

        sleeping.wake(problems.hall)
        await kept.settle()
        assert problems.issue() is None

    async def test_one_that_wakes_up_now_and_then(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        kept = problems.kept
        await kept.show(await kept.save())
        values = iter(range(1000))
        for part in range(1, 6):
            await problems.until(part * 14 * HOUR, lambda: kept.measure(next(values)))
            sleeping.wake(problems.hall)
            sleeping.asleep.add(problems.hall)

        assert problems.issue() is None

    async def test_the_same_picture_for_a_day(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        await problems.until(A_DAY)
        assert len(sleeping.uploads) == 1
        assert problems.issue() is None

        await problems.kept.until(A_DAY + 0.2)
        sleeping.drop(problems.hall)
        await problems.kept.home.settle()

        assert problems.kind == "cannot_update_not_reached"

    async def test_the_picture_of_another_sender(
        self, hass: HomeAssistant, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """It took the place of the first one, and the display woke up for it."""
        kept = problems.kept
        await kept.show(await kept.save(), longestMinutes=7 * A_DAY)
        await problems.until(5)
        await outside(
            hass,
            "upload_image",
            device_id=problems.hall,
            image=media("local/cat.png"),
        )
        sleeping.wake(problems.hall)
        await problems.until(A_DAY + 5)
        sleeping.asleep.add(problems.hall)
        kept.measure(21)
        await kept.settle()

        assert len(sleeping.uploads) == 3
        assert problems.issue() is None

    async def test_another_sender_after_a_newer_upload_that_failed(
        self, hass: HomeAssistant, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """The older picture still waited, and that wait is over."""
        x, y = await problems.kept.save("X"), await problems.kept.save("Y")
        await problems.send_by_hand(x)
        await problems.until(5)
        sleeping.error = HacsUploadError("BLE timeout")
        await problems.send_by_hand(y)
        sleeping.error = None
        await problems.until(10)
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=problems.hall, image=cat)
        await problems.until(20)
        sleeping.wake(problems.hall)
        sleeping.asleep.add(problems.hall)
        await problems.until(3 * A_DAY)
        await problems.send_by_hand(x)

        assert sleeping.waiting
        assert problems.issue() is None

    @pytest.mark.parametrize("is_automatic", [False, True])
    async def test_a_picture_whose_end_nobody_told(
        self,
        hass: HomeAssistant,
        problems: Problems,
        sleeping: SleepingDisplays,
        is_automatic: bool,  # noqa: FBT001
    ) -> None:
        """Without its entities, nobody sees that another sender replaced it."""
        for kind in ("image", "binary_sensor"):
            sleeping.remove_entity(problems.hall, kind)
        dashboard = await problems.kept.save()
        if is_automatic:
            await problems.kept.show(dashboard, longestMinutes=2 * A_DAY)
        else:
            await problems.send_by_hand(dashboard)
        await problems.until(10)
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=problems.hall, image=cat)
        await problems.until(20)
        sleeping.wake(problems.hall)
        sleeping.asleep.add(problems.hall)
        await problems.until(2 * A_DAY + HOUR)
        if not is_automatic:
            await problems.send_by_hand(dashboard)

        assert sleeping.waiting
        assert problems.issue() is None

    async def test_the_same_picture_in_vain_again_and_again(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """It is awake now and then, but five attempts fail each time."""
        await problems.kept.show(await problems.kept.save())
        for hour in (5, 23.5):
            await problems.until(hour * HOUR)
            sleeping.drop(problems.hall)
            await problems.kept.home.settle()
        assert problems.issue() is None
        await problems.until(A_DAY + 5)
        sleeping.drop(problems.hall)
        await problems.kept.home.settle()

        assert problems.kind == "cannot_update_not_reached"


class TestWithoutRefreshing:
    async def test_one_failure_by_hand(
        self, problems: Problems, uploads: Uploads, call: Call
    ) -> None:
        answer = await call("send_to_device", dashboard=await problems.kept.save())
        assert not answer["success"]
        assert uploads.calls
        await problems.until(3 * A_DAY)

        assert problems.issue() is None

    async def test_one_refused_in_the_menu_of_the_editor_counts_like_any_other(
        self, problems: Problems, call: Call
    ) -> None:
        dashboard = await problems.kept.save()
        problems.set_loaded(False)

        async def choose_it() -> None:
            answer = await call(
                "send_to_displays", dashboard=dashboard, device_ids=[problems.hall]
            )
            assert "error" in answer["result"]["results"][0]

        await choose_it()
        await problems.until(A_DAY + 5)
        assert problems.issue() is None
        [send] = problems.kept.studio.send_log.sends(problems.hall)
        assert (send.cause.kind, send.result) == ("person", "failed")
        assert send.reason == "display_unavailable"

        await choose_it()
        assert problems.kind == "cannot_update_not_loaded"

    async def test_one_picture_by_hand_that_expires_after_a_day(
        self, problems: Problems, sleeping: SleepingDisplays, call: Call
    ) -> None:
        await by_hand(call, await problems.kept.save())
        await problems.until(A_DAY + 0.2)
        sleeping.drop(problems.hall)
        await problems.until(A_DAY + 5)

        assert problems.hall in problems.kept.studio.delivery_times.failures
        assert problems.issue() is None

    async def test_a_picture_by_hand_that_was_lost(
        self, hass: HomeAssistant, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        person = SendRequest("person", force=True, context=None)
        dashboard = await problems.kept.save()
        await async_send_dashboard(hass, dashboard, [problems.hall], person)
        sleeping.waiting.clear()
        sleeping.tell_waiting(problems.hall)
        await problems.until(3 * A_DAY)

        await async_send_dashboard(hass, dashboard, [problems.hall], person)

        assert len(sleeping.uploads) == 2
        assert problems.issue() is None

    async def test_the_uploads_of_an_automation_that_never_end(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        displays = LatestWins(hass)
        dashboard = await problems.kept.save()
        asked = []
        for quarter in range(4 * 25):
            problems.go_to(quarter * 15 + 0.2)
            asked.append(hass.async_create_task(problems.kept.home.ask(dashboard)))
            await displays.next_start()
        # The newer upload ended the last but one.
        await asked[-2]
        assert problems.kind == "cannot_update_unknown"

        displays.finish(problems.hall)
        await asyncio.gather(*asked)
        await problems.kept.home.settle()
        assert problems.issue() is None

    async def test_an_automation(self, problems: Problems, uploads: Uploads) -> None:
        dashboard = await problems.kept.save()
        for hour in range(26):
            await problems.until(hour * HOUR)
            with pytest.raises(Exception, match="BLE timeout"):
                await problems.kept.home.ask(dashboard)
            assert (problems.issue() is not None) is (hour >= 24)
        uploads.errors.clear()

        await problems.kept.home.ask(dashboard)

        assert problems.issue() is None

    @pytest.mark.usefixtures("sleeping")
    async def test_an_automation_and_a_display_that_never_wakes_up(
        self, problems: Problems
    ) -> None:
        x, y = await problems.kept.save("X"), await problems.kept.save("Y")
        for hour in range(12):
            await problems.ask_each_hour(x, range(2 * hour, 2 * hour + 1))
            await problems.ask_each_hour(y, range(2 * hour + 1, 2 * hour + 2))
        assert problems.issue() is None

        await problems.until(A_DAY + 1)
        await problems.kept.home.ask(x)

        assert problems.kind == "cannot_update_not_reached"

    async def test_an_automation_and_restarts_each_night(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """OpenDisplay forgets the picture each time, but the next one follows."""
        x, y = await problems.kept.save("X"), await problems.kept.save("Y")
        for hour in range(2 * 24):
            await problems.ask_each_hour((x, y)[hour % 2], range(hour, hour + 1))
            if hour % 24 == 3:
                sleeping.waiting.clear()
                await problems.restart()

        assert problems.kind == "cannot_update_not_reached"

    @pytest.mark.parametrize("is_restart", [False, True])
    async def test_two_pictures_that_opendisplay_forgot(
        self,
        problems: Problems,
        sleeping: SleepingDisplays,
        is_restart: bool,  # noqa: FBT001
    ) -> None:
        """Nobody knows whether the display woke up in the days after that."""
        x, y = await problems.kept.save("X"), await problems.kept.save("Y")
        await problems.send_by_hand(x)
        await problems.until(5)
        await problems.send_by_hand(y)
        await problems.until(15)
        sleeping.waiting.clear()
        if is_restart:
            await problems.restart()
        else:
            sleeping.tell_waiting(problems.hall)
        await problems.until(5 * A_DAY)
        await problems.send_by_hand(x)

        assert problems.issue() is None

    @pytest.mark.usefixtures("uploads")
    async def test_an_automation_once_a_day_and_nights_without_home_assistant(
        self, problems: Problems
    ) -> None:
        dashboard = await problems.kept.save()
        for day in range(3):
            await problems.until(day * A_DAY)
            await problems.send_by_hand(dashboard)
            assert (problems.issue() is not None) is (day == 2)
            night = day * A_DAY + 15 * HOUR
            await problems.be_off(night, night + 2 * HOUR)

    async def test_an_automation_once_a_day_and_a_display_that_sleeps_for_good(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        x, y = await problems.kept.save("X"), await problems.kept.save("Y")
        for day in range(3):
            await problems.until(day * A_DAY)
            await problems.send_by_hand((x, y)[day % 2])
            assert (problems.issue() is not None) is (day == 2)
            await problems.until(day * A_DAY + 15 * HOUR)
            sleeping.waiting.clear()
            await problems.restart()

    async def test_a_picture_that_waits_long_after_the_last_failure(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        dashboard = await problems.kept.save()
        sleeping.error = HacsUploadError("BLE timeout")
        for hour in range(26):
            await problems.until(hour * HOUR)
            await problems.send_by_hand(dashboard)
        await problems.until(10 * A_DAY)
        assert problems.issue() is not None
        sleeping.error = None
        await problems.send_by_hand(dashboard)

        assert sleeping.waiting
        assert problems.issue() is None

    @pytest.mark.usefixtures("uploads")
    async def test_an_automation_once_a_week(self, problems: Problems) -> None:
        """It fails a few seconds later each time."""
        dashboard = await problems.kept.save()
        for week in range(3):
            await problems.until(week * (7 * A_DAY + 0.5))
            await problems.send_by_hand(dashboard)
            assert (problems.issue() is not None) is (week > 0)

    @pytest.mark.parametrize(("days", "is_told"), [(6, True), (19, False)])
    async def test_two_failures_far_from_each_other(
        self,
        problems: Problems,
        uploads: Uploads,
        days: int,
        is_told: bool,  # noqa: FBT001
    ) -> None:
        dashboard = await problems.kept.save()
        await problems.send_by_hand(dashboard)
        await problems.until(days * A_DAY)
        await problems.send_by_hand(dashboard)

        assert len(uploads.calls) == 2
        assert (problems.issue() is not None) is is_told

    async def test_refreshing_after_an_old_failure(
        self, problems: Problems, uploads: Uploads
    ) -> None:
        dashboard = await problems.kept.save()
        change = problems.kept.studio.schedules.async_change
        await change(
            problems.hall, "Hall", {"dashboardId": dashboard["id"], "automatic": False}
        )
        await problems.send_by_hand(dashboard)
        # Less than a day, so only the choice of the user can tell the difference.
        await problems.until(23 * HOUR)
        await change(problems.hall, "Hall", {"automatic": True})
        await problems.until(2 * A_DAY - 2 * HOUR)

        assert len(uploads.calls) > 2
        assert problems.issue() is None
        await problems.until(2 * A_DAY + 5)
        assert problems.issue() is not None

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize(("days", "is_told"), [(7, True), (9, False)])
    async def test_an_automation_that_was_stopped(
        self,
        problems: Problems,
        days: int,
        is_told: bool,  # noqa: FBT001
    ) -> None:
        dashboard = await problems.kept.save()
        for hour in range(26):
            await problems.until(hour * HOUR)
            await problems.send_by_hand(dashboard)
        await problems.until((days + 1) * A_DAY + HOUR)
        assert problems.issue() is not None
        await problems.restart()

        assert (problems.issue() is not None) is is_told
        assert bool(problems.kept.studio.delivery_times.failures) is is_told

    async def test_an_older_send_that_fails_after_a_newer_one_got_there(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        Uploads(hass)
        await problems.kept.home.ask(await problems.kept.save())
        for hour in (1, 30):
            await problems.until(hour * HOUR)
            problems.note_failure(-1, "upload_failed")

        assert problems.issue() is None


class TestWhatEndsIt:
    @pytest.fixture(autouse=True)
    async def has_failed_for_a_day(self, problems: Problems, uploads: Uploads) -> None:
        assert uploads.errors
        await problems.kept.show(await problems.kept.save())
        await problems.until(A_DAY + 65)
        assert problems.issue() is not None

    async def test_the_refreshing_is_turned_off(self, problems: Problems) -> None:
        change = problems.kept.studio.schedules.async_change
        await change(problems.hall, "Hall", {"minimumMinutes": 5})
        assert problems.issue() is not None

        await change(problems.hall, "Hall", {"automatic": False})
        assert problems.issue() is None
        await change(problems.hall, "Hall", {"automatic": True})

        await problems.until(2 * A_DAY + 30)
        assert problems.issue() is None
        await problems.until(2 * A_DAY + 150)
        assert problems.issue() is not None

    async def test_another_dashboard(self, problems: Problems) -> None:
        await problems.kept.show(await problems.kept.save("Y"))
        assert problems.issue() is None
        await problems.until(2 * A_DAY)
        assert problems.issue() is None

    async def test_the_display_is_removed(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        dr.async_get(hass).async_remove_device(problems.hall)
        await problems.kept.home.settle()
        assert problems.issue() is None

    async def test_the_display_is_disabled(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        entry = entry_of(hass, problems.hall)
        problems.set_loaded(False)
        await hass.config_entries.async_set_disabled_by(
            entry.entry_id, ConfigEntryDisabler.USER
        )
        assert problems.issue() is None
        await problems.until(3 * A_DAY)
        assert problems.issue() is None

    async def test_the_display_is_ignored(
        self, hass: HomeAssistant, problems: Problems
    ) -> None:
        entry = entry_of(hass, problems.hall)
        object.__setattr__(entry, "source", SOURCE_IGNORE)
        hass.config_entries.async_update_entry(entry, title="Ignored")
        await problems.kept.home.settle()
        assert problems.issue() is None

    async def test_studio_is_removed(
        self,
        hass: HomeAssistant,
        problems: Problems,
        studio_entry: MockConfigEntry,
    ) -> None:
        await hass.config_entries.async_remove(studio_entry.entry_id)
        assert problems.issue() is None


async def test_the_page_after_a_day(
    hass: HomeAssistant, problems: Problems, uploads: Uploads
) -> None:
    """A new name is shown, and what the user ignored stays ignored."""
    await problems.kept.show(await problems.kept.save())
    await problems.until(A_DAY + 65)
    ir.async_ignore_issue(hass, DOMAIN, problems.issue_id, ignore=True)
    before = problems.issue()
    assert before is not None

    dr.async_get(hass).async_update_device(problems.hall, name_by_user="Attic")
    await problems.kept.home.settle()
    assert problems.placeholders["display"] == "Attic"
    await problems.until(A_DAY + 5 * HOUR)

    after = problems.issue()
    assert after is not None
    assert after.dismissed_version == before.dismissed_version is not None


async def test_a_failure_without_a_word(problems: Problems) -> None:
    problems.note_failure(0, "display_failed")
    await problems.until(A_DAY + 1)
    problems.note_failure(A_DAY, "display_failed")

    assert problems.kind == "cannot_update_unknown"


async def test_a_stop_of_home_assistant_is_no_failure(
    hass: HomeAssistant, problems: Problems
) -> None:
    problems.note_failure(0, "upload_stopped")
    await problems.until(A_DAY + 1)
    hass.set_state(CoreState.stopping)
    problems.note_failure(A_DAY, "upload_stopped")
    hass.set_state(CoreState.running)

    assert problems.issue() is None


async def test_an_error_here_changes_no_send(
    hass: HomeAssistant,
    problems: Problems,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    uploads = Uploads(hass)

    def fail(*_arguments: Any) -> None:
        raise ValueError("broken")

    monkeypatch.setattr(send_failures.DisplayFailures, "note_failure", fail)
    problems.set_loaded(False)
    await problems.kept.show(await problems.kept.save())
    await problems.until(20)
    assert "Could not note" in caplog.text
    problems.set_loaded(True)
    await problems.until(40)

    assert uploads.pictures


class TestAfterARestart:
    @pytest.mark.usefixtures("uploads")
    async def test_the_day_goes_on(
        self, problems: Problems, hass_storage: dict[str, Any]
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        await problems.until(12 * HOUR)
        await problems.restart()
        await problems.until(A_DAY - 1)
        assert problems.issue() is None
        await problems.until(A_DAY + 65)
        assert problems.issue() is not None

        await problems.until(30 * HOUR)
        await problems.restart()

        since = dt_util.as_local(at(0.1)).strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] == since
        assert "authSig" not in json.dumps(hass_storage[DELIVERIES_KEY])

    async def test_a_display_that_sleeps_all_the_time(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        kept = problems.kept
        await kept.show(await kept.save())
        values = iter(range(1000))

        def change() -> None:
            kept.measure(next(values))

        await problems.until(12 * HOUR, change)
        sleeping.waiting.clear()
        await problems.restart()
        await problems.until(A_DAY + 65, change)

        assert problems.kind == "cannot_update_not_reached"

    async def test_a_picture_waited_before_home_assistant_was_off(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        kept = problems.kept
        await kept.show(await kept.save())
        kept.measure(1)
        await problems.until(30)
        sleeping.waiting.clear()
        await problems.be_off(30, 23.5 * HOUR)
        for quarter in range(1, 9):
            kept.measure(quarter + 1)
            await problems.until(23.5 * HOUR + quarter * 15)

        assert sleeping.waiting
        assert problems.issue() is None

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("end", [23.75 * HOUR, 5 * A_DAY])
    async def test_only_the_time_counts_in_which_home_assistant_ran(
        self, problems: Problems, end: float
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        since = dt_util.as_local(at(0.1)).strftime("%Y-%m-%d %H:%M")
        await problems.be_off(0.5, end)
        await problems.until(end + A_DAY - 5)
        assert problems.issue() is None
        await problems.until(end + A_DAY + 65)
        assert problems.placeholders["since"] == since

    @pytest.mark.parametrize("changes_every", [None, A_DAY, HOUR])
    async def test_a_display_that_sleeps_for_good_and_a_restart_each_night(
        self, problems: Problems, sleeping: SleepingDisplays, changes_every: int | None
    ) -> None:
        kept = problems.kept
        await kept.show(await kept.save())

        def pass_time() -> None:
            if changes_every:
                # Once a day that is three hours after the restart.
                kept.measure((kept.minute + 4 * HOUR) // changes_every)
            waiting = sleeping.waiting.get(problems.hall)
            if waiting and dt_util.utcnow().timestamp() >= waiting.expires_at:
                sleeping.drop(problems.hall)

        for day in range(3):
            assert day < 2 or problems.kind == "cannot_update_not_reached"
            night = day * A_DAY + 17 * HOUR
            await problems.until(night, pass_time)
            assert day > 0 or problems.issue() is None
            sleeping.waiting.clear()
            await problems.be_off(night, night + 3)

    async def test_a_draft_after_a_restart(
        self, problems: Problems, sleeping: SleepingDisplays
    ) -> None:
        """A picture waited for half an hour, and then nothing was wanted."""
        kept = problems.kept
        dashboard = await kept.save()
        await kept.show(dashboard)
        await problems.until(30)
        dashboard = await kept.change(dashboard, status="draft")
        sleeping.waiting.clear()
        await problems.restart()
        await problems.until(30 * HOUR)
        await kept.change(dashboard, status="ready")
        await problems.until(30 * HOUR + 2)

        assert sleeping.waiting
        assert problems.issue() is None

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("end", [A_DAY + 10 * HOUR, 9 * A_DAY])
    async def test_a_message_from_before_home_assistant_was_off_stays(
        self, problems: Problems, end: int
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        await problems.until(A_DAY + 65)
        since = problems.placeholders["since"]
        await problems.be_off(A_DAY + 65, end)
        for hour in range(4):
            await problems.until(end + hour * HOUR + 1)
            assert problems.placeholders["since"] == since

    @pytest.mark.usefixtures("uploads")
    async def test_a_message_stays_while_the_dashboard_is_a_draft(
        self, problems: Problems
    ) -> None:
        dashboard = await problems.kept.save()
        await problems.kept.show(dashboard)
        await problems.until(A_DAY + 65)
        await problems.kept.change(dashboard, status="draft")
        await problems.until(11 * A_DAY)
        await problems.restart()

        assert problems.issue() is not None

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("change", ["removed", "ignored", "disabled"])
    async def test_a_display_that_went_while_studio_did_not_run(
        self,
        hass: HomeAssistant,
        problems: Problems,
        monkeypatch: pytest.MonkeyPatch,
        change: str,
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        await problems.until(A_DAY + 65)
        old = problems.kept.studio.update_problems
        monkeypatch.setattr(old, "_look_again", lambda _device_id: None)
        times = problems.kept.studio.delivery_times
        await times._store.async_save(times._data())
        entry = entry_of(hass, problems.hall)
        if change == "removed":
            dr.async_get(hass).async_remove_device(problems.hall)
        elif change == "ignored":
            object.__setattr__(entry, "source", SOURCE_IGNORE)
        else:
            problems.set_loaded(False)
            await hass.config_entries.async_set_disabled_by(
                entry.entry_id, ConfigEntryDisabler.USER
            )
        await problems.kept.home.settle()
        assert problems.issue() is not None

        await problems.restart(is_crash=True)

        assert problems.issue() is None
        assert not problems.kept.studio.delivery_times.failures

    @pytest.mark.parametrize(
        "entry",
        [
            # Neither has the times that count.
            {"failing": {**A_FAILURE, "lasts": None}, "quiet": 0},
            {"waiting": {"since": at(-99).isoformat(), "until": at(0).isoformat()}},
            {"waiting": {"since": at(-99).isoformat(), "waited": -1}, "quiet": 0},
            {"failing": {**A_FAILURE, "words": 5}, "quiet": 0},
            {"failing": {**A_FAILURE, "reason": "magic"}, "quiet": 0},
            {
                "failing": {**A_FAILURE, "since": "0001-01-01T00:00:00+00:00"},
                "quiet": 0,
            },
            {"failing": {**A_FAILURE, "lasts": 86399999990000.0}, "quiet": 0},
            {"failing": A_FAILURE, "quiet": 86399999000000.0},
        ],
    )
    async def test_what_cannot_be_read(
        self,
        problems: Problems,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        entry: dict[str, Any],
    ) -> None:
        display = {"lastDeliveredAt": at(-5).isoformat(), "sends": [], **entry}
        data = {"displays": {problems.hall: display}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": data}

        await problems.restart(is_crash=True)

        assert problems.issue() is None
        assert caplog.text.count("The failures of 1 displays could not be read") == 1

    async def test_an_error_with_one_display(
        self,
        problems: Problems,
        hass_storage: dict[str, Any],
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """The others get their message, and Studio starts."""
        broken = add_display(problems.hass, "Den")
        displays = {
            device_id: {"sends": [], "failing": A_FAILURE, "quiet": 0}
            for device_id in (broken, problems.hall)
        }
        data = {"version": 1, "data": {"displays": displays}}
        hass_storage[DELIVERIES_KEY] = data
        kind = type(problems.kept.studio.update_problems)
        show = kind._show

        def fail_for_one(self: Any, device_id: str) -> None:
            if device_id == broken:
                raise ValueError("odd")
            show(self, device_id)

        monkeypatch.setattr(kind, "_show", fail_for_one)
        await problems.restart(is_crash=True)

        assert problems.kind == "cannot_update_unknown"


class TestAClockThatJumps:
    """Home Assistant can start with an old clock, and set it right a little later."""

    @pytest.fixture
    def jump(
        self, problems: Problems, monkeypatch: pytest.MonkeyPatch
    ) -> Callable[[float], None]:
        """Let the clock on the wall jump. In a test the other one follows it."""
        jumped = 0.0

        def jump(minutes: float) -> None:
            nonlocal jumped
            jumped += minutes * 60
            problems.kept.minute += minutes
            problems.kept.home.clock.move_to(at(problems.kept.minute))

        monkeypatch.setattr(
            send_failures, "monotonic", lambda: time.monotonic() - jumped
        )
        return jump

    @pytest.mark.usefixtures("uploads")
    async def test_ahead_after_a_failure(
        self, problems: Problems, jump: Callable[[float], None]
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        await problems.until(20)
        jump(30 * HOUR)
        await problems.until(30 * HOUR + A_DAY - 5)
        assert problems.issue() is None
        await problems.until(30 * HOUR + A_DAY + 65)
        assert problems.issue() is not None

    async def test_ahead_while_a_picture_waits(
        self,
        problems: Problems,
        sleeping: SleepingDisplays,
        jump: Callable[[float], None],
    ) -> None:
        await problems.kept.show(await problems.kept.save())
        await problems.until(5)
        jump(30 * HOUR)
        sleeping.drop(problems.hall)
        await problems.kept.home.settle()
        problems.kept.measure(1)
        await problems.until(31 * HOUR)

        assert problems.hall in problems.kept.studio.delivery_times.failures
        assert problems.issue() is None

    async def test_back_after_a_picture_was_stored(
        self,
        problems: Problems,
        sleeping: SleepingDisplays,
        hass_storage: dict[str, Any],
    ) -> None:
        """The clock was a year ahead then."""
        kept = problems.kept
        await kept.show(await kept.save())
        future = at(365 * A_DAY).isoformat()
        waiting = {"since": future, "waited": 60}
        entry = {"sends": [], "waiting": waiting, "quiet": 0}
        data = {"displays": {problems.hall: entry}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": data}
        sleeping.waiting.clear()
        await problems.restart(is_crash=True)
        await problems.until(A_DAY + 65, lambda: kept.measure(kept.minute))

        assert problems.kind == "cannot_update_not_reached"
        now = dt_util.as_local(dt_util.utcnow()).strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] <= now

    async def test_back_after_a_message(
        self, problems: Problems, hass_storage: dict[str, Any]
    ) -> None:
        failures = send_failures.DisplayFailures()
        failures.note_failure(
            timedelta(), at(365 * A_DAY), "upload_failed", is_automatic=True
        )
        tell(failures, timedelta(days=1), is_automatic=True)
        entry = {"sends": [], **failures.as_dict(timedelta(days=1))}
        data = {"displays": {problems.hall: entry}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": data}
        await problems.restart(is_crash=True)

        a_day_ago = dt_util.as_local(dt_util.utcnow()) - timedelta(days=1)
        shown = a_day_ago.strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] == shown

    @pytest.mark.usefixtures("uploads")
    async def test_wrong_for_one_failure(self, problems: Problems) -> None:
        problems.note_failure(0, "upload_failed")
        await problems.until(20 * HOUR)
        problems.note_failure(-1000 * A_DAY, "upload_failed")
        await problems.until(A_DAY + 5)
        problems.note_failure(A_DAY + 5, "upload_failed")

        first = dt_util.as_local(at(0)).strftime("%Y-%m-%d %H:%M")
        assert problems.placeholders["since"] == first


def test_every_text_is_there() -> None:
    files = [
        COMPONENT / "strings.json",
        *sorted((COMPONENT / "translations").glob("*.json")),
    ]
    issues = {
        file.stem: json.loads(file.read_text("utf-8"))["issues"] for file in files
    }
    assert issues.keys() == {"strings", "en", "de", "pl"}
    kinds = {
        "cannot_update_failed",
        "cannot_update_no_dashboard",
        "cannot_update_not_drawn",
        "cannot_update_not_loaded",
        "cannot_update_not_reached",
        "cannot_update_unknown",
        "cannot_update_wrong_size",
    }
    for language, texts in issues.items():
        # Home Assistant shows English for what Polish lacks.
        assert texts.keys() <= kinds if language == "pl" else texts.keys() == kinds
        for kind, text in texts.items():
            names = set(re.findall(r"\{(\w+)\}", text["title"] + text["description"]))
            words = {"words"} if kind == "cannot_update_failed" else set()
            assert names == {"display", "since", "page"} | words
