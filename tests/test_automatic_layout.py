"""Automatic containers place what is in them, and the picture shows it there."""

from __future__ import annotations

import asyncio
import threading
from base64 import b64encode
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from typing import TYPE_CHECKING, Any, ClassVar

import pytest
import yaml  # type: ignore[import-untyped]
from PIL import Image, ImageChops

from custom_components.opendisplay_studio import compiler
from custom_components.opendisplay_studio.compiler import (
    CompiledDashboard,
    DashboardCompileError,
    async_compile_dashboard,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.palette import accent_color_for_palette
from custom_components.opendisplay_studio.rendering import OdlRenderService
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)

from .test_frame_primitives import PRIMITIVES
from .test_images import png
from .test_items import HEIGHT, WIDTH, container, dashboard, text
from .test_media_rotation import media_picture
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

type Item = dict[str, Any]
type Frame = tuple[int, int, int, int]

FLEX = {"display": "flex", "align": "start"}
COLUMN = {**FLEX, "direction": "column"}
GRID = {"display": "grid", "columns": 2}
MASONRY = {"display": "masonry", "columns": 2}
MODES = {"flex": FLEX, "grid": GRID, "masonry": MASONRY}
WHITE = {"fill": "white", "outline": "black", "width": 1, "radius": 0}
BLACK_INKLET = """
from opendisplay_studio.sdk import rectangle


def render(context):
    if context.options.get("fails"):
        raise RuntimeError("broken")
    return [rectangle(context.box, fill="black")]


RENDERER = render
"""

pytestmark = pytest.mark.usefixtures("studio")


def automatic(item_id: str, rules: Item, children: list[Item], **fields: Any) -> Item:
    """An automatic container, by default at (100, 50) with 200 x 120 pixels."""
    return container(item_id, children, layoutRules=rules, **fields)


def primitive(item_id: str, primitive_type: str, **fields: Any) -> Item:
    values = {"type": primitive_type, **PRIMITIVES[primitive_type]}
    return {"id": item_id, "kind": "primitive", "primitive": values, **fields}


def block(item_id: str, width: float | str, height: float | str, **fields: Any) -> Item:
    """A black rectangle. Where it is stored must never matter."""
    rules = {"w": width, "h": height, **fields.pop("layoutRules", {})}
    item = primitive(item_id, "rectangle", layoutRules=rules, **fields)
    item["primitive"]["fill"] = "black"
    return item


def inklet(item_id: str, widget_type: str = "black", **fields: Any) -> Item:
    frame = {"x": 700, "y": 400, "width": 7, "height": 7}
    return {**widget_item(widget_type, frame=frame, item_id=item_id), **fields}


@pytest.fixture
def black_inklet(studio: OpenDisplayStudioData, tmp_path: Path) -> None:
    """Install an Inklet of 200 x 100 pixels that fills its frame with black."""
    manifest = HELLO_MANIFEST.format(widget_id="black") + (
        "options:\n  - section: test\n    fields:\n      - key: fails\n"
        "        label: Fails\n        default: false\n"
        "        selector: { boolean: {} }\n"
    )
    package(tmp_path, "black", manifest, BLACK_INKLET)
    studio.widgets = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert studio.widgets.errors == []


class Studio:
    """Compile and draw items as the editor and a display get them."""

    def __init__(self, hass: HomeAssistant, data: OpenDisplayStudioData) -> None:
        self._hass = hass
        self._data = data

    def checked(self, items: list[Item], **display: Any) -> dict[str, Any]:
        value = dashboard(items)
        value["display"] |= display
        return validate_dashboard(value, self._data.widgets)

    async def compiled(self, items: list[Item], **options: Any) -> CompiledDashboard:
        return await async_compile_dashboard(
            self._hass, self.checked(items), self._data.widgets, **options
        )

    async def frames(self, items: list[Item]) -> dict[str, Frame]:
        return frames(await self.compiled(items))

    async def picture(self, items: list[Item], **display: Any) -> Image.Image:
        rendered = await async_render_dashboard(
            self._hass, self.checked(items, **display), for_device=True
        )
        return opened(rendered.picture.png)

    async def drawn_code(self, compiled: CompiledDashboard) -> Image.Image:
        """Draw the text of the Code view as the ODL service would."""
        result = await self._data.renderer.async_render(
            width=WIDTH,
            height=HEIGHT,
            elements=yaml.safe_load(compiled.yaml),
            background="white",
            accent_color=accent_color_for_palette("bw"),
        )
        return opened(result.png)


@pytest.fixture
def draw(hass: HomeAssistant, studio: OpenDisplayStudioData) -> Studio:
    return Studio(hass, studio)


def opened(content: bytes) -> Image.Image:
    return Image.open(BytesIO(content)).convert("RGB")


def frames(compiled: CompiledDashboard) -> dict[str, Frame]:
    return {
        item_id: (box["x"], box["y"], box["width"], box["height"])
        for item_id, box in compiled.item_bounds.items()
    }


