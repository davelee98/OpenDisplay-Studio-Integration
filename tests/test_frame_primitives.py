"""Primitives placed by an automatic layout are drawn inside the frame they get."""

from __future__ import annotations

from datetime import datetime, timedelta
from itertools import combinations, pairwise, product
from typing import Any

import pytest
from odl_layout import (  # type: ignore[import-untyped]
    Constraints,
    ContentSize,
    LayoutGeometry,
    MeasuredSize,
    TextMeasurer,
    resolve_layout,
)
from odl_renderer import generate_image  # type: ignore[import-untyped]
from PIL import Image

from custom_components.opendisplay_studio.frame_primitives import (
    fit_primitive,
    measure_primitive,
)
from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES

from .test_measure import ink_box

WIDTH = 400
HEIGHT = 300
BLACK_PIXEL = (
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgAB"
    "SK+kcQAAAABJRU5ErkJggg=="
)
CORNERS = {"x_start": 7, "y_start": 9, "x_end": 90, "y_end": 60}
POINT = {"x": 7, "y": 9}
PRIMITIVES: dict[str, dict[str, Any]] = {
    "text": {**POINT, "value": "Bring the bins out", "size": 18},
    # Without a letter such as `j`, whose ink starts a pixel before its own place.
    "multiline": {**POINT, "value": "Hgp|Äb|Bins", "size": 18, "offset_y": 24},
    "icon": {**POINT, "value": "home", "size": 30},
    "icon_sequence": {**POINT, "icons": ["home", "car"], "size": 20},
    "qrcode": {**POINT, "data": "ODX", "boxsize": 2, "color": "black"},
    "line": {"x_start": 90, "y_start": 9, "x_end": 50, "y_end": 40, "width": 5},
    "polygon": {"points": [[20, 30], [60, 35], [45, 70]], "fill": "black"},
    "circle": {**POINT, "radius": 20},
    "arc": {**POINT, "radius": 20, "start_angle": 0, "end_angle": 360},
    "dlimg": {**POINT, "url": BLACK_PIXEL, "xsize": 30, "ysize": 20},
    "rectangle": CORNERS,
    "ellipse": CORNERS,
    "progress_bar": CORNERS,
    "plot": {**CORNERS, "data": [{"entity": "sensor.outside"}]},
}
TYPES_WITHOUT_A_SIZE = ["rectangle", "ellipse", "progress_bar", "plot"]
SCALING_TYPES = ["circle", "arc", "dlimg", *TYPES_WITHOUT_A_SIZE]
FIXED_TYPES = ["icon", "icon_sequence", "qrcode", "line", "polygon"]
FRAMES = {
    "wide": Box(60, 40, 260, 90),
    "tall": Box(60, 40, 100, 220),
    "odd": Box(61, 43, 117, 83),
}
ITEM = {"id": "item", "name": "Item"}

type Ink = tuple[int, int, int, int]


class History:
    """A sensor that rises and falls during the last hour."""

    async def get_history(
        self, entity_ids: list[str], _start: datetime, end: datetime
    ) -> dict[str, list[dict[str, str]]]:
        states = [
            {
                "state": str(value),
                "last_changed": (end - timedelta(minutes=minutes)).isoformat(),
            }
            for minutes, value in [(55, 1), (40, 3), (20, 6), (5, 2)]
        ]
        return dict.fromkeys(entity_ids, states)


def element(primitive_type: str, **fields: Any) -> dict[str, Any]:
    """Return the ODL element of a valid stored primitive."""
    primitive = {"type": primitive_type, **PRIMITIVES[primitive_type], **fields}
    normalized = DEFAULT_PRIMITIVES.normalize(primitive, WIDTH, HEIGHT)
    return DEFAULT_PRIMITIVES.element(normalized)


def measured(value: dict[str, Any], **constraints: Any) -> MeasuredSize:
    return measure_primitive(value, Constraints(**constraints), TextMeasurer())


def fitted(value: dict[str, Any], frame: Box) -> dict[str, Any]:
    primitive = fit_primitive(ITEM, value, frame, TextMeasurer())
    assert primitive.box == frame
    assert primitive.warnings == []
    assert primitive.element is not None
    return primitive.element


async def render(*elements: dict[str, Any]) -> Image.Image:
    image: Image.Image = await generate_image(
        WIDTH,
        HEIGHT,
        list(elements),
        background="white",
        accent_color="red",
        data_provider=History(),
    )
    return image.convert("RGB")


