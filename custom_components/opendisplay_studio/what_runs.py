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

type FindRule = Callable[[str], Rule | None]

RULE_KEYS: Final = frozenset({"kind", "ruleId", "startedAt", "shownSince"})
# No rule ran before that, so an earlier start is damaged. Times near the end of the
# calendar cannot be told in every time zone.
YEARS: Final = range(2000, 9999)


@dataclass(frozen=True, slots=True)
class Running:
    """A rule that was started. Its dashboard and its end follow from the rule."""

    rule_id: str
    # Its end counts from here.
    started_at: datetime
    kind: Literal["rule"] = "rule"
    # When it began, if it was started again since and only lasts longer.
    began_at: datetime | None = None
    # The number of the start, see `SentPictures.number_request`. It is not stored:
    # after a restart every picture is newer.
    asked: int = 0
    # What a newer Studio stored beside that.
    more: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        """Return it as it is stored."""
        return {
            **self.more,
            "kind": self.kind,
            "ruleId": self.rule_id,
            "startedAt": self.started_at.isoformat(),
            **({"shownSince": self.began_at.isoformat()} if self.began_at else {}),
        }

    @property
    def shown_since(self) -> datetime:
        """Return when it replaced what was there."""
        # The clock may have gone back meanwhile.
        return min(self.began_at or self.started_at, self.started_at)

    def lasting_from(self, now: datetime) -> Running:
        """Return it with an end that counts from now."""
        return replace(self, started_at=now, began_at=self.shown_since)


class Target(NamedTuple):
    """The dashboard that a display should show now, and what wants that."""

    dashboard_id: str
    # Whether that is the normal dashboard, also if a rule asks for it.
    is_normal: bool
    # What runs and its rule. None if nothing does.
    running: Running | None = None
    rule: Rule | None = None


def restored_running(value: object) -> Running | None:
    """Return what is stored about a rule that runs, or None if it is damaged."""
    if not isinstance(value, dict):
        return None
    rule_id = value.get("ruleId")
    started_at = _stored_moment(value.get("startedAt"))
    if not isinstance(rule_id, str) or started_at is None:
        return None
    began_at = _stored_moment(value.get("shownSince"))
    more = {key: value[key] for key in value if key not in RULE_KEYS}
    return Running(rule_id, started_at, began_at=began_at, more=more)


def _stored_moment(value: object) -> datetime | None:
    moment = as_moment(value) if isinstance(value, str) else None
    return moment if moment and moment.year in YEARS else None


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
    started = [one for one in running if one.rule_id != new.rule_id]
    # A start that was missed may be older than what runs. After the clock went back,
    # several may have started at the same moment, but their order stays.
    moment = (new.started_at, new.asked)
    later = (
        place
        for place, one in enumerate(started)
        if (one.started_at, one.asked) > moment
    )
    started.insert(next(later, len(started)), new)
    newest = [one for one in started if _stays(one, find_rule)][-1:]
    return tuple(one for one in started if one in newest or not _stays(one, find_rule))


def _stays(running: Running, find_rule: FindRule) -> bool:
    rule = find_rule(running.rule_id)
    return rule is not None and not rule.has_end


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