def ink(image: Image.Image) -> tuple[int, int, int, int] | None:
    white = Image.new("RGB", image.size, "white")
    return ImageChops.difference(image, white).getbbox()


def same(first: Image.Image, second: Image.Image) -> bool:
    return ImageChops.difference(first, second).getbbox() is None


def warnings(compiled: CompiledDashboard) -> list[tuple[Any, ...]]:
    """The code, name of the item, axis and number of missing pixels of each warning."""
    return [
        (value["code"], value["itemName"], value.get("axis"), value.get("excess"))
        for value in (warning.as_dict() for warning in compiled.warnings)
    ]


def absolute(item_id: str, frame: Frame) -> Item:
    """A black rectangle of an absolute layout."""
    x, y, width, height = frame
    corners = {"x_start": x, "y_start": y, "x_end": x + width - 1}
    look = {"type": "rectangle", "fill": "black", "y_end": y + height - 1}
    return {"id": item_id, "kind": "primitive", "primitive": {**corners, **look}}


class TestFrames:
    """The nested container has a padding, and two columns share its odd width."""

    EXPECTED: ClassVar[dict[str, dict[str, Frame]]] = {
        "flex": {
            "outer": (140, 80, 201, 151),
            "a": (150, 85, 40, 20),
            "inner": (195, 85, 80, 48),
            "b": (198, 88, 31, 10),
            "c": (231, 88, 22, 42),
        },
        "grid": {
            "outer": (140, 80, 201, 151),
            "a": (150, 85, 40, 20),
            "inner": (243, 85, 88, 141),
            "b": (246, 88, 31, 10),
            "c": (288, 88, 22, 42),
        },
        "masonry": {
            "outer": (140, 80, 201, 151),
            "a": (150, 85, 40, 20),
            "inner": (243, 85, 88, 48),
            "b": (246, 88, 31, 10),
            "c": (288, 88, 22, 42),
        },
    }

    def tree(self, mode: str) -> Item:
        inner_rules = {**MODES[mode], "padding": 3, "column_gap": 2}
        if mode == "flex":
            inner_rules["w"] = 80
        inner = automatic(
            "inner", inner_rules, [block("b", 31, 10), block("c", 22, 42)]
        )
        rules = {**MODES[mode], "padding": [5, 10], "gap": 5}
        size = {"x": 40, "y": 30, "width": 201, "height": 151}
        outer = automatic("outer", rules, [block("a", 40, 20), inner], **size)
        return container("absolute", [outer], x=100, y=50, width=300, height=300)

    @pytest.mark.parametrize("mode", MODES)
    async def test_every_item_is_drawn_in_its_frame(
        self, draw: Studio, mode: str
    ) -> None:
        compiled = await draw.compiled([self.tree(mode)])

        placed = frames(compiled)
        assert placed.pop("absolute") == (100, 50, 300, 300)
        assert placed == self.EXPECTED[mode]
        blocks = [absolute(name, placed[name]) for name in "abc"]
        assert same(await draw.picture([self.tree(mode)]), await draw.picture(blocks))
        assert compiled.warnings == []

    @pytest.mark.parametrize("mode", MODES)
    async def test_the_stored_places_do_not_matter(
        self, draw: Studio, mode: str
    ) -> None:
        tree = self.tree(mode)
        expected = await draw.picture([tree])
        inner = tree["children"][0]["children"][1]
        inner.update(x=-300, y=200, width=5, height=900)

        assert same(await draw.picture([tree]), expected)

    async def test_the_background_fills_the_frame(self, draw: Studio) -> None:
        inner = automatic("inner", {**FLEX, "w": 50, "h": 40}, [], background=WHITE)
        box = automatic("outer", {**FLEX, "padding": 10}, [inner])

        assert ink(await draw.picture([box])) == (110, 60, 160, 100)

    @pytest.mark.parametrize(("side", "width"), [(1, 1), (2, 8), (5, 8)])
    async def test_a_wide_outline_stays_inside_a_small_frame(
        self, draw: Studio, side: int, width: int
    ) -> None:
        look = {**WHITE, "width": width}
        inner = container(
            "inner", [], background=look, layoutRules={"w": side, "h": side}
        )

        image = await draw.picture([automatic("outer", FLEX, [inner])])

        assert ink(image) == (100, 50, 100 + side, 50 + side)

    async def test_the_stored_dashboard_is_not_changed(
        self, hass: HomeAssistant, draw: Studio
    ) -> None:
        checked = draw.checked([self.tree("grid"), text(value="Hi")])
        before = deepcopy(checked)

        await draw.compiled([self.tree("grid")])
        await async_render_dashboard(hass, checked, for_device=True)

        assert checked == before


