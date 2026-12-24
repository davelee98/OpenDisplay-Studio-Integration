"""The day a countdown runs to: a date the user entered or the next event."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    WidgetContext,
    last_day_of,
    lines_of,
    mentions_any,
)

FEBRUARY: Final = 2


@dataclass(frozen=True, slots=True)
class Target:
    """A day and what happens on it."""

    day: date
    title: str


@dataclass(frozen=True, slots=True)
class NoTarget:
    """Why there is nothing to count to, as the key of a runtime string."""

    message: str


def _in_year(day: date, year: int) -> date:
    """Return the same day in another year; 29 February becomes the 28th if need be."""
    try:
        return day.replace(year=year)
    except ValueError:
        return date(year, FEBRUARY, 28)


def next_anniversary(day: date, today: date) -> date:
    """Return the day itself while it is ahead, else the next time it comes round."""
    if day >= today:
        return day
    this_year = _in_year(day, today.year)
    return this_year if this_year >= today else _in_year(day, today.year + 1)


def _entered(context: WidgetContext) -> Target | NoTarget:
    options = context.options
    if not options["date"]:
        return NoTarget("choose_target")
    try:
        day = date.fromisoformat(options["date"])
    except ValueError:
        return NoTarget("invalid_date")
    if options["yearly"]:
        day = next_anniversary(day, context.now.date())
    return Target(day, options["title"])


def _next_event(context: WidgetContext) -> Target | NoTarget:
    """
    Return the next event, or the one that is under way, as if it began today.

    An event of today counts until midnight, also when it is over. The picture stays on
    the display for hours, so it must not depend on the time of day.
    """
    calendar = context.data["calendar"][0]
    if calendar["missing"]:
        return NoTarget("calendar_missing")
    today = context.now.date()
    ignored = lines_of(context.options["ignore"])
    ahead = [
        event
        for event in calendar["events"]
        if last_day_of(event["start"], event["end"]) >= today
        and not mentions_any(event["summary"], event["description"], ignored)
    ]
    if not ahead:
        return NoTarget("no_events")

    def order(event: dict[str, Any]) -> tuple[Any, ...]:
        first_day = event["start"].date()
        running = first_day < today
        return max(first_day, today), running, not event["all_day"], event["start"]

    event = min(ahead, key=order)
    title = context.options["title"] or event["summary"].strip()
    return Target(max(event["start"].date(), today), title)


def find_target(context: WidgetContext) -> Target | NoTarget:
    """Return what to count to. A picked calendar goes before an entered date."""
    if context.sources["calendar"]:
        return _next_event(context)
    return _entered(context)
