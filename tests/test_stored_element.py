"""What an Inklet draws is stored so that it looks the same, or it is refused."""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.opendisplay_studio import stored_look
from custom_components.opendisplay_studio.fonts import STUDIO_FOLDER
from custom_components.opendisplay_studio.measure import use_font_directories
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.renderer_defaults import RENDERER_DEFAULTS
from custom_components.opendisplay_studio.stored_element import (
    NotStorableError,
    StoredElements,
)
from custom_components.opendisplay_studio.stored_look import LookFinder

type Element = dict[str, Any]

SIZE = (400, 200)
BOX = {"x_start": 30, "y_start": 20, "x_end": 90, "y_end": 60}
CIRCLE = {"x": 100, "y": 90, "radius": 50}
ARC = {"type": "arc", **CIRCLE, "start_angle": 100, "end_angle": 300}
PATTERN = {
    "type": "rectangle_pattern",
    "x_start": 5,
    "y_start": 5,
    "x_size": 2,
    "y_size": 3,
    "x_offset": 1,
    "y_offset": 2,
    "x_repeat": 3,
    "y_repeat": 3,
}
TEXT = {"type": "text", "x": 200, "y": 90, "value": "Bring gy", "size": 30}
WRAPPED = {**TEXT, "value": "Bring the bins out today", "max_width": 150}
ICON = {"type": "icon", "x": 60, "y": 60, "value": "home", "size": 40}
# Only what the renderer needs, so that everything else is its own default.
LEAST: list[Element] = [
    ARC,
    {**ARC, "fill": "red"},
    {"type": "circle", **CIRCLE},
    {"type": "circle", **CIRCLE, "fill": "red"},
    {"type": "ellipse", **BOX},
    {"type": "ellipse", **BOX, "fill": "red"},
    {"type": "line", **BOX},
    {"type": "line", "x_start": 5, "x_end": 90, "y_start": 20},
    {"type": "line", **BOX, "dashed": True},
    {"type": "polygon", "points": [[5, 5], [90, 20], [40, 80]]},
    {"type": "polygon", "points": [[5, 5], [90, 20], [40, 80]], "fill": "red"},
    {"type": "progress_bar", **BOX, "progress": 40},
    {"type": "progress_bar", **BOX, "progress": 40, "show_percentage": True},
    {"type": "qrcode", "x": 9, "y": 9, "data": "Studio"},
    {"type": "rectangle", **BOX},
    {"type": "rectangle", **BOX, "fill": "red"},
    {"type": "rectangle", **BOX, "radius": 12},
    {"type": "rectangle", **BOX, "corners": "all"},
    {"type": "rectangle", **BOX, "corners": "top_left,bottom_right"},
    {"type": "rectangle", **BOX, "corners": "", "radius": 12},
    PATTERN,
    {**PATTERN, "x_size": 30, "y_size": 30, "corners": "all"},
    {"type": "text", "x": 200, "y": 90, "value": "Bring gy"},
    {"type": "text", "x": 200, "y": 90, "value": "Bring\ngy"},
    WRAPPED,
    {**WRAPPED, "truncate": True},
    {**TEXT, "stroke_width": 2},
    {"type": "multiline", **CIRCLE, "value": "a|gy", "delimiter": "|", "offset_y": 30},
    ICON,
    {"type": "icon_sequence", **CIRCLE, "icons": ["home", "water"], "size": 40},
    {"type": "debug_grid"},
]


def label(element: Element) -> str:
    extra = element.keys() - {"type", "x", "y", "radius", *BOX}
    return "-".join([element["type"], *sorted(extra)])