class TestPrimitives:
    @pytest.mark.parametrize("mode", MODES)
    @pytest.mark.parametrize("primitive_type", PRIMITIVES)
    async def test_each_type_is_drawn_in_its_frame_and_exported_there(
        self, draw: Studio, primitive_type: str, mode: str
    ) -> None:
        rules = {"w": 91, "h": 95}
        item = primitive("p", primitive_type, layoutRules=rules)
        box = automatic("box", {**MODES[mode], "padding": 7}, [block("a", 5, 5), item])

        compiled = await draw.compiled([box])

        x, y, width, height = frames(compiled)["p"]
        assert (width, height) == (91, 95)
        if primitive_type == "plot":
            # Without a history it is left out. `test_frame_primitives.py` draws it.
            plot = yaml.safe_load(compiled.yaml)[1]
            assert (plot["x_start"], plot["y_start"]) == (x, y)
            assert (plot["x_end"], plot["y_end"]) == (x + width - 1, y + height - 1)
            return
        without = {**box, "children": [block("a", 5, 5)]}
        image = await draw.picture([box])
        difference = ImageChops.difference(image, await draw.picture([without]))
        left, top, right, bottom = difference.getbbox() or (0, 0, 0, 0)
        assert x <= left < right <= x + width
        assert y <= top < bottom <= y + height
        assert same(await draw.drawn_code(compiled), image)

    async def test_a_text_wraps_at_the_width_of_its_column(self, draw: Studio) -> None:
        long = text("long", value="Bring the bins out tonight", size=20)
        box = automatic("box", {**COLUMN, "align": "stretch"}, [long, block("b", 9, 9)])

        placed = await draw.frames([{**box, "width": 120}])

        assert placed["long"][2] == 120
        assert placed["long"][3] > 40
        assert placed["b"][1] == placed["long"][1] + placed["long"][3]

    async def test_a_missing_font_is_measured_as_the_font_that_is_drawn(
        self, draw: Studio
    ) -> None:
        def row(font: str) -> list[Item]:
            label = text("label", value="Living room", font=font)
            return [automatic("box", FLEX, [label, block("b", 9, 9)])]

        compiled = await draw.compiled(row("Gone.ttf"))

        assert frames(compiled) == await draw.frames(row("ppb.ttf"))
        assert [warning.code for warning in compiled.warnings] == ["font_not_installed"]

    async def test_the_place_of_a_missing_picture_stays_free(
        self, draw: Studio
    ) -> None:
        def row(url: str) -> list[Item]:
            image = primitive("i", "dlimg")
            image["primitive"]["url"] = url
            return [automatic("box", FLEX, [image, block("b", 9, 9)])]

        missing = await draw.compiled(row("/local/gone.png"))

        assert [warning.code for warning in missing.warnings] == ["image_failed"]
        there = f"data:image/png;base64,{b64encode(png()).decode()}"
        assert frames(missing) == await draw.frames(row(there))


class TestAbsoluteContainers:
    """An absolute container in an automatic one is placed as one piece."""

    async def test_it_keeps_its_stored_size_and_the_places_in_it(
        self, draw: Studio
    ) -> None:
        inside = [absolute("a", (5, 6, 20, 10))]
        wrapper = container("w", inside, x=400, y=400, width=60, height=50)
        box = automatic("box", {**FLEX, "gap": 4}, [block("b", 30, 10), wrapper])

        placed = await draw.frames([box])

        assert placed["w"] == (134, 50, 60, 50)
        assert placed["a"] == (139, 56, 20, 10)

    async def test_a_rule_sets_its_size(self, draw: Studio) -> None:
        wrapper = container("w", [], layoutRules={"w": 30, "h": "50%"})

        placed = await draw.frames([automatic("box", FLEX, [wrapper])])

        assert placed["w"] == (100, 50, 30, 60)

    async def test_an_automatic_container_in_it_has_its_own_size(
        self, draw: Studio
    ) -> None:
        inner = automatic("i", GRID, [block("a", 5, 5), block("b", 5, 5)], x=3, y=4)
        wrapper = container("w", [{**inner, "width": 40, "height": 30}])
        box = automatic("box", FLEX, [block("c", 10, 10), wrapper], width=400)

        placed = await draw.frames([box])

        assert placed["w"] == (110, 50, 200, 120)
        assert placed["i"] == (113, 54, 40, 30)
        assert (placed["a"], placed["b"]) == ((113, 54, 5, 5), (133, 54, 5, 5))


async def test_an_import_without_any_of_its_images_can_be_drawn(draw: Studio) -> None:
    for rules in MODES.values():
        compiled = await draw.compiled([automatic("box", rules, [], background=WHITE)])

        assert frames(compiled) == {"box": (100, 50, 200, 120)}
        assert compiled.warnings == []


