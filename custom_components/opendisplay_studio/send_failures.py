"""
Since when a display could not be updated, and why.

Only the time counts in which Studio ran and the display was not paused. So a pause, a
stop of Home Assistant and a clock that jumps change nothing, and `ran` stands for the
time on such a clock everywhere here, see `DisplayClock`.

It knows nothing of Home Assistant, so it can be tested as a table. What to do about it
is decided in `update_problems.py`.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from time import monotonic
from typing import Any, Final, NamedTuple

from .send_history import stored_moment

ZERO: Final = timedelta()
# After this time the user is told. It is a minute less than a day, because OpenDisplay
# measures the day that a picture waits with another clock.
LASTING: Final = timedelta(hours=24) - timedelta(minutes=1)
# A failure says nothing about the time after it. If nobody tried again for this long,
# the next one begins anew: with refreshing, and without. An automation may send once a
# week, and never to the second.
REFRESHING_PAUSE: Final = timedelta(hours=24)
OTHER_PAUSE: Final = timedelta(days=8)
# How often the times are stored if nothing else is new.
STORING_INTERVAL: Final = timedelta(hours=1)
# What is stored beyond that is damaged. A clock that was never set shows 1970.
LONGEST_DURATION: Final = timedelta(days=100 * 365)
EARLIEST: Final = datetime.fromtimestamp(0, UTC)
# What counts as a failure, and which text explains it. The keys are those of the log
# and of `HoldReason`. A Draft is none, and neither is a stop of Home Assistant.
KINDS: Final = {
    "dashboard_broken": "not_drawn",
    "dashboard_missing": "no_dashboard",
    "dashboard_unknown": "no_dashboard",
    "display_failed": "failed",
    "display_size": "wrong_size",
    "display_unavailable": "not_loaded",
    "expired": "not_reached",
    "not_delivered": "not_reached",
    "not_ended": "unknown",
    "picture_not_read": "unknown",
    "render_failed": "not_drawn",
    "upload_failed": "unknown",
    "upload_stopped": "unknown",
}


def running_time() -> timedelta:
    """Return the time on a clock that never jumps. Each start has another one."""
    return timedelta(seconds=monotonic())


@dataclass(slots=True)
class DisplayClock:
    """Runs like `running_time`, but stands still while the display is paused."""

    # How long the pauses took that are over.
    paused: timedelta = ZERO
    stopped_at: timedelta | None = None

    def read(self) -> timedelta:
        """Return the time that counts."""
        ran = running_time() if self.stopped_at is None else self.stopped_at
        return ran - self.paused

    def set_paused(self, *, is_paused: bool) -> None:
        """Stand still from now on, or run on."""
        if is_paused and self.stopped_at is None:
            self.stopped_at = running_time()
        elif not is_paused and self.stopped_at is not None:
            self.paused += running_time() - self.stopped_at
            self.stopped_at = None


class Failing(NamedTuple):
    """The failures of a display since a picture last got there."""

    # When the first send began that failed. It is only shown, since a clock can jump.
    since: datetime
    # The same on the clock that counts, without the time in which nothing was tried.
    begun: timedelta
    # The last one: a key of `KINDS`, and what OpenDisplay said about it.
    reason: str
    words: str | None = None
    # Whether more than one send failed. A single one by hand says little.
    is_repeated: bool = False
    # Whether the user was told.
    is_reported: bool = False


class Waiting(NamedTuple):
    """
    How long the display slept while there was a picture for it.

    None of the pictures expires if a newer one always comes before that. So the time
    of them all counts. That between two of them does not: OpenDisplay forgets a picture
    in a restart, and nobody knows whether the display would have come for it.
    """

    # When the first one was sent, to show it.
    since: datetime
    # How long pictures waited before this one.
    waited: timedelta
    # Since when this one waits, or None if there is none now.
    resumed: timedelta | None

    def waited_until(self, ran: timedelta) -> timedelta:
        """Return how long pictures have waited in all."""
        return self.waited + (ran - self.resumed if self.resumed is not None else ZERO)


@dataclass(slots=True)
class DisplayFailures:
    """What went wrong with one display since a picture last got there."""

    failing: Failing | None = None
    waiting: Waiting | None = None
    # When a send last failed, or a picture last stopped waiting.
    tried: timedelta = ZERO
    # What `needs_storing` last said yes to, and when.
    _stored: Failing | None = field(default=None, compare=False)
    _stored_at: timedelta = field(default=ZERO, compare=False)

    def note_lost(self, ran: timedelta) -> None:
        """Note that OpenDisplay forgot the picture that waited."""
        if self.waiting is not None and self.waiting.resumed is not None:
            waited = self.waiting.waited_until(ran)
            self.waiting = self.waiting._replace(waited=waited, resumed=None)
            self.tried = ran

    def is_over(self, ran: timedelta, *, is_automatic: bool) -> bool:
        """Return whether nobody tried for so long that the failures say nothing."""
        if self.waiting is not None and self.waiting.resumed is not None:
            return False
        pause = REFRESHING_PAUSE if is_automatic else OTHER_PAUSE
        return ran - self.tried > pause

    def _begin_attempt(self, ran: timedelta, *, is_automatic: bool) -> None:
        """
        Forget what is too long ago.

        What the user was told stays. A display that is refreshed gets there again, or
        fails again. Without refreshing maybe nobody sends anything any more.
        """
        if self.is_over(ran, is_automatic=is_automatic):
            self.waiting = None
            is_reported = self.failing is not None and self.failing.is_reported
            if not (is_reported and is_automatic):
                self.failing = None

    def note_failure(
        self,
        ran: timedelta,
        begun_at: datetime,
        reason: str,
        words: str | None = None,
        *,
        is_automatic: bool,
    ) -> None:
        """
        Note that a send failed, or that a picture that was due could not go.

        Whether the user is told, also once more, is up to the caller.
        """
        self._begin_attempt(ran, is_automatic=is_automatic)
        before = self.failing
        failing = Failing(begun_at, ran, reason, words)
        if KINDS[reason] == "not_reached" and self.waiting is not None:
            failing = failing._replace(
                since=self.waiting.since,
                begun=ran - self.waiting.waited_until(ran),
            )
            self.waiting = None
        if before is not None:
            # The time on the wall may be wrong, so it does not tell which was first.
            first = min(before, failing, key=lambda each: each.begun)
            failing = failing._replace(
                since=first.since, begun=first.begun, is_repeated=True
            )
        self.failing = failing
        self.tried = ran

    def note_waiting(
        self, ran: timedelta, begun_at: datetime, *, is_automatic: bool
    ) -> bool:
        """
        Note that OpenDisplay keeps a picture for the sleeping display.

        Returns whether that is a failure, because others waited for a day before it.
        """
        self._begin_attempt(ran, is_automatic=is_automatic)
        waiting = self.waiting or Waiting(begun_at, ZERO, None)
        waited = waiting.waited_until(ran)
        has_failed = waited >= LASTING
        if has_failed:
            self.note_failure(ran, begun_at, "expired", is_automatic=is_automatic)
            if self.failing is not None:
                # There is another picture already, so it was not a single one.
                self.failing = self.failing._replace(is_repeated=True)
            waited = ZERO
        self.waiting = waiting._replace(waited=waited, resumed=ran)
        return has_failed

    def is_worth_telling(self, ran: timedelta, *, is_automatic: bool) -> bool:
        """Return whether the user should know, right after a failure."""
        failing = self.failing
        if failing is None:
            return False
        is_attempted_often = failing.is_repeated or is_automatic
        return is_attempted_often and ran - failing.begun >= LASTING

    def needs_storing(self, ran: timedelta) -> bool:
        """Return whether a failure is worth a write. The caller has to do it then."""
        is_recent = ran - self._stored_at < STORING_INTERVAL
        if self.failing == self._stored and is_recent:
            return False
        self._stored, self._stored_at = self.failing, ran
        return True

    def as_dict(self, ran: timedelta) -> dict[str, Any]:
        """
        Return what is stored, with seconds before now.

        The next start has another clock. The time until then does not count, and
        neither does a picture that waits now: OpenDisplay forgets it.
        """
        stored: dict[str, Any] = {}
        failing, waiting = self.failing, self.waiting
        if failing is not None:
            stored["failing"] = {
                "since": failing.since.isoformat(),
                "lasts": (ran - failing.begun).total_seconds(),
                "reason": failing.reason,
                "words": failing.words,
                "repeated": failing.is_repeated,
                "reported": failing.is_reported,
            }
        tried = self.tried
        if waiting is not None:
            stored["waiting"] = {
                "since": waiting.since.isoformat(),
                "waited": waiting.waited_until(ran).total_seconds(),
            }
            tried = tried if waiting.resumed is None else ran
        if stored:
            stored["quiet"] = (ran - tried).total_seconds()
        return stored


def restored_failures(entry: dict[str, Any], ran: timedelta) -> DisplayFailures | None:
    """Return what a stored entry says about failures, or None if it is damaged."""
    if "failing" not in entry and "waiting" not in entry:
        return DisplayFailures()
    try:
        return DisplayFailures(
            _failing(entry["failing"], ran) if "failing" in entry else None,
            _waiting(entry["waiting"]) if "waiting" in entry else None,
            ran - _duration(entry["quiet"]),
        )
    except KeyError, OverflowError, TypeError, ValueError:
        return None


def _duration(value: Any) -> timedelta:
    duration = timedelta(seconds=value)
    if not ZERO <= duration <= LONGEST_DURATION:
        raise ValueError("no duration")
    return duration


def _date(value: Any) -> datetime:
    date = stored_moment(value)
    if date < EARLIEST:
        raise ValueError("no date")
    return date


def _failing(value: Any, ran: timedelta) -> Failing:
    reason, words = value["reason"], value["words"]
    if reason not in KINDS or not (words is None or isinstance(words, str)):
        raise ValueError("no reason that Studio knows")
    return Failing(
        _date(value["since"]),
        ran - _duration(value["lasts"]),
        reason,
        words,
        value["repeated"] is True,
        value["reported"] is True,
    )


def _waiting(value: Any) -> Waiting:
    return Waiting(_date(value["since"]), _duration(value["waited"]), None)
