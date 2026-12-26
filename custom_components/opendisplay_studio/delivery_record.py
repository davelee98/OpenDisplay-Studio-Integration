"""What is known about a picture that Studio sent to a display."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Final, Literal, NamedTuple

from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from homeassistant.core import CALLBACK_TYPE

    from .send_rules import Origin

type Status = Literal[
    "sending", "delivered", "queued", "unconfirmed", "dropped", "failed"
]
# Why a picture that waited for its display never reached it.
type DropReason = Literal["expired", "not_delivered", "replaced", "lost"]

# OpenDisplay tells one time as a number and as text, which rounds it.
SAME_MOMENT: Final = timedelta(microseconds=2)
# Nothing of Studio happened before that, so an earlier time is damaged. Times near the
# end of the calendar cannot be told in every time zone.
YEARS: Final = range(2000, 9999)


def as_moment(value: object) -> datetime | None:
    """Return a time that OpenDisplay told as seconds since 1970 or as ISO text."""
    try:
        if isinstance(value, str):
            moment = datetime.fromisoformat(value)
        elif isinstance(value, (int, float)):
            moment = datetime.fromtimestamp(value, UTC)
        else:
            return None
    except OverflowError, OSError, ValueError:
        return None
    return moment if moment.tzinfo else None


def stored_time(value: object) -> datetime | None:
    """Return a time that Studio stored, or None if it is damaged."""
    moment = as_moment(value) if isinstance(value, str) else None
    return moment if moment and moment.year in YEARS else None


def is_same_moment(one: datetime | None, other: datetime | None) -> bool:
    """Return whether two times that OpenDisplay told are the same one."""
    return one is not None and other is not None and abs(one - other) <= SAME_MOMENT


class UploadFailure(NamedTuple):
    """Why an upload failed: the key of a text, and what OpenDisplay said about it."""

    translation_key: str
    reason: str = ""


@dataclass(eq=False, slots=True)
class Delivery:
    """A picture that Studio sent to a display, and what became of it."""

    device_id: str
    # The key of the picture, see `picture_key`.
    picture: str
    # The number of the change to the display that its upload is.
    generation: int
    # Whose picture it is. The dashboard may be renamed or deleted while it waits. Both
    # are empty for a picture of something else, the ID also for an unsaved dashboard.
    dashboard_id: str = ""
    dashboard_name: str = ""
    # Who sent it. Automations leave the picture of a person alone while it waits.
    origin: Origin = "automation"
    # The number of the request to send it, see `SentPictures.number_request`.
    request: int = 0
    # The number that an automation came in with, before it had to wait.
    asked: int = 0
    # What OpenDisplay kept for the display at the start, see `loaded_display`. It is
    # needed only until the status is final.
    loaded: object | None = None

    status: Status = "sending"
    reason: DropReason | None = None
    # What the user is told if the upload failed.
    failure: UploadFailure | None = None
    started_at: datetime = field(default_factory=dt_util.utcnow)
    answered_at: datetime | None = None
    # When OpenDisplay queued the picture, if one of its entities told.
    queued_at: datetime | None = None
    # Until when OpenDisplay keeps it for the display.
    expires_at: datetime | None = None
    # When the status became final. A picture that waits has none yet.
    settled_at: datetime | None = None
    # The time from which the minimum interval of the display counts, if this picture
    # got there or at least OpenDisplay took it without saying more.
    counts_from: datetime | None = None
    # What has to stop once the picture no longer waits.
    cancel_timer: CALLBACK_TYPE | None = None
    stop_tracking: CALLBACK_TYPE | None = None

    @property
    def has_failed(self) -> bool:
        """Return whether it is known not to be on the display, nor on its way."""
        was_stopped = self.status == "unconfirmed" and self.counts_from is None
        return was_stopped or self.status in ("failed", "dropped")

    def was_queued_at(self, moment: datetime) -> bool:
        """
        Return whether OpenDisplay queued this picture at a time it told later.

        If none of its entities told, that time lies between the call and the answer.
        The picture of another sender may fit then too.
        """
        if self.queued_at is not None:
            return is_same_moment(self.queued_at, moment)
        if self.answered_at is None:
            return False
        earliest = self.started_at - SAME_MOMENT
        return earliest <= moment <= self.answered_at + SAME_MOMENT

    def settle(
        self, status: Status, at: datetime, reason: DropReason | None = None
    ) -> None:
        """Give the picture its final status, and stop looking after it."""
        self.status = status
        self.reason = reason
        self.settled_at = at
        for stop in (self.cancel_timer, self.stop_tracking):
            if stop is not None:
                stop()
        self.cancel_timer = self.stop_tracking = self.loaded = None