class TestHiddenItems:
    """A hidden item takes no space, and nobody knows where it would be."""

    HIDING: ClassVar[dict[str, tuple[Item, list[str]]]] = {
        "flag": ({"hidden": True}, []),
        "false": ({"expressions": {"visible": "{{ false }}"}}, []),
        "not a boolean": (
            {"expressions": {"visible": "{{ 'maybe' }}"}},
            ["expression_failed"],
        ),
        "error": ({"expressions": {"visible": "{{ 1 / 0 }}"}}, ["expression_failed"]),
    }

    @pytest.mark.parametrize("hiding", HIDING)
    @pytest.mark.parametrize("mode", MODES)
    async def test_the_others_take_its_place_until_it_returns(
        self, draw: Studio, mode: str, hiding: str
    ) -> None:
        fields, codes = self.HIDING[hiding]
        first, last = block("first", 20, 10), block("last", 30, 10)
        nested = automatic("nested", MODES[mode], [block("deep", 9, 9)])
        for middle in (block("middle", 40, 25), nested):

            def with_middle(*items: Item, rules: Item = MODES[mode]) -> list[Item]:
                return [automatic("box", rules, [first, *items, last])]

            hidden = await draw.compiled(with_middle({**middle, **fields}))

            assert frames(hidden) == await draw.frames(with_middle())
            assert [warning.code for warning in hidden.warnings] == codes
            assert hidden.yaml == (await draw.compiled(with_middle())).yaml
            assert same(
                await draw.picture(with_middle({**middle, **fields})),
                await draw.picture(with_middle()),
            )
            shown = await draw.frames(with_middle(middle))
            assert shown[middle["id"]][2] > 0
            assert shown["last"] != frames(hidden)["last"]

    async def test_hidden_items_of_an_absolute_container_in_it(
        self, draw: Studio
    ) -> None:
        inside = [{**absolute("a", (0, 0, 5, 5)), "hidden": True}, text("t")]
        wrapper = container("w", inside)

        compiled = await draw.compiled([automatic("box", FLEX, [wrapper])])

        assert set(frames(compiled)) == {"box", "w", "t"}

    @pytest.mark.parametrize("fields", [HIDING["flag"][0], HIDING["false"][0]])
    @pytest.mark.parametrize("outside", [False, True])
    async def test_a_hidden_automatic_container(
        self, draw: Studio, fields: Item, *, outside: bool
    ) -> None:
        # In an absolute layout a hidden item keeps its bounds (R 1.5).
        nested = automatic("nested", FLEX, [block("deep", 9, 9)], background=WHITE)
        box = automatic("box", FLEX, [nested, block("a", 9, 9)], background=WHITE)
        wrapper = container("w", [box])
        hidden, other = (wrapper, box) if outside else (box, wrapper)
        hidden.update(fields)
        if outside:
            wrapper["children"] = [other]

        compiled = await draw.compiled([wrapper])

        assert frames(compiled) == {
            "w": (100, 50, 200, 120),
            "box": (200, 100, 200, 120),
        }
        assert compiled.elements == []
        assert yaml.safe_load(compiled.yaml) == []
        assert compiled.warnings == []


class TestInkletSizing:
    @pytest.mark.parametrize("widget_type", ["gauge", "gone"])
    @pytest.mark.parametrize(
        "size",
        [
            None,
            {"width": 0, "height": 1},
            {"width": 1, "height": 4097},
            {"width": 1.5, "height": 1},
            {"width": True, "height": 1},
            {"width": 1, "height": "1"},
            {"width": 1},
            {"width": 1, "height": 1, "other": 1},
        ],
    )
    def test_a_bad_fallback_names_the_item_and_field(
        self, draw: Studio, widget_type: str, size: object
    ) -> None:
        item = inklet("i", widget_type, name="Meter")
        item["widget"]["fallbackSize"] = size

        with pytest.raises(
            DashboardValidationError, match=r"Meter.*widget\.fallbackSize"
        ):
            draw.checked([automatic("box", FLEX, [item])])

    @pytest.mark.parametrize("mode", MODES)
    @pytest.mark.parametrize("rules", [{}, {"w": 130}, {"h": 85}])
    @pytest.mark.parametrize("saved", [True, False])
    async def test_the_place_of_a_removed_inklet(
        self,
        draw: Studio,
        studio: OpenDisplayStudioData,
        mode: str,
        rules: Item,
        *,
        saved: bool,
    ) -> None:
        item = inklet("i", "gauge", name="Meter", layoutRules=rules)
        parent = {**MODES[mode]}
        if mode != "flex":
            parent["columns"] = 1
        box = automatic(
            "box", parent, [item, block("next", 10, 10)], width=396, height=170
        )
        items = draw.checked([box])["items"]
        widget = items[0]["children"][0]["widget"]
        assert widget["fallbackSize"] == {"width": 240, "height": 160}
        installed = await draw.frames(items)
        assert installed["i"][2:] == (
            rules.get("w", 240 if mode == "flex" else 396),
            rules.get("h", 160),
        )
        if not saved:
            del widget["fallbackSize"]
        original = deepcopy(items)
        packages = studio.widgets
        studio.widgets = WidgetRegistry()
        missing = await draw.compiled(items)
        assert warnings(missing) == [("widget_not_installed", "Meter", None, None)]
        outline = missing.elements[0]
        x, y, width, height = frames(missing)["i"]
        assert (outline["x_start"], outline["y_start"]) == (x, y)
        assert (outline["x_end"], outline["y_end"]) == (x + width - 1, y + height - 1)
        if saved:
            assert frames(missing) == installed
        else:
            width = rules.get("w", 100 if mode == "flex" else 396)
            height = rules.get("h", 100)
            if mode == "grid" and "h" not in rules:
                height = 130
            assert frames(missing)["i"] == (100, 50, width, height)
            if mode == "flex":
                assert frames(missing)["next"][0] == 100 + width
            elif "h" not in rules:
                assert frames(missing)["next"][1] == 50 + height
        studio.widgets = packages
        assert await draw.frames(items) == installed
        assert items == original

    @pytest.mark.parametrize("mode", MODES)
    @pytest.mark.parametrize("widget_type", ["gauge", "gone"])
    @pytest.mark.parametrize(
        ("rules", "size"),
        [
            ({"w": 140, "aspect_ratio": 2}, (140, 70)),
            ({"max_w": 125, "min_h": 180}, (125, 180)),
            ({"min_w": 250, "max_h": 75}, (250, 75)),
        ],
    )
    async def test_the_same_constraints_apply_without_a_package(
        self,
        draw: Studio,
        mode: str,
        widget_type: str,
        rules: Item,
        size: tuple[int, int],
    ) -> None:
        item = inklet("i", widget_type, layoutRules=rules)
        item["widget"]["fallbackSize"] = {"width": 240, "height": 160}
        box = automatic("box", MODES[mode], [item], width=440, height=160)

        assert (await draw.frames([box]))["i"][2:] == size

    async def test_a_new_default_wins_without_overwriting_the_saved_size(
        self, draw: Studio, hass: HomeAssistant
    ) -> None:
        item = inklet("i", "gauge")
        item["widget"].update(
            fallbackSize={"width": 1, "height": 4096},
            sources={"entities": [{"id": "sensor.garden"}]},
        )
        items = draw.checked([automatic("box", FLEX, [item], width=400, height=200)])[
            "items"
        ]

        for reading in [None, "2", "1234567"]:
            if reading:
                hass.states.async_set("sensor.garden", reading)
            assert (await draw.frames(items))["i"] == (100, 50, 240, 160)
        assert items[0]["children"][0]["widget"]["fallbackSize"] == {
            "width": 1,
            "height": 4096,
        }


