"""
The one decision whether a picture goes to a display now or has to wait.

It is asked for every send of Studio, before anything is drawn and again right before
the upload. It knows nothing of Home Assistant, so it can be tested as a table.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta, tzinfo
from typing import TYPE_CHECKING, Final, Literal, NamedTuple

if TYPE_CHECKING:
    from homeassistant.core import Context

    from .schedules import QuietHours

# Who wants to send. The caller says so, and it is never guessed later. A person is
# somebody who presses a button in Studio, or uses its entities, see `origin_of`; the
# action of Studio is an automation; a refresh is Studio itself, which keeps the display
# up to date.
type Origin = Literal["person", "automation", "refresh"]
type WaitReason = Literal[
    "minimum_interval", "uploading", "queued_picture", "automation", "quiet_hours"
]
type Power = Literal["external", "battery", "unknown"]

# How much time lies at least between a delivery and the next automatic one.
MINIMUM_INTERVALS: Final[dict[Power, timedelta]] = {
    "external": timedelta(minutes=1),
    "battery": timedelta(minutes=15),
    "unknown": timedelta(minutes=15),
}

# Whose sends an origin lets go first: it waits while they draw, and while OpenDisplay
# keeps their picture for a sleeping display.
GOES_AFTER: Final[dict[Origin, frozenset[Origin]]] = {
    "person": frozenset(),
    "automation": frozenset(["person"]),
    "refresh": frozenset(["person", "automation"]),
}

# An upload or a drawing that takes longer is taken for one that never ends. It must not
# keep automations from its display for good.
SENDING_LIMIT: Final = timedelta(minutes=15)

# How long after the end of a wait OpenDisplay may still tell of it.
LATE_NEWS_TIME: Final = timedelta(minutes=1)


def origin_of(context: Context | None) -> Origin:
    """
    Return who uses an entity of Studio.

    Home Assistant names the user for what somebody does, and begins a context without
    one for each run of an automation. A program with a token of its own, such as
    Node-RED, and a script that somebody started count as a person.
    """
    is_person = (
        context is not None
        and context.user_id is not None
        and context.parent_id is None
    )
    return "person" if is_person else "automation"


def is_stuck(now: datetime, since: datetime) -> bool:
    """Return whether something that began then should have ended long ago."""
    # The clock may have gone back meanwhile.
    return abs(now - since) >= SENDING_LIMIT


class DisplayState(NamedTuple):
    """What decides about a display, for the origin that asks."""

    # The last time that a picture of Studio got there, as far as Studio knows.
    last_delivered_at: datetime | None
    minimum_interval: timedelta
    # Since when Studio uploads to it, or somebody who goes first is about to.
    sending_since: datetime | None
    # Set while a picture of somebody who goes first waits for the display to wake up:
    # the time by which that ends, as far as the clock goes right.
    queued_picture_until: datetime | None
    # When the request of an automation that waits goes out. A refresh lets it go first.
    automation_at: datetime | None = None
    # When OpenDisplay got the picture of a refresh that waits for the display.
    refresh_queued_at: datetime | None = None
    # They hold only a refresh, in this time zone.
    quiet_hours: QuietHours | None = None
    zone: tzinfo = UTC
    pause: Paused | None = None


class Send(NamedTuple):
    """The picture may go out now."""


class Paused(NamedTuple):
    """
    The user paused the display, and only a person may send to it.

    It ends at `until`, or if that is None once somebody resumes it.
    """

    until: datetime | None


class Wait(NamedTuple):
    """The picture has to wait, and why. By `until` the answer may be another one."""

    until: datetime
    reason: WaitReason


def decide(
    now: datetime, origin: Origin, display: DisplayState
) -> Send | Wait | Paused:
    """Return whether a send may go to a display now."""
    if origin == "person":
        return Send()
    if display.pause is not None:
        return display.pause
    decision = _decide_pace(now, display)
    if origin != "refresh" or display.quiet_hours is None:
        return decision
    earliest = decision.until if isinstance(decision, Wait) else now
    quiet_until = display.quiet_hours.end_after(earliest, display.zone)
    return decision if quiet_until is None else Wait(quiet_until, "quiet_hours")


def _decide_pace(now: datetime, display: DisplayState) -> Send | Wait:
    """Decide without the quiet hours."""
    interval = display.minimum_interval
    since = display.sending_since
    if since is not None and not is_stuck(now, since):
        # The interval begins again once that picture is there. If it fails, the end of
        # the upload is the time to ask again, and if it never ends, the limit is.
        return Wait(min(now + interval, since + SENDING_LIMIT), "uploading")
    counted = [
        moment
        for moment in (display.last_delivered_at, display.refresh_queued_at)
        if moment is not None and moment <= now
    ]
    allowed_at = max(counted) + interval if counted else now
    kept_until = display.queued_picture_until
    if kept_until is not None:
        # OpenDisplay keeps one picture only, so another one would replace it. Its
        # arrival, or whatever else ends its wait, is the time to ask again. Timers end
        # it, so a clock that jumps ahead does not.
        until = max(kept_until, allowed_at, now + LATE_NEWS_TIME)
        return Wait(until, "queued_picture")
    if display.automation_at is not None:
        return Wait(max(now, display.automation_at) + interval, "automation")
    return Wait(allowed_at, "minimum_interval") if allowed_at > now else Send()
