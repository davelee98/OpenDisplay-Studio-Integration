"""Clock and date: the time of the render, as large as the frame allows."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.sdk import (
    SIZE_SCALE,
    Look,
    WidgetContext,
    clamp,
    compose,
    day_heading,
    fit_height,
    format_time,
    largest_size,
    line_height,
    line_width,
    long_date,
    next_midnight,
    short_date,
    weekday_name,
    widest_digits,
)

if TYPE_CHECKING:
    from datetime import datetime

MIN_TEXT: Final = 10
# The full names give way to the short ones when they would be smaller than this.
READABLE_TEXT: Final = 14
GAP: Final = 4
SIDE_GAP: Final = 14
# The date never takes attention from the time: it is at most half as large.
DATE_SCALE: Final = 0.5
# The weekday gets a line of its own only when the date becomes this much larger.
LINE_BREAK_GAIN: Final = 1.25
# Which digit is the widest is looked up once, at this size.
DIGIT_SIZE: Final = 40
TIME_HEIGHT_SHARE: Final = 0.6
TIME_WIDTH_SHARE: Final = 0.5
# Only a frame at least this much wider than high can show the time larger with the date
# beside it. The other arrangement is not even tried in the rest.
STRIP_RATIO: Final = 2


@dataclass(frozen=True, slots=True)
class Block:
    """
    Centered lines of one text size, one above the other.

    `measured` are the lines to measure instead of the ones that are drawn, so that the
    size does not change with the digits.
    """

    lines: tuple[str, ...]
    size: int
    measured: tuple[str, ...]

    @property
    def width(self) -> int:
        """Return the width that the widest line needs."""
        return max(line_width(line, self.size) for line in self.measured)

    @property
    def height(self) -> int:
        """Return the height of all lines together."""
        return line_height(self.size) * len(self.lines)

    def scaled(self, factor: float) -> Block:
        """Return the same lines at a share of their size, but still readable."""
        smallest = min(self.size, READABLE_TEXT)
        return replace(self, size=max(smallest, round(self.size * factor)))

    def fits(self, width: int, height: int) -> bool:
        """Tell whether all lines are inside the room."""
        return self.height <= height and self.width <= width


@dataclass(frozen=True, slots=True)
class Arrangement:
    """The blocks that are shown, one above the other or beside each other."""

    blocks: tuple[Block, ...]
    beside: bool = False


def _fitted(lines: tuple[str, ...], width: int, height: int, maximum: int) -> Block:
    """Return the lines at the largest size that fits, or else at the smallest."""
    measured = tuple(widest_digits(line, DIGIT_SIZE) for line in lines)

    def fits(size: int) -> bool:
        return Block(lines, size, measured).width <= width

    ceiling = fit_height(height // len(lines), maximum)
    return Block(lines, largest_size(ceiling, fits, MIN_TEXT), measured)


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


def _larger_wording(
    wordings: list[tuple[str, ...]], width: int, height: int, maximum: int
) -> Block | None:
    """Return the date on one line, or on two if that is much larger."""
    best: Block | None = None
    for lines in wordings:
        if best is not None:
            tallest = fit_height(height // len(lines), maximum)
            if tallest <= best.size * LINE_BREAK_GAIN:
                continue
        block = _fitted(lines, width, height, maximum)
        if not block.fits(width, height):
            continue
        if best is None or block.size > best.size * LINE_BREAK_GAIN:
            best = block
    return best


def _date(
    context: WidgetContext, width: int, height: int, maximum: int
) -> Block | None:
    """
    Return the date in the fullest wording that is readable, None if none fits.

    The weekday is left out only when no wording with it fits.
    """
    if height < line_height(MIN_TEXT):
        return None
    largest: Block | None = None
    for wordings in _date_wordings(context):
        best = _larger_wording(wordings, width, height, maximum)
        if best is None:
            continue
        if best.size >= READABLE_TEXT:
            return best
        if largest is None or best.size > largest.size:
            largest = best
    if largest is not None:
        return largest
    short = short_date(context.now.date(), context.language)
    shortest = _fitted((short,), width, height, maximum)
    return shortest if shortest.fits(width, height) else None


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
        date = _date(context, width, height, height)
        return Arrangement(() if date is None else (date,))
    clock = format_time(context.now, use_24h=options["use24h"])
    if options["format"] == "time":
        return Arrangement((_fitted((clock,), width, height, height),))
    stacked = _stacked(context, clock, width, height)
    if len(stacked.blocks) > 1 and width < height * STRIP_RATIO:
        return stacked
    # The larger time wins, but only among the arrangements that have room for the date.
    return max(
        stacked,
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
    """
    Draw the time and the date of this render in the middle of the frame.

    A text that is too large at the smallest size is left out: a time that is cut off
    could be read as another one.
    """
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
            _column(look, block.scaled(scale))
            for block in arrangement.blocks
            if block.fits(width, height)
        ],
    }
    return compose(context, root)


def next_change(context: WidgetContext) -> datetime | None:
    """Return midnight for the date. The time only tells when the picture was made."""
    return None if context.options["format"] == "time" else next_midnight(context)


RENDERER = render
NEXT_CHANGE = next_change