@pytest.mark.usefixtures("black_inklet")
class TestInklets:
    @pytest.mark.parametrize(
        ("widget_type", "size"), [("black", (200, 100)), ("gone", (100, 100))]
    )
    async def test_without_a_rule_it_has_its_default_size(
        self, draw: Studio, widget_type: str, size: tuple[int, int]
    ) -> None:
        row = [inklet("i", widget_type), block("b", 9, 9)]

        placed = await draw.frames([automatic("box", FLEX, row, width=400)])

        assert placed["i"] == (100, 50, *size)
        assert placed["b"] == (100 + size[0], 50, 9, 9)

    async def test_it_shrinks_with_the_row_and_draws_in_that_frame(
        self, draw: Studio
    ) -> None:
        row = automatic("box", FLEX, [inklet("i"), block("b", 90, 9)], width=290)
        rules = {**FLEX, "padding": 10}
        shrunk = automatic("box", rules, [inklet("i")], width=180)

        assert (await draw.frames([row]))["i"] == (100, 50, 200, 100)
        assert (await draw.frames([shrunk]))["i"] == (110, 60, 160, 100)
        assert ink(await draw.picture([shrunk])) == (110, 60, 270, 160)

    async def test_it_shrinks_with_a_column(self, draw: Studio) -> None:
        above = block("a", 9, 90, layoutRules={"shrink": 0})

        placed = await draw.frames([automatic("box", COLUMN, [above, inklet("i")])])

        assert placed["i"] == (100, 140, 200, 30)

    async def test_the_frame_from_the_rules_is_compared_with_its_minimum(
        self, draw: Studio
    ) -> None:
        small = inklet("i", layoutRules={"w": 60, "h": 80}, name="Small")

        compiled = await draw.compiled([automatic("box", FLEX, [small])])

        assert warnings(compiled) == [("below_minimum_size", "Small", "width", 40)]
        assert frames(compiled)["i"] == (100, 50, 60, 80)
        assert ink(await draw.picture([automatic("box", FLEX, [small])])) == (
            100,
            50,
            160,
            130,
        )

    async def test_one_that_fails_keeps_its_frame_and_shows_its_placeholder(
        self, draw: Studio
    ) -> None:
        failing = inklet("i", name="Bad")
        failing["widget"]["options"] = {"fails": True}

        def row(item: Item) -> list[Item]:
            return [automatic("box", FLEX, [item, block("b", 9, 9)], width=400)]

        compiled = await draw.compiled(row(failing))

        assert frames(compiled) == await draw.frames(row(inklet("i")))
        assert [warning.code for warning in compiled.warnings] == ["widget_failed"]
        image = (await draw.picture(row(failing))).crop((100, 50, 300, 150))
        assert ink(image) == (0, 0, 200, 100)
        assert not same(image, Image.new("RGB", image.size, "black"))