class Storing:
    """Store single elements, and draw what is stored as Studio does."""

    def __init__(self, accent: str = "red") -> None:
        use_font_directories([str(STUDIO_FOLDER)])
        self.finder = LookFinder(SIZE, accent)
        self._storing = StoredElements(self.finder, SIZE, accent)

    def written_out(self, *elements: Element) -> list[Element]:
        return self._storing.written_out(list(elements))

    def stored(self, *elements: Element) -> list[Element]:
        written = self.written_out(*elements)
        primitives = [self._storing.primitive(element) for element in written]
        return [primitive for primitive in primitives if primitive is not None]

    def same(self, *elements: Element) -> list[Element]:
        """Return the stored elements after a check that all pixels are the same."""
        stored = self.stored(*elements)
        drawn = [
            self.finder.prepared(DEFAULT_PRIMITIVES.element(primitive))
            for primitive in stored
        ]
        before = self.finder.pictures(list(elements))
        # A plain result, because pytest would explain bytes for minutes.
        is_empty = before == self.finder.pictures([])
        is_same = before == self.finder.pictures(drawn)
        assert (is_empty, is_same) == (False, True)
        return stored

    def refused(self, element: Element) -> Element:
        with pytest.raises(NotStorableError) as refusal:
            self.stored(element)
        return refusal.value.details


@pytest.fixture
def storing() -> Storing:
    return Storing()


@pytest.mark.parametrize("element", LEAST, ids=label)
def test_a_field_that_is_left_out_is_what_the_renderer_uses(
    storing: Storing, element: Element
) -> None:
    [written] = storing.written_out(element)

    assert RENDERER_DEFAULTS[element["type"]].keys() <= written.keys() | {"radius"}
    assert storing.finder.pictures([written]) == storing.finder.pictures([element])
    [primitive] = storing.same(element)
    assert primitive["type"] == element["type"]


def test_every_type_has_the_defaults_of_the_renderer() -> None:
    assert RENDERER_DEFAULTS.keys() == DEFAULT_PRIMITIVES.types
    for kind, defaults in RENDERER_DEFAULTS.items():
        assert defaults.keys() <= DEFAULT_PRIMITIVES.field_keys(kind)


@pytest.mark.parametrize("across", "lmr")
@pytest.mark.parametrize("down", "asd")
def test_a_text_on_its_baseline_gets_a_place_that_can_be_stored(
    storing: Storing, across: str, down: str
) -> None:
    anchor = across + down

    [primitive] = storing.same({**TEXT, "anchor": anchor})

    assert primitive["anchor"] in {f"{across}t", f"{across}m"}


@pytest.mark.parametrize("anchor", ["la", "ma", "rs", "lt", "mm", "rb"])
def test_an_exact_text_keeps_its_lines(storing: Storing, anchor: str) -> None:
    element = {**WRAPPED, "anchor": anchor, "exact_layout": True, "align": "center"}

    storing.same(element)


@pytest.mark.parametrize(
    "fields",
    [
        {"value": "Bring gy  "},
        {"parse_colors": True, "value": "[red]Bring[/red] gy"},
        {"parse_colors": True, "value": "[red]Bring[/red] gy", "anchor": "mm"},
        {"size": "30"},
        {"size": 30.7},
        {"x": 200.9},
        {"valign_self": "center"},
        {"color": "R"},
    ],
)
def test_a_text_is_stored_as_the_renderer_reads_it(
    storing: Storing, fields: Element
) -> None:
    storing.same({**TEXT, "anchor": "la", **fields})


def test_an_icon_stores_its_color_as_its_fill(storing: Storing) -> None:
    [primitive] = storing.same({**ICON, "color": "red", "fill": "black"})

    assert primitive["fill"] == "red"
    assert "color" not in primitive


@pytest.mark.parametrize(("accent", "drawn"), [("red", "red"), ("yellow", "yellow")])
def test_the_accent_is_stored_as_the_color_that_is_drawn(
    accent: str, drawn: str
) -> None:
    [primitive] = Storing(accent).same({**ICON, "color": "accent"})

    assert primitive["fill"] == drawn


@pytest.mark.parametrize("kind", ["rectangle", "progress_bar"])
@pytest.mark.parametrize("end", [{"x_end": 30}, {"y_end": 20}])
def test_a_box_of_one_pixel_becomes_a_line(
    storing: Storing, kind: str, end: Element
) -> None:
    """A box of one pixel in height has two more pixels below its ends."""
    element = {"type": kind, **BOX, **end, "outline": "red", "progress": 100}
    if kind == "rectangle":
        del element["progress"]

    [primitive] = storing.same(element)

    assert primitive["type"] == ("line" if "x_end" in end else "polygon")


