"""
Measure and draw primitives that an automatic container places.

In an absolute layout a primitive says where it is. In Flexbox, Grid and Masonry the
layout engine asks how large it wants to be (`measure_primitive`) and then gives it a
frame to be drawn in (`fit_primitive`). Every function here is pure and synchronous.
Text reads font files, so call them from an executor job.
"""

from __future__ import annotations

from collections.abc import Callable
from functools import lru_cache
from typing import Any, Final

from odl_layout import (  # type: ignore[import-untyped]
    Constraints,
    ContentSize,
    MeasuredSize,
    TextMeasurer,
)
from odl_renderer.elements.shapes import (  # type: ignore[import-untyped]
    draw_dashed_line,
)
from PIL import Image, ImageDraw

from .flatten import translate_elements
from .fonts import DEFAULT_FONT
from .measure import primitive_box
from .odl import Box
from .prepared_primitives import PreparedPrimitive

# What the renderer uses when a rectangle has `corners` but no `radius`.
_DEFAULT_CORNER_RADIUS: Final = 10
# How much smaller than the shorter side of a progress bar its percentage is drawn.
_PERCENTAGE_MARGIN: Final = 5
_LARGEST_PERCENTAGE: Final = 20
# The smallest font size that a text can have.
_SMALLEST_PERCENTAGE: Final = 6

type _Element = dict[str, Any]


def measure_primitive(
    element: _Element, constraints: Constraints, texts: TextMeasurer
) -> MeasuredSize:
    """
    Return the size `element` wants, as `odl_layout.resolve_layout()` asks for it.

    A size that is already known is returned as it is. `drawn` then still says how much
    room the element needs, so that a frame that is too small is reported.
    """
    if element["type"] in _TEXT_TYPES:
        return texts.measure(element, constraints)
    if element["type"] in _TYPES_OF_FIXED_SIZE:
        box = _natural_box(_from_its_corner(element))
        width, height = box.width, box.height
        drawn = (width, height)
    else:
        width, height = _wanted_size(element)
        # It is drawn in the size of its frame, so it can shrink and never hangs out.
        drawn = (0, 0)
        if constraints.available_width is ContentSize.MIN_CONTENT:
            width = 0
        if constraints.available_height is ContentSize.MIN_CONTENT:
            height = 0
    return MeasuredSize(
        width if constraints.width is None else constraints.width,
        height if constraints.height is None else constraints.height,
        drawn,
    )


def fit_primitive(
    item: dict[str, Any], element: _Element, frame: Box, texts: TextMeasurer
) -> PreparedPrimitive:
    """
    Return how `element`, the primitive of `item`, is drawn in `frame`.

    The frame is always its box in the editor. Without width or height nothing is
    drawn, with a warning for each. An element that hangs out of its frame has no
    warning here: the engine reports that, from the size that was measured.
    """
    empty_axes = [axis for axis in ("width", "height") if getattr(frame, axis) <= 0]
    if empty_axes:
        warnings = [
            f"{item['name']}: its {axis} is 0 px, so it is not drawn"
            for axis in empty_axes
        ]
        return PreparedPrimitive(None, frame, warnings)
    return PreparedPrimitive(_FITS[element["type"]](element, frame, texts), frame, [])