@pytest.mark.usefixtures("black_inklet")
class TestEmptyFrames:
    """An item without a width or height is placed, but draws nothing."""

    SIZES: ClassVar[dict[str, tuple[float, float, list[str]]]] = {
        "width": (0, 20, ["width"]),
        "height": (20, 0, ["height"]),
        "both": (0, 0, ["width", "height"]),
        "rounded": (0.4, 20, ["width"]),
    }

    @pytest.mark.parametrize("size", SIZES)
    @pytest.mark.parametrize("mode", MODES)
    @pytest.mark.parametrize("kind", ["primitive", "text", "inklet", "missing", "box"])
    async def test_it_has_a_frame_and_a_warning_and_no_pixels(
        self, draw: Studio, kind: str, mode: str, size: str
    ) -> None:
        width, height, axes = self.SIZES[size]
        items = {
            "primitive": block("i", 1, 1),
            "text": text("i", value="Quick fox"),
            "inklet": inklet("i", layout={"padding": 4}),
            "missing": inklet("i", "gone"),
            "box": automatic("i", FLEX, [], background=WHITE),
        }

        def tree(rule_width: float, rule_height: float) -> list[Item]:
            item = items[kind]
            sizes = {"w": rule_width, "h": rule_height, "min_w": 0}
            rules = {**item.get("layoutRules", {}), **sizes}
            return [automatic("box", MODES[mode], [{**item, "layoutRules": rules}])]

        empty = await draw.compiled(tree(width, height))
        shown = await draw.compiled(tree(20, 20))

        expected = (100, 50, round(width), round(height))
        assert frames(empty)["i"] == expected
        found = [found for found in warnings(empty) if found[0] == "frame_empty"]
        assert [axis for _code, _name, axis, _excess in found] == axes
        others = {code for code, *_ in warnings(empty)} - {"frame_empty"}
        assert others == ({"widget_not_installed"} if kind == "missing" else set())
        assert empty.elements == []
        assert yaml.safe_load(empty.yaml) == []
        assert ink(await draw.picture(tree(width, height))) is None
        assert "frame_empty" not in {code for code, *_ in warnings(shown)}
        assert ink(await draw.picture(tree(20, 20))) is not None

    @pytest.mark.parametrize("rules", [FLEX, None])
    async def test_what_is_in_an_empty_container_is_still_drawn(
        self, draw: Studio, rules: Item | None
    ) -> None:
        inside = block("deep", 30, 10, layoutRules={"shrink": 0})
        if rules is None:
            inside = absolute("deep", (0, 0, 30, 10))
        own = {**(rules or {}), "w": 0, "h": 20}
        empty = container("e", [inside], layoutRules=own, background=WHITE, name="E")

        compiled = await draw.compiled([automatic("box", FLEX, [empty])])

        assert frames(compiled)["deep"] == (100, 50, 30, 10)
        assert ("frame_empty", "E", "width", None) in warnings(compiled)
        [element] = yaml.safe_load(compiled.yaml)
        assert (element["x_start"], element["x_end"]) == (100, 129)
        box = [automatic("box", FLEX, [empty])]
        assert ink(await draw.picture(box)) == (100, 50, 130, 60)


class TestOverflow:
    async def test_a_container_and_a_text_say_how_much_is_missing(
        self, draw: Studio
    ) -> None:
        label = text("t", value="Unbreakable", size=40)
        label |= {"name": "Label", "layoutRules": {"w": 60, "h": 10}}
        big = block("b", 150, 200, layoutRules={"shrink": 0})
        box = automatic("box", FLEX, [label, big], name="Row")

        compiled = await draw.compiled([box])

        found = warnings(compiled)
        assert found[:2] == [
            ("content_overflow", "Row", "width", 10),
            ("content_overflow", "Row", "height", 80),
        ]
        assert [entry[:3] for entry in found[2:]] == [
            ("text_overflow", "Label", "width"),
            ("text_overflow", "Label", "height"),
        ]
        # Nothing is cut: both hang out of their frames.
        assert frames(compiled)["b"] == (160, 50, 150, 200)
        image = await draw.picture([box])
        assert ink(image.crop((0, 0, 310, HEIGHT))) == (102, 50, 310, 250)
        assert ink(image.crop((310, 0, WIDTH, HEIGHT))) is not None

    @pytest.mark.parametrize("mode", ["grid", "masonry"])
    async def test_the_other_modes_warn_too(self, draw: Studio, mode: str) -> None:
        wide = block("wide", 140, 130)
        box = automatic("box", MODES[mode], [block("a", 1, 1), wide], name="Box")

        compiled = await draw.compiled([box])

        assert ("content_overflow", "Box", "width", 40) in warnings(compiled)
        assert ("content_overflow", "Box", "height", 10) in warnings(compiled)

    async def test_the_edge_of_the_display_cuts_but_does_not_warn(
        self, draw: Studio
    ) -> None:
        box = automatic("box", FLEX, [block("a", 150, 90)], x=WIDTH - 50, y=HEIGHT - 40)

        compiled = await draw.compiled([box])

        assert compiled.warnings == []
        assert frames(compiled)["a"] == (WIDTH - 50, HEIGHT - 40, 150, 90)
        edges = (WIDTH - 50, HEIGHT - 40, WIDTH, HEIGHT)
        assert ink(await draw.picture([box])) == edges