def test_a_bar_without_an_outline_becomes_a_line(storing: Storing) -> None:
    bar = {"type": "rectangle", **BOX, "y_end": 20, "width": 0, "fill": "red"}

    [primitive] = storing.same(bar)

    assert (primitive["type"], primitive["fill"]) == ("line", "red")


@pytest.mark.parametrize(
    "element",
    [
        {"type": "line", "x_start": 9, "x_end": 9, "y_start": 7, "y_end": 7},
        {"type": "line", "x_start": 9, "x_end": 9, "y_start": 7, "width": 3},
        {
            "type": "rectangle",
            "width": 0,
            "x_start": 9,
            "x_end": 9,
            "y_start": 7,
            "y_end": 7,
        },
    ],
)
def test_a_single_pixel_stays(storing: Storing, element: Element) -> None:
    [primitive] = storing.same({**element, "fill": "red"})

    assert primitive["points"] == [[9, 7]] * 3


def test_a_box_of_a_single_pixel_stays(storing: Storing) -> None:
    storing.same({"type": "rectangle", **BOX, "x_end": 30, "y_end": 20})


@pytest.mark.parametrize("kind", ["rectangle", "circle", "polygon", "arc"])
def test_a_shape_without_an_outline_has_none_when_it_is_stored(
    storing: Storing, kind: str
) -> None:
    [element] = [
        element
        for element in LEAST
        if element["type"] == kind and element.keys() & {"fill"}
    ]

    storing.same({**element, "outline": None})
    storing.same({**element, "outline": None, "fill": None})


