"""
Dense dashboards that give every field of every primitive a value of its own.

The other fixtures leave most fields at the default. A test reads the definitions in
`primitives/*.yml` and fails when a field, or one choice of a field, is on no dashboard.
"""

from __future__ import annotations

from typing import Any, Final

from custom_components.opendisplay_studio.palette import PALETTE_COLORS

from .test_items import dashboard
from .test_primitive_types import NINE_ANCHORS

ALIGNMENTS: Final = ("left", "center", "right")
MARKUP: Final = "[red]Hot[/red] [blue]cold[/blue]"
# A display rotation and a background for each palette the other dashboards leave out.
PALETTE_DISPLAYS: Final = {
    "bwr": (0, "red"),
    "bwy": (90, "yellow"),
    "seven_color": (180, "#ff8000"),
    "grayscale4": (270, "#aaaaaa"),
    "grayscale16": (90, "black"),
}


type Fields = dict[str, Any]


def item(item_id: str, primitive_type: str, **fields: Any) -> dict[str, Any]:
    return {
        "id": item_id,
        "kind": "primitive",
        "primitive": {"type": primitive_type, **fields},
    }


def on_display(items: list[dict[str, Any]], **display: Any) -> dict[str, Any]:
    value = dashboard(items)
    return {**value, "display": {**value["display"], **display}}


def _items(primitive_type: str, *variants: Fields) -> list[dict[str, Any]]:
    return [
        item(f"{primitive_type}-{index}", primitive_type, **fields)
        for index, fields in enumerate(variants)
    ]