async def ink(value: dict[str, Any]) -> Ink:
    return ink_box(await render(value))


def is_inside(drawn: Ink, frame: Box) -> bool:
    left, top, right, bottom = drawn
    return (
        frame.x <= left
        and frame.y <= top
        and right <= frame.right
        and bottom <= frame.bottom
    )


def edges(frame: Box) -> Ink:
    return frame.x, frame.y, frame.right, frame.bottom


def test_every_type_that_can_be_placed_directly_is_covered() -> None:
    assert set(PRIMITIVES) == {
        primitive_type
        for primitive_type in DEFAULT_PRIMITIVES.types
        if DEFAULT_PRIMITIVES.allows_automatic_placement(primitive_type)
    }


@pytest.mark.parametrize("frame", FRAMES.values(), ids=FRAMES)
@pytest.mark.parametrize("primitive_type", PRIMITIVES)
async def test_a_primitive_is_drawn_inside_its_frame(
    primitive_type: str, frame: Box
) -> None:
    value = element(primitive_type)

    drawn = await ink(fitted(value, frame))

    if primitive_type == "plot":
        # The renderer lets the line of a plot end one pixel after its area.
        frame = Box(frame.x, frame.y, frame.width + 1, frame.height)
    assert is_inside(drawn, frame)


@pytest.mark.parametrize("primitive_type", PRIMITIVES)
def test_the_stored_primitive_is_not_changed(primitive_type: str) -> None:
    value = element(primitive_type)

    fitted(value, FRAMES["wide"])

    assert value == element(primitive_type)


# -- sizes ------------------------------------------------------------------


@pytest.mark.parametrize("primitive_type", ["text", "multiline", *FIXED_TYPES])
async def test_a_frame_of_the_measured_size_holds_the_whole_primitive(
    primitive_type: str,
) -> None:
    value = element(primitive_type)
    size = measured(value)
    frame = Box(60, 40, int(size.width), int(size.height))

    assert is_inside(await ink(fitted(value, frame)), frame)


@pytest.mark.parametrize("primitive_type", FIXED_TYPES)
def test_a_primitive_of_a_fixed_size_never_wants_another(primitive_type: str) -> None:
    value = element(primitive_type)
    natural = measured(value)

    squeezed = measured(
        value,
        available_width=ContentSize.MIN_CONTENT,
        available_height=ContentSize.MIN_CONTENT,
    )

    assert natural == squeezed
    assert natural.drawn == (natural.width, natural.height)


@pytest.mark.parametrize(
    ("primitive_type", "expected"),
    [("circle", (41, 41)), ("arc", (41, 41)), ("dlimg", (30, 20))]
    + [(primitive_type, (0, 0)) for primitive_type in TYPES_WITHOUT_A_SIZE],
)
def test_a_primitive_that_scales_wants_its_stored_size_but_can_shrink(
    primitive_type: str, expected: tuple[int, int]
) -> None:
    value = element(primitive_type)

    natural = measured(value)
    narrow = measured(value, available_width=ContentSize.MIN_CONTENT)
    low = measured(value, available_height=ContentSize.MIN_CONTENT)

    assert (natural.width, natural.height) == expected
    assert (narrow.width, narrow.height) == (0, expected[1])
    assert (low.width, low.height) == (expected[0], 0)
    assert natural.drawn == (0, 0)


@pytest.mark.parametrize("primitive_type", PRIMITIVES)
def test_a_size_that_is_known_is_kept(primitive_type: str) -> None:
    size = measured(element(primitive_type), width=0, height=33)

    assert (size.width, size.height) == (0, 33)


def test_text_wants_more_height_where_it_wraps() -> None:
    value = element("text")

    assert measured(value, available_width=90).height > measured(value).height


@pytest.mark.parametrize("known", [False, True])
def test_a_primitive_that_scales_keeps_its_proportions_in_less_space(
    *, known: bool
) -> None:
    def in_space(value: dict[str, Any], **space: int) -> tuple[float, float]:
        prefix = "" if known else "available_"
        size = measured(value, **{prefix + axis: room for axis, room in space.items()})
        return size.width, size.height

    circle = element("circle")
    image = element("dlimg", xsize=120, ysize=60)

    assert in_space(circle, width=20) == (20, 20)
    assert in_space(circle, height=20) == (20, 20)
    assert in_space(image, width=60) == (60, 30)
    assert in_space(image, height=20) == (40, 20)
    assert in_space(image, width=60, height=20) == ((60, 20) if known else (40, 20))
    assert in_space(image, width=0) == (0, 0)


