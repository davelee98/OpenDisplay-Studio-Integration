"""Bars over days, stacked in lanes so that no two of them overlap."""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date, timedelta

from custom_components.opendisplay_studio.widgets.calendar.events import Event


@dataclass(frozen=True, slots=True)
class Segment:
    """The part of an event that lies in a row of days, from column to column."""

    event: Event
    first: int
    last: int
    lane: int = 0


def segments_of(events: list[Event], start: date, days: int) -> list[Segment]:
    """Return where the events lie in a row of `days` days, each in a lane."""
    end = start + timedelta(days=days - 1)
    found = [
        Segment(
            event,
            (max(event.first_day, start) - start).days,
            (min(event.last_day, end) - start).days,
        )
        for event in events
        if event.first_day <= end and event.last_day >= start
    ]
    found.sort(key=lambda s: (s.first, -(s.last - s.first), s.event.title))
    ends: list[int] = []
    placed: list[Segment] = []
    for segment in found:
        lane = next((i for i, last in enumerate(ends) if last < segment.first), None)
        if lane is None:
            ends.append(segment.last)
            lane = len(ends) - 1
        else:
            ends[lane] = segment.last
        placed.append(replace(segment, lane=lane))
    return placed
