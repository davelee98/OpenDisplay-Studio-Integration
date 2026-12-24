"""
Dashboards that must keep their picture when a library is upgraded.

They are the ones the tests already draw, and a few for what those leave out: icons at
every size, anchor and stroke, images, a history plot and a container. The render
comparison draws all of them, see `scripts/render_comparison`.
"""

from __future__ import annotations

import base64
from datetime import UTC, datetime, timedelta
from io import BytesIO
from typing import Any, Final

from PIL import Image

from .test_basic_layout import basic, in_region
from .test_items import container, dashboard, text
from .test_output_matches_preview import CASES
from .test_output_matches_preview import dashboard as small_dashboard
from .test_primitive_types import DRAWN_TYPES, NINE_ANCHORS, OUTSIDE_THE_DISPLAY
from .test_v2_pipeline import dashboard as kitchen_dashboard

CLOCK: Final = datetime(2026, 8, 12, 8, 15, tzinfo=UTC)
PLOTTED: Final = "sensor.temperature"
PLOTTED_STATES: Final = ("18", "23", "19", "unavailable", "20.5", "25", "21")

ICON_SIZES: Final = (8, 12, 16, 24, 32, 48, 64, 96, 128)
# Names of common icons that renderers before 0.5.17 drew as another icon.
MISNAMED_ICONS: Final = (
    "apple",
    "archive",
    "arrow-left",
    "arrow-right",
    "battery",
    "cart",
    "help",
    "water",
)


def history() -> dict[str, list[dict[str, str]]]:
    """Return the recorded states of the plotted sensor, one every four hours."""
    first = CLOCK - timedelta(hours=26)
    return {
        PLOTTED: [
            {
                "state": state,
                "last_changed": (first + timedelta(hours=4 * index)).isoformat(),
            }
            for index, state in enumerate(PLOTTED_STATES)
        ]
    }


def _item(item_id: str, primitive_type: str, **fields: Any) -> dict[str, Any]:
    return {
        "id": item_id,
        "kind": "primitive",
        "primitive": {"type": primitive_type, **fields},
    }


def _in_color(value: dict[str, Any]) -> dict[str, Any]:
    return {**value, "display": {**value["display"], "palette": "spectra6"}}


def _icons_by_size() -> list[dict[str, Any]]:
    items = []
    x = 10
    for size in ICON_SIZES:
        for row, name in enumerate(("home", "thermometer", "weather-partly-cloudy")):
            fields = {"value": name, "x": x, "y": 10 + row * 150, "size": size}
            items.append(_item(f"{name}-{size}", "icon", **fields))
        x += size + 10
    return items


