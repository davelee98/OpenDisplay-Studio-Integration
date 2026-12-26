"""
What a display shows now, and which change of its dashboard it still has to get.

A `Change` says what a display should get. It never says how far that is: this always
follows from the newest picture that Studio sent there. So a picture that is lost, or
that somebody else replaces, leaves nothing to be corrected.

It knows nothing of Home Assistant, so it can be tested as a table. What starts and ends
is in `what_runs.py`, and who asks here in `running_rules.py`.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import TYPE_CHECKING, Literal

from .rules import MOVES
from .send_rules import OTHERS, OWN

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.core import Context

    from .delivery_record import Delivery
    from .send_history import Cause, LoggedSend
    from .what_runs import Running

# How another dashboard goes out: without regard to the shortest interval, or only once
# that is over.
type Pace = Literal["at_once", "paced"]


@dataclass(frozen=True, slots=True)
class Showing:
    """What a display shows now, as far as Studio knows."""

    # The dashboards that Studio itself sent and that may be there. An upload that is
    # not over, or that did not succeed, may leave the old picture or the new one.
    dashboards: frozenset[str] = frozenset()
    # Whether it was somebody else, and the number or the time of what that one sent.
    is_of_others: bool = False
    request: int | None = None
    sent_at: datetime | None = None

    def is_newer_than(self, running: Running | None) -> bool:
        """Return whether the picture of somebody else is there, sent after a start."""
        if self.dashboards or not self.is_of_others:
            return False
        if running is None:
            return True
        if self.request is not None:
            return self.request > running.asked
        return self.sent_at is not None and self.sent_at > running.shown_since


def showing(latest: Delivery | None, logged: LoggedSend | None) -> Showing:
    """
    Return what a display shows now.

    `latest` is the newest picture since the start of Studio, and `logged` the last send
    that was shown according to the log, which knows of earlier ones too.
    """
    if latest is not None and latest.counts_from is not None:
        if latest.origin in OTHERS:
            return Showing(is_of_others=True, request=latest.request)
        return Showing(frozenset([latest.dashboard_id]))
    dashboards: set[str] = set()
    if latest is not None and latest.origin in OWN:
        dashboards.add(latest.dashboard_id)
    if logged is None:
        return Showing(frozenset(dashboards))
    if logged.is_of_studio:
        return Showing(frozenset([*dashboards, logged.dashboard_id]))
    return Showing(frozenset(dashboards), is_of_others=True, sent_at=logged.at)


@dataclass(frozen=True, slots=True)
class Change:
    """Another dashboard for a display, which that has not got yet."""

    # What tells it apart from others.
    number: int
    # How it goes out if the display shows nothing that is over.
    pace: Pace
    cause: Cause
    # What somebody else asks for after this number is newer, see
    # `SentPictures.number_request`.
    since: int = 0
    # Whether the display may still show the dashboard of a rule that is over. Nothing
    # may keep it there, whatever comes next.
    is_return: bool = False
    # Whether somebody pressed a button. That goes before the picture of a person that
    # still waits for the display.
    is_press: bool = False
    # Whether a trigger has just fired. Nothing else goes out in the first minutes after
    # the start of Home Assistant.
    has_fired: bool = False
    # Whether it is the turn of the dashboard in a list. What somebody else sent goes
    # first, but the display still gets the dashboard after it.
    is_turn: bool = False
    # The rule whose trigger asks for it, unless that was a press. It counts for the
    # limit in `rule_limit.py`.
    rule_id: str | None = None
    # What the logbook of Home Assistant names as the origin.
    context: Context | None = None
    # Which picture brings it, see `Delivery.generation`. None if there is none so far.
    brought_by: int | None = None

    @property
    def is_hurried(self) -> bool:
        """Return whether it goes out without regard to the shortest interval."""
        return self.is_return or self.pace == "at_once"

    @property
    def is_next_turn(self) -> bool:
        """
        Return whether a list went on, and nobody waits for the dashboard.

        That can also be the rest of the return after a rule, or a rule that moved the
        list and is in no hurry.
        """
        if self.is_move:
            return not self.is_hurried
        return self.cause.kind == "turn"

    @property
    def is_move(self) -> bool:
        """Return whether a rule moved the list of the display."""
        return self.cause.kind in MOVES

    def in_pause(self) -> Change:
        """Return it without its hurry, because the end of a pause passes nothing."""
        return replace(self, pace="paced", is_return=False, is_press=False)


def new_change(
    change: Change, dashboard_id: str, latest: Delivery | None
) -> Change | None:
    """
    Return a change to a dashboard, or None if the display has that already.

    That is so too if it has something newer of somebody else.

    `latest` is the newest picture that Studio sent to the display.
    """
    if latest is None or latest.has_failed:
        return change
    is_right = latest.dashboard_id == dashboard_id
    if latest.counts_from is not None:
        return None if is_right or _is_newer(latest, change) else change
    return replace(change, brought_by=latest.generation) if is_right else change


def due_now(change: Change | None, latest: Delivery | None) -> Change | None:
    """Return the change if nothing on its way brings it or is newer."""
    if change is None or latest is None:
        return change
    if was_replaced(change, latest):
        return None
    if latest.has_failed:
        return change
    is_coming = latest.generation == change.brought_by
    return None if is_coming or _is_newer(latest, change) else change


def after_news(
    change: Change, delivery: Delivery, latest: Delivery | None
) -> Change | None:
    """
    Return what is left of a change after news of a picture, or None if it is done.

    `latest` is the newest picture of Studio.
    """
    if latest is not None and was_replaced(change, latest):
        return None
    if delivery.counts_from is None:
        return change
    is_brought = delivery.generation == change.brought_by
    return None if is_brought or _is_newer(delivery, change) else change


def is_overtaken(change: Change, latest: Delivery | None) -> bool:
    """Return whether somebody else sent something after the change that is not lost."""
    return latest is not None and not latest.has_failed and _is_newer(latest, change)


def was_replaced(change: Change, latest: Delivery) -> bool:
    """
    Return whether somebody sent a picture past Studio instead of this change.

    That one stays until the next refresh.
    """
    return latest.generation == change.brought_by and latest.reason == "replaced"


def _is_newer(delivery: Delivery, change: Change) -> bool:
    """Return whether somebody else asked for this after the change, and it stays."""
    if change.is_turn:
        return False
    return delivery.origin in OTHERS and delivery.request > change.since