class TestCode:
    """The Code view is the picture of this moment, with the templates left in."""

    async def test_a_template_stays_unless_the_frame_decides_the_field(
        self, hass: HomeAssistant, draw: Studio
    ) -> None:
        hass.states.async_set("sensor.size", "12")
        size = "{{ states('sensor.size') | int }}"
        circle = primitive("c", "circle", layoutRules={"w": 41, "h": 41})
        circle["expressions"] = {"radius": size, "width": size}
        label = text("t", value="?")
        label["expressions"] = {"value": size, "size": size, "max_width": size}

        compiled = await draw.compiled([automatic("box", FLEX, [circle, label])])

        round_one, words = yaml.safe_load(compiled.yaml)
        assert round_one["radius"] == 20
        assert round_one["width"] == size
        assert (round_one["x"], round_one["y"]) == (120, 70)
        assert (words["value"], words["size"]) == (size, size)
        assert isinstance(words["max_width"], int)
        assert words["exact_layout"] is True

    async def test_conditions_of_all_containers_are_combined(
        self, draw: Studio
    ) -> None:
        def when(number: int) -> Item:
            return {"expressions": {"visible": f"{{{{ {number} > 0 }}}}"}}

        item = {**block("a", 5, 5), **when(3)}
        inner = {**automatic("inner", FLEX, [item]), **when(2)}
        outer = {**automatic("outer", FLEX, [inner]), **when(1)}

        [element] = yaml.safe_load((await draw.compiled([outer])).yaml)

        assert element["visible"] == "{{ (1 > 0) and (2 > 0) and (3 > 0) }}"

    async def test_positions_in_an_absolute_container_keep_their_template(
        self, draw: Studio
    ) -> None:
        inside = {**text("t"), "expressions": {"x": "{{ 7 }}"}}
        wrapper = container("w", [inside], x=0, y=0, width=100)
        box = automatic("box", FLEX, [block("b", 30, 9), wrapper])

        _block, element = yaml.safe_load((await draw.compiled([box])).yaml)

        assert element["x"] == "{{ (7) | float(0) + 130 }}"
        assert element["y"] == 70


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
@pytest.mark.parametrize("mode", MODES)
async def test_the_media_source_shows_what_the_editor_shows(
    hass: HomeAssistant, draw: Studio, mode: str, rotation: int
) -> None:
    items = [
        block("a", 40, 20),
        text("t", value="Quick fox"),
        *(primitive(name, name) for name in ("circle", "line", "qrcode")),
    ]
    box = automatic("box", {**MODES[mode], "gap": 3}, items, x=WIDTH - 80)
    checked = {**draw.checked([box], rotation=rotation), "id": "hall"}
    checked["status"] = "ready"

    editor = await async_render_dashboard(
        hass, checked, for_device=False, with_margin=True
    )
    media = opened(await media_picture(hass, checked))

    shown = Image.open(BytesIO(editor.picture.png)).convert("RGB")
    margin = editor.margin
    display = shown.crop((margin, margin, margin + WIDTH, margin + HEIGHT))
    assert same(media, display.rotate(-rotation, expand=True))


class TestPlaces:
    """Layouts and renders together use at most as many threads as renders alone."""

    BOX: ClassVar = [automatic("box", FLEX, [block("a", 9, 9)])]

    @pytest.mark.parametrize("cancel", [False, True])
    async def test_a_layout_waits_for_a_place(
        self, draw: Studio, studio: OpenDisplayStudioData, *, cancel: bool
    ) -> None:
        studio.renderer = OdlRenderService(None, concurrency=1)  # type: ignore[arg-type]
        release = threading.Event()
        started = asyncio.Event()
        loop = asyncio.get_running_loop()

        def busy() -> None:
            loop.call_soon_threadsafe(started.set)
            release.wait(10)

        occupied = asyncio.create_task(studio.renderer.async_run_job(busy))
        await started.wait()
        if cancel:
            occupied.cancel()
            with pytest.raises(asyncio.CancelledError):
                await occupied
        drawing = asyncio.create_task(draw.picture(self.BOX))
        plain = asyncio.create_task(draw.compiled([text()]))
        try:
            await asyncio.wait_for(plain, 10)
            await asyncio.sleep(0.1)
            assert not drawing.done()
        finally:
            release.set()
        if not cancel:
            await occupied

        assert ink(await asyncio.wait_for(drawing, 10)) == (100, 50, 109, 59)

    async def test_several_dashboards_can_be_drawn_in_one_place(
        self, draw: Studio, studio: OpenDisplayStudioData
    ) -> None:
        studio.renderer = OdlRenderService(None, concurrency=1)  # type: ignore[arg-type]

        pictures = await asyncio.wait_for(
            asyncio.gather(*(draw.picture(self.BOX) for _ in range(5))), 20
        )

        assert all(same(image, pictures[0]) for image in pictures)

    async def test_a_dashboard_without_automatic_containers_has_no_layout_job(
        self, draw: Studio
    ) -> None:
        jobs = []

        async def run_job(job: Callable[..., Any], *args: Any) -> Any:
            jobs.append(job.__name__)
            return job(*args)

        compiled = await draw.compiled([container("c", [text()])], run_job=run_job)

        assert set(compiled.item_bounds) == {"c", "t"}
        assert jobs == ["prepare_primitives"]


