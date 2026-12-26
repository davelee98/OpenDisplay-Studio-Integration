"""Fit text into a width, measured with the renderer's own fonts."""

from __future__ import annotations

from collections.abc import Callable
from math import ceil
from typing import Any, Final

from custom_components.opendisplay_studio.exact_text import FittedText, TextFitter
from custom_components.opendisplay_studio.measure import (
    font_directories_in_use,
    text_size,
)

from .typeface import current_font

ELLIPSIS = "…"
# What a text with `truncate` ends with when the layout cuts it, its least width.
CUT_MARK: Final = "..."
DIGITS = "0123456789"
MIN_TEXT: Final = 10
# The layout also counts the empty space beside the last letter, which grows with the
# size. A line that gets this part of its size as spare width is never broken.
SPARE_WIDTH: Final = 0.15
# How far a text may reach into the gap or padding beside it before it counts as lost.
# The editor gives no hint for less either.
REACH: Final = 3
# How large a widget draws what it is about, for the choices of its size option.
SIZE_SCALE: Final = {"auto": 1.0, "small": 0.55, "medium": 0.8, "large": 1.0}


def fit_exact_text(
    element: dict[str, Any],
    *,
    width: int | None = None,
    height: int | None = None,
    min_size: int | None = None,
) -> FittedText:
    """Measure an SDK text in the widget font and return the exact element to draw."""
    fitter = TextFitter(font_directories_in_use())
    return fitter.fit(
        {"font": current_font(), **element},
        width=width,
        height=height,
        min_size=min_size,
    )


def text_width(value: str, size: int) -> int:
    """
    Return how many pixels wide `value` is when drawn at `size`.

    Color markup such as `[red]` counts as text, because a widget draws it like that.
    """
    return text_size(value, size, current_font(), parse_colors=False)[0]


def size_limit(options: dict[str, Any], default: int) -> int:
    """Return the largest text size a widget may use: its `textSize`, else `default`."""
    chosen = options.get("textSize")
    return default if chosen is None else int(chosen)


def widest_digits(value: str, size: int) -> str:
    """
    Return `value` with every digit written as the widest digit of the font at `size`.

    The digits of a font are not equally wide, so 24.1 and 25.4 are not equally wide
    either. A size chosen for this text fits whatever digits `value` has.
    """
    widest = max(DIGITS, key=lambda digit: text_width(digit, size))
    return "".join(widest if character.isdigit() else character for character in value)


def largest_size(maximum: int, fits: Callable[[int], bool], minimum: int) -> int:
    """
    Return the largest size between the limits that `fits`, or else the minimum.

    A size must fit when a larger one does. Half of the range is ruled out by each try,
    because measuring large text is slow.
    """
    low, high = minimum, max(minimum, maximum)
    while low < high:
        middle = (low + high + 1) // 2
        if fits(middle):
            low = middle
        else:
            high = middle - 1
    return low


def fit_text(
    value: str,
    width: int,
    maximum: int,
    minimum: int = MIN_TEXT,
    *,
    steady_digits: bool = False,
) -> int:
    """
    Return the largest font size between the limits at which `value` fits `width`.

    When even `minimum` is too wide the minimum is returned; use `truncate` to cut
    the text instead. With `steady_digits` the size depends on how long the value is
    and not on which digits it has, so cards showing 24.1 and 25.4 get the same size.
    """

    def fits(size: int) -> bool:
        measured = widest_digits(value, size) if steady_digits else value
        return text_width(measured, size) <= width

    return largest_size(maximum, fits, minimum)


def truncate(value: str, width: int, size: int, mark: str = ELLIPSIS) -> str:
    """Cut `value`, with `mark` behind it, to at most `width` pixels at `size`."""
    if text_width(value, size) <= width:
        return value
    low, high = 0, len(value)
    while low < high:
        middle = (low + high + 1) // 2
        if text_width(value[:middle].rstrip() + mark, size) <= width:
            low = middle
        else:
            high = middle - 1
    return value[:low].rstrip() + mark if low else mark


def without_line_breaks(value: str) -> str:
    """Return `value` without its line breaks, for a text that has room for one line."""
    return " ".join(value.split())


def line_width(value: str, size: int) -> int:
    """Return the width a line of text needs so that the layout never breaks it."""
    return text_width(value, size) + ceil(size * SPARE_WIDTH)


def line_height(size: int) -> int:
    """Return the height in pixels of one line of text at `size`."""
    return text_size("Ag", size, current_font())[1]


def fit_height(height: int, maximum: int, minimum: int = MIN_TEXT) -> int:
    """Return the largest size between the limits whose line of text fits `height`."""
    if maximum <= minimum:
        return maximum
    return largest_size(maximum, lambda size: line_height(size) <= height, minimum)
