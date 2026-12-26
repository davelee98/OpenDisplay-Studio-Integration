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
START: Final = Cause("start")
RETRY: Final = Cause("retry")
# With these the first drawing begins, whatever else is due by then.
BEGINNINGS: Final = frozenset({"start", "chosen", "rule", "rule_ended", "turn"})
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
    # How often it could not be sent since it last worked, and when that was.
    failures: int = 0
    failed_at: datetime | None = None
    # How many of them were because of the display, whatever picture it is, and how many
    # come from the dashboard before this one.
    display_failures: int = 0
    earlier_failures: int = 0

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

    def begin_again(self, now: datetime, cause: Cause) -> None:
        """Note that the display gets this dashboard anew, whatever was before."""
        self.forget_failures()
        self.begin_turn(now, cause)

    def begin_turn(self, now: datetime, cause: Cause) -> None:
        """Do the same, but a display that failed before is not tried earlier."""
        self.changed_at = None
        self.note_change(now, cause)

    def take_over_failures(self, before: RefreshState) -> None:
        """Go on with the failures of a display that gets another dashboard now."""
        self.failures = self.display_failures = before.display_failures
        self.earlier_failures = before.display_failures
        self.failed_at = before.failed_at if before.display_failures else None

    def note_earlier_failure(self, now: datetime) -> None:
        """Note that the display did not get the dashboard before this one."""
        self.failures += 1
        self.display_failures = self.earlier_failures = self.failures
        self.failed_at = now

    def note_failure(self, now: datetime, *, is_of_display: bool = True) -> None:
        """Note that the display did not get the picture, or that it was not drawn."""
        self.note_change(now, RETRY)
        self.failures += 1
        self.display_failures += is_of_display
        self.failed_at = now

    def forget_failures(self) -> None:
        """Do not wait for the next attempt any longer."""
        self.failures = self.display_failures = self.earlier_failures = 0
        self.failed_at = None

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
        if self.failed_at is not None:
            retry_at = self.failed_at + self._retry_time()
            if retry_at > now and retry_at >= due_at:
                return Due(retry_at, "retry")
        return Due(due_at)

    def due_at_once(self, now: datetime) -> Due:
        """
        Return when the display is drawn that gets another dashboard at once.

        Only a failure delays that, and the send that often follows a choice of the
        user.
        """
        self._pull_back(now)
        if self.failed_at is not None:
            retry_at = self.failed_at + self._retry_time()
            if retry_at > now:
                return Due(retry_at, "retry")
        if self.cause.kind == "chosen" and self.changed_at is not None:
            return Due(max(self.changed_at + SETTLE_TIME, now))
        return Due(now)

    def _retry_time(self) -> timedelta:
        return RETRY_TIMES[min(self.failures, len(RETRY_TIMES)) - 1]

    def why(self, longest: timedelta) -> Cause:
        """Return what makes the display due first."""
        if self.failures > self.earlier_failures:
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
        for name in ("changed_at", "last_change_at", "drawn_at", "failed_at"):
            moment = getattr(self, name)
            if moment is not None and moment > now:
                setattr(self, name, now)
