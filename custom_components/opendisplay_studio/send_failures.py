"""
Since when a display could not be updated, and why.

It knows nothing of Home Assistant, so it can be tested as a table. What to do about it
is decided in `update_problems.py`.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from .send_history import stored_moment

if TYPE_CHECKING:
    from datetime import datetime

# After this time the user is told.
LASTING: Final = timedelta(hours=24)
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
    # The last one: a key of `KINDS`, and what OpenDisplay said about it.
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


@dataclass(slots=True)
class DisplayFailures:
    """What went wrong with one display since a picture last got there."""

    failing: Failing | None = None
    first_waiting: FirstWaiting | None = None

    def note_failure(
        self, begun_at: datetime, reason: str, words: str | None = None
    ) -> None:
        """Note that a send failed, or that a picture that was due could not go."""
        since = begun_at
        is_repeated = self.failing is not None
        if self.failing is not None:
            since = min(since, self.failing.since)
        if KINDS[reason] == "not_reached" and self.first_waiting is not None:
            is_repeated = is_repeated or self.first_waiting.since < begun_at
            since = min(since, self.first_waiting.since)
            self.first_waiting = None
        was_reported = self.failing is not None and self.failing.is_reported
        self.failing = Failing(since, reason, words, is_repeated, was_reported)

    def note_waiting(self, now: datetime, begun_at: datetime, until: datetime) -> bool:
        """
        Note that OpenDisplay keeps a picture for the sleeping display.

        Returns whether the first one that waited should have got there by now.
        """
        first = self.first_waiting
        is_overdue = first is not None and now >= first.until
        if is_overdue:
            self.note_failure(begun_at, "expired")
        if self.first_waiting is None:
            self.first_waiting = FirstWaiting(begun_at, until)
        return is_overdue

    def is_worth_telling(self, now: datetime, *, is_automatic: bool) -> bool:
        """Return whether the user should know, right after a failure."""
        failing = self.failing
        if failing is None:
            return False
        is_attempted_often = failing.is_repeated or is_automatic
        return failing.is_reported or (
            is_attempted_often and now - failing.since >= LASTING
        )

    def as_dict(self) -> dict[str, Any]:
        """Return what is stored."""
        stored: dict[str, Any] = {}
        if self.failing is not None:
            stored["failing"] = {
                "since": self.failing.since.isoformat(),
                "reason": self.failing.reason,
                "words": self.failing.words,
                "repeated": self.failing.is_repeated,
                "reported": self.failing.is_reported,
            }
        if self.first_waiting is not None:
            stored["waiting"] = {
                "since": self.first_waiting.since.isoformat(),
                "until": self.first_waiting.until.isoformat(),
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
        reason,
        words,
        value["repeated"] is True,
        value["reported"] is True,
    )


def _first_waiting(value: Any) -> FirstWaiting:
    return FirstWaiting(stored_moment(value["since"]), stored_moment(value["until"]))
