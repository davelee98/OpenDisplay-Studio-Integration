"""When a calendar is busy: the busy time that runs now, and the next one."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Final

from custom_components.opendisplay_studio.sdk import (
    lines_of,
    mentions_any,
    without_line_breaks,
)

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.sdk import WidgetContext

# As `days` in widget.yml: today counts as the first one.
DAYS_READ: Final = 14


@dataclass(frozen=True, slots=True)
class Event:
    """An event, without its title unless the user wants to show titles."""

    start: datetime
    end: datetime
    all_day: bool
    title: str

    def runs_at(self, moment: datetime) -> bool:
        """Tell whether the event has begun and is not over."""
        return _instant(self.start) <= _instant(moment) < _instant(self.end)


@dataclass(frozen=True, slots=True)
class BusyTime:
    """Events that overlap or follow each other without a gap, the earliest first."""

    events: tuple[Event, ...]

    @property
    def start(self) -> datetime:
        """Return when the first event begins."""
        return self.events[0].start

    @property
    def end(self) -> datetime:
        """Return when the last event is over."""
        return max((event.end for event in self.events), key=_instant)

    def title_at(self, moment: datetime) -> str:
        """Return the title of the event that began last; one of a whole day waits."""
        running = [event for event in self.events if event.runs_at(moment)]
        latest = max(
            running, key=lambda event: (not event.all_day, _instant(event.start))
        )
        return latest.title


@dataclass(frozen=True, slots=True)
class Schedule:
    """The busy time that runs now, or None when free, and the one after it."""

    current: BusyTime | None
    following: BusyTime | None


def _instant(moment: datetime) -> datetime:
    """
    Return a moment in UTC, to compare it with another one.

    Python compares two times of the same zone by what the clock shows, which is wrong
    in the hour that comes twice when summer time ends.
    """
    return moment.astimezone(UTC)


def _events_ahead(context: WidgetContext) -> list[Event]:
    """Return the events that are not over, in the order in which they begin."""
    ignored = lines_of(context.options["ignore"])
    with_titles = context.options["showTitles"]
    events = [
        Event(
            start=event["start"],
            end=event["end"],
            all_day=event["all_day"],
            # Whoever hides the titles must not find one in the picture or in a log.
            title=without_line_breaks(event["summary"]) if with_titles else "",
        )
        for event in context.data["calendar"][0]["events"]
        if not mentions_any(event["summary"], event["description"], ignored)
    ]
    now = _instant(context.now)
    ahead = [
        event
        for event in events
        if _instant(event.end) > max(now, _instant(event.start))
    ]
    # Of events that begin together, the first one gives its title to the busy time.
    return sorted(
        ahead,
        key=lambda event: (
            _instant(event.start),
            event.all_day,
            _instant(event.end),
            event.title,
        ),
    )


def _busy_times(events: list[Event]) -> list[BusyTime]:
    """Join the events between which nobody would find a free minute."""
    times: list[BusyTime] = []
    for event in events:
        if times and _instant(event.start) <= _instant(times[-1].end):
            times[-1] = BusyTime((*times[-1].events, event))
        else:
            times.append(BusyTime((event,)))
    return times


def schedule_of(context: WidgetContext) -> Schedule:
    """
    Return what the calendar says about now and what comes next.

    An event of the whole day means busy, as it does for the state of the calendar in
    Home Assistant.
    """
    times = _busy_times(_events_ahead(context))
    if times and _instant(times[0].start) <= _instant(context.now):
        return Schedule(times[0], times[1] if len(times) > 1 else None)
    return Schedule(None, times[0] if times else None)


def is_read_after(context: WidgetContext, busy: BusyTime) -> bool:
    """Tell whether the events right after a busy time have been read at all."""
    return (busy.end.date() - context.now.date()).days < DAYS_READ