def _icons_by_anchor() -> list[dict[str, Any]]:
    return [
        _item(
            anchor,
            "icon",
            value="account",
            x=100 + 200 * (index % 3),
            y=80 + 150 * (index // 3),
            size=64,
            anchor=anchor,
        )
        for index, anchor in enumerate(NINE_ANCHORS)
    ]


def _icons_in_color() -> list[dict[str, Any]]:
    band = _item(
        "band", "rectangle", x_start=0, y_start=0, x_end=799, y_end=149, fill="black"
    )
    colors = ("white", "red", "yellow", "blue", "green")
    icons = [
        _item(
            f"{color}-{stroke}",
            "icon",
            value="heart",
            x=20 + 150 * column,
            y=20 + 150 * row,
            size=96,
            fill=color,
            stroke_width=stroke,
            stroke_fill="black" if row else "white",
        )
        for column, color in enumerate(colors)
        for row, stroke in enumerate((0, 2, 6))
    ]
    return [band, *icons]


def _turned_icons() -> list[dict[str, Any]]:
    return [
        _item(
            f"turned-{rotation}",
            "icon",
            value="arrow-up",
            x=20 + 150 * index,
            y=100,
            size=96,
            rotation=rotation,
        )
        for index, rotation in enumerate((15, 45, 90, -90, 180))
    ]


def _icon_sequences() -> list[dict[str, Any]]:
    shared = {"icons": ["home", "thermometer", "star"], "size": 40}
    return [
        _item("right", "icon_sequence", x=20, y=20, **shared),
        _item("left", "icon_sequence", x=700, y=20, direction="left", **shared),
        _item("down", "icon_sequence", x=20, y=100, direction="down", **shared),
        _item("up", "icon_sequence", x=700, y=400, direction="up", **shared),
        _item("close", "icon_sequence", x=250, y=100, spacing=0, **shared),
        _item("apart", "icon_sequence", x=250, y=180, spacing=40, **shared),
        _item("middle", "icon_sequence", x=300, y=300, anchor="mm", **shared),
        _item(
            "stroke",
            "icon_sequence",
            x=250,
            y=360,
            fill="white",
            stroke_width=3,
            stroke_fill="black",
            **shared,
        ),
        _item("turned", "icon_sequence", x=450, y=280, rotation=30, **shared),
    ]


def _misnamed_icons() -> list[dict[str, Any]]:
    icons = [
        _item(name, "icon", value=name, x=20 + 95 * index, y=20, size=80)
        for index, name in enumerate(MISNAMED_ICONS)
    ]
    names = list(MISNAMED_ICONS)
    return [*icons, _item("all", "icon_sequence", icons=names, x=20, y=140, size=48)]


def _photo() -> str:
    """Return a picture with soft colors and a sharp edge as a data address."""
    size = (24, 16)
    red = Image.linear_gradient("L").resize(size)
    green = Image.radial_gradient("L").resize(size)
    blue = Image.new("L", size, 40)
    blue.paste(220, (8, 4, 16, 12))
    output = BytesIO()
    # A bitmap is the same file whatever compression library is installed.
    Image.merge("RGB", (red, green, blue)).save(output, format="BMP")
    return "data:image/bmp;base64," + base64.b64encode(output.getvalue()).decode()


def _images() -> list[dict[str, Any]]:
    # The renderer refuses to cover or crop to more than the size of the source.
    sizes = {
        "stretch": (150, 200),
        "contain": (150, 200),
        "cover": (12, 14),
        "crop": (12, 14),
    }
    photo = _photo()
    images = [
        _item(
            method,
            "dlimg",
            url=photo,
            x=20 + 180 * index,
            y=20,
            xsize=width,
            ysize=height,
            resize_method=method,
        )
        for index, (method, (width, height)) in enumerate(sizes.items())
    ]
    large = {"url": photo, "y": 250, "xsize": 150, "ysize": 200}
    turned = [
        _item("rotate", "dlimg", x=20, rotate=90, **large),
        _item("rotation", "dlimg", x=250, rotation=30, **large),
    ]
    return [*images, *turned]


def _plot() -> list[dict[str, Any]]:
    corners = {"x_start": 20, "y_start": 20, "x_end": 780, "y_end": 460}
    series = {"entity": PLOTTED, "color": "red", "show_points": True}
    return [
        _item(
            "plot",
            "plot",
            **corners,
            duration=24 * 60 * 60,
            data=[series],
            yaxis={"grid_style": "dashed"},
            xaxis={},
            ylegend={},
            xlegend={"interval": 4 * 60 * 60},
        )
    ]


def _containers() -> list[dict[str, Any]]:
    background = {"fill": "yellow", "outline": "black", "width": 3, "radius": 12}
    inner = container("inner", [text("deep")], x=20, y=50, width=150, height=60)
    return [
        container("outer", [text("title"), inner], background=background),
        container("group", [text("first"), text("second", y=60)], x=400, grouped=True),
    ]


def _file_name(title: str) -> str:
    return title.replace(",", "").replace(" ", "-")


def _dashboards_of_the_tests() -> dict[str, dict[str, Any]]:
    found = {
        "dashboards/kitchen": kitchen_dashboard(),
        "dashboards/basic": basic([in_region("a"), in_region("d")]),
        "primitives/debug_grid": dashboard([_item("grid", "debug_grid")]),
    }
    for title, items in CASES.items():
        for rotation in (0, 90, 180, 270):
            name = f"dashboards/{_file_name(title)}-{rotation}"
            found[name] = small_dashboard(items, rotation)
    for primitive_type, fields in DRAWN_TYPES.items():
        item = _item("drawn", primitive_type, **fields)
        found[f"primitives/{primitive_type}"] = dashboard([item])
    for primitive_type, fields in OUTSIDE_THE_DISPLAY.items():
        item = _item("outside", primitive_type, **fields)
        found[f"primitives/{primitive_type}-outside"] = dashboard([item])
    return found


def legacy_dashboards() -> dict[str, dict[str, Any]]:
    """Return every dashboard to draw by name; none of them is validated yet."""
    return {
        **_dashboards_of_the_tests(),
        "dashboards/containers": _in_color(dashboard(_containers())),
        "primitives/dlimg": _in_color(dashboard(_images())),
        "primitives/plot": _in_color(dashboard(_plot())),
        "icons/sizes": dashboard(_icons_by_size()),
        "icons/anchors": dashboard(_icons_by_anchor()),
        "icons/colors-and-strokes": _in_color(dashboard(_icons_in_color())),
        "icons/turned": dashboard(_turned_icons()),
        "icons/sequences": dashboard(_icon_sequences()),
        "icons/names-drawn-as-another-icon": dashboard(_misnamed_icons()),
    }
