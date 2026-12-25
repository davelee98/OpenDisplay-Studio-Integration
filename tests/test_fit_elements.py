"""Finished elements get smaller for a display whose frame hides some pixels."""

from __future__ import annotations

from io import BytesIO
from itertools import pairwise
from typing import TYPE_CHECKING, Any

import pytest
import qrcode  # type: ignore[import-untyped]
from odl_renderer import generate_image  # type: ignore[import-untyped]
from PIL import Image

from custom_components.opendisplay_studio import delivery
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.fit_elements import TEXT_TYPES, fitted
from custom_components.opendisplay_studio.margins import Fit, Margins, fit_between
from custom_components.opendisplay_studio.measure import (
    qr_side,
    text_extent,
    use_font_directories,
)
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    draw,
    load_states,
    picture_of,
    widget_folder,
)

from .field_dashboards import field_dashboards
from .legacy_dashboards import history
from .test_v2_pipeline import kitchen_temperature

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

SCALES = (0.985, 0.9, 0.5)
LANDSCAPE = (800, 480)
READ_HISTORY = "custom_components.opendisplay_studio.history.async_fetch_records"

type Element = dict[str, Any]


def fit_of(scale: float, size: tuple[int, int] = LANDSCAPE) -> Fit:
    """Return a fit for about this scale. The hidden edges are not equal."""
    width, height = (side - round(side * scale) for side in size)
    fit = fit_between(size, Margins(height, width // 3, 0, width - width // 3))
    assert fit is not None
    return fit


HALF = fit_of(0.5)


def one(element: Element, fit: Fit = HALF) -> Element:
    [scaled] = fitted([element], fit)
    return scaled


def colors_of(image: Image.Image) -> set[Any]:
    return {color for _, color in image.convert("RGB").getcolors(1 << 24) or ()}


def mixed(colors: set[Any]) -> set[Any]:
    """Return the colors that are none of a display with six."""
    return {color for color in colors if not {0, 255}.issuperset(color)}


def without_turned(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Leave out turned elements: turning mixes colors at any size."""
    turns = ("rotation", "rotate")
    return [
        item for item in items if not any(item["primitive"].get(turn) for turn in turns)
    ]


def text(value: str = "Kitchen", **fields: Any) -> Element:
    return {"type": "text", "value": value, "x": 100, "y": 100, "size": 24, **fields}


def rectangle(left: int, right: int) -> Element:
    corners = {"x_start": left, "y_start": 0, "x_end": right, "y_end": 40}
    return {"type": "rectangle", **corners, "fill": "black", "width": 1}


def assert_text_still_fits(before: list[Element], after: list[Element]) -> None:
    for old, new in zip(before, after, strict=True):
        if old["type"] not in TEXT_TYPES:
            continue
        was, now = text_extent(old, old.get("size", 20)), text_extent(new, new["size"])
        assert now.lines <= was.lines, old["value"]
        assert now.characters >= was.characters, old["value"]


class TestEveryElement:
    @pytest.mark.parametrize("scale", SCALES)
    @pytest.mark.parametrize("name", list(field_dashboards()))
    async def test_every_field_of_every_primitive_draws(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
        *,
        name: str,
        scale: float,
    ) -> None:
        kitchen_temperature(hass)
        use_font_directories(studio.fonts.directories)

        async def recorded(*_: Any) -> Any:
            return history()

        monkeypatch.setattr(READ_HISTORY, recorded)
        dashboard = validate_dashboard(field_dashboards()[name], studio.widgets)
        plain = {**dashboard, "items": without_turned(dashboard["items"])}
        display = dashboard["display"]
        fit = fit_of(scale, (display["width"], display["height"]))
        colors: list[set[Any]] = []

        for drawn, chosen in ((plain, None), (plain, fit), (dashboard, fit)):
            monkeypatch.setattr(delivery, "fit_on", lambda *_, fit=chosen: fit)
            rendered = await delivery.async_render_dashboard(
                hass, drawn, for_device=True
            )
            assert rendered.compiled.warnings == []
            with Image.open(BytesIO(rendered.picture.png)) as image:
                colors.append(colors_of(image))

        # A picture made smaller would have mixed colors, such as gray.
        if not mixed(colors[0]):
            assert not mixed(colors[1])
        elements = rendered.compiled.elements
        assert_text_still_fits(elements, fitted(elements, fit))

    @pytest.mark.parametrize("widget_type", sorted(DEFAULT_REGISTRY.widget_types))
    async def test_every_state_of_every_built_in_draws(self, widget_type: str) -> None:
        size = catalog_sizes(DEFAULT_REGISTRY, widget_type)["default"]
        renderer = DEFAULT_REGISTRY.renderer(widget_type)
        states = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_type))
        for state in states.values():
            context = context_for(DEFAULT_REGISTRY, widget_type, state, size, "bw")
            before, elements = await draw(context, renderer)
            for scale in SCALES:
                smaller = fitted(elements, fit_of(scale, size))
                assert_text_still_fits(elements, smaller)
            picture = await picture_of(context, smaller, size)
            assert colors_of(picture) <= colors_of(before)


class TestPlaces:
    @pytest.mark.parametrize("scale", SCALES)
    def test_what_touches_still_does(self, scale: float) -> None:
        """A calendar of seven columns has neither gaps nor overlaps."""
        edges = [round(800 / 7 * column) for column in range(8)]
        columns = [rectangle(left, right) for left, right in pairwise(edges)]

        smaller = fitted(columns, fit_of(scale))

        for left, right in pairwise(smaller):
            assert left["x_end"] == right["x_start"]
        assert smaller[0]["x_start"] == fit_of(scale).window.x
        assert smaller[-1]["x_end"] == fit_of(scale).window.right

    def test_corners_and_the_center_of_a_turn_move_along(self) -> None:
        shape = {
            "type": "polygon",
            "points": [[0, 0], [100, 0], [100, 60]],
            "rotation": 30,
            "pivot": [50, 30],
        }

        smaller = one(shape)

        left, top = HALF.window.x, HALF.window.y
        assert smaller["points"] == [
            [left, top],
            [left + 50, top],
            [left + 50, top + 30],
        ]
        assert smaller["pivot"] == [left + 25, top + 15]
        assert smaller["rotation"] == 30

    def test_a_photo_meets_what_is_beside_it(self) -> None:
        fit = fit_of(0.9)
        photo = {"type": "dlimg", "url": "x", "x": 3, "y": 7, "xsize": 101, "ysize": 55}

        smaller = one(photo, fit)

        assert smaller["x"] + smaller["xsize"] == fit.across(104)
        assert smaller["y"] + smaller["ysize"] == fit.down(62)

    def test_every_element_stays_at_its_number(self) -> None:
        """The renderer names the element that it cannot draw by its number."""
        elements = [text("a"), {"type": "no-such-type", "x": 10}, rectangle(0, 9)]

        smaller = fitted(elements, HALF)

        types = [element["type"] for element in smaller]
        assert types == ["text", "no-such-type", "rectangle"]
        assert elements == [
            text("a"),
            {"type": "no-such-type", "x": 10},
            rectangle(0, 9),
        ]

    @pytest.mark.parametrize(
        "broken",
        [
            {"type": "text", "x": 1, "y": 1},
            text(size="large"),
            text(x="left"),
            text(size=float("inf")),
            text(font="gone.ttf"),
            {"type": "polygon", "points": 3},
            {"type": "plot", "data": "none"},
            {"type": "circle", "x": 1, "y": 1},
        ],
    )
    def test_one_that_cannot_be_scaled_is_left_to_the_renderer(
        self, broken: Element
    ) -> None:
        assert fitted([broken, text()], HALF)[0] == broken


class TestSizes:
    def test_no_size_becomes_nothing(self) -> None:
        thin = {**rectangle(0, 100), "radius": 1, "width": 1}
        smaller = one(thin, fit_of(0.5))
        assert (smaller["width"], smaller["radius"]) == (1, 1)
        assert one({**thin, "width": 0})["width"] == 0

    def test_what_an_inklet_left_out_is_what_the_renderer_uses(self) -> None:
        assert one({"type": "text", "value": "Hi", "x": 0, "y": 0})["size"] <= 10
        line = {"type": "line", "x_start": 0, "y_start": 0, "x_end": 90, "y_end": 9}
        dashed = one({**line, "dashed": True})
        assert (dashed["dash_length"], dashed["space_length"]) == (2, 2)

    def test_the_parts_of_a_plot(self) -> None:
        plot = {
            "type": "plot",
            "data": [{"entity": "sensor.a", "width": 4}],
            "ylegend": {"size": 20},
            "yaxis": {"tick_length": 8},
            "xlegend": None,
        }

        smaller = one(plot)

        assert smaller["data"] == [{"entity": "sensor.a", "width": 2, "point_size": 2}]
        assert smaller["ylegend"] == {"size": 10, "width": -1}
        assert smaller["yaxis"] == {"width": 1, "tick_length": 4, "tick_width": 1}
        assert smaller["xlegend"] is None
        assert "xaxis" not in smaller

    def test_a_row_of_icons_never_grows_out_of_its_place(self) -> None:
        names = ["home"] * 20
        row = {"type": "icon_sequence", "icons": names, "x": 0, "y": 0, "size": 17}
        for scale in SCALES:
            smaller = one({**row, "spacing": 4}, fit_of(scale))
            step = smaller["size"] + smaller["spacing"]
            assert step <= 21 * fit_of(scale).scale

    async def test_a_low_progress_bar_loses_only_its_percentage(self) -> None:
        bar = {
            "type": "progress_bar",
            "x_start": 10,
            "y_start": 10,
            "x_end": 200,
            "y_end": 18,
            "progress": 50,
            "show_percentage": True,
        }
        smaller = one(bar)
        assert smaller["show_percentage"] is False
        assert await generate_image(*LANDSCAPE, [smaller])
        assert one({**bar, "y_end": 40})["show_percentage"] is True


class TestTexts:
    def test_all_rows_of_a_list_keep_one_size(self) -> None:
        rows = [text(value, y=30 * row) for row, value in enumerate(("Will", "WWWWWW"))]
        for scale in SCALES:
            assert len({row["size"] for row in fitted(rows, fit_of(scale))}) == 1

    @pytest.mark.parametrize("scale", SCALES)
    @pytest.mark.parametrize("size", [9, 13, 18, 25, 32])
    def test_a_broken_text_needs_no_more_lines(self, scale: float, size: int) -> None:
        words = "Every word of this sentence has to stay on the line that it is on now"
        broken = [
            text(words, size=size, max_width=width, truncate=truncate)
            for width in range(90, 700, 37)
            for truncate in (False, True)
        ]

        assert_text_still_fits(broken, fitted(broken, fit_of(scale)))

    @pytest.mark.parametrize("scale", SCALES)
    def test_a_text_without_a_width_does_not_reach_its_neighbor(
        self, scale: float
    ) -> None:
        fit = fit_of(scale)
        for size in range(8, 60):
            long = text("Temperature in the kitchen", size=size)
            smaller = one(long, fit)
            width = text_extent(smaller, smaller["size"]).width
            assert width <= text_extent(long, size).width * fit.scale + 2


class TestCodes:
    @pytest.mark.parametrize("scale", SCALES)
    @pytest.mark.parametrize("place", [0, 0.4, 1])
    async def test_it_can_be_read(self, scale: float, place: float) -> None:
        """Every module has its color, also in a corner of the display."""
        data = "https://www.home-assistant.io"
        side = qr_side(data, 4, 2)
        x, y = (round(place * (length - side)) for length in LANDSCAPE)
        code = {"type": "qrcode", "data": data, "x": x, "y": y, "boxsize": 4}
        fit = fit_of(scale)

        smaller = one({**code, "border": 2}, fit)

        picture = (await generate_image(*LANDSCAPE, [smaller])).convert("L")
        expected = qrcode.QRCode(
            error_correction=qrcode.constants.ERROR_CORRECT_H, border=2
        )
        expected.add_data(data)
        matrix = expected.get_matrix()
        module = smaller["boxsize"]
        side = len(matrix) * module
        assert smaller["x"] >= fit.window.x
        assert smaller["y"] >= fit.window.y
        assert smaller["x"] + side <= fit.window.right
        assert smaller["y"] + side <= fit.window.bottom
        for row, modules in enumerate(matrix):
            for column, is_dark in enumerate(modules):
                spot = (smaller["x"] + column * module, smaller["y"] + row * module)
                assert picture.getpixel(spot) == (0 if is_dark else 255)


def test_every_number_in_pixels_says_so_in_its_definition() -> None:
    """Only then it gets smaller. The others are counts, and values of a scale."""
    without_unit = {
        (primitive_type, field["key"])
        for primitive_type in DEFAULT_PRIMITIVES.types
        for field in DEFAULT_PRIMITIVES.definition(primitive_type)["fields"]
        if field["shape"] == "number" and "unit" not in field
    }
    assert without_unit == {
        ("rectangle_pattern", "x_repeat"),
        ("rectangle_pattern", "y_repeat"),
        ("plot", "low"),
        ("plot", "high"),
    }
