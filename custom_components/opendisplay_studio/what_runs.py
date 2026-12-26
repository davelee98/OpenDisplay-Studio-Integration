"""
What takes the place of the normal dashboard of a display now, and until when.

So far those are the rules that a trigger has started. What runs belongs to an owner,
which is the display itself.

It knows nothing of Home Assistant, so it can be tested as a table. Where it is kept,
and what makes Studio look at it, is in `running_rules.py`.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime, time, timedelta, tzinfo
from typing import Any, Final, Literal, NamedTuple

from .delivery_record import as_moment
from .rules import Rule
from .send_history import Cause

# How a change of the dashboard goes out: without regard to the shortest interval, or
# only once that is over.
type Pace = Literal["at_once", "paced"]
type FindRule = Callable[[str], Rule | None]

RULE_KEYS: Final = frozenset({"kind", "ruleId", "startedAt"})


@dataclass(frozen=True, slots=True)
class Running:
    """A rule that was started. Its dashboard and its end follow from the rule."""

    rule_id: str
    started_at: datetime
    kind: Literal["rule"] = "rule"
    # What a newer Studio stored beside that.
    more: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        """Return it as it is stored."""
        return {
            **self.more,
            "kind": self.kind,
            "ruleId": self.rule_id,
            "startedAt": self.started_at.isoformat(),
        }


class Target(NamedTuple):
    """The dashboard that a display should show now, and what wants that."""

    dashboard_id: str
    # Whether that is the normal dashboard, also if a rule asks for it.
    is_normal: bool
    # What runs and its rule. None if nothing does.
    running: Running | None = None
    rule: Rule | None = None


@dataclass(frozen=True, slots=True)
class Change:
    """Another dashboard for a display, which that has not got yet."""

    pace: Pace
    cause: Cause
    # The number of the request, see `SentPictures.number_request`. After a restart
    # every picture is newer.
    asked: int = 0
    # Whether somebody pressed a button. That goes before the picture of a person that
    # still waits for the display.
    is_press: bool = False
    # Whether a trigger has just fired. Nothing else goes out in the first minutes after
    # the start of Home Assistant.
    has_fired: bool = False
    # Whether OpenDisplay keeps the picture for the sleeping display.
    is_queued: bool = False


def restored_running(value: object) -> Running | None:
    """Return what is stored about a rule that runs, or None if it is damaged."""
    if not isinstance(value, dict):
        return None
    rule_id = value.get("ruleId")
    text = value.get("startedAt")
    started_at = as_moment(text) if isinstance(text, str) else None
    if not isinstance(rule_id, str) or started_at is None:
        return None
    more = {key: value[key] for key in value if key not in RULE_KEYS}
    return Running(rule_id, started_at, more=more)


def next_time(moment: datetime, clock: time, zone: tzinfo) -> datetime:
    """
    Return the next time after a moment at which the clock of a zone says this.

    A time that is skipped when the clock goes forward is the moment that it would have
    been without that. Of one that comes twice, the first after the moment counts.
    """
    today = moment.astimezone(zone).date()
    times = (
        datetime.combine(today + timedelta(days=days), clock, zone)
        .replace(fold=fold)
        .astimezone(UTC)
        for days in (0, 1)
        for fold in (0, 1)
    )
    return next(time for time in times if time > moment)


def ends_at(rule: Rule, started_at: datetime, zone: tzinfo) -> datetime | None:
    """Return when a rule that was started then ends, or None if it stays."""
    if rule.for_minutes is not None:
        return started_at + timedelta(minutes=rule.for_minutes)
    if rule.until is not None:
        return next_time(started_at, rule.until, zone)
    return None


def still_running(
    running: tuple[Running, ...], find_rule: FindRule, now: datetime, zone: tzinfo
) -> tuple[Running, ...]:
    """
    Return what is not over, in the same order.

    A rule that is gone or turned off is over. A start that lies ahead becomes the
    present: the clock went back.
    """
    left = []
    for one in running:
        rule = find_rule(one.rule_id)
        if rule is None:
            continue
        known = one if one.started_at <= now else replace(one, started_at=now)
        end = ends_at(rule, known.started_at, zone)
        if end is None or end > now:
            left.append(known)
    return tuple(left)


def with_started(
    running: tuple[Running, ...], new: Running, find_rule: FindRule
) -> tuple[Running, ...]:
    """
    Return what runs after a rule was started, the newest last.

    It runs only once. If it has no end, the earlier ones without an end are gone,
    because nobody could get back to them.
    """
    others = [one for one in running if one.rule_id != new.rule_id]
    if _stays(new, find_rule):
        others = [
            one
            for one in others
            if one.started_at > new.started_at or not _stays(one, find_rule)
        ]
    return tuple(sorted([*others, new], key=lambda one: one.started_at))


def _stays(running: Running, find_rule: FindRule) -> bool:
    rule = find_rule(running.rule_id)
    return rule is not None and rule.for_minutes is None and rule.until is None


def what_should_show(
    running: tuple[Running, ...],
    find_rule: FindRule,
    normal_id: str | None,
    can_show: Callable[[str], bool],
) -> Target | None:
    """
    Return what a display should show, given what is not over yet.

    That is the dashboard of the newest rule that can be shown, else the normal one. So
    a Draft or a deleted dashboard never leaves a display without a picture.
    """
    for one in reversed(running):
        rule = find_rule(one.rule_id)
        if rule is None:
            continue
        dashboard_id = rule.dashboard_id or normal_id
        if dashboard_id is not None and can_show(dashboard_id):
            return Target(dashboard_id, dashboard_id == normal_id, one, rule)
    return None if normal_id is None else Target(normal_id, is_normal=True)
