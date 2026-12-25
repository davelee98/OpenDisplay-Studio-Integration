"""
Make the finished elements of a dashboard smaller, for a display whose frame hides some.

The elements are scaled and not the picture: a smaller picture of black text on white
would have gray pixels, or letters without some of their lines. The layout is made
before and stays as it is.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from math import isfinite
from typing import Any, Final, NamedTuple

from .flatten import X_KEYS, Y_KEYS
from .fonts import DEFAULT_FONT
from .margins import Fit
from .measure import TextExtent, qr_side, text_extent
from .primitives import DEFAULT_PRIMITIVES
from .renderer_defaults import (
    CORNER_RADIUS,
    PLOT_PART_DEFAULTS,
    RENDERER_DEFAULTS,
    SERIES_DEFAULTS,
    sizes_from,
)

type Element = dict[str, Any]
type FontKey = tuple[str, int]
type FontSizes = Mapping[FontKey, int]

TEXT_TYPES: Final = frozenset({"text", "multiline"})
# The sizes that the renderer uses for what an Inklet left out. A width is not among
# them, because it is 1 and stays 1.
RENDERER_SIZES: Final[dict[str, dict[str, int]]] = {
    "text": sizes_from(RENDERER_DEFAULTS["text"], "size", "spacing"),
    "multiline": sizes_from(RENDERER_DEFAULTS["multiline"], "size"),
    "qrcode": sizes_from(RENDERER_DEFAULTS["qrcode"], "boxsize"),
}
DASHES: Final = sizes_from(RENDERER_DEFAULTS["line"], "dash_length", "space_length")
# The sizes inside of a plot, with what the renderer uses for them.
AXIS_SIZES: Final = ("width", "tick_length", "tick_width")
PLOT_SIZES: Final[dict[str, dict[str, int]]] = {
    "ylegend": sizes_from(PLOT_PART_DEFAULTS["ylegend"], "size", "width"),
    "xlegend": sizes_from(PLOT_PART_DEFAULTS["xlegend"], "size", "height"),
    "yaxis": sizes_from(PLOT_PART_DEFAULTS["yaxis"], *AXIS_SIZES),
    "xaxis": sizes_from(PLOT_PART_DEFAULTS["xaxis"], *AXIS_SIZES),
}
SERIES_SIZES: Final = sizes_from(SERIES_DEFAULTS, "width", "point_size")
# The room that the renderer keeps around the percentage in a progress bar.
PERCENTAGE_ROOM: Final = 4

# How much wider than its scaled place a text may be. Elements are further apart.
SPARE_PIXELS: Final = 2
# How many font sizes are tried. The second one is enough, but for the uneven widths of
# small letters.
MOST_STEPS: Final = 4


def fitted(elements: list[Element], fit: Fit) -> list[Element]:
    """
    Return the elements smaller and moved into the window of the fit.

    Each has one in its place, because the renderer counts them to say which one failed.
    An Inklet can put anything into an element. One that cannot be scaled is returned as
    it is, and the renderer says what is wrong with it.

    This reads font files: call it from an executor job.
    """
    sizes = _font_sizes(elements, fit)
    return [_fitted_or_unchanged(element, fit, sizes) for element in elements]


def _fitted_or_unchanged(element: Element, fit: Fit, sizes: FontSizes) -> Element:
    try:
        return _fitted(element, fit, sizes)
    except ArithmeticError, LookupError, OSError, TypeError, ValueError:
        return element


def _fitted(element: Element, fit: Fit, sizes: FontSizes) -> Element:
    kind = element["type"]
    scaled = _with_renderer_sizes(element)
    keys = DEFAULT_PRIMITIVES.pixel_keys(kind)
    scaled |= {key: _length(scaled[key], fit) for key in keys if key in scaled}
    scaled |= {key: fit.across(element[key]) for key in X_KEYS if key in element}
    scaled |= {key: fit.down(element[key]) for key in Y_KEYS if key in element}
    if "points" in element:
        scaled["points"] = [[fit.across(x), fit.down(y)] for x, y in element["points"]]
    if isinstance(element.get("pivot"), list | tuple):
        x, y = element["pivot"]
        scaled["pivot"] = [fit.across(x), fit.down(y)]
    if kind in TEXT_TYPES:
        scaled["size"] = sizes[_font_key(element)]
    if adjust := ADJUSTMENTS.get(kind):
        scaled |= adjust(element, scaled, fit)
    return scaled


def _with_renderer_sizes(element: Element) -> Element:
    """Return a copy with the sizes that the renderer would use for missing ones."""
    sizes = dict(RENDERER_SIZES.get(element["type"], {}))
    if element.get("dashed"):
        sizes |= DASHES
    if "corners" in element:
        sizes["radius"] = CORNER_RADIUS
    return sizes | element


def _number(value: Any) -> float:
    """Return a size as a number. An Inklet may give it as a text, as in YAML."""
    number = float(value)
    if not isfinite(number):
        raise ValueError("a size must be finite")
    return number


def _length(value: Any, fit: Fit) -> Any:
    """Return a size in whole pixels: never 0 for one that was not."""
    if isinstance(value, bool) or value is None:
        return value
    number = _number(value)
    return max(1, round(number * fit.scale)) if number > 0 else value


def _shorter(value: Any, fit: Fit) -> int:
    """Return a size that adds up without growing over its scaled place."""
    number = _number(value)
    return max(1, int(number * fit.scale)) if number > 0 else int(number)


# --- Text


def _font_key(element: Element) -> FontKey:
    default = RENDERER_SIZES[element["type"]]["size"]
    size = int(_number(element.get("size", default)))
    return element.get("font", DEFAULT_FONT), size


def _font_sizes(elements: list[Element], fit: Fit) -> FontSizes:
    """
    Return the new size of each font, which is the same for all texts that had one size.

    Font sizes are whole numbers. In a rounded one a text can be too wide for its place,
    or need another line. Then all texts of that size get a smaller one, because lists
    with rows of two sizes look wrong.
    """
    texts: dict[FontKey, list[_ScaledText]] = {}
    for element in elements:
        if element["type"] not in TEXT_TYPES:
            continue
        try:
            text = _scaled_text(element, fit)
            texts.setdefault(_font_key(element), []).append(text)
        except ArithmeticError, LookupError, OSError, TypeError, ValueError:
            continue  # The renderer says what is wrong with it.
    return {key: _fitting_size(key[1], same, fit) for key, same in texts.items()}


class _ScaledText(NamedTuple):
    """A text in its scaled place, and what it showed before."""

    element: Element
    before: TextExtent
    # None for one that is broken into lines, and so is never too wide.
    widest: float | None

    def fits_in(self, size: int) -> bool:
        """Return whether it takes no more lines and hardly more room."""
        after = text_extent(self.element, size)
        shows_all = after.characters >= self.before.characters
        is_narrow = self.widest is None or after.width <= self.widest
        return after.lines <= self.before.lines and shows_all and is_narrow


def _scaled_text(element: Element, fit: Fit) -> _ScaledText:
    before = text_extent(element, _font_key(element)[1])
    if element.get("max_width") is None:
        return _ScaledText(element, before, before.width * fit.scale + SPARE_PIXELS)
    narrower = {**element, "max_width": _length(element["max_width"], fit)}
    return _ScaledText(narrower, before, None)


def _fitting_size(size: int, texts: list[_ScaledText], fit: Fit) -> int:
    largest = _length(size, fit)
    for smaller in range(largest, max(0, largest - MOST_STEPS), -1):
        if all(text.fits_in(smaller) for text in texts):
            return smaller
    return _shorter(size, fit)


# --- What needs more than its own numbers


def _row(size: Any, gap: Any, fit: Fit) -> tuple[int, int]:
    """
    Return the size and gap of equal parts in a row.

    Rounding both up would add up, and a long row would grow out of its place.
    """
    step = _shorter(_number(size) + _number(gap), fit)
    part = min(_length(size, fit), step)
    return part, step - part


def _multiline(element: Element, _scaled: Element, fit: Fit) -> Element:
    return {"offset_y": _shorter(element["offset_y"], fit)}


def _icon_sequence(element: Element, _scaled: Element, fit: Fit) -> Element:
    size = element["size"]
    spacing = element.get("spacing", int(_number(size)) // 4)
    part, gap = _row(size, spacing, fit)
    return {"size": part, "spacing": gap}


def _rectangle_pattern(element: Element, _scaled: Element, fit: Fit) -> Element:
    width, column_gap = _row(element["x_size"], element["x_offset"], fit)
    height, row_gap = _row(element["y_size"], element["y_offset"], fit)
    return {
        "x_size": width,
        "x_offset": column_gap,
        "y_size": height,
        "y_offset": row_gap,
    }


def _round_shape(element: Element, _scaled: Element, fit: Fit) -> Element:
    return {"radius": _shorter(element["radius"], fit)}


def _image(element: Element, scaled: Element, fit: Fit) -> Element:
    """Scale both edges, so that a picture still meets what is beside it."""
    right = fit.across(element["x"] + _number(element["xsize"]))
    bottom = fit.down(element["y"] + _number(element["ysize"]))
    return {
        "xsize": max(1, right - scaled["x"]),
        "ysize": max(1, bottom - scaled["y"]),
    }


def _qr_code(element: Element, scaled: Element, fit: Fit) -> Element:
    """
    Keep a code that can only have whole pixels for each module in the middle.

    It can be larger than its place then, but it never leaves the window that way: a
    code without its edge cannot be read.
    """
    whole = _with_renderer_sizes(element)
    data, border = str(element["data"]), int(_number(element.get("border", 1)))
    old_side = qr_side(data, int(_number(whole["boxsize"])), border)
    side = qr_side(data, scaled["boxsize"], border)
    window = fit.window
    return {
        "x": _centered(scaled["x"], old_side * fit.scale, side, window.x, window.right),
        "y": _centered(
            scaled["y"], old_side * fit.scale, side, window.y, window.bottom
        ),
    }


def _centered(start: int, place: float, side: int, first: int, end: int) -> int:
    """Return where a side begins that is in the middle of its place and inside."""
    middle = start + round((place - side) / 2)
    is_outside = start < first or start + place > end
    return middle if is_outside else max(first, min(middle, end - side))


def _progress_bar(_element: Element, scaled: Element, _fit: Fit) -> Element:
    """Leave out a percentage that has no room for a letter; the renderer would fail."""
    width = scaled["x_end"] - scaled["x_start"]
    height = scaled["y_end"] - scaled["y_start"]
    has_room = min(width, height) > PERCENTAGE_ROOM
    return {} if has_room else {"show_percentage": False}


def _plot(element: Element, _scaled: Element, fit: Fit) -> Element:
    parts = {
        name: _scaled_part(element[name], sizes, fit)
        for name, sizes in PLOT_SIZES.items()
        # Without a setting the renderer draws no such part.
        if element.get(name)
    }
    series = [_scaled_part(entry, SERIES_SIZES, fit) for entry in element["data"]]
    return {**parts, "data": series}


def _scaled_part(part: Element, sizes: dict[str, int], fit: Fit) -> Element:
    whole = sizes | part
    return whole | {key: _length(whole[key], fit) for key in sizes}


ADJUSTMENTS: Final[dict[str, Callable[[Element, Element, Fit], Element]]] = {
    "arc": _round_shape,
    "circle": _round_shape,
    "dlimg": _image,
    "icon_sequence": _icon_sequence,
    "multiline": _multiline,
    "plot": _plot,
    "progress_bar": _progress_bar,
    "qrcode": _qr_code,
    "rectangle_pattern": _rectangle_pattern,
}
