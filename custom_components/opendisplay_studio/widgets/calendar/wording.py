"""What is written in a block: first the title, then the time, the place and more."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Final

from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import (
    WidgetContext,
    clip,
    line_height,
    text_width,
    without_line_breaks,
)
from custom_components.opendisplay_studio.widgets.calendar.events import (
    Event,
    clock,
    time_range,
)

SEPARATOR: Final = " · "
INLINE_GAP: Final = 8
NO_ROOM: Final = "..."


@dataclass(frozen=True, slots=True)
class Written:
    """A line of text and where it starts in its block."""

    text: str
    size: int
    x: int
    y: int


def _time(context: WidgetContext, event: Event, room: int, size: int) -> str:
    """Return the start and end of an event, or only its start in a narrow block."""
    start = clock(context, event.start)
    if event.end == event.start:
        return start
    whole = time_range(context, event)
    return whole if text_width(whole, size) <= room else start


def _details(context: WidgetContext, event: Event, room: int, size: int) -> list[str]:
    """Return what is written besides the title, the most important first."""
    options = context.options
    when = _time(context, event, room, size) if options["includeTime"] else ""
    if text_width(when, size) > room:
        return []  # a time is never cut, and what is less important goes before it
    several = len(context.sources["calendars"]) > 1
    details = (
        when,
        event.label if several else "",
        event.location if options["showLocation"] else "",
        event.description if options["includeDescription"] else "",
    )
    return [without_line_breaks(detail) for detail in details if detail.strip()]


def _beside(details: list[str], room: int, size: int) -> tuple[str, int]:
    """Return the first details that fit on one line whole, and how many they are."""
    for count in range(len(details), 0, -1):
        line = SEPARATOR.join(details[:count])
        if text_width(line, size) <= room:
            return line, count
    return "", 0


def _below(details: list[str], room: int, size: int, most: int) -> list[str]:
    """Return the details on at most `most` lines; the last one may be cut."""
    lines: list[str] = []
    left = details
    while left and len(lines) < most:
        line, count = _beside(left, room, size)
        if count:
            lines.append(line)
            left = left[count:]
            continue
        broken = clip(left[0], room, size, most - len(lines))
        lines += [line for line in broken if line not in ("", NO_ROOM)]
        left = left[1:]
    return lines


def write_event(
    context: WidgetContext, event: Event, box: Box, sizes: tuple[int, int]
) -> list[Written]:
    """Return the lines that fit `box`; `sizes` are those of the title and the rest."""
    title_size, size = sizes
    title_height, height = line_height(title_size), line_height(size)
    lines = clip(event.title, box.width, title_size, max(1, box.height // title_height))
    if lines[0] in ("", NO_ROOM):
        return []
    written = [
        Written(line, title_size, 0, index * title_height)
        for index, line in enumerate(lines)
    ]
    details = _details(context, event, box.width, size)
    used = len(lines) * title_height
    count = (box.height - used) // height
    if count > 0:
        below = _below(details, box.width, size, count)
        return written + [
            Written(line, size, 0, used + index * height)
            for index, line in enumerate(below)
        ]
    x = text_width(lines[-1], title_size) + INLINE_GAP
    beside, _ = _beside(details, box.width - x, size)
    if beside:
        y = used - title_height + (title_height - height) // 2
        written.append(Written(beside, size, x, y))
    return written