def test_a_primitive_that_scales_does_not_grow_with_its_space() -> None:
    size = measured(element("circle"), available_width=300, height=200)

    assert (size.width, size.height) == (41, 200)


# -- text and icons ---------------------------------------------------------


@pytest.mark.parametrize("anchor", [a + b for a, b in product("lmr", "tmb")])
@pytest.mark.parametrize("primitive_type", ["text", "multiline", "icon"])
async def test_the_anchor_decides_where_content_sits_in_a_larger_frame(
    primitive_type: str, anchor: str
) -> None:
    frame = Box(50, 30, 300, 240)
    value = element(primitive_type, anchor=anchor)
    size = measured(value)

    left, top, right, bottom = await ink(fitted(value, frame))

    # The ink ends somewhere inside of its own box, never far from its sides.
    slack = 8
    before = {
        "l": frame.x,
        "m": frame.x + (frame.width - size.width) // 2,
        "r": frame.right - size.width,
    }[anchor[0]]
    above = {
        "t": frame.y,
        "m": frame.y + (frame.height - size.height) // 2,
        "b": frame.bottom - size.height,
    }[anchor[1]]
    assert before <= left <= before + slack
    assert above <= top <= above + slack
    assert before + size.width - slack <= right <= before + size.width
    assert above + size.height - slack <= bottom <= above + size.height


@pytest.mark.parametrize("anchor", ["lt", "mm", "rb"])
@pytest.mark.parametrize("primitive_type", ["text", "multiline", "icon", "qrcode"])
async def test_content_larger_than_its_frame_starts_where_the_frame_starts(
    primitive_type: str, anchor: str
) -> None:
    fields = {} if primitive_type == "qrcode" else {"anchor": anchor}
    value = element(primitive_type, **fields)
    size = measured(value, available_width=12)

    left, top, right, bottom = await ink(fitted(value, Box(60, 40, 12, 10)))

    # The space above a capital letter is part of its size.
    slack = 8
    assert 60 <= left <= 60 + slack
    assert 40 <= top <= 40 + slack
    assert right <= 60 + size.width
    assert bottom <= 40 + size.height
    assert (size.drawn[0] > 12, size.drawn[1] > 10) == (right > 72, bottom > 50)


