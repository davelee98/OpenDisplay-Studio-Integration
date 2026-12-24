"""
Measure and draw primitives that an automatic container places.

In an absolute layout a primitive says where it is. In Flexbox, Grid and Masonry the
layout engine asks how large it wants to be (`measure_primitive`) and then gives it a
frame to be drawn in (`fit_primitive`). Every function here is pure and synchronous.
Text reads font files, so call them from an executor job.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime
from functools import lru_cache
from math import inf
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
from .odl import Box, one_line_time_format
from .prepared_primitives import PreparedPrimitive
from .render_warnings import RenderWarning, WarningCode, item_warning

TEXT_TYPES: Final = frozenset({"text", "multiline"})

# What the renderer uses when a rectangle has `corners` but no `radius`.
_DEFAULT_CORNER_RADIUS: Final = 10
# How much smaller than the shorter side of a progress bar its percentage is drawn.
_PERCENTAGE_MARGIN: Final = 5
_LARGEST_PERCENTAGE: Final = 20
# The smallest font size that a text can have.
_SMALLEST_PERCENTAGE: Final = 6

# A plot keeps its labels and axes only if its diagram stays this wide and high.
_SMALLEST_DIAGRAM: Final = 8
# The renderer's gap between the diagram of a plot and its time labels.
_TIME_LABEL_GAP: Final = 2
_NO_LABEL: Final = MeasuredSize(0, 0)
# The history is not loaded yet, so the values and times of a plot are assumed.
_TYPICAL_VALUE: Final = "1000"
_LONGEST_VALUE: Final = "-100000000000000.00"
_SAMPLE_TIME: Final = datetime(2028, 12, 28, 20, 0, tzinfo=UTC)

type _Element = dict[str, Any]


def measure_primitive(
    element: _Element, constraints: Constraints, texts: TextMeasurer
) -> MeasuredSize:
    """
    Return the size `element` wants, as `odl_layout.resolve_layout()` asks for it.

    A size that is already known is returned as it is. `drawn` then still says how much
    room the element needs, so that a frame that is too small is reported.
    """
    if element["type"] in TEXT_TYPES:
        return texts.measure(element, constraints)
    width: float
    height: float
    if element["type"] in _TYPES_OF_FIXED_SIZE:
        box = _natural_box(_from_its_corner(element))
        width, height = box.width, box.height
        # For an icon this is its square and not its ink, which the public API of the
        # library gives only for text. The same square is what is aligned in the frame.
        drawn = (width, height)
    else:
        width, height = _shrunk(_wanted_size(element), constraints)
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
    if frame.is_empty:
        return PreparedPrimitive(None, frame, empty_frame_warnings(item, frame))
    fitted = _FITS[element["type"]](element, frame, texts)
    changed = {key for key, value in element.items() if fitted.get(key) != value}
    frame_fields = _FRAME_FIELDS.get(element["type"], frozenset()) | changed
    return PreparedPrimitive(fitted, frame, [], frame_fields)


def empty_frame_warnings(item: dict[str, Any], frame: Box) -> list[RenderWarning]:
    """Return a warning for each side of its frame that leaves an item no pixels."""
    return [
        item_warning(item, WarningCode.FRAME_EMPTY, axis=axis)
        for axis, length in (("width", frame.width), ("height", frame.height))
        if length <= 0
    ]


def fit_outline(look: dict[str, Any], frame: Box) -> dict[str, Any]:
    """
    Return the look of a rectangle that the renderer can draw in `frame`.

    It draws an outline outside of a rectangle that is too small for it. Such an outline
    covers everything, so the whole frame gets its color.
    """
    if 2 * look.get("width", 1) < min(frame.width, frame.height):
        return look
    return {**look, "fill": look.get("outline", "black"), "width": 0}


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


def _shrunk(size: tuple[int, int], constraints: Constraints) -> tuple[float, float]:
    """Scale both sides of `size` down by the same factor, to the space there is."""
    scale = 1.0
    for wanted, known, available in (
        (size[0], constraints.width, constraints.available_width),
        (size[1], constraints.height, constraints.available_height),
    ):
        space = available if known is None else known
        if not isinstance(space, ContentSize) and space < wanted:
            scale = min(scale, space / wanted)
    return size[0] * scale, size[1] * scale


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

    It fails on single round corners that do not fit on a side.
    """
    filled = _fill(element, frame, texts)
    if "corners" in element:
        radius = element.get("radius", _DEFAULT_CORNER_RADIUS)
        filled["radius"] = min(radius, _largest_radius(element["corners"], frame))
    return fit_outline(filled, frame)