@pytest.mark.parametrize("repeats", [(65, 3), (3, 65), (130, 20), (64, 64)])
def test_a_large_pattern_becomes_several(
    storing: Storing, repeats: tuple[int, int]
) -> None:
    sizes = {"x_size": 2, "y_size": 1, "x_offset": 1, "y_offset": 1}
    pattern = {**PATTERN, **sizes, "x_repeat": repeats[0], "y_repeat": repeats[1]}

    stored = storing.same(pattern)

    assert len(stored) == -(-repeats[0] // 64) * -(-repeats[1] // 64)


@pytest.mark.parametrize("width", [33, 40, 64, 90])
@pytest.mark.parametrize("radius", [20, 45, 90])
@pytest.mark.parametrize("angles", [(150, 390), (12.5, 47.3)])
def test_a_wide_arc_becomes_several(
    storing: Storing, width: int, radius: int, angles: tuple[float, float]
) -> None:
    arc = {**ARC, "radius": radius, "width": width, "outline": "red"}

    storing.same({**arc, "start_angle": angles[0], "end_angle": angles[1]})


@pytest.mark.parametrize("width", [33, 44, 45, 100])
@pytest.mark.parametrize("dashed", [False, True])
@pytest.mark.parametrize(
    "ends", [(80, 20, 80, 90), (80, 90, 80, 20), (20, 80, 90, 80), (90, 80, 20, 80)]
)
def test_a_wide_line_becomes_several(
    storing: Storing, width: int, ends: tuple[int, ...], *, dashed: bool
) -> None:
    places = dict(zip(("x_start", "y_start", "x_end", "y_end"), ends, strict=True))

    storing.same({"type": "line", **places, "width": width, "dashed": dashed})


def test_an_arc_keeps_the_decimals_of_its_angles(storing: Storing) -> None:
    angles = {"start_angle": 12.4, "end_angle": 200.6}

    [primitive] = storing.same({**ARC, **angles})

    assert angles.items() <= primitive.items()


@pytest.mark.parametrize("direction", ["right", "left", "up", "down"])
@pytest.mark.parametrize("progress", [0, 33.3, "40", 100, 120])
@pytest.mark.parametrize(
    "colors",
    [
        {"background": None},
        {"background": None, "width": 3},
        {"background": None, "outline": None},
        # The renderer frames a part without a color in white.
        {"background": "red", "fill": None},
    ],
)
def test_a_bar_that_shows_what_is_behind_it_becomes_boxes(
    storing: Storing, direction: str, progress: float, colors: Element
) -> None:
    bar = {"type": "progress_bar", **BOX, "progress": progress, "direction": direction}

    storing.same({"type": "circle", **CIRCLE, "fill": "yellow"}, {**bar, **colors})


def test_a_bar_without_a_background_cannot_have_a_percentage(storing: Storing) -> None:
    bar = {"type": "progress_bar", **BOX, "progress": 60, "background": None}

    refused = storing.refused({**bar, "show_percentage": True})

    assert (refused["element"], refused["field"]) == ("progress_bar", "background")


@pytest.mark.parametrize(
    "element",
    [
        {**TEXT, "value": "  "},
        {**TEXT, "visible": False},
        {**TEXT, "visible": "off"},
        {"type": "rectangle", **BOX, "width": 0, "x_end": 30},
        {**PATTERN, "x_repeat": 0},
    ],
)
def test_what_draws_nothing_is_left_out(storing: Storing, element: Element) -> None:
    assert storing.stored(element) == []


def test_a_field_with_a_fraction_and_no_effect_does_not_matter(
    storing: Storing,
) -> None:
    triangle = {"type": "polygon", "points": [[5, 5], [90, 20], [40, 80]]}

    storing.same({**triangle, "width": 1.5})


def test_an_element_that_cannot_be_drawn_alone_is_not_left_out(
    storing: Storing, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fail(*_args: object, **_fields: object) -> None:
        raise ValueError("no luck")

    monkeypatch.setattr(stored_look, "generate_image", fail)

    assert storing.refused({"type": "ellipse", **BOX}) == {
        "reason": "cannot_be_drawn",
        "element": "ellipse",
    }


@pytest.mark.parametrize(
    ("element", "field", "value", "limits"),
    [
        ({**TEXT, "size": 300}, "size", 300, (6, 256)),
        ({**ICON, "size": 7}, "size", 7, (8, 256)),
        ({"type": "line", **BOX, "width": 40}, "width", 40, (1, 32)),
        ({**TEXT, "x": 900}, "x", 900, (-400, 800)),
        ({"type": "circle", **CIRCLE, "radius": 500}, "radius", 500, (1, 400)),
    ],
)
def test_a_number_that_is_not_allowed_is_told_with_its_limits(
    storing: Storing, element: Element, field: str, value: int, limits: tuple[int, int]
) -> None:
    assert storing.refused(element) == {
        "reason": "out_of_range",
        "element": element["type"],
        "field": field,
        "value": value,
        "minimum": limits[0],
        "maximum": limits[1],
    }


@pytest.mark.parametrize(
    ("element", "details"),
    [
        ({"type": "diagram", "x": 1, "height": 9}, {"reason": "unknown_type"}),
        # It would go on with the history, and the group has fixed values.
        ({"type": "plot", "data": []}, {"reason": "live_data"}),
        ({"type": "rectangle", **BOX, "pattern": "hatch"}, {"field": "pattern"}),
        ({**TEXT, "rotation": 45, "mirror": "h"}, {"field": "mirror"}),
        ({**TEXT, "rotation": 22.5}, {"reason": "invalid_field"}),
        ({**TEXT, "color": "#123456"}, {"reason": "invalid_field", "field": "color"}),
        ({**TEXT, "value": "a" * 4097}, {"reason": "invalid_field", "field": "value"}),
        # The renderer would put it below the element before it.
        ({"type": "text", "x": 5, "value": "Below"}, {"field": "y"}),
    ],
)
def test_what_a_primitive_cannot_do_is_refused_by_name(
    storing: Storing, element: Element, details: Element
) -> None:
    refused = storing.refused(element)

    assert details.items() <= refused.items()
    assert refused["element"] == element["type"]
