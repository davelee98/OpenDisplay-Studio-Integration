"""The amounts of meters as bars, and what makes them differ in black and white."""

from bisect import bisect_left, bisect_right
from collections.abc import Iterator
from dataclasses import dataclass
from itertools import pairwise
from math import isfinite
from typing import Any

from custom_components.opendisplay_studio.sdk import Box, clamp, line, rectangle

type Point = tuple[int, int]
# The first and the last moment of a bar.
type Period = tuple[float, float]

# An outline needs a visible inside.
NARROWEST_OUTLINE = 4
# A bar needs a free pixel beside the one of the next meter, once it is this wide.
WIDE_ENOUGH_FOR_A_GAP = 4


def amounts_by_period(
    amounts: list[dict[str, Any]], periods: list[Period]
) -> dict[int, float]:
    """
    Add up what begins in the same period, by the number of the period.

    Home Assistant gives one amount for each. Example data can have shorter ones.
    """
    starts = [start for start, _ in periods]
    totals: dict[int, float] = {}
    for amount in amounts:
        moment = amount["start"].timestamp()
        number = bisect_right(starts, moment) - 1
        if number < 0 or moment >= periods[number][1]:
            continue
        total = totals.get(number, 0.0) + amount["value"]
        if isfinite(total):
            totals[number] = total
    return totals


@dataclass(frozen=True, slots=True)
class BarColumns:
    """The columns of each period, shared equally by the bars side by side."""

    # The first column of each period, and the one after its last.
    periods: list[tuple[int, int]]
    # How many meters have room. The others are only in the legend.
    count: int
    # From one bar to the next of the same period.
    pitch: int
    # The same for all bars, also those of a short month.
    width: int

    @classmethod
    def of(cls, periods: list[tuple[int, int]], meters: int) -> BarColumns:
        """Leave one to three pixels free between two periods."""
        narrowest = min(right - left for left, right in periods)
        room = max(1, narrowest - clamp(narrowest // 6, 1, 3))
        count = min(meters, room)
        pitch = room // count
        has_gap = count > 1 and pitch >= WIDE_ENOUGH_FOR_A_GAP
        return cls(periods, count, pitch, pitch - 1 if has_gap else pitch)

    def left(self, period: int, position: int) -> int:
        """Return the first column of a bar."""
        left, right = self.periods[period]
        free = right - left - self.pitch * self.count + self.pitch - self.width
        return left + max(0, free) // 2 + position * self.pitch


def bar_box(left: int, width: int, zero: int, end: int) -> Box:
    """Return the bar from the row of zero to the row of its value, on either side."""
    return Box(left, min(zero, end), width, abs(end - zero) + 1)


def fill_bar(
    index: int, color: str, bar: Box, *, is_narrow: bool, hangs: bool = False
) -> Iterator[dict[str, Any]]:
    """
    Draw the pattern for one of the four positions in the legend.

    The stripes start at the value, so that the height can be read.
    """
    if index == 0:
        yield rectangle(bar, fill=color, outline=color)
    elif index == 1:
        yield _stripes(bar, color, (4, 3), hangs=hangs)
    elif index == 2:
        yield _stripes(bar, color, (2, 4), hangs=hangs)
    elif not is_narrow:
        yield rectangle(bar, outline=color)
    else:
        # A thick and a thin stripe in turn.
        yield _stripes(bar, color, (4, 6), hangs=hangs)
        if bar.height > 6:
            top = bar.y if hangs else bar.y + 6
            rest = Box(bar.x, top, bar.width, bar.height - 6)
            yield _stripes(rest, color, (2, 8), hangs=hangs)


def _columns_before(width: int, *, is_upward: bool = False) -> int:
    """
    Return how much of a line lies left of its coordinate, or above it.

    An even width has no middle. The renderer puts the extra pixel on the right of a
    line that is drawn downwards, on the left of one that is drawn upwards, and below
    one that is drawn to the right.
    """
    return width // 2 if is_upward else (width - 1) // 2


def _stroke_box(start: Point, end: Point, width: int) -> Box:
    """Return the pixels of a line that is level or upright, and drawn to the right."""
    if start[0] == end[0]:
        before = _columns_before(width, is_upward=end[1] < start[1])
        top, length = min(start[1], end[1]), abs(end[1] - start[1]) + 1
        return Box(start[0] - before, top, width, length)
    top = start[1] - _columns_before(width)
    return Box(start[0], top, end[0] - start[0] + 1, width)


def _stripes(
    bar: Box, color: str, pattern: tuple[int, int], *, hangs: bool
) -> dict[str, Any]:
    """Return stripes across the bar, as a dashed line that is as wide as the bar."""
    height, space = pattern
    if bar.height <= height:
        return rectangle(bar, fill=color, outline=color)
    middle = bar.x + _columns_before(bar.width, is_upward=hangs)
    ends = [(middle, bar.y), (middle, bar.bottom - 1)]
    if hangs:
        ends.reverse()
    # A dash covers one pixel more than its length.
    return {
        **line(*ends, width=bar.width, color=color),
        "dashed": True,
        "dash_length": height - 1,
        "space_length": space + 1,
    }


def edges_over_bars(
    bars: list[Box], points: list[Point], width: int, color: str
) -> Iterator[dict[str, Any]]:
    """
    Clear one pixel beside a line where it crosses the bars, given from left to right.

    Otherwise a black line is not visible on a black bar.
    """
    columns = [bar.x for bar in bars]
    for start, end in pairwise(points):
        stroke = _stroke_box(start, end, width)
        around = Box(stroke.x - 1, stroke.y - 1, stroke.width + 2, stroke.height + 2)
        first = bisect_left(columns, around.x - bars[0].width + 1) if bars else 0
        for bar in bars[first : bisect_left(columns, around.right)]:
            top, bottom = max(bar.y, around.y), min(bar.bottom, around.bottom)
            if top < bottom:
                left, right = max(bar.x, around.x), min(bar.right, around.right)
                cleared = Box(left, top, right - left, bottom - top)
                if cleared.width == cleared.height == 1:
                    # The renderer leaves out a rectangle of one pixel.
                    yield line((left, top), (left, top), color=color)
                else:
                    yield rectangle(cleared, fill=color, outline=color)
