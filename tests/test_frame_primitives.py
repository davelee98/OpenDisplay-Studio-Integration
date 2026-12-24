"""Primitives placed by an automatic layout are drawn inside the frame they get."""

from __future__ import annotations

from datetime import datetime, timedelta
from itertools import pairwise, product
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

    assert (left, top) >= (60, 40)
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


async def test_a_progress_bar_shows_its_percentage_where_it_has_room() -> None:
    value = element("progress_bar")

    assert fitted(value, Box(60, 40, 100, 30))["show_percentage"] is True
    assert fitted(value, Box(60, 40, 12, 60))["show_percentage"] is False
    assert fitted(value, Box(60, 40, 100, 5))["show_percentage"] is False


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
    assert [warning.split()[2] for warning in primitive.warnings] == axes
    assert all(warning.startswith("Item: ") for warning in primitive.warnings)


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
