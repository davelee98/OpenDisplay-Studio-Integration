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
type WaitReason = Literal["minimum_interval", "uploading"]
type Power = Literal["external", "battery", "unknown"]

# How much time lies at least between a delivery and the next automatic one.
MINIMUM_INTERVALS: Final[dict[Power, timedelta]] = {
    "external": timedelta(minutes=1),
    "battery": timedelta(minutes=15),
    "unknown": timedelta(minutes=15),
}


class DisplayState(NamedTuple):
    """What decides about a display."""

    # The last time that a picture of Studio got there, as far as Studio knows.
    last_delivered_at: datetime | None
    minimum_interval: timedelta
    # Whether Studio uploads to it, or a person is about to.
    is_sending: bool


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
    if display.is_sending:
        # The interval begins again once that picture is there. If it fails, the end of
        # the upload is the time to ask again.
        return Wait(now + display.minimum_interval, "uploading")
    if display.last_delivered_at is None:
        return Send()
    until = display.last_delivered_at + display.minimum_interval
    return Wait(until, "minimum_interval") if until > now else Send()