async def test_colored_text_aligned_right_ends_at_the_same_place_on_every_line() -> (
    None
):
    value = element(
        "text",
        value="[black]Bins[/black] and\n[red]it[/red]",
        parse_colors=True,
        align="right",
        anchor="rt",
    )
    frame = Box(60, 40, 200, 100)

    image = await render(fitted(value, frame))

    height = int(measured(value).height)
    for top, bottom in pairwise([40, 40 + height // 2, 40 + height]):
        line = image.crop((0, top, WIDTH, bottom))
        assert frame.right - 3 <= ink_box(line)[2] <= frame.right


async def test_icons_in_frames_of_one_height_share_a_line() -> None:
    """A minus stays in the middle of its square, whatever its stored anchor."""
    frame = Box(60, 40, 48, 48)

    drawn = [
        await ink(fitted(element("icon", value=name, size=48), frame))
        for name in ("minus", "plus")
    ]

    middles = [(top + bottom) / 2 for _, top, _, bottom in drawn]
    assert middles[0] == middles[1]


@pytest.mark.parametrize("direction", ["right", "left", "up", "down"])
@pytest.mark.parametrize("stroke_width", [0, 5])
async def test_icons_and_their_stroke_stay_in_the_frame(
    direction: str, stroke_width: int
) -> None:
    value = element(
        "icon_sequence",
        direction=direction,
        stroke_width=stroke_width,
        stroke_fill="black",
    )
    size = measured(value)
    frame = Box(60, 40, int(size.width), int(size.height))

    assert is_inside(await ink(fitted(value, frame)), frame)


# -- shapes and codes -------------------------------------------------------


@pytest.mark.parametrize("frame", FRAMES.values(), ids=FRAMES)
async def test_a_circle_is_centered_and_touches_the_shorter_sides(frame: Box) -> None:
    left, top, right, bottom = await ink(fitted(element("circle"), frame))

    shorter_side = min(frame.width, frame.height)
    assert right - left == bottom - top
    assert shorter_side - 1 <= right - left <= shorter_side
    assert abs((left - frame.x) - (frame.right - right)) <= 1
    assert abs((top - frame.y) - (frame.bottom - bottom)) <= 1


@pytest.mark.parametrize("width", [1, 2, 5, 8, 32])
@pytest.mark.parametrize("dashed", [False, True])
@pytest.mark.parametrize(
    "way", [(80, 0), (-80, 0), (0, 70), (90, 40), (40, -90), (-70, -20), (0, 1)]
)
async def test_a_line_keeps_its_direction_and_its_frame_holds_its_width(
    way: tuple[int, int], width: int, *, dashed: bool
) -> None:
    ends = {
        "x_start": 150,
        "y_start": 150,
        "x_end": 150 + way[0],
        "y_end": 150 + way[1],
    }
    value = element("line", width=width, dashed=dashed, **ends)
    size = measured(value)
    frame = Box(60, 40, int(size.width), int(size.height))

    placed = fitted(value, frame)

    assert (
        placed["x_end"] - placed["x_start"],
        placed["y_end"] - placed["y_start"],
    ) == way
    assert await ink(placed) == edges(frame)


async def test_a_polygon_keeps_its_shape() -> None:
    value = element("polygon")
    box = primitive_box(value, (WIDTH, HEIGHT))
    frame = Box(60, 40, box.width, box.height)

    placed = fitted(value, frame)

    assert placed["points"] == [[60, 40], [100, 45], [85, 80]]
    assert await ink(placed) == edges(frame)


async def test_a_qr_code_keeps_its_modules_and_is_centered() -> None:
    value = element("qrcode", color="white", bgcolor="black", boxsize=3, border=2)
    side = (21 + 2 * 2) * 3

    placed = fitted(value, Box(60, 40, side + 40, side + 11))

    assert placed["boxsize"] == 3
    assert await ink(placed) == (80, 45, 80 + side, 45 + side)


@pytest.mark.parametrize("primitive_type", ["rectangle", "ellipse", "dlimg"])
async def test_a_shape_fills_its_frame(primitive_type: str) -> None:
    frame = FRAMES["odd"]

    assert await ink(fitted(element(primitive_type), frame)) == edges(frame)


# -- small and empty frames -------------------------------------------------


@pytest.mark.parametrize(
    "size", [(1, 1), (1, 30), (30, 1), (2, 2), (3, 3), (4, 30), (12, 60), (200, 5)]
)
@pytest.mark.parametrize(
    ("primitive_type", "fields"),
    [
        *((primitive_type, {}) for primitive_type in SCALING_TYPES),
        ("rectangle", {"width": 32, "fill": "red"}),
        ("rectangle", {"corners": "top_left,bottom_right"}),
        ("rectangle", {"corners": "top_left", "radius": 40, "fill": "red"}),
        ("ellipse", {"width": 32, "fill": "red"}),
        ("arc", {"fill": "red", "width": 32}),
        ("progress_bar", {"direction": "up", "progress": 100}),
        ("progress_bar", {"direction": "left", "width": 32}),
    ],
)
async def test_a_very_small_frame_holds_what_is_drawn(
    primitive_type: str, fields: dict[str, Any], size: tuple[int, int]
) -> None:
    frame = Box(60, 40, *size)
    placed = fitted(element(primitive_type, **fields), frame)

    drawn = await ink(placed)

    if primitive_type == "plot":
        # The renderer gives the line and labels of a plot a pixel more.
        frame = Box(59, 39, size[0] + 2, size[1] + 2)
    assert is_inside(drawn, frame)


@pytest.mark.parametrize("size", [(1, 30), (30, 1), (2, 2), (12, 60), (117, 83)])
@pytest.mark.parametrize("radius", [1, 40])
async def test_a_round_rectangle_stays_in_its_frame(
    radius: int, size: tuple[int, int]
) -> None:
    frame = Box(60, 40, *size)

    assert await ink(fitted(element("rectangle", radius=radius), frame)) == edges(frame)


CORNER_NAMES = ["top_left", "top_right", "bottom_right", "bottom_left"]
SOME_CORNERS = [
    ",".join(corners)
    for count in (1, 2, 3)
    for corners in combinations(CORNER_NAMES, count)
]


@pytest.mark.parametrize("corners", SOME_CORNERS)
@pytest.mark.parametrize("size", [(200, 60), (31, 90), (12, 60), (5, 5), (2, 9)])
async def test_some_round_corners_with_a_large_radius_are_drawn(
    corners: str, size: tuple[int, int]
) -> None:
    frame = Box(60, 40, *size)
    value = element("rectangle", corners=corners, radius=256, width=1, fill="red")

    assert is_inside(await ink(fitted(value, frame)), frame)


@pytest.mark.parametrize(
    ("corners", "size", "largest"),
    [
        ("top_left", (200, 60), 58),
        ("top_left,bottom_right", (200, 60), 58),
        ("top_left,top_right", (200, 60), 58),
        ("top_left,bottom_left", (200, 60), 28),
        ("top_left,top_right", (60, 200), 28),
        ("top_left,top_right,bottom_left", (200, 60), 28),
    ],
)
def test_the_radius_is_limited_only_where_pillow_fails(
    corners: str, size: tuple[int, int], largest: int
) -> None:
    """Pillow 12.2 fails one pixel above; 12.3 allows more at corners on their own."""

    def drawn_radius(radius: int) -> int:
        value = element("rectangle", corners=corners, radius=radius)
        placed: int = fitted(value, Box(60, 40, *size))["radius"]
        return placed

    assert drawn_radius(largest - 1) == largest - 1
    assert drawn_radius(largest) == largest
    assert drawn_radius(largest + 1) == largest


@pytest.mark.parametrize("radius", [5, 50, 100])
@pytest.mark.parametrize("size", [(200, 60), (31, 90), (2, 9)])
async def test_four_listed_corners_look_like_no_list(
    size: tuple[int, int], radius: int
) -> None:
    frame = Box(60, 40, *size)
    listed = element("rectangle", corners=",".join(CORNER_NAMES), radius=radius)

    placed = fitted(element("rectangle", radius=radius), frame)

    assert await render(fitted(listed, frame)) == await render(placed)


async def test_a_progress_bar_shows_its_percentage_where_it_has_room() -> None:
    value = element("progress_bar")

    assert fitted(value, Box(60, 40, 100, 30))["show_percentage"] is True
    assert fitted(value, Box(60, 40, 12, 60))["show_percentage"] is False
    assert fitted(value, Box(60, 40, 100, 5))["show_percentage"] is False


LABELS: dict[str, dict[str, Any]] = {
    "default": {"xlegend": {}, "ylegend": {}},
    "large": {"xlegend": {"size": 24}, "ylegend": {"size": 40}},
    "high": {"xlegend": {"height": 60, "position": "top"}},
    "right": {"ylegend": {"width": 90, "position": "right"}, "xlegend": {"height": 0}},
    "none": {},
}
AXES: dict[str, dict[str, Any]] = {
    "default": {"xaxis": {}, "yaxis": {}},
    "thick": {
        "xaxis": {"width": 16, "tick_length": 32, "tick_width": 16},
        "yaxis": {"width": 16, "tick_length": 32, "tick_width": 16},
    },
    "none": {},
}


@pytest.mark.parametrize("labels", LABELS.values(), ids=LABELS)
@pytest.mark.parametrize("axes", AXES.values(), ids=AXES)
@pytest.mark.parametrize("debug", [False, True])
async def test_a_plot_is_drawn_in_every_frame(
    labels: dict[str, Any], axes: dict[str, Any], *, debug: bool
) -> None:
    value = element("plot", **labels, **axes, debug=debug)
    sides = [1, 5, 7, 13, 14, 15, 28, 60, 200]

    # The renderer raises when labels leave no room, and then draws no picture at all.
    for size in product(sides, sides):
        await ink(fitted(value, Box(60, 40, *size)))


def test_a_plot_leaves_out_only_what_has_no_room() -> None:
    value = element("plot", **LABELS["default"], **AXES["default"], debug=True)

    def kept(width: int, height: int) -> set[str]:
        placed = fitted(value, Box(60, 40, width, height))
        optional = {"xlegend", "ylegend", "xaxis", "yaxis"} & set(placed)
        return optional | ({"debug"} if placed["debug"] else set())

    assert kept(200, 90) == {"xlegend", "ylegend", "xaxis", "yaxis", "debug"}
    assert kept(200, 18) == {"ylegend", "xaxis", "yaxis", "debug"}
    assert kept(60, 90) == {"xlegend", "ylegend", "xaxis", "yaxis"}
    assert kept(30, 90) == {"xlegend", "xaxis", "yaxis", "debug"}
    assert kept(200, 7) == {"debug"}
    assert kept(7, 90) == {"debug"}


@pytest.mark.parametrize("height", range(10, 60, 5))
def test_a_plot_reserves_one_line_for_a_time_with_a_line_break(height: int) -> None:
    # The labels are drawn on one line, see `async_prefetch_history`.
    broken = element("plot", xlegend={"format": "%d\n%m"}, ylegend={})
    one_line = element("plot", xlegend={"format": "%d %m"}, ylegend={})
    frame = Box(60, 40, 200, height)

    assert set(fitted(broken, frame)) == set(fitted(one_line, frame))


@pytest.mark.parametrize(
    ("size", "axes"),
    [((0, 20), ["width"]), ((20, 0), ["height"]), ((0, 0), ["width", "height"])],
)
@pytest.mark.parametrize("primitive_type", PRIMITIVES)
def test_a_frame_without_an_area_draws_nothing_and_warns_for_each_axis(
    primitive_type: str, size: tuple[int, int], axes: list[str]
) -> None:
    frame = Box(60, 40, *size)

    primitive = fit_primitive(ITEM, element(primitive_type), frame, TextMeasurer())

    assert primitive.element is None
    assert primitive.box == frame
    assert [warning.as_dict() for warning in primitive.warnings] == [
        {"code": "frame_empty", "itemId": "item", "itemName": "Item", "axis": axis}
        for axis in axes
    ]


# -- with the layout engine -------------------------------------------------


def laid_out(
    container: dict[str, Any], *children: dict[str, Any], size: tuple[int, int]
) -> LayoutGeometry:
    """Lay out primitives named `0`, `1` and so on in one automatic container."""
    primitives = {str(index): child for index, child in enumerate(children)}
    texts = TextMeasurer()
    tree = {
        "type": "box",
        "id": "root",
        **container,
        "children": [{"type": "item", "id": child} for child in primitives],
    }
    return resolve_layout(
        tree,
        *size,
        measure=lambda leaf, constraints: measure_primitive(
            primitives[leaf["id"]], constraints, texts
        ),
    )


def test_two_images_shrink_to_share_a_row() -> None:
    image = element("dlimg", xsize=150)

    geometry = laid_out({"display": "flex"}, image, image, size=(200, 80))

    assert [geometry.boxes[child].w for child in "01"] == [100, 100]
    assert geometry.overflows == []


@pytest.mark.parametrize("align", ["start", "center", "stretch"])
@pytest.mark.parametrize(
    "container",
    [
        {"display": "flex", "direction": "column"},
        {"display": "flex"},
        {"display": "masonry", "columns": 1},
    ],
    ids=["column", "row", "masonry"],
)
def test_a_large_circle_shrinks_to_its_container(
    container: dict[str, Any], align: str
) -> None:
    if container["display"] == "flex":
        container = {**container, "align": align}

    geometry = laid_out(container, element("circle", radius=80), size=(100, 120))

    placed = geometry.boxes["0"]
    assert min(placed.w, placed.h) == 100
    assert geometry.overflows == []


def test_an_image_scales_in_a_narrow_column() -> None:
    image = element("dlimg", xsize=150, ysize=90)

    geometry = laid_out({"display": "masonry", "columns": 2}, image, size=(100, 200))

    assert (geometry.boxes["0"].w, geometry.boxes["0"].h) == (50, 30)


def test_an_icon_that_is_too_large_is_reported() -> None:
    geometry = laid_out(
        {"display": "grid", "columns": 2}, element("icon", size=48), size=(60, 80)
    )

    found = [(o.node_id, o.axis, o.available, o.required) for o in geometry.overflows]
    assert ("0", "width", 30, 48) in found


@pytest.mark.parametrize(
    "container",
    [
        {"display": "flex", "wrap": True, "gap": 5, "padding": 3},
        {"display": "grid", "columns": 3, "gap": 5, "padding": 3},
        {"display": "masonry", "columns": 3, "gap": 5, "padding": 3},
    ],
    ids=lambda container: container["display"],
)
async def test_every_type_that_has_a_size_is_drawn_inside_the_frame_of_the_engine(
    container: dict[str, Any],
) -> None:
    values = [
        element(primitive_type)
        for primitive_type in PRIMITIVES
        if primitive_type not in TYPES_WITHOUT_A_SIZE
    ]

    geometry = laid_out(container, *values, size=(WIDTH, HEIGHT))

    assert [
        overflow for overflow in geometry.overflows if overflow.node_id != "root"
    ] == []
    for index, value in enumerate(values):
        placed = geometry.boxes[str(index)]
        frame = Box(placed.x, placed.y, placed.w, placed.h)
        assert is_inside(await ink(fitted(value, frame)), frame)