def _largest_radius(corners: str, frame: Box) -> float:
    """
    Return the largest radius that the renderer can draw at some of the corners.

    Each side needs a straight pixel beside its round corners. When all four corners are
    round, the renderer joins them instead.
    """
    is_round = [
        corner in corners
        for corner in ("top_left", "top_right", "bottom_right", "bottom_left")
    ]
    if all(is_round):
        return inf
    top_left, top_right, bottom_right, bottom_left = is_round
    limits = [
        (length - 1) // round_corners - 1
        for length, round_corners in (
            (frame.width, top_left + top_right),
            (frame.width, bottom_left + bottom_right),
            (frame.height, top_left + bottom_left),
            (frame.height, top_right + bottom_right),
        )
        if round_corners
    ]
    return max(0, min(limits))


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


def _fit_plot(element: _Element, frame: Box, texts: TextMeasurer) -> _Element:
    """
    Fill the frame with a plot, without the labels and axes that have no room in it.

    The renderer subtracts the labels from the frame and fails when nothing is left for
    the diagram itself. Labels go first, so that the line stays visible.
    """
    filled = _fill(element, frame, texts)
    label = _time_label(element, texts)
    if label.width > frame.width or label.height > frame.height - _SMALLEST_DIAGRAM:
        filled.pop("xlegend", None)
        label = _NO_LABEL
    height = frame.height - int(label.height)

    label = _value_label(element, _TYPICAL_VALUE, texts)
    if label.width > frame.width - _SMALLEST_DIAGRAM or label.height > height:
        filled.pop("ylegend", None)
        label = _NO_LABEL
    width = frame.width - int(label.width)

    for axis in ("xaxis", "yaxis"):
        if min(width, height) < max(_SMALLEST_DIAGRAM, _axis_size(element.get(axis))):
            filled.pop(axis, None)
    if element.get("debug"):
        # Its borders are drawn around the diagram, which must exist for any value.
        longest = _value_label(filled, _LONGEST_VALUE, texts).width
        filled["debug"] = height > 0 and frame.width > longest
    return filled


def _time_label(element: _Element, texts: TextMeasurer) -> MeasuredSize:
    """Return the room that the time labels of a plot take, at least."""
    legend = element.get("xlegend")
    if not legend or legend["height"] == 0:
        return _NO_LABEL
    sample = _SAMPLE_TIME.strftime(one_line_time_format(legend["format"]))
    label = _label_size(sample, element, legend, texts)
    if legend["height"] > 0:
        return MeasuredSize(label.width, legend["height"])
    tick_width = (element.get("xaxis") or {}).get("tick_width", 0)
    return MeasuredSize(label.width, label.height + tick_width + _TIME_LABEL_GAP)


def _value_label(element: _Element, value: str, texts: TextMeasurer) -> MeasuredSize:
    """Return the room that a value label of a plot takes, as if it were `value`."""
    legend = element.get("ylegend")
    if not legend:
        return _NO_LABEL
    label = _label_size(value, element, legend, texts)
    width = label.width if legend["width"] < 0 else legend["width"]
    return MeasuredSize(width, label.height)


def _label_size(
    value: str, plot: _Element, legend: dict[str, Any], texts: TextMeasurer
) -> MeasuredSize:
    font = plot.get("font", DEFAULT_FONT)
    text = {"type": "text", "value": value, "font": font, "size": legend["size"]}
    return texts.measure(text, Constraints())


def _axis_size(axis: dict[str, Any] | None) -> int:
    return max(axis["width"], axis["tick_length"]) if axis else 0


# What the frame decides besides the position, so a template for it has no effect.
_FRAME_FIELDS: Final[dict[str, frozenset[str]]] = {
    **dict.fromkeys(TEXT_TYPES, frozenset({"anchor", "max_width"})),
    **dict.fromkeys(("icon", "icon_sequence"), frozenset({"anchor"})),
    **dict.fromkeys(("circle", "arc"), frozenset({"radius"})),
    "dlimg": frozenset({"xsize", "ysize"}),
    "plot": frozenset({"xlegend", "ylegend", "xaxis", "yaxis", "debug"}),
}
_TYPES_OF_FIXED_SIZE: Final = frozenset(
    {"icon", "icon_sequence", "qrcode", "line", "polygon"}
)
_FITS: Final[dict[str, Callable[[_Element, Box, TextMeasurer], _Element]]] = {
    **dict.fromkeys(TEXT_TYPES, _fit_text),
    **dict.fromkeys(_TYPES_OF_FIXED_SIZE, _fit_fixed),
    "circle": _fit_round,
    "arc": _fit_round,
    "dlimg": _fit_image,
    "rectangle": _fit_rectangle,
    "ellipse": _fill,
    "progress_bar": _fit_progress_bar,
    "plot": _fit_plot,
}
