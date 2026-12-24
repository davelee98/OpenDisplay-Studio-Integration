"""Where events lie in the hours of a day, and which of them stand side by side."""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date, datetime, time, timedelta
from typing import Final

from custom_components.opendisplay_studio.widgets.calendar.events import Event

HOURS_PER_DAY: Final = 24
DAY: Final = timedelta(days=1)
HOUR: Final = timedelta(hours=1)

type Span = tuple[int, int]


def _on_the_wall(moment: datetime) -> datetime:
    """
    Return what a clock on the wall shows.

    Blocks stand at the time that is written on them, so an event from 1:00 to 4:00
    covers three hours of the grid also on the day the clocks change.
    """
    return moment.replace(tzinfo=None)


def fills_days(event: Event) -> bool:
    """Tell whether an event is a bar over days and not a block at its time."""
    length = _on_the_wall(event.end) - _on_the_wall(event.start)
    return event.all_day or length >= DAY


@dataclass(frozen=True, slots=True)
class Piece:
    """The part of an event that lies in one day, in hours since its midnight."""

    event: Event
    start: float
    end: float
    starts_here: bool
    ends_here: bool


def piece_of(event: Event, day: date) -> Piece | None:
    """Return the part of `event` on `day`, or None when it is on other days."""
    midnight = datetime.combine(day, time.min)
    start = (_on_the_wall(event.start) - midnight) / HOUR
    # When the clocks go back, an event can end at an earlier time than it starts.
    end = max(start, (_on_the_wall(event.end) - midnight) / HOUR)
    if start >= HOURS_PER_DAY or end < 0 or (end == 0 and start < 0):
        return None
    return Piece(
        event,
        max(start, 0.0),
        min(end, float(HOURS_PER_DAY)),
        starts_here=start >= 0,
        ends_here=end <= HOURS_PER_DAY,
    )


@dataclass(frozen=True, slots=True)
class DayPieces:
    """The events of a day: before the hours that are shown, in them and after them."""

    earlier: list[Piece]
    inside: list[Piece]
    later: list[Piece]


def pieces_of(events: list[Event], day: date, hours: range) -> DayPieces:
    """Sort the events of `day` by where they lie: before, in or after `hours`."""
    found = DayPieces([], [], [])
    for event in events:
        piece = piece_of(event, day)
        if piece is None:
            continue
        if piece.start >= hours.stop:
            found.later.append(piece)
        elif piece.end <= hours.start and piece.start < hours.start:
            found.earlier.append(piece)
        else:
            found.inside.append(piece)
    return found


@dataclass(slots=True)
class Slot:
    """Entries that share a place: where it is and how many columns it covers."""

    members: list[int]
    top: int
    bottom: int
    column: int
    columns: int = 1
    width: int = 1


def _groups(spans: list[Span]) -> list[list[int]]:
    """Return the entries in groups that do not touch each other, from the top down."""
    groups: list[list[int]] = []
    bottom = 0
    for index in sorted(
        range(len(spans)), key=lambda i: (spans[i][0], -spans[i][1], i)
    ):
        top = spans[index][0]
        if groups and top < bottom:
            groups[-1].append(index)
            bottom = max(bottom, spans[index][1])
        else:
            groups.append([index])
            bottom = spans[index][1]
    return groups


def _in_columns(group: list[int], spans: list[Span]) -> list[Slot]:
    """Put every entry of a group into the first column where it has room."""
    slots: list[Slot] = []
    bottoms: list[int] = []
    for index in group:
        top, bottom = spans[index]
        free = (i for i, last in enumerate(bottoms) if last <= top)
        column = next(free, len(bottoms))
        bottoms[column : column + 1] = [bottom]
        slots.append(Slot([index], top, bottom, column))
    return slots


def _merged(slots: list[Slot]) -> list[Slot]:
    """Return the slots of one column, with those that overlap as a single one."""
    merged: list[Slot] = []
    for slot in sorted(slots, key=lambda slot: slot.top):
        if merged and slot.top < merged[-1].bottom:
            merged[-1].members += slot.members
            merged[-1].bottom = max(merged[-1].bottom, slot.bottom)
        else:
            merged.append(slot)
    return merged


def _widened(slot: Slot, others: list[Slot]) -> Slot:
    """Return a slot that also covers the columns beside it that are free."""
    beside = [
        other.column
        for other in others
        if other.column > slot.column
        and other.top < slot.bottom
        and slot.top < other.bottom
    ]
    return replace(slot, width=min(beside, default=slot.columns) - slot.column)


def side_by_side(spans: list[Span], limit: int) -> list[Slot]:
    """
    Place entries that overlap beside each other, in at most `limit` columns.

    What needs more columns shares the slots of the last one, so nothing is lost: the
    caller says how many entries such a slot stands for.
    """
    placed: list[Slot] = []
    for group in _groups(spans):
        slots = _in_columns(group, spans)
        count = min(max(slot.column for slot in slots) + 1, limit)
        for slot in slots:
            slot.column = min(slot.column, count - 1)
            slot.columns = count
        kept = [slot for slot in slots if slot.column < count - 1]
        kept += _merged([slot for slot in slots if slot.column == count - 1])
        placed += [_widened(slot, kept) for slot in kept]
    return placed