class TestErrors:
    @pytest.mark.usefixtures("black_inklet")
    @pytest.mark.parametrize("kind", ["dlimg", "widget"])
    @pytest.mark.parametrize(
        "rules",
        [
            {"w": 2 * WIDTH + 1, "h": 20},
            {"w": 20, "h": 2 * HEIGHT + 1},
            {"w": 1000, "aspect_ratio": 0.01},
        ],
    )
    async def test_oversized_frames_never_reach_the_renderer(
        self, draw: Studio, kind: str, rules: Item
    ) -> None:
        if kind == "widget":
            large = inklet("large")
        else:
            large = primitive("large", kind)
            large["primitive"]["url"] = (
                f"data:image/png;base64,{b64encode(png()).decode()}"
            )
        large.update(name="Too big", layoutRules={**rules, "shrink": 0})
        items = [
            automatic(
                "box", FLEX, [block("ok", 9, 9, layoutRules={"shrink": 0}), large]
            )
        ]

        compiled = await draw.compiled(items)

        assert len(compiled.elements) == len(yaml.safe_load(compiled.yaml)) == 1
        assert "large" in compiled.item_bounds
        assert any(w.item_name == "Too big" for w in compiled.warnings)
        assert ink(await draw.picture(items)) == (100, 50, 109, 59)

    @pytest.mark.parametrize(
        ("kind", "fields"),
        [
            ("progress_bar", {"show_percentage": True, "font_name": "broken.ttf"}),
            ("plot", {"font": "broken.ttf", "ylegend": {"size": 10}}),
        ],
    )
    async def test_unreadable_font_leaves_only_its_frame_blank(
        self, draw: Studio, studio: OpenDisplayStudioData, kind: str, fields: Item
    ) -> None:
        font = Path(studio.fonts.directories[0]) / "broken.ttf"
        font.parent.mkdir(parents=True, exist_ok=True)
        font.write_bytes(b"not a font")
        broken = primitive("bad", kind, name="Broken", layoutRules={"w": 150, "h": 90})
        broken["primitive"].update(fields)
        items = [automatic("box", FLEX, [broken, block("ok", 9, 9)])]
        try:
            compiled = await draw.compiled(items)
            assert frames(compiled)["bad"] == (100, 50, 150, 90)
            assert [(w.code, w.item_name) for w in compiled.warnings] == [
                ("element_failed", "Broken")
            ]
            assert len(yaml.safe_load(compiled.yaml)) == 1
            assert ink(await draw.picture(items)) == (250, 50, 259, 59)
        finally:
            font.unlink()

    async def test_what_the_engine_refuses_names_the_container(
        self, draw: Studio
    ) -> None:
        tall = [block(f"b{i}", 1, 1, layoutRules={"row_span": 100}) for i in range(100)]

        with pytest.raises(DashboardCompileError, match=r"^Cards: The row_span of all"):
            await draw.compiled([automatic("box", GRID, tall, name="Cards")])

    async def test_an_error_about_the_whole_layout_names_the_outermost_container(
        self, draw: Studio
    ) -> None:
        wide = [block(f"b{i}", 10000, 1, layoutRules={"shrink": 0}) for i in range(255)]

        with pytest.raises(DashboardCompileError, match=r"^Row: The layout extends"):
            await draw.compiled([automatic("box", FLEX, wide, name="Row")])

    async def test_an_item_that_cannot_be_measured_is_named(
        self, draw: Studio, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def fail(*_args: Any) -> None:
            message = "no such font"
            raise ValueError(message)

        monkeypatch.setattr(
            "custom_components.opendisplay_studio.automatic_layout.measure_primitive",
            fail,
        )

        with pytest.raises(DashboardCompileError, match=r"^Label: no such font$"):
            await draw.compiled([automatic("box", FLEX, [{**text(), "name": "Label"}])])


async def test_data_is_loaded_before_the_layout(
    draw: Studio, monkeypatch: pytest.MonkeyPatch
) -> None:
    order: list[str] = []
    resolve = compiler.DataResolver.async_resolve

    async def resolving(self: Any, *args: Any) -> None:
        order.append("data")
        await resolve(self, *args)

    async def run_job(job: Callable[..., Any], *args: Any) -> Any:
        order.append("layout")
        return job(*args)

    monkeypatch.setattr(compiler.DataResolver, "async_resolve", resolving)

    await draw.compiled([automatic("box", FLEX, [])], run_job=run_job)

    assert order == ["data", "layout"]
