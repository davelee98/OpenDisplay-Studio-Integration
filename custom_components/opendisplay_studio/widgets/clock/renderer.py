"""Clock and date: the time of the render, as large as the frame allows."""

from __future__ import annotations

from dataclasses import dataclass, replace
from math import ceil
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    SIZE_SCALE,
    Look,
    WidgetContext,
    clamp,
    compose,
    day_heading,
    fit_height,
    fit_text,
    format_time,
    line_height,
    long_date,
    short_date,
    text_width,
    weekday_name,
)

MIN_TEXT: Final = 10
# The full names give way to the short ones when they would be smaller than this.
READABLE_TEXT: Final = 14
GAP: Final = 4
SIDE_GAP: Final = 14
# The date never takes attention from the time: it is at most half as large.
DATE_SCALE: Final = 0.5
# The weekday gets a line of its own only when the date becomes this much larger.
LINE_BREAK_GAIN: Final = 1.25
# The layout also counts the empty space beside the last letter, which grows with the
# size. A line that gets this part of its size as spare width is never broken.
SPARE_WIDTH: Final = 0.15
TIME_HEIGHT_SHARE: Final = 0.6
TIME_WIDTH_SHARE: Final = 0.5


@dataclass(frozen=True, slots=True)
class Block:
    """Centered lines of one text size, one above the other."""

    lines: tuple[str, ...]
    size: int

    @property
    def width(self) -> int:
        """Return the width that the widest line needs."""
        widest = max(text_width(line, self.size) for line in self.lines)
        return widest + ceil(self.size * SPARE_WIDTH)

    @property
    def height(self) -> int:
        """Return the height of all lines together."""
        return line_height(self.size) * len(self.lines)

    def scaled(self, factor: float) -> Block:
        """Return the same lines at a share of their size."""
        return replace(self, size=max(MIN_TEXT, round(self.size * factor)))


@dataclass(frozen=True, slots=True)
class Arrangement:
    """The blocks that are shown, one above the other or beside each other."""

    blocks: tuple[Block, ...]
    beside: bool = False


def _fitted(lines: tuple[str, ...], width: int, height: int, maximum: int) -> Block:
    """Return the lines at the largest size that fits, or else at the smallest."""
    size = min(
        fit_text(
            line,
            width,
            fit_height(height // len(lines), maximum),
            MIN_TEXT,
            steady_digits=True,
        )
        for line in lines
    )
    while size > MIN_TEXT and Block(lines, size).width > width:
        size -= 1
    return Block(lines, size)


def _fits(block: Block, width: int, height: int) -> bool:
    return block.width <= width and block.height <= height


def _apparent_size(block: Block) -> float:
    """Return the size to compare wordings by: a second line has to be worth it."""
    return block.size if len(block.lines) == 1 else block.size / LINE_BREAK_GAIN


def _date_wordings(context: WidgetContext) -> list[list[tuple[str, ...]]]:
    """Return the lines the date can be written in, full names before short ones."""
    day = context.now.date()
    language = context.language
    full = (long_date(day, language),)
    short = (short_date(day, language),)
    if not context.options["showWeekday"]:
        return [[full], [short]]
    return [
        [
            (day_heading(day, language, "full"),),
            (weekday_name(day, language, full=True), *full),
        ],
        [
            (day_heading(day, language, "short"),),
            (weekday_name(day, language), *short),
        ],
    ]


def _date(
    context: WidgetContext, width: int, height: int, maximum: int
) -> Block | None:
    """
    Return the date in the fullest wording that is readable, None if none fits.

    The weekday is left out only when no wording with it fits.
    """
    largest: Block | None = None
    for wordings in _date_wordings(context):
        blocks = [_fitted(lines, width, height, maximum) for lines in wordings]
        fitting = [block for block in blocks if _fits(block, width, height)]
        if not fitting:
            continue
        best = max(fitting, key=_apparent_size)
        if best.size >= READABLE_TEXT:
            return best
        if largest is None or best.size > largest.size:
            largest = best
    if largest is not None:
        return largest
    shortest = _shortest_date(context, width, height, maximum)
    return shortest if _fits(shortest, width, height) else None


def _shortest_date(
    context: WidgetContext, width: int, height: int, maximum: int
) -> Block:
    """Return the short date without the weekday."""
    short = short_date(context.now.date(), context.language)
    return _fitted((short,), width, height, maximum)


def _only_date(context: WidgetContext, width: int, height: int) -> Block:
    """Return the date as large as the frame allows, in one line or two."""
    found = _date(context, width, height, height)
    return found or _shortest_date(context, width, height, height)


def _stacked(
    context: WidgetContext, clock: str, width: int, height: int
) -> Arrangement:
    """Place the date under the time."""
    time = _fitted((clock,), width, round(height * TIME_HEIGHT_SHARE), height)
    date_height = height - time.height - GAP
    date = _date(context, width, date_height, round(time.size * DATE_SCALE))
    if date is None:
        return Arrangement((_fitted((clock,), width, height, height),))
    # The time grows into the height that the date does not need.
    left = height - date.height - GAP
    return Arrangement((_fitted((clock,), width, left, height), date))


def _side_by_side(
    context: WidgetContext, clock: str, width: int, height: int
) -> Arrangement:
    """Place the date to the right of the time, for a wide and low frame."""
    time = _fitted((clock,), round(width * TIME_WIDTH_SHARE), height, height)
    date_width = width - time.width - SIDE_GAP
    date = _date(context, date_width, height, round(time.size * DATE_SCALE))
    blocks = (time,) if date is None else (time, date)
    return Arrangement(blocks, beside=True)


def _arrangement(context: WidgetContext, width: int, height: int) -> Arrangement:
    """Return what the chosen format shows, fitted to the room inside the frame."""
    options = context.options
    if options["format"] == "date":
        return Arrangement((_only_date(context, width, height),))
    clock = format_time(context.now, use_24h=options["use24h"])
    if options["format"] == "time":
        return Arrangement((_fitted((clock,), width, height, height),))
    # The larger time wins, but only among the arrangements that have room for the date.
    return max(
        _stacked(context, clock, width, height),
        _side_by_side(context, clock, width, height),
        key=lambda found: (len(found.blocks), found.blocks[0].size),
    )


def _column(look: Look, block: Block) -> dict[str, Any]:
    """Return the lines of a block, centered under each other."""
    height = line_height(block.size)
    return {
        "type": "column",
        "w": block.width,
        "children": [
            look.text(line, size=block.size, align="center", h=height)
            for line in block.lines
        ],
    }


def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the time and the date of this render in the middle of the frame."""
    look = Look.of(context)
    box = context.box
    padding = clamp(min(box.width, box.height) // 12, 4, 20)
    width, height = max(1, box.width - 2 * padding), max(1, box.height - 2 * padding)
    arrangement = _arrangement(context, width, height)
    scale = SIZE_SCALE[context.options["size"]]
    root = {
        "type": "row" if arrangement.beside else "column",
        "gap": SIDE_GAP if arrangement.beside else GAP,
        "padding": padding,
        "justify": "center",
        "align": "center",
        **look.frame(),
        "children": [
            _column(look, block.scaled(scale)) for block in arrangement.blocks
        ],
    }
    return compose(context, root)


RENDERER = render
