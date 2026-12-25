"""
What the ODL renderer uses for the fields that an Inklet leaves out of an element.

They differ from the defaults in `primitives/`. Studio always writes those into the
elements that the user adds, so the renderer never needs its own there.
"""

from __future__ import annotations

from typing import Any, Final

from .debug_grid import (
    DEBUG_GRID,
    DEFAULT_DASH_LENGTH,
    DEFAULT_LABEL_SIZE,
    DEFAULT_SPACE_LENGTH,
    DEFAULT_SPACING,
)
from .fonts import DEFAULT_FONT

type Fields = dict[str, Any]

# The radius of a rectangle that names its round corners but not how round they are.
CORNER_RADIUS: Final = 10

_STROKE: Final[Fields] = {"stroke_width": 0, "stroke_fill": "white"}
_TEXT: Final[Fields] = {
    "color": "black",
    "font": DEFAULT_FONT,
    "size": 20,
    "align": "left",
    "spacing": 5,
    "parse_colors": False,
    **_STROKE,
}
_ICON: Final[Fields] = {"fill": "black", "anchor": "la", **_STROKE}
_SHAPE: Final[Fields] = {"fill": None, "outline": "black", "width": 1}
_AXIS: Final[Fields] = {
    "color": "black",
    "width": 1,
    "tick_length": 4,
    "tick_width": 2,
    "grid": True,
    "grid_color": "black",
    "grid_style": "dotted",
}

# By type. A field that is missing here too is required, or missing means something.
RENDERER_DEFAULTS: Final[dict[str, Fields]] = {
    "arc": _SHAPE,
    "circle": _SHAPE,
    DEBUG_GRID: {
        "spacing": DEFAULT_SPACING,
        "line_color": "black",
        "dashed": True,
        "dash_length": DEFAULT_DASH_LENGTH,
        "space_length": DEFAULT_SPACE_LENGTH,
        "show_labels": True,
        "label_color": "black",
        "label_font_size": DEFAULT_LABEL_SIZE,
        "font": DEFAULT_FONT,
    },
    "dlimg": {"resize_method": "stretch", "rotate": 0},
    "ellipse": _SHAPE,
    "icon": _ICON,
    "icon_sequence": {**_ICON, "direction": "right"},
    "line": {
        "fill": "black",
        "width": 1,
        "dashed": False,
        "dash_length": 5,
        "space_length": 3,
    },
    "multiline": {**_TEXT, "anchor": "lm"},
    "plot": {
        "x_start": 0,
        "y_start": 0,
        "duration": 60 * 60 * 24,
        "round_values": False,
        "font": DEFAULT_FONT,
        "debug": False,
    },
    "polygon": {"fill": None, "outline": "black"},
    "progress_bar": {
        "direction": "right",
        "background": "white",
        "fill": "red",
        "outline": "black",
        "width": 1,
        "show_percentage": False,
        "font_name": DEFAULT_FONT,
    },
    "qrcode": {"color": "black", "bgcolor": "white", "border": 1, "boxsize": 2},
    "rectangle": _SHAPE,
    "rectangle_pattern": _SHAPE,
    "text": {**_TEXT, "truncate": False},
}

# The parts of a plot. The renderer draws no legend or axis without a setting for it.
SERIES_DEFAULTS: Final[Fields] = {
    "color": "black",
    "width": 1,
    "smooth": False,
    "line_style": "linear",
    "show_points": False,
    "point_size": 3,
    "point_color": "black",
    "span_gaps": False,
    "value_scale": 1.0,
}
PLOT_PART_DEFAULTS: Final[dict[str, Fields]] = {
    "ylegend": {"position": "left", "size": 10, "width": -1, "color": "black"},
    "yaxis": {**_AXIS, "tick_every": 1},
    "xlegend": {
        "position": "bottom",
        "format": "%H:%M",
        "size": 10,
        "height": -1,
        "color": "black",
        "snap_to_hours": True,
    },
    "xaxis": _AXIS,
}


def sizes_from(defaults: Fields, *keys: str) -> dict[str, int]:
    """Return the named sizes out of the defaults of a type or a part."""
    return {key: defaults[key] for key in keys}
