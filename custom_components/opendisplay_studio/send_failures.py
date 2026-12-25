"""
Since when a display could not be updated, and why.

It knows nothing of Home Assistant, so it can be tested as a table. What to do about it
is decided in `update_problems.py`.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from .send_history import stored_moment

if TYPE_CHECKING:
    from datetime import datetime

# After this time the user is told.
LASTING: Final = timedelta(hours=24)
# A failure says nothing about the time after it. If nobody tried again for this long,
# the next one begins anew: with refreshing, and without.
REFRESHING_PAUSE: Final = timedelta(hours=24)
OTHER_PAUSE: Final = timedelta(days=7)
# While Home Assistant is off for longer, a display may wake up or get a picture unseen.
SHORT_RESTART: Final = timedelta(hours=1)
# How often the time of the last failure is stored if nothing else is new.
STORING_INTERVAL: Final = timedelta(hours=1)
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


class Failing(NamedTuple):
    """The failures of a display since a picture last got there."""

    # When the first send began that failed.
    since: datetime
    # The last one: when it was noticed, a key of `KINDS`, and what OpenDisplay said.
    last_at: datetime
    reason: str
    words: str | None = None
    # Whether more than one send failed. A single one by hand says little.
    is_repeated: bool = False
    # Whether the user was told.
    is_reported: bool = False


class FirstWaiting(NamedTuple):
    """
    The first of the pictures that replaced each other while a display was asleep.

    None of them expires if a newer one always comes before that. So the time of the
    first one counts for them all.
    """

    since: datetime
    until: datetime
    # Until when the latest of them waits.
    last_until: datetime
    # Whether another one took the place of the first.
    is_replaced: bool = False


def _longest_pause(*, is_automatic: bool) -> timedelta:
    """Return how long after a failure the next one still belongs to it."""
    return REFRESHING_PAUSE if is_automatic else OTHER_PAUSE


@dataclass(slots=True)
class DisplayFailures:
    """What went wrong with one display since a picture last got there."""

    failing: Failing | None = None
    first_waiting: FirstWaiting | None = None
    # Whether the next failure is the first one since Home Assistant was off for long,
    # and whether the last one was.
    _is_next_first: bool = field(default=False, compare=False)
    _is_first: bool = field(default=False, compare=False)
    # What `needs_storing` last said yes to, and when.
    _stored: tuple[Failing | None, bool] | None = field(default=None, compare=False)
    _stored_at: datetime | None = field(default=None, compare=False)

    def note_start(self, now: datetime, off_since: datetime | None) -> None:
        """Note that Home Assistant started, and since when it was off, if known."""
        was_off_for_long = off_since is None or now - off_since > SHORT_RESTART
        if was_off_for_long:
            self._is_next_first = True
        # Nobody tried to replace one that should have got there by now.
        if was_off_for_long or self._is_overdue(now):
            self.first_waiting = None

    def note_lost(self) -> None:
        """
        Do not count on a single picture that OpenDisplay forgot.

        If others took its place before, the next one will too, and the wait goes on.
        """
        if self.first_waiting is not None and not self.first_waiting.is_replaced:
            self.first_waiting = None

    def is_over(self, now: datetime, *, is_automatic: bool) -> bool:
        """
        Return whether nothing failed for so long that it says nothing any more.

        What the user was told stays. A display that is refreshed gets there again, or
        fails again. Without refreshing maybe nobody sends anything any more.
        """
        failing = self.failing
        if failing is None or (failing.is_reported and is_automatic):
            return False
        return now - failing.last_at > _longest_pause(is_automatic=is_automatic)

    def _begin_anew(self, begun_at: datetime, *, is_automatic: bool) -> None:
        """Forget what is too long ago for a new attempt."""
        pause = _longest_pause(is_automatic=is_automatic)
        first = self.first_waiting
        if first is not None and begun_at - first.last_until > pause:
            first = self.first_waiting = None
        # The wait of a picture is an attempt too, and it began with the first one.
        attempt_at = begun_at if first is None else min(begun_at, first.since)
        if self.is_over(attempt_at, is_automatic=is_automatic):
            self.failing = None

    def _is_overdue(self, now: datetime) -> bool:
        return self.first_waiting is not None and now >= self.first_waiting.until

    def note_failure(
        self,
        now: datetime,
        begun_at: datetime,
        reason: str,
        words: str | None = None,
        *,
        is_automatic: bool,
    ) -> None:
        """Note that a send failed, or that a picture that was due could not go."""
        self._begin_anew(begun_at, is_automatic=is_automatic)
        self._is_first, self._is_next_first = self._is_next_first, False
        since = begun_at
        is_repeated = self.failing is not None
        if self.failing is not None:
            since = min(since, self.failing.since)
        if KINDS[reason] == "not_reached" and self.first_waiting is not None:
            is_repeated = is_repeated or self.first_waiting.since < begun_at
            since = min(since, self.first_waiting.since)
            self.first_waiting = None
        was_reported = self.failing is not None and self.failing.is_reported
        self.failing = Failing(since, now, reason, words, is_repeated, was_reported)

    def note_waiting(
        self, now: datetime, begun_at: datetime, until: datetime, *, is_automatic: bool
    ) -> bool:
        """
        Note that OpenDisplay keeps a picture for the sleeping display.

        Returns whether the first one that waited should have got there by now.
        """
        self._begin_anew(begun_at, is_automatic=is_automatic)
        is_overdue = self._is_overdue(now)
        if is_overdue:
            self.note_failure(now, begun_at, "expired", is_automatic=is_automatic)
        if self.first_waiting is None:
            self.first_waiting = FirstWaiting(begun_at, until, until)
        else:
            self.first_waiting = self.first_waiting._replace(
                last_until=until, is_replaced=True
            )
        return is_overdue

    def is_worth_telling(self, now: datetime, *, is_automatic: bool) -> bool:
        """Return whether the user should know, right after a failure."""
        failing = self.failing
        # OpenDisplay may still have to find its displays after a start.
        if failing is None or self._is_first:
            return False
        is_attempted_often = failing.is_repeated or is_automatic
        return is_attempted_often and now - failing.since >= LASTING

    def needs_storing(self, now: datetime) -> bool:
        """Return whether a failure is worth a write. The caller has to do it then."""
        # The time of the last one is always new.
        failing = self.failing and self.failing._replace(last_at=self.failing.since)
        news = (failing, self.first_waiting is None)
        is_recent = (
            self._stored_at is not None
            and abs(now - self._stored_at) < STORING_INTERVAL
        )
        if news == self._stored and is_recent:
            return False
        self._stored, self._stored_at = news, now
        return True

    def as_dict(self) -> dict[str, Any]:
        """Return what is stored."""
        stored: dict[str, Any] = {}
        if self.failing is not None:
            stored["failing"] = {
                "since": self.failing.since.isoformat(),
                "last": self.failing.last_at.isoformat(),
                "reason": self.failing.reason,
                "words": self.failing.words,
                "repeated": self.failing.is_repeated,
                "reported": self.failing.is_reported,
            }
        if self.first_waiting is not None:
            stored["waiting"] = {
                "since": self.first_waiting.since.isoformat(),
                "until": self.first_waiting.until.isoformat(),
                "lastUntil": self.first_waiting.last_until.isoformat(),
                "replaced": self.first_waiting.is_replaced,
            }
        return stored


def restored_failures(entry: dict[str, Any]) -> DisplayFailures | None:
    """Return what a stored entry says about failures, or None if it is damaged."""
    try:
        return DisplayFailures(
            _failing(entry["failing"]) if "failing" in entry else None,
            _first_waiting(entry["waiting"]) if "waiting" in entry else None,
        )
    except KeyError, OverflowError, TypeError, ValueError:
        return None


def _failing(value: Any) -> Failing:
    reason, words = value["reason"], value["words"]
    if reason not in KINDS or not (words is None or isinstance(words, str)):
        raise ValueError("no reason that Studio knows")
    return Failing(
        stored_moment(value["since"]),
        stored_moment(value["last"]),
        reason,
        words,
        value["repeated"] is True,
        value["reported"] is True,
    )


def _first_waiting(value: Any) -> FirstWaiting:
    return FirstWaiting(
        stored_moment(value["since"]),
        stored_moment(value["until"]),
        stored_moment(value["lastUntil"]),
        value["replaced"] is True,
    )
