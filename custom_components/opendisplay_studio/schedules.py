"""
What the user decided about keeping a display up to date, and when it is quiet.

It knows nothing of Home Assistant, so it can be tested as a table.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, time, timedelta, tzinfo
from typing import Any, Final, NamedTuple

from .dashboard_list import ListEntry, parse_list
from .rules import DamagedRule, Rule, parse_rules
from .validation import MAX_ID_LENGTH, boolean, clock_time, fail, integer, string

# How long a display goes at most without a check of its picture.
LONGEST_INTERVAL: Final = timedelta(hours=1)
# What the user can choose, in minutes.
MINIMUM_MINUTES: Final = (1, 24 * 60)
LONGEST_MINUTES: Final = (5, 7 * 24 * 60)


class QuietHours(NamedTuple):
    """The time of each day in which a display is not updated by itself."""

    begin: time
    end: time

    def end_after(self, moment: datetime, zone: tzinfo) -> datetime | None:
        """Return when the quiet hours around a moment end, None if it is outside."""
        local = moment.astimezone(zone)
        now = local.time()
        is_over_midnight = self.end < self.begin
        if is_over_midnight:
            is_quiet = now >= self.begin or now < self.end
        else:
            is_quiet = self.begin <= now < self.end
        if not is_quiet:
            return None
        ends_tomorrow = is_over_midnight and now >= self.begin
        day = local.date() + timedelta(days=int(ends_tomorrow))
        end = datetime.combine(day, self.end, zone)
        if end.astimezone(UTC) <= moment:
            # The clock goes back tonight, and this is the second time it says so.
            end = end.replace(fold=1)
        return end.astimezone(UTC)


@dataclass(frozen=True, slots=True)
class Schedule:
    """
    What a display shows by itself, and how often. None stands for the default.

    Its normal dashboard is one, or a list of them that take turns. A list beside a
    chosen dashboard is kept, but not used.
    """

    dashboard_id: str | None = None
    # Whether Studio keeps the display up to date with its dashboard.
    is_automatic: bool = False
    minimum_minutes: int | None = None
    longest_minutes: int | None = None
    quiet_hours: QuietHours | None = None
    # In the order in which they were made. Damaged ones do nothing.
    rules: tuple[Rule | DamagedRule, ...] = ()
    # The dashboards that take turns, and what is wrong with stored ones that cannot be
    # used.
    entries: tuple[ListEntry, ...] = ()
    list_errors: tuple[str, ...] = ()

    @property
    def uses_list(self) -> bool:
        """Whether the dashboards of the list take turns."""
        return self.dashboard_id is None and bool(self.entries)

    @property
    def normal_dashboards(self) -> frozenset[str]:
        """The dashboards that are shown if nothing takes their place."""
        if self.dashboard_id is not None:
            return frozenset([self.dashboard_id])
        return frozenset(entry.dashboard_id for entry in self.entries)

    def rule(self, rule_id: str) -> Rule | DamagedRule | None:
        """Return a rule by its ID."""
        return next((rule for rule in self.rules if rule.id == rule_id), None)

    def as_dict(self) -> dict[str, Any]:
        """
        Return it as it is stored and as the panel gets it.

        The rules are left out. They are stored beside this as they came, so that none
        is lost that cannot be used.
        """
        quiet = self.quiet_hours
        entries = [entry.as_dict() for entry in self.entries]
        return {
            "dashboardId": self.dashboard_id,
            **({"list": entries} if entries else {}),
            "automatic": self.is_automatic,
            "minimumMinutes": self.minimum_minutes,
            "longestMinutes": self.longest_minutes,
            "quietHours": quiet
            and {
                "from": quiet.begin.isoformat("minutes"),
                "to": quiet.end.isoformat("minutes"),
            },
        }


def _minutes(value: object, name: str, limits: tuple[int, int]) -> int | None:
    return None if value is None else integer(value, name, *limits)


def _quiet_hours(value: object, name: str) -> QuietHours | None:
    if value is None:
        return None
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    begin = clock_time(value.get("from"), f"{name}.from")
    end = clock_time(value.get("to"), f"{name}.to")
    if begin == end:
        fail(f"{name} must end at another time than it begins")
    return QuietHours(begin, end)


def parse_schedule(display: str, value: object) -> Schedule:
    """
    Return the schedule in a stored entry, or raise `DashboardValidationError`.

    The error names the display and the field.
    """
    if not isinstance(value, dict):
        fail(f"{display}: the schedule must be an object")
    dashboard_id = value.get("dashboardId")
    stored_list = parse_list(display, value.get("list"))
    minimum = _minutes(
        value.get("minimumMinutes"), f"{display}: minimumMinutes", MINIMUM_MINUTES
    )
    longest = _minutes(
        value.get("longestMinutes"), f"{display}: longestMinutes", LONGEST_MINUTES
    )
    schedule = Schedule(
        dashboard_id=None
        if dashboard_id is None
        else string(dashboard_id, f"{display}: dashboardId", MAX_ID_LENGTH),
        entries=stored_list.entries,
        list_errors=stored_list.errors,
        is_automatic=boolean(value.get("automatic", False), f"{display}: automatic"),
        minimum_minutes=minimum,
        longest_minutes=longest,
        quiet_hours=_quiet_hours(value.get("quietHours"), f"{display}: quietHours"),
        rules=parse_rules(display, value.get("rules")),
    )
    # A damaged list must not take the rules with it.
    has_list = schedule.uses_list or bool(schedule.list_errors)
    if schedule.is_automatic and schedule.dashboard_id is None and not has_list:
        fail(f"{display}: automatic needs a dashboardId or a list")
    if minimum is not None:
        check_longest(display, schedule, timedelta(minutes=minimum))
    return schedule


def check_longest(display: str, schedule: Schedule, minimum: timedelta) -> None:
    """Refuse a longest interval that the user chose below the shortest one."""
    longest = schedule.longest_minutes
    if longest is not None and timedelta(minutes=longest) < minimum:
        minutes = int(minimum.total_seconds() / 60)
        fail(f"{display}: longestMinutes must be at least minimumMinutes ({minutes})")


def with_changes(entry: object, changes: dict[str, Any]) -> dict[str, Any]:
    """
    Return a stored entry with what the user changed. Other keys are kept.

    The first dashboard or list that is chosen for a display turns the refreshing on.
    Another one leaves the switch as it is.
    """
    known = entry if isinstance(entry, dict) else {}
    had_none = known.get("dashboardId") is None and not known.get("list")
    if had_none and (changes.get("dashboardId") or changes.get("list")):
        changes = {"automatic": True, **changes}
    changed = {**Schedule().as_dict(), **known, **changes}
    if changed.get("list") is None:
        # Without a list the entry looks as before the first one.
        changed.pop("list", None)
    return changed