def _texts() -> list[dict[str, Any]]:
    anchored: list[Fields] = [
        {
            "value": f"Ag {anchor}",
            "x": 60 + 100 * (index % 3),
            "y": 40 + 50 * (index // 3),
            "size": 22,
            "anchor": anchor,
        }
        for index, anchor in enumerate(NINE_ANCHORS)
    ]
    long = "A long line that is wrapped to the width"
    wrapped: list[Fields] = [
        {
            "value": long,
            "x": 20 + 180 * index,
            "y": 200,
            "size": 18,
            "max_width": 150,
            "align": align,
            "spacing": 12 * index,
        }
        for index, align in enumerate(ALIGNMENTS)
    ]
    styled: list[Fields] = [
        {"value": MARKUP, "x": 420, "y": 20, "parse_colors": True, "color": "green"},
        {
            "value": "Outline",
            "stroke_width": 4,
            "stroke_fill": "red",
            "x": 420,
            "y": 70,
        },
        {"value": "Mono 21.5", "x": 420, "y": 130, "font": "rbm.ttf", "color": "blue"},
        {"value": long, "x": 20, "y": 360, "max_width": 200, "truncate": True},
        {"value": "Turned", "x": 620, "y": 330, "rotation": 35, "size": 48},
        {"value": "Inter ąęł", "x": 300, "y": 400, "font": "Inter-SemiBold.ttf"},
    ]
    return _items("text", *anchored, *wrapped, *styled)


def _multilines() -> list[dict[str, Any]]:
    anchored: list[Fields] = [
        {
            "value": f"One {anchor}|Two",
            "x": 80 + 130 * (index % 3),
            "y": 40 + 80 * (index // 3),
            "size": 18,
            "offset_y": 24,
            "anchor": anchor,
        }
        for index, anchor in enumerate(NINE_ANCHORS)
    ]
    # The renderer aligns only lines with color markup.
    aligned: list[Fields] = [
        {
            "value": f"{MARKUP}|{MARKUP}",
            "x": x,
            "y": y,
            "parse_colors": True,
            "align": align,
        }
        for align, x, y in (("left", 450, 40), ("center", 700, 40), ("right", 780, 150))
    ]
    outline: Fields = {"stroke_width": 3, "stroke_fill": "yellow", "font": "rbm.ttf"}
    styled: list[Fields] = [
        {"value": "First;Second", "delimiter": ";", "x": 450, "y": 150, **outline},
        {"value": "Up|Down", "x": 600, "y": 330, "rotation": 60, "color": "red"},
        {"value": "Wide|Lines", "x": 20, "y": 330, "offset_y": 80, "spacing": 30},
    ]
    return _items("multiline", *anchored, *aligned, *styled)


def _rectangles() -> list[dict[str, Any]]:
    corners = ("top_left", "top_right", "bottom_right", "bottom_left")
    rounded: list[Fields] = [
        {
            "x_start": 20 + 110 * index,
            "y_start": 20,
            "x_end": 110 + 110 * index,
            "y_end": 90,
            "radius": 24,
            "corners": corner,
            "fill": "yellow",
            "outline": "red",
            "width": 5,
        }
        for index, corner in enumerate(corners)
    ]
    others: list[Fields] = [
        {"x_start": 480, "y_start": 20, "x_end": 580, "y_end": 90, "radius": 12},
        {"x_start": 600, "y_start": 20, "x_end": 700, "y_end": 90, "width": 0},
        {
            "x_start": 720,
            "y_start": 30,
            "x_end": 780,
            "y_end": 80,
            "rotation": 30,
            "fill": "blue",
        },
    ]
    grid: Fields = {"x_size": 30, "y_size": 20, "x_repeat": 4, "y_repeat": 5}
    patterns: list[Fields] = [
        {"x_start": 20, "y_start": 120, "x_offset": 10, "y_offset": 6, **grid},
        {
            **grid,
            "x_start": 220,
            "y_start": 120,
            "fill": "green",
            "outline": "black",
            "width": 3,
            "radius": 8,
        },
        *(
            {
                **grid,
                "x_start": 20 + 190 * index,
                "y_start": 300,
                "radius": 10,
                "corners": corner,
                "outline": "red",
                "fill": "black",
            }
            for index, corner in enumerate(corners)
        ),
        {**grid, "x_start": 500, "y_start": 130, "rotation": 20},
    ]
    return _items("rectangle", *rounded, *others) + _items(
        "rectangle_pattern", *patterns
    )


def _lines_and_curves() -> list[dict[str, Any]]:
    dashes = {"dashed": True, "dash_length": 14, "space_length": 9}
    lines: list[Fields] = [
        {"x_start": 20, "y_start": 20, "x_end": 300, "y_end": 20, "width": 7},
        {"x_start": 20, "y_start": 45, "x_end": 300, "y_end": 45, **dashes},
        {"x_start": 20, "y_start": 60, "x_end": 300, "y_end": 130, "fill": "red"},
        {"x_start": 330, "y_start": 70, "x_end": 430, "y_end": 70, "rotation": 50},
    ]
    points = [[460, 20], [560, 40], [540, 120], [480, 110]]
    shifted = [[x + 130, y] for x, y in points]
    turned = [[x + 220, y] for x, y in points]
    polygons: list[Fields] = [
        {"points": points, "fill": "green", "outline": "red"},
        {"points": shifted},
        {"points": turned, "rotation": 45, "fill": "black"},
    ]
    round_style: Fields = {"fill": "yellow", "outline": "blue", "width": 6}
    circles: list[Fields] = [
        {"x": 80, "y": 210, "radius": 50, **round_style},
        {"x": 200, "y": 210, "radius": 50, "width": 0, "fill": "red"},
        {"x": 320, "y": 210, "radius": 45, "rotation": 30, "width": 9},
    ]
    ellipses: list[Fields] = [
        {"x_start": 400, "y_start": 160, "x_end": 540, "y_end": 250, **round_style},
        {"x_start": 560, "y_start": 160, "x_end": 640, "y_end": 260, "width": 1},
        {"x_start": 660, "y_start": 180, "x_end": 780, "y_end": 230, "rotation": 40},
    ]
    slices: list[tuple[int, int, Fields]] = [
        (30, 200, {"fill": "red", "outline": "black"}),
        (-90, 45, {"width": 12, "outline": "blue"}),
        (0, 360, {"width": 1}),
        (300, 400, {"fill": "yellow", "rotation": 70}),
        (10, 350, {"width": 20, "rotation": 90}),
    ]
    arcs: list[Fields] = [
        {
            "x": 80 + 150 * index,
            "y": 370,
            "radius": 65,
            "start_angle": start,
            "end_angle": end,
            **style,
        }
        for index, (start, end, style) in enumerate(slices)
    ]
    return [
        *_items("line", *lines),
        *_items("polygon", *polygons),
        *_items("circle", *circles),
        *_items("ellipse", *ellipses),
        *_items("arc", *arcs),
    ]


def _progress_bars() -> list[dict[str, Any]]:
    bars: list[Fields] = []
    for row, direction in enumerate(("right", "left", "up", "down")):
        for column, progress in enumerate((0, 7, 63, 100)):
            left = 20 + 160 * column
            top = 15 + 115 * row
            bars.append(
                {
                    "x_start": left,
                    "y_start": top,
                    "x_end": left + 140,
                    "y_end": top + 90,
                    "progress": progress,
                    "direction": direction,
                    "background": "yellow" if column % 2 else "white",
                    "fill": "blue" if row % 2 else "accent",
                    "outline": "red" if column > 1 else "black",
                    "width": 1 + 2 * column,
                    "show_percentage": row != 1,
                    "font_name": "rbm.ttf" if row == 2 else "ppb.ttf",
                }
            )
    turned: Fields = {"x_start": 670, "y_start": 200, "x_end": 780, "y_end": 230}
    return _items("progress_bar", *bars, {**turned, "progress": 40, "rotation": 60})


def _codes() -> list[dict[str, Any]]:
    codes: list[Fields] = [
        {"x": 20, "y": 20, "boxsize": 1, "border": 0},
        {"x": 80, "y": 20, "boxsize": 6, "border": 4, "color": "red"},
        {"x": 330, "y": 20, "boxsize": 5, "color": "white", "bgcolor": "blue"},
        {"x": 520, "y": 60, "boxsize": 4, "border": 2, "rotation": 30},
    ]
    addresses = [{"data": "https://opendisplay.org/" + "x" * 20 * n} for n in range(4)]
    return _items(
        "qrcode",
        *({**address, **code} for address, code in zip(addresses, codes, strict=True)),
    )


def _plots() -> list[dict[str, Any]]:
    axis: Fields = {
        "width": 3,
        "color": "blue",
        "tick_length": 9,
        "tick_width": 4,
        "grid": True,
        "grid_color": "red",
    }
    full: Fields = {
        "x_start": 10,
        "y_start": 10,
        "x_end": 480,
        "y_end": 300,
        "duration": 20 * 60 * 60,
        "low": -10,
        "high": 40,
        "font": "rbm.ttf",
        "data": [
            {
                "entity": "sensor.temperature",
                "color": "red",
                "width": 5,
                "smooth": True,
                "show_points": True,
                "point_size": 7,
                "point_color": "blue",
            },
            {
                "entity": "sensor.humidity",
                "color": "green",
                "line_style": "step",
                "span_gaps": True,
                "value_scale": 0.5,
            },
        ],
        "ylegend": {"position": "right", "size": 16, "width": 50, "color": "red"},
        "yaxis": {**axis, "tick_every": 5, "grid_style": "dashed"},
        "xlegend": {
            "position": "top",
            "format": "%d %H",
            "size": 14,
            "interval": 5 * 60 * 60,
            "height": 30,
            "color": "green",
            "snap_to_hours": False,
        },
        "xaxis": {**axis, "grid_style": "dashed"},
    }
    left_open: Fields = {
        "x_start": 500,
        "y_start": 10,
        "x_end": 790,
        "y_end": 230,
        "debug": True,
        # Shows only without `low` and `high`, and with values that have a fraction.
        "round_values": True,
        "data": [{"entity": "sensor.temperature", "value_scale": 0.3}],
        "ylegend": {"position": "left"},
        "yaxis": {"grid": False},
        "xlegend": {"position": "bottom"},
        "xaxis": {"grid": False},
    }
    turned: Fields = {
        "x_start": 520,
        "y_start": 290,
        "x_end": 760,
        "y_end": 420,
        "rotation": 15,
        "data": [{"entity": "sensor.humidity"}],
        # Studio offers `solid`, but the renderer calls it `lines` and draws no grid for
        # `solid`. The missing grid is a bug of Studio, not the intended picture.
        "yaxis": {"grid_style": "solid"},
        "xaxis": {"grid_style": "solid"},
    }
    return _items("plot", full, left_open, turned)


def _icon_sequences() -> list[dict[str, Any]]:
    return _items(
        "icon_sequence",
        *(
            {
                "icons": ["home", "star"],
                "x": 100 + 250 * (index % 3),
                "y": 80 + 140 * (index // 3),
                "size": 48,
                "anchor": anchor,
            }
            for index, anchor in enumerate(NINE_ANCHORS)
        ),
    )


def _debug_grid() -> list[dict[str, Any]]:
    dashes = {"dash_length": 6, "space_length": 10}
    # Twice the spacing is what the renderer uses without a step.
    labels = {"label_step": 240, "label_color": "blue", "label_font_size": 20}
    grid: Fields = {"spacing": 80, "line_color": "red", "font": "rbm.ttf"}
    return _items("debug_grid", {**dashes, **labels, **grid})


def _plain_debug_grid() -> list[dict[str, Any]]:
    return _items("debug_grid", {"dashed": False, "show_labels": False})


def _palette_items(palette: str) -> list[dict[str, Any]]:
    """Return shapes, texts and an icon in every color of a palette."""
    colors = PALETTE_COLORS[palette]
    step = 780 // len(colors)
    items = []
    for index, color in enumerate(colors):
        left = 10 + step * index
        opposite = colors[-1 - index]
        middle = left + step // 2
        box = {"x_start": left, "x_end": left + step - 6, "outline": opposite}
        items += [
            item(f"box-{index}", "rectangle", y_start=10, y_end=80, fill=color, **box),
            item(f"oval-{index}", "ellipse", y_start=90, y_end=160, fill=color, **box),
            item(f"pie-{index}", "arc", x=middle, y=210, radius=20, fill=color),
            item(f"text-{index}", "text", value="Aą", x=left, y=250, color=color),
            item(f"icon-{index}", "icon", value="star", x=left, y=300, fill=color),
        ]
    bar = {"x_start": 10, "x_end": 780, "y_start": 370, "y_end": 440}
    return [*items, item("accent", "progress_bar", progress=70, **bar)]


def field_dashboards() -> dict[str, dict[str, Any]]:
    """Return the dashboards by name; the displays are turned and colored as well."""
    portrait = {"width": 480, "height": 800}
    color = {"palette": "spectra6"}
    return {
        "fields/text": on_display(_texts(), **color, rotation=90),
        "fields/multiline": on_display(_multilines(), **color, rotation=180),
        "fields/rectangles": on_display(_rectangles(), **color),
        "fields/lines-and-curves": on_display(
            _lines_and_curves(), **color, rotation=270
        ),
        "fields/progress-bars": on_display(_progress_bars(), **color),
        "fields/codes": on_display(_codes(), **color, background="yellow"),
        "fields/plots": on_display(_plots(), **color, rotation=90),
        "fields/icon-sequences": on_display(_icon_sequences(), rotation=180),
        "fields/debug-grid": on_display(_debug_grid(), **color, **portrait),
        "fields/plain-debug-grid": on_display(_plain_debug_grid(), background="white"),
        **{
            f"palettes/{palette}": on_display(
                _palette_items(palette),
                palette=palette,
                rotation=rotation,
                background=background,
            )
            for palette, (rotation, background) in PALETTE_DISPLAYS.items()
        },
    }
