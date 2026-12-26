"""
The last sends to a display: when, which dashboard, why, and what became of it.

It knows nothing of Home Assistant, so it can be tested as a table. The texts for the
user are made in the panel, in its language.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from datetime import datetime
from typing import Any, Final, Literal, NamedTuple, get_args
from uuid import uuid4

# A person sent a dashboard or the card of `orientation_card.py`, or an automation
# called the action. All others are refreshes of Studio itself:
type CauseKind = Literal[
    "person",
    "orientation_card",
    "automation",
    # An entity that the picture uses changed. Its ID is the detail.
    "entity",
    # An Inklet in the picture went out of date.
    "content_time",
    "longest_interval",
    # The dashboard was saved, or the Inklets were loaded again.
    "saved",
    "reloaded",
    # The user changed what the frame of the display hides.
    "margins",
    # The user turned the mark of a low battery on or off, and the battery is low.
    "battery_mark",
    # Studio began to refresh, or the user chose this dashboard for the display.
    "start",
    "chosen",
    # The display showed another picture of Studio before.
    "returned",
    # The last attempt failed.
    "retry",
]
type Result = Literal[
    # These two are not final.
    "sending",
    "queued",
    "delivered",
    "unconfirmed",
    "unchanged",
    "replaced",
    "dropped",
    "failed",
    "cancelled",
    # An automation asked for it while the user had paused the display.
    "paused",
]

CAUSES: Final[frozenset[str]] = frozenset(get_args(CauseKind.__value__))
RESULTS: Final[frozenset[str]] = frozenset(get_args(Result.__value__))
OPEN_RESULTS: Final = frozenset({"sending", "queued"})
# With one of these the display shows what it showed before. Such sends in a row become
# one, or a busy sensor would push out everything else.
WITHOUT_EFFECT: Final = frozenset(
    {"unchanged", "replaced", "dropped", "failed", "cancelled", "paused"}
)
REASONS: Final = frozenset(
    {
        # Unchanged: OpenDisplay keeps the same picture for the display already.
        "already_waiting",
        # Dropped, see `DropReason`.
        "expired",
        "lost",
        "not_delivered",
        "replaced",
        # Failed: the keys of the errors that the user gets.
        "dashboard_broken",
        "dashboard_draft",
        "dashboard_unknown",
        "display_failed",
        "display_size",
        "display_unavailable",
        "home_assistant_stopped",
        "not_loaded",
        "picture_not_read",
        "render_failed",
        "upload_failed",
        "upload_stopped",
    }
)
# How many sends of each display are kept, and how much of what OpenDisplay said.
MAX_SENDS: Final = 20
MAX_WORDS: Final = 200


class Cause(NamedTuple):
    """Why something was sent."""

    kind: CauseKind
    # The ID of the entity that changed.
    detail: str | None = None


@dataclass(eq=False, slots=True)
class LoggedSend:
    """One send to a display, or several in a row that had no effect."""

    device_id: str
    # When the first of them began.
    at: datetime
    cause: Cause
    # The name as it was then. Both are empty for a picture that is of no dashboard.
    dashboard_id: str = ""
    dashboard_name: str = ""
    id: str = field(default_factory=lambda: uuid4().hex)
    result: Result = "sending"
    reason: str | None = None
    # What OpenDisplay said about a failure, without addresses.
    words: str | None = None
    # When the last of them got its result.
    ended_at: datetime | None = None
    count: int = 1
    # Whether an upload has begun. It ends by itself, whatever happens to its caller.
    is_uploading: bool = False

    @property
    def is_open(self) -> bool:
        """Return whether the result can still change."""
        return self.result in OPEN_RESULTS

    def end(
        self, at: datetime, result: Result, reason: str | None, words: str | None
    ) -> None:
        """Note what became of it."""
        self.result = result
        self.reason = reason
        self.words = words[:MAX_WORDS] if words else None
        self.ended_at = at

    def as_dict(self) -> dict[str, Any]:
        """Return what is stored, and what the panel is told."""
        return {
            "id": self.id,
            "at": self.at.isoformat(),
            "dashboardId": self.dashboard_id,
            "dashboardName": self.dashboard_name,
            "cause": self.cause.kind,
            "detail": self.cause.detail,
            "result": self.result,
            "reason": self.reason,
            "words": self.words,
            "endedAt": self.ended_at and self.ended_at.isoformat(),
            "count": self.count,
        }


class SendHistory:
    """The last sends to one display, in the order in which they began."""

    def __init__(self, sends: list[LoggedSend] | None = None) -> None:
        """Begin with those that were stored."""
        self._sends = sends or []
        self.tidy()

    def add(self, send: LoggedSend) -> None:
        """Add one that begins now."""
        self._sends.append(send)

    def remove(self, send: LoggedSend) -> None:
        """Take one away that sends nothing now, but perhaps later."""
        if send in self._sends:
            self._sends.remove(send)
        self.tidy()

    def tidy(self) -> None:
        """Make one of equal sends in a row, and forget the oldest."""
        tidied: list[LoggedSend] = []
        for send in self._sends:
            if tidied and _are_alike(tidied[-1], send):
                tidied[-1] = _joined(tidied[-1], send)
            else:
                tidied.append(send)
        self._sends = tidied[-MAX_SENDS:]

    def last(self) -> list[LoggedSend]:
        """Return the last sends, the oldest first."""
        return self._sends[-MAX_SENDS:]


def _are_alike(one: LoggedSend, other: LoggedSend) -> bool:
    return (
        one.result in WITHOUT_EFFECT
        and one.result == other.result
        and one.reason == other.reason
        and one.words == other.words
        and _what_was_sent(one) == _what_was_sent(other)
    )


def _what_was_sent(send: LoggedSend) -> tuple[str, ...]:
    """Return what tells it apart. The card and unsaved dashboards have no ID."""
    if send.dashboard_id:
        return (send.dashboard_id,)
    return ("", send.dashboard_name, send.cause.kind)


def _joined(earlier: LoggedSend, later: LoggedSend) -> LoggedSend:
    """Return one for both, with the first ID and beginning and the last cause."""
    ends = [end for end in (earlier.ended_at, later.ended_at) if end is not None]
    return replace(
        later,
        id=earlier.id,
        at=earlier.at,
        ended_at=max(ends, default=None),
        count=earlier.count + later.count,
    )


def restored(value: object, device_id: str, now: datetime) -> LoggedSend | None:
    """
    Return a stored send, or None if it cannot be read.

    One that had not ended was lost in the restart: OpenDisplay forgets the picture that
    it keeps for a sleeping display, and Home Assistant stops an upload.
    """
    try:
        send = _read(value, device_id)
    except AttributeError, KeyError, OverflowError, TypeError, ValueError:
        return None
    if send.result == "queued":
        send.end(now, "dropped", "lost", None)
    elif send.result == "sending":
        send.end(now, "failed", "home_assistant_stopped", None)
    return send


def _read(value: Any, device_id: str) -> LoggedSend:
    ended_at, reason = value["endedAt"], value["reason"]
    send = LoggedSend(
        device_id=device_id,
        at=stored_moment(value["at"]),
        cause=Cause(_one_of(value["cause"], CAUSES), _text_or_none(value["detail"])),
        dashboard_id=_text(value["dashboardId"]),
        dashboard_name=_text(value["dashboardName"]),
        id=_text(value["id"]),
        result=_one_of(value["result"], RESULTS),
        reason=None if reason is None else _one_of(reason, REASONS),
        words=_text_or_none(value["words"]),
        ended_at=None if ended_at is None else stored_moment(ended_at),
        count=value["count"],
    )
    if type(send.count) is not int or send.count < 1:
        raise ValueError("not a count")
    if send.is_open is not (ended_at is None):
        raise ValueError("a result without an end, or an end without a result")
    return send


def stored_moment(value: Any) -> datetime:
    """Return a stored time, or raise if it is none."""
    moment = datetime.fromisoformat(value)
    if moment.tzinfo is None:
        raise ValueError("no time zone")
    return moment


def _text(value: Any) -> str:
    if not isinstance(value, str):
        raise TypeError("no text")
    return value


def _text_or_none(value: Any) -> str | None:
    return None if value is None else _text(value)


def _one_of(value: Any, words: frozenset[str]) -> Any:
    if value not in words:
        raise ValueError("no word that Studio knows")
    return value
