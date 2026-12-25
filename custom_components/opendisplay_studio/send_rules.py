"""
The one decision whether a picture goes to a display now or has to wait.

It is asked for every send of Studio, before anything is drawn and again right before
the upload. It knows nothing of Home Assistant, so it can be tested as a table.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Final, Literal, NamedTuple

# Who wants to send. The caller says so, and it is never guessed later. A person is
# somebody who presses a button in Studio; an action of Home Assistant is an automation.
type Origin = Literal["person", "automation"]
type WaitReason = Literal["minimum_interval", "uploading", "person_picture"]
type Power = Literal["external", "battery", "unknown"]

# How much time lies at least between a delivery and the next automatic one.
MINIMUM_INTERVALS: Final[dict[Power, timedelta]] = {
    "external": timedelta(minutes=1),
    "battery": timedelta(minutes=15),
    "unknown": timedelta(minutes=15),
}


# An upload or a drawing that takes longer is taken for one that never ends. It must not
# keep automations from its display for good.
SENDING_LIMIT: Final = timedelta(minutes=15)

# How long after the end of a wait OpenDisplay may still tell of it.
LATE_NEWS_TIME: Final = timedelta(minutes=1)


def is_stuck(now: datetime, since: datetime) -> bool:
    """Return whether something that began then should have ended long ago."""
    # The clock may have gone back meanwhile.
    return abs(now - since) >= SENDING_LIMIT


class DisplayState(NamedTuple):
    """What decides about a display."""

    # The last time that a picture of Studio got there, as far as Studio knows.
    last_delivered_at: datetime | None
    minimum_interval: timedelta
    # Since when Studio uploads to it, or a person is about to.
    sending_since: datetime | None
    # Set while a picture that a person sent waits for the display to wake up: the time
    # by which that ends, as far as the clock goes right.
    person_picture_until: datetime | None


class Send(NamedTuple):
    """The picture may go out now."""


class Wait(NamedTuple):
    """The picture has to wait, and why. By `until` the answer may be another one."""

    until: datetime
    reason: WaitReason


def decide(now: datetime, origin: Origin, display: DisplayState) -> Send | Wait:
    """Return whether a send may go to a display now."""
    if origin == "person":
        return Send()
    since = display.sending_since
    if since is not None and not is_stuck(now, since):
        # The interval begins again once that picture is there. If it fails, the end of
        # the upload is the time to ask again, and if it never ends, the limit is.
        until = min(now + display.minimum_interval, since + SENDING_LIMIT)
        return Wait(until, "uploading")
    last = display.last_delivered_at
    allowed_at = now if last is None else last + display.minimum_interval
    kept_until = display.person_picture_until
    if kept_until is not None:
        # OpenDisplay keeps one picture only, so another one would replace it. Its
        # arrival, or whatever else ends its wait, is the time to ask again. Timers end
        # it, so a clock that jumps ahead does not.
        until = max(kept_until, allowed_at, now + LATE_NEWS_TIME)
        return Wait(until, "person_picture")
    return Wait(allowed_at, "minimum_interval") if allowed_at > now else Send()