def _start(
    frame: Box, width: int, height: int, across: str, down: str
) -> tuple[int, int]:
    """
    Return the top left corner of content of that size in `frame`.

    The letters are those of an anchor. Content that is larger than its frame starts
    where the frame starts, so that its beginning can be read.
    """
    spare_width = max(0, frame.width - width)
    spare_height = max(0, frame.height - height)
    left = {"l": 0, "m": spare_width // 2, "r": spare_width}[across]
    top = {"t": 0, "m": spare_height // 2, "b": spare_height}[down]
    return frame.x + left, frame.y + top


# -- text -------------------------------------------------------------------


def _fit_text(element: _Element, frame: Box, texts: TextMeasurer) -> _Element:
    """Wrap a text at the width of its frame and let its anchor place it there."""
    across, down = element.get("anchor") or "lt"
    # Placed by its top, because the middle of a `multiline` is that of its first line.
    fit = texts.fit({**element, "anchor": f"{across}a"}, frame.width)
    width, height = fit.metrics.width, fit.metrics.height
    left, top = _start(frame, width, height, across, down)
    x = left + {"l": 0, "m": width // 2, "r": width}[across]
    return {**fit.element, "x": x, "y": top}


# -- types that keep their size ---------------------------------------------


def _fit_fixed(element: _Element, frame: Box, _texts: TextMeasurer) -> _Element:
    """Move an element of a fixed size into its frame, by its anchor or centered."""
    across, down = element.get("anchor", "mm")
    drawn = _from_its_corner(element)
    box = _natural_box(drawn)
    left, top = _start(frame, box.width, box.height, across, down)
    return translate_elements([drawn], left - box.x, top - box.y)[0]


def _from_its_corner(element: _Element) -> _Element:
    """
    Return an icon anchored by the corner of its square, and any other type unchanged.

    The other anchors belong to the ink of an icon. By them a low icon, such as a minus,
    would sit higher than the icon beside it.
    """
    return {**element, "anchor": "la"} if "anchor" in element else element


def _natural_box(element: _Element) -> Box:
    """Return the pixels an element of a fixed size takes, its line width included."""
    if element["type"] == "line":
        return _line_box(element)
    box = primitive_box(element, (0, 0))
    stroke_width = element.get("stroke_width", 0)
    return Box(
        box.x - stroke_width,
        box.y - stroke_width,
        box.width + 2 * stroke_width,
        box.height + 2 * stroke_width,
    )


def _line_box(element: _Element) -> Box:
    x, y = element["x_start"], element["y_start"]
    dashes = None
    if element.get("dashed"):
        dashes = (element.get("dash_length", 5), element.get("space_length", 3))
    ink = _line_ink(
        element["x_end"] - x, element["y_end"] - y, element.get("width", 1), dashes
    )
    return ink.moved(x, y)


@lru_cache(maxsize=256)
def _line_ink(
    across: int, down: int, width: int, dashes: tuple[int, int] | None
) -> Box:
    """
    Return the pixels of a line from (0, 0) to (across, down).

    It is drawn to find out: which side of a thick line gets the odd pixel, and how far
    its ends reach, depends on its direction and on its dashes.
    """
    margin = width + 1
    start = (margin + max(0, -across), margin + max(0, -down))
    end = (start[0] + across, start[1] + down)
    canvas = Image.new("1", (abs(across) + 2 * margin + 1, abs(down) + 2 * margin + 1))
    draw = ImageDraw.Draw(canvas)
    if dashes is None:
        draw.line([start, end], fill=1, width=width)
    else:
        draw_dashed_line(draw, start, end, *dashes, 1, width)
    left, top, right, bottom = canvas.getbbox() or (*start, start[0] + 1, start[1] + 1)
    return Box(left - start[0], top - start[1], right - left, bottom - top)


# -- types that take the size of their frame --------------------------------


def _wanted_size(element: _Element) -> tuple[int, int]:
    """Return the size of an element that can be drawn in any size, or 0 without one."""
    match element["type"]:
        case "circle" | "arc":
            diameter = 2 * element["radius"] + 1
            return diameter, diameter
        case "dlimg":
            return element["xsize"], element["ysize"]
    return 0, 0


def _fit_round(element: _Element, frame: Box, _texts: TextMeasurer) -> _Element:
    """Draw the largest circle that fits, in the middle."""
    radius = (min(frame.width, frame.height) - 1) // 2
    left, top = _start(frame, 2 * radius + 1, 2 * radius + 1, "m", "m")
    return {**element, "x": left + radius, "y": top + radius, "radius": radius}


def _fit_image(element: _Element, frame: Box, _texts: TextMeasurer) -> _Element:
    return {
        **element,
        "x": frame.x,
        "y": frame.y,
        "xsize": frame.width,
        "ysize": frame.height,
    }


def _fill(element: _Element, frame: Box, _texts: TextMeasurer) -> _Element:
    return {
        **element,
        "x_start": frame.x,
        "y_start": frame.y,
        "x_end": frame.right - 1,
        "y_end": frame.bottom - 1,
    }


def _fit_rectangle(element: _Element, frame: Box, texts: TextMeasurer) -> _Element:
    """
    Fill the frame with a rectangle that the renderer can draw in that size.

    It fails on single round corners that are larger than the rectangle, and draws an
    outline outside of a rectangle that is too small for it.
    """
    filled = _fill(element, frame, texts)
    shorter_side = min(frame.width, frame.height)
    if "corners" in element:
        radius = element.get("radius", _DEFAULT_CORNER_RADIUS)
        filled["radius"] = min(radius, (shorter_side - 1) // 2)
    if 2 * element.get("width", 1) >= shorter_side:
        # The outline covers everything.
        filled |= {"fill": element.get("outline", "black"), "width": 0}
    return filled


def _fit_progress_bar(element: _Element, frame: Box, texts: TextMeasurer) -> _Element:
    """
    Fill the frame with a progress bar, without the parts that have no room in it.

    The renderer fails on a percentage in a low bar and draws it past the sides of a
    narrow one. An outline would cover the progress in a bar of one or two pixels.
    """
    filled = _fill(element, frame, texts)
    outline_width = (min(frame.width, frame.height) - 1) // 2
    filled["width"] = min(element.get("width", 1), outline_width)
    if element.get("show_percentage"):
        filled["show_percentage"] = _has_room_for_percentage(element, frame, texts)
    return filled


def _has_room_for_percentage(
    element: _Element, frame: Box, texts: TextMeasurer
) -> bool:
    size = min(frame.width, frame.height) - _PERCENTAGE_MARGIN
    if size < _SMALLEST_PERCENTAGE:
        return False
    percentage = {
        "type": "text",
        "value": f"{element['progress']:g}%",
        "font": element.get("font_name", DEFAULT_FONT),
        "size": min(size, _LARGEST_PERCENTAGE),
    }
    width: float = texts.measure(percentage, Constraints()).width
    # Its smooth edges and the rounded middle of the bar can take a pixel on each side.
    return width + 2 <= frame.width


_TEXT_TYPES: Final = frozenset({"text", "multiline"})
_TYPES_OF_FIXED_SIZE: Final = frozenset(
    {"icon", "icon_sequence", "qrcode", "line", "polygon"}
)
_FITS: Final[dict[str, Callable[[_Element, Box, TextMeasurer], _Element]]] = {
    **dict.fromkeys(_TEXT_TYPES, _fit_text),
    **dict.fromkeys(_TYPES_OF_FIXED_SIZE, _fit_fixed),
    "circle": _fit_round,
    "arc": _fit_round,
    "dlimg": _fit_image,
    "rectangle": _fit_rectangle,
    "ellipse": _fill,
    "progress_bar": _fit_progress_bar,
    "plot": _fill,
}
