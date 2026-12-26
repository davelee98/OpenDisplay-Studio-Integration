"""
When the fixed times in the triggers of a rule come, or came.

So Studio can make up for a time that passed while Home Assistant was off. Nobody can
say that of any other trigger, nor of a time that a helper, a sensor or a template has.

It is calculated as Home Assistant does it: a time that the clock skips in spring does
not come on that day, and one that it shows twice in autumn comes twice.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import UTC, datetime, time, timedelta, tzinfo
from typing import Any, Final, NamedTuple

WEEKDAYS: Final = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
# A time that comes once a week came within them, in any time zone.
LOOK_BACK: Final = timedelta(days=8)


class FixedTime(NamedTuple):
    """A time of the day, on some days of the week."""

    clock: time
    # As `date.weekday` counts them.
    weekdays: frozenset[int]


def fixed_times(checked: Iterable[dict[str, Any]]) -> list[FixedTime]:
    """Return the fixed times in triggers that Home Assistant checked."""
    return [
        # Home Assistant looks at whole seconds only.
        FixedTime(clock.replace(microsecond=0), _weekdays(trigger.get("weekday")))
        for trigger in checked
        # Only Home Assistant knows what a template says.
        if trigger.get("platform") == "time" and trigger.get("enabled", True) is True
        for clock in trigger.get("at", [])
        if isinstance(clock, time)
    ]


def _weekdays(value: str | list[str] | None) -> frozenset[int]:
    if value is None:
        return frozenset(range(7))
    names = [value] if isinstance(value, str) else value
    return frozenset(WEEKDAYS.index(name) for name in names)


def times_between(
    times: Iterable[FixedTime], after: datetime, until: datetime, zone: tzinfo
) -> list[datetime]:
    """Return each moment after one and up to another at which a fixed time comes."""
    day = after.astimezone(zone).date()
    last_day = until.astimezone(zone).date()
    found = set()
    times = list(times)
    while day <= last_day:
        for fixed in times:
            if day.weekday() in fixed.weekdays:
                found.update(_moments(datetime.combine(day, fixed.clock, zone)))
        day += timedelta(days=1)
    return sorted(moment for moment in found if after < moment <= until)


def _moments(local: datetime) -> set[datetime]:
    """Return when the clock shows a time: mostly once, but also never or twice."""
    moments = {local.replace(fold=fold).astimezone(UTC) for fold in (0, 1)}
    clock = local.replace(tzinfo=None)
    return {
        moment
        for moment in moments
        if moment.astimezone(local.tzinfo).replace(tzinfo=None, fold=0) == clock
    }


def last_time(
    times: Iterable[FixedTime], after: datetime, until: datetime, zone: tzinfo
) -> datetime | None:
    """Return the last such moment, or None if none came."""
    began = max(after, until - LOOK_BACK)
    return next(reversed(times_between(times, began, until, zone)), None)
