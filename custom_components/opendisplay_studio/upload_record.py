"""An upload of Studio to a display, and what is known about its picture."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any, Final, Literal

from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from collections.abc import Mapping

    from homeassistant.core import CALLBACK_TYPE

type Status = Literal[
    "sending", "delivered", "queued", "unconfirmed", "dropped", "failed"
]
# Why a picture that waited for its display never reached it.
type DropReason = Literal["expired", "not_delivered", "replaced", "lost"]

# OpenDisplay tells one time as a number and as text, which rounds it.
SAME_MOMENT: Final = timedelta(milliseconds=1)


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


def is_same_moment(one: datetime | None, other: datetime | None) -> bool:
    """Return whether two times that OpenDisplay told are the same one."""
    return one is not None and other is not None and abs(one - other) <= SAME_MOMENT


@dataclass(eq=False, slots=True)
class Upload:
    """An upload of Studio, how it ended, and what became of its picture."""

    device_id: str
    # The key of the picture, see `picture_key`.
    picture: str
    # The number of the change to the display that this upload is.
    generation: int
    # Whose picture it is. The dashboard may be renamed or deleted while it waits. Both
    # are empty for a picture of something else, the ID also for an unsaved dashboard.
    dashboard_id: str = ""
    dashboard_name: str = ""
    # What OpenDisplay kept for the display at the start, see `loaded_display`. It is
    # needed only until the status is final.
    loaded: object | None = None
    ended: asyncio.Event = field(default_factory=asyncio.Event)
    is_cancelled: bool = False
    # Whether OpenDisplay unloaded the display meanwhile, or loaded it again.
    is_unloaded: bool = False
    error: BaseException | None = None
    # What OpenDisplay said at the end. Only the version from HACS says anything.
    answer: Mapping[str, Any] | None = None

    status: Status = "sending"
    reason: DropReason | None = None
    started_at: datetime = field(default_factory=dt_util.utcnow)
    answered_at: datetime | None = None
    # When OpenDisplay queued the picture, if its sensor told, and until when it waits.
    queued_at: datetime | None = None
    expires_at: datetime | None = None
    # When the status became final. A picture that waits has none yet.
    settled_at: datetime | None = None
    # What has to stop once the picture no longer waits.
    cancel_timer: CALLBACK_TYPE | None = None
    stop_tracking: CALLBACK_TYPE | None = None

    @property
    def is_stopped(self) -> bool:
        """Return whether an unload stopped it, and not a newer upload."""
        return self.is_cancelled and self.is_unloaded

    def note_answer(self) -> None:
        """Take the status from how the upload ended."""
        self.answered_at = dt_util.utcnow()
        told = (self.answer or {}).get("status")
        expires_at = as_moment((self.answer or {}).get("expires_at"))
        if self.is_stopped or isinstance(self.error, Exception):
            self.status = "failed"
        elif told == "queued" and expires_at is not None:
            self.status = "queued"
            self.expires_at = expires_at
            return
        elif told == "delivered" and not self.is_cancelled:
            self.status = "delivered"
        else:
            # Nobody can tell. That includes a queue without an end: Studio would not
            # know when to stop waiting for news.
            self.status = "unconfirmed"
        self.settled_at = self.answered_at
        self.loaded = None

    def was_queued_at(self, moment: datetime) -> bool:
        """
        Return whether OpenDisplay queued this picture at a time it told later.

        Without its sensor, that time lies between the call and the answer.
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
        """Give a picture that waited its final status, and stop looking after it."""
        self.status = status
        self.reason = reason
        self.settled_at = at
        for stop in (self.cancel_timer, self.stop_tracking):
            if stop is not None:
                stop()
        self.cancel_timer = self.stop_tracking = self.loaded = None
