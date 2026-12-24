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


def _on_one_line(text: str) -> str:
    """Return a title without line breaks, which would be drawn over the number."""
    return " ".join(text.split())


def _entered(context: WidgetContext) -> Target | NoTarget:
    options = context.options
    if not options["date"]:
        return NoTarget("choose_target")
    try:
        day = date.fromisoformat(options["date"])
    except TypeError, ValueError:
        return NoTarget("invalid_date")
    if options["yearly"]:
        day = next_anniversary(day, context.now.date())
    return Target(day, _on_one_line(options["title"]))


def _next_event(context: WidgetContext) -> Target | NoTarget:
    """
    Return the next event, or the one that is under way, as if it began today.

    An event of today that is over counts until midnight, because the picture stays on
    the display for hours. It never hides one that is running or still to come today.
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
        return (
            max(first_day, today),
            event["end"] <= context.now,
            first_day < today,
            not event["all_day"],
            event["start"],
        )

    event = min(ahead, key=order)
    own_title = _on_one_line(context.options["title"])
    title = own_title or _on_one_line(event["summary"])
    return Target(max(event["start"].date(), today), title)


def find_target(context: WidgetContext) -> Target | NoTarget:
    """Return what to count to. A picked calendar goes before an entered date."""
    if context.sources["calendar"]:
        return _next_event(context)
    return _entered(context)
