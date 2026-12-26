"""
When the picture of a display may be out of date, and when it is worth a look.

It knows nothing of Home Assistant, so it can be tested as a table. Whether a picture
may go out then is decided for all sends in `send_rules.py`.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Final, Literal, NamedTuple

from .send_history import Cause

# A scene changes many entities, one after the other. They become one picture.
SETTLE_TIME: Final = timedelta(seconds=5)
# A picture that is not sent does not begin the minimum interval again. So a busy sensor
# that changes nothing one can see would let Studio draw without end.
DRAWING_INTERVAL: Final = timedelta(minutes=1)
# How long after a failure it is tried again, for the first ones. The last time stays.
RETRY_TIMES: Final = tuple(timedelta(minutes=minutes) for minutes in (1, 5, 15, 30, 60))
# A display that was away for this long is tried again as soon as it is back. One that
# is only loaded again may do so because of the picture, and must not begin a loop.
AWAY_TIME: Final = timedelta(minutes=1)
START: Final = Cause("start")
RETRY: Final = Cause("retry")
# With these the first drawing begins, whatever else is due by then.
BEGINNINGS: Final = frozenset(
    {"start", "chosen", "rule", "rule_ended", "turn", "next", "previous"}
)
# How many changes during one drawing are told apart. Of more, the last ones count.
MAX_CHANGES: Final = 100


def _last_changes() -> deque[tuple[datetime, Cause]]:
    return deque(maxlen=MAX_CHANGES)


class Due(NamedTuple):
    """When a display is drawn next, if nothing changes before."""

    at: datetime
    # Set if only an earlier failure keeps it from being drawn now.
    reason: Literal["retry"] | None = None


@dataclass(slots=True)
class Retries:
    """How often something failed since it last worked, and when that was."""

    count: int = 0
    at: datetime | None = None

    def note(self, now: datetime) -> None:
        """Wait longer each time."""
        self.count += 1
        self.at = now

    def forget(self) -> None:
        """Do not wait for the next attempt any longer."""
        self.count, self.at = 0, None

    def retry_at(self, now: datetime) -> datetime | None:
        """Return when to try again, or None if there is nothing to wait for."""
        if self.at is None:
            return None
        # A clock that went back must not make it later.
        self.at = min(self.at, now)
        retry_at = self.at + RETRY_TIMES[min(self.count, len(RETRY_TIMES)) - 1]
        return retry_at if retry_at > now else None


@dataclass(slots=True)
class DisplayRetries(Retries):
    """
    The failures of a display, whichever picture it was to get.

    They outlast a dashboard: when it is the turn of the next one in a list, the display
    is still the same. Only what says that it may work again forgets them.
    """

    away_since: datetime | None = None

    def note_away(self, now: datetime) -> None:
        """Note that Home Assistant has not loaded the display."""
        self.away_since = self.away_since or now

    def note_there(self, now: datetime) -> None:
        """Note that it is loaded. If it was away for long it is tried at once."""
        if self.away_since is not None and abs(now - self.away_since) >= AWAY_TIME:
            self.forget()
        self.away_since = None


@dataclass(slots=True)
class RefreshState:
    """What is known about the picture that a display should show."""

    # The first change that the picture does not show, and the last one.
    changed_at: datetime | None = None
    last_change_at: datetime | None = None
    # What the first one was, for the log, and what the last ones were.
    cause: Cause = START
    changes: deque[tuple[datetime, Cause]] = field(default_factory=_last_changes)
    # When an Inklet in the picture is known to go out of date.
    next_change_at: datetime | None = None
    # When Studio last began to draw it for this display.
    drawn_at: datetime | None = None
    # Why it did not get there: it could not be drawn, or the display did not take it.
    drawing: Retries = field(default_factory=Retries)
    display: DisplayRetries = field(default_factory=DisplayRetries)
    # Whether this dashboard was tried in vain since it is due.
    has_failed: bool = False

    def note_change(self, now: datetime, cause: Cause) -> None:
        """Note that the picture may be out of date."""
        if self.changed_at is None:
            self.changed_at = now
            self.cause = cause
        elif self.cause == RETRY:
            # A change says more than the failure before it.
            self.cause = cause
        self.last_change_at = now
        if cause != RETRY:
            self.changes.append((now, cause))

    def begin_again(
        self, now: datetime, cause: Cause, *, is_next_turn: bool = False
    ) -> None:
        """
        Note that the display gets this dashboard anew, whatever was before.

        The next turn in a list is nobody's choice, so it is no reason to try a display
        earlier that fails.
        """
        self.drawing.forget()
        if not is_next_turn:
            self.display.forget()
        self.has_failed = False
        self.changed_at = None
        self.note_change(now, cause)

    @property
    def is_failing(self) -> bool:
        """Whether something waits because it failed before."""
        return self.drawing.count + self.display.count > 0

    def note_failure(self, now: datetime, *, is_of_display: bool = True) -> None:
        """Note that the display did not get the picture, or that it was not drawn."""
        self.note_change(now, RETRY)
        (self.display if is_of_display else self.drawing).note(now)
        self.has_failed = True

    def forget_failures(self, *, is_of_display: bool = True) -> None:
        """Forget those of this dashboard, and those of the display if that is meant."""
        self.drawing.forget()
        if is_of_display:
            self.display.forget()
        self.has_failed = False

    def note_begun(self, now: datetime) -> None:
        """
        Note that Studio begins to draw.

        What has changed by then will be in the picture, even if the clock has not moved
        since.
        """
        self.drawn_at = now
        if self.last_change_at is not None:
            just_before = now - timedelta.resolution
            self.last_change_at = min(self.last_change_at, just_before)

    def note_sent(self, begun_at: datetime, next_change_at: datetime | None) -> None:
        """
        Note that the picture drawn since `begun_at` was sent, or is there already.

        A change since then may not be in it. A send that took long may have begun
        before the last drawing.
        """
        self.drawn_at = max(begun_at, self.drawn_at or begun_at)
        self.next_change_at = next_change_at
        if self.last_change_at is not None and self.last_change_at < begun_at:
            self.changed_at = self.last_change_at = None
        else:
            self.changed_at = self.last_change_at
            later = (cause for moment, cause in self.changes if moment >= begun_at)
            self.cause = next(later, RETRY)

    def due(self, now: datetime, longest: timedelta) -> Due:
        """Return when the display is drawn next, now if it is due already."""
        self._pull_back(now)
        checks = [moment for moment, _ in self._checks(longest)]
        due_at = max(min(checks, default=now), now)
        if self.drawn_at is not None:
            due_at = max(due_at, self.drawn_at + DRAWING_INTERVAL)
        retry_at = self._retry_at(now)
        if retry_at is not None and retry_at >= due_at:
            return Due(retry_at, "retry")
        return Due(due_at)

    def due_at_once(self, now: datetime) -> Due:
        """
        Return when the display is drawn that gets another dashboard at once.

        Only a failure delays that, and the send that often follows a choice of the
        user.
        """
        self._pull_back(now)
        retry_at = self._retry_at(now)
        if retry_at is not None:
            return Due(retry_at, "retry")
        if self.cause.kind == "chosen" and self.changed_at is not None:
            return Due(max(self.changed_at + SETTLE_TIME, now))
        return Due(now)

    def _retry_at(self, now: datetime) -> datetime | None:
        moments = (self.drawing.retry_at(now), self.display.retry_at(now))
        return max((one for one in moments if one is not None), default=None)

    def why(self, longest: timedelta) -> Cause:
        """Return what makes the display due first."""
        if self.has_failed:
            return RETRY
        checks = self._checks(longest)
        if not checks or (self.changed_at and self.cause.kind in BEGINNINGS):
            return self.cause
        return min(checks, key=lambda check: check[0])[1]

    def _checks(self, longest: timedelta) -> list[tuple[datetime, Cause]]:
        """Return when the display is worth a look, and why."""
        checks = []
        if self.changed_at is not None:
            checks.append((self.changed_at + SETTLE_TIME, self.cause))
        if self.next_change_at is not None:
            checks.append((self.next_change_at, Cause("content_time")))
        if self.drawn_at is not None:
            checks.append((self.drawn_at + longest, Cause("longest_interval")))
        return checks

    def _pull_back(self, now: datetime) -> None:
        """
        Take times that lie ahead for the present, once and for all.

        The clock went back, and the display must not wait until it has caught up.
        """
        for name in ("changed_at", "last_change_at", "drawn_at"):
            moment = getattr(self, name)
            if moment is not None and moment > now:
                setattr(self, name, now)
