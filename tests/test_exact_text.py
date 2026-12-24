"""Text with several lines is drawn at every anchor, inside the box it reports."""

from __future__ import annotations

import shutil
import threading
from pathlib import Path
from typing import TYPE_CHECKING, Any

import odl_layout  # type: ignore[import-untyped]
import pytest
from odl_renderer import generate_image  # type: ignore[import-untyped]

from custom_components.opendisplay_studio import (
    compat,
    exact_text,
    measure,
    prepared_primitives,
)
from custom_components.opendisplay_studio.compiler import (
    CompiledDashboard,
    async_compile_dashboard,
)
from custom_components.opendisplay_studio.delivery import (
    RenderedDashboard,
    async_render_dashboard,
    preview_margin,
)
from custom_components.opendisplay_studio.exact_text import TextFitter
from custom_components.opendisplay_studio.flatten import shift_primitive
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_items import container
from .test_measure import ink_box
from .test_output_matches_preview import (
    dashboard,
    picture,
    received_by_the_display,
    same_picture,
    shown_in_the_editor,
    text_item,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

pytestmark = pytest.mark.usefixtures("studio")

needs_exact_text = pytest.mark.skipif(
    not compat.supports_exact_text(),
    reason="the installed odl-layout and odl-renderer cannot measure exact text yet",
)

ANCHORS = [across + down for down in "tmb" for across in "lmr"]
# The renderer's own drawing fails for several lines at these.
FAILING_ANCHORS = [anchor for anchor in ANCHORS if anchor[1] != "m"]
TYPED = {"value": "Ångst 21\nHgjpy", "size": 24}
WRAPPED = {"value": "Bring the bins out tonight", "size": 20, "max_width": 90}


async def compiled(
    hass: HomeAssistant, items: list[dict[str, Any]]
) -> CompiledDashboard:
    return await async_compile_dashboard(hass, dashboard(items), DEFAULT_REGISTRY)


def nested(item: dict[str, Any]) -> dict[str, Any]:
    """Put an item in two containers that move it by (60, 40) in all."""
    inner = container("inner", [item], x=20, y=10)
    return container("outer", [inner], x=40, y=30, width=300, height=150)


@needs_exact_text
@pytest.mark.parametrize("fields", [TYPED, WRAPPED], ids=["typed", "wrapped"])
@pytest.mark.parametrize("anchor", ANCHORS)
@pytest.mark.parametrize("contained", [False, True])
async def test_the_box_of_several_lines_holds_their_ink(
    hass: HomeAssistant, fields: dict[str, Any], anchor: str, *, contained: bool
) -> None:
    item = text_item(x=170, y=90, anchor=anchor, **fields)
    if contained:
        item = nested(text_item(x=110, y=50, anchor=anchor, **fields))
    value = dashboard([item])

    rendered = await async_render_dashboard(
        hass, value, for_device=False, with_margin=True
    )

    margin = preview_margin(value["display"])
    left, top, right, bottom = ink_box(picture(rendered.picture.png))
    box = rendered.compiled.item_bounds["label"]
    # The box of a text that was drawn before may be one pixel beside its ink.
    slack = 0 if anchor in FAILING_ANCHORS else 1
    assert box["x"] <= left - margin + slack
    assert box["y"] <= top - margin
    assert right - margin <= box["x"] + box["width"] + slack
    assert bottom - margin <= box["y"] + box["height"]
    assert rendered.compiled.warnings == []


@needs_exact_text
@pytest.mark.parametrize("anchor", FAILING_ANCHORS)
async def test_the_anchor_is_the_edge_or_middle_of_the_box(
    hass: HomeAssistant, anchor: str
) -> None:
    result = await compiled(hass, [text_item(x=170, y=90, anchor=anchor, **TYPED)])

    box = result.item_bounds["label"]
    across = {"l": 0, "m": box["width"] // 2, "r": box["width"]}[anchor[0]]
    down = {"t": 0, "b": box["height"]}[anchor[1]]
    assert (box["x"] + across, box["y"] + down) == (170, 90)


@needs_exact_text
@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
@pytest.mark.parametrize("turn", [None, 30, -90])
@pytest.mark.parametrize("anchor", FAILING_ANCHORS)
async def test_the_display_receives_the_lines_the_editor_shows(
    hass: HomeAssistant, anchor: str, turn: int | None, rotation: int
) -> None:
    turned = {} if turn is None else {"rotation": turn}
    items = [nested(text_item(x=110, y=50, anchor=anchor, **TYPED, **turned))]
    value = dashboard(items, rotation)

    editor = await shown_in_the_editor(hass, value)
    display = await received_by_the_display(hass, value)

    assert same_picture(editor, display)
    ink_box(display)


@needs_exact_text
async def test_a_turned_text_turns_about_the_middle_of_its_ink(
    hass: HomeAssistant,
) -> None:
    async def rendered(**fields: Any) -> Any:
        item = text_item(x=170, y=90, anchor="rb", **TYPED, **fields)
        return await async_render_dashboard(
            hass, dashboard([item]), for_device=False, with_margin=True
        )

    upright = await rendered()
    turned = await rendered(rotation=90)

    left, top, right, bottom = ink_box(picture(upright.picture.png))
    assert turned.item_pivots["label"] == {
        "x": (left + right) / 2 - turned.margin,
        "y": (top + bottom) / 2 - turned.margin,
    }


@needs_exact_text
@pytest.mark.parametrize("anchor", ["lt", "mb"])
async def test_changing_digits_do_not_move_the_lines(
    hass: HomeAssistant, anchor: str
) -> None:
    async def bounds_and_ink(clock: str) -> tuple[int, int, int, int]:
        items = [text_item(x=170, y=90, anchor=anchor, value=f"{clock}\nH", size=30)]
        box = (await compiled(hass, items)).item_bounds["label"]
        shown = await shown_in_the_editor(hass, dashboard(items))
        _, top, _, bottom = ink_box(shown)
        return box["y"], box["height"], top, bottom

    clocks = [await bounds_and_ink(clock) for clock in ("11:11", "20:58", "00:00")]

    boxes = {(y, height) for y, height, _, _ in clocks}
    assert len(boxes) == 1
    # The round digits reach one pixel above and below the flat ones.
    assert max(top for *_, top, _ in clocks) - min(top for *_, top, _ in clocks) <= 1
    assert len({bottom for *_, bottom in clocks}) == 1


@needs_exact_text
async def test_a_missing_font_is_replaced_and_named(hass: HomeAssistant) -> None:
    missing = [text_item(anchor="lt", font="Gone.ttf", **TYPED)]
    default = [text_item(anchor="lt", **TYPED)]

    result = await compiled(hass, missing)

    assert [warning.details["font"] for warning in result.warnings] == ["Gone.ttf"]
    assert result.item_bounds == (await compiled(hass, default)).item_bounds
    assert same_picture(
        await shown_in_the_editor(hass, dashboard(missing)),
        await shown_in_the_editor(hass, dashboard(default)),
    )


@pytest.fixture
def replace_font(studio: OpenDisplayStudioData) -> Iterator[Callable[[str], None]]:
    """Install a bundled font as `Custom.ttf`, over the one that was there."""
    measure.use_font_directories(studio.fonts.directories)
    (folder, _) = studio.fonts.directories
    studio.fonts.create_directory()

    def replace(source: str) -> None:
        partial = Path(folder) / "Custom.part"
        shutil.copyfile(studio.fonts.path_of(source), partial)
        partial.replace(Path(folder) / "Custom.ttf")

    yield replace
    measure.use_font_directories([])


@needs_exact_text
@pytest.mark.parametrize("anchor", ["lt", "lm"])
async def test_a_replaced_font_is_measured_as_it_is_drawn(
    hass: HomeAssistant, replace_font: Callable[[str], None], anchor: str
) -> None:
    async def rendered(font: str) -> tuple[RenderedDashboard, dict[str, int]]:
        fields = {"value": "Living room lamp", "size": 23, "max_width": 170}
        item = text_item(x=100, y=90, anchor=anchor, font=font, **fields)
        result = await async_render_dashboard(
            hass, dashboard([item]), for_device=False, with_margin=True
        )
        return result, result.compiled.item_bounds["label"]

    narrow, wide = "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"
    replace_font(narrow)
    _, one_line = await rendered("Custom.ttf")

    replace_font(wide)
    picture_now, several_lines = await rendered("Custom.ttf")

    expected, expected_box = await rendered(wide)
    assert several_lines == expected_box
    assert several_lines["height"] > 1.5 * one_line["height"]
    assert same_picture(picture(picture_now.picture.png), picture(expected.picture.png))


@needs_exact_text
def test_a_font_replaced_between_two_renders_is_not_kept_under_its_new_version(
    replace_font: Callable[[str], None], monkeypatch: pytest.MonkeyPatch
) -> None:
    """Both look the font up; the file is replaced before the second one is done."""
    narrow, wide = "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"
    replace_font(narrow)
    measure.refresh_fonts()
    narrow_size = measure.text_size("Living room", 23, narrow)
    wide_size = measure.text_size("Living room", 23, wide)
    find_font = measure.FontManager.get_font

    def first_render_overtakes(manager: Any, name: str, size: int) -> Any:
        found = find_font(manager, name, size)
        monkeypatch.setattr(measure.FontManager, "get_font", find_font)
        assert measure.text_size("Living room", 23, "Custom.ttf") == narrow_size
        replace_font(wide)
        return found

    monkeypatch.setattr(measure.FontManager, "get_font", first_render_overtakes)
    measure.text_size("Living room", 23, "Custom.ttf")

    measure.refresh_fonts()
    assert measure.text_size("Living room", 23, "Custom.ttf") == wide_size


async def test_lines_are_counted_once_for_the_same_text(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    items = [text_item(anchor="lt", value="Counted only once", max_width=90)]
    await compiled(hass, items)
    measured: list[str] = []
    monkeypatch.setattr(
        measure, "measure_text", lambda value, *_, **__: measured.append(value)
    )

    await compiled(hass, items)

    assert measured == []


@needs_exact_text
@pytest.mark.parametrize("anchor", ["mt", "mb", "mm", "rm", "lb", "ls"])
@pytest.mark.parametrize("value", ["A\nHello", "Hello", "WWW\nHi", "One\ntwo\nthree"])
@pytest.mark.parametrize("size", [19, 20, 21, 22])
async def test_a_fitted_box_moves_with_the_ink(
    anchor: str, value: str, size: int
) -> None:
    async def box_and_ink(at: str) -> tuple[tuple[int, int], tuple[int, int]]:
        element = {"type": "text", "value": value, "x": 170, "y": 90, "size": size}
        fitted = TextFitter([]).fit({**element, "anchor": at})
        ink = ink_box((await generate_image(360, 184, [fitted.element])).convert("RGB"))
        return (fitted.box.x, fitted.box.y), ink[:2]

    top_left, top_left_ink = await box_and_ink("la")
    box, ink = await box_and_ink(anchor)

    assert (box[0] - top_left[0], box[1] - top_left[1]) == (
        ink[0] - top_left_ink[0],
        ink[1] - top_left_ink[1],
    )


@needs_exact_text
async def test_a_word_wider_than_the_wrap_width_is_drawn_with_a_warning(
    hass: HomeAssistant,
) -> None:
    fields = {"value": "a extraordinarily b", "size": 24, "max_width": 60}
    result = await compiled(hass, [text_item(anchor="lt", **fields)])

    width = result.item_bounds["label"]["width"]
    assert width > 60
    assert [warning.as_dict() for warning in result.warnings] == [
        {
            "code": "text_overflow",
            "itemId": "label",
            "itemName": "text_1",
            "axis": "width",
            "available": 60,
            "required": width,
            "excess": width - 60,
        }
    ]
    assert len(result.elements) == 1


async def test_a_hidden_text_is_not_warned_about(hass: HomeAssistant) -> None:
    item = text_item(anchor="lt", value="a extraordinarily b", max_width=60)
    item["hidden"] = True

    result = await compiled(hass, [item])

    assert (result.elements, result.warnings) == ([], [])
    assert "label" in result.item_bounds


DRAWN_TODAY = {
    "one line at the top": {"anchor": "lt", "value": "One"},
    "one line that fits its width": {"anchor": "rb", "value": "One", "max_width": 200},
    "typed lines joined by the width": {
        "anchor": "lt",
        "value": "One\ntwo",
        "max_width": 300,
    },
    "a cut line": {
        "anchor": "mt",
        "value": "One two three four",
        "max_width": 60,
        "truncate": True,
    },
    "lines at the middle": {"anchor": "mm", **TYPED},
    "lines with color markup": {
        "anchor": "lt",
        "value": "[red]One[/red]\ntwo",
        "parse_colors": True,
    },
}


@pytest.mark.parametrize("name", list(DRAWN_TODAY))
async def test_what_is_drawn_today_keeps_its_element(
    hass: HomeAssistant, name: str
) -> None:
    item = dashboard([text_item(**DRAWN_TODAY[name])])["items"][0]

    result = await compiled(hass, [item])

    assert result.elements == [shift_primitive(item["primitive"], 0, 0)]
    assert "exact_layout" not in result.yaml
    # It really is drawn today, so nothing had to change.
    await generate_image(360, 184, result.elements)


async def test_lines_without_an_anchor_keep_their_element(hass: HomeAssistant) -> None:
    item = text_item(**TYPED)
    del item["primitive"]["anchor"]

    result = await compiled(hass, [item])

    assert "exact_layout" not in result.elements[0]


@needs_exact_text
async def test_the_code_view_shows_how_the_lines_are_drawn(hass: HomeAssistant) -> None:
    result = await compiled(hass, [text_item(anchor="lt", **TYPED)])

    assert "exact_layout: true" in result.yaml


async def test_without_the_new_libraries_only_that_text_is_left_out(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(prepared_primitives, "supports_exact_text", lambda: False)
    failing = text_item(anchor="rt", rotation=20, **TYPED)
    other = {**text_item(value="Other"), "id": "other", "name": "text_2"}
    value = dashboard([failing, other])

    rendered = await async_render_dashboard(
        hass, value, for_device=False, with_margin=True
    )

    (warning,) = rendered.compiled.warnings
    assert warning.as_dict() == {
        "code": "text_anchor_unsupported",
        "itemId": "label",
        "itemName": "text_1",
        "anchor": "rt",
    }
    assert [element["value"] for element in rendered.compiled.elements] == ["Other"]
    assert set(rendered.compiled.item_bounds) == {"label", "other"}
    assert same_picture(
        await received_by_the_display(hass, value),
        await received_by_the_display(hass, dashboard([other])),
    )


@needs_exact_text
async def test_text_is_measured_outside_the_event_loop_by_one_measurer(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    threads: list[int] = []
    measurer = odl_layout.TextMeasurer

    def recorded(*arguments: Any) -> Any:
        threads.append(threading.get_ident())
        return measurer(*arguments)

    monkeypatch.setattr(exact_text.odl_layout, "TextMeasurer", recorded)
    second = {**text_item(anchor="rb", **TYPED), "id": "second", "name": "text_2"}

    await compiled(hass, [text_item(anchor="lt", **TYPED), second])

    assert len(threads) == 1
    assert threads[0] != threading.get_ident()


@needs_exact_text
def test_fitting_reports_the_axes_that_are_too_small(
    studio: OpenDisplayStudioData,
) -> None:
    element = {"type": "text", "value": "Temperature", "x": 5, "y": 6, "size": 40}
    fitter = TextFitter(studio.fonts.directories)

    fits = fitter.fit(element, width=100, height=60, min_size=10)
    fails = fitter.fit(element, width=30, height=8, min_size=16)

    assert 10 < fits.element["size"] < 40
    assert (fits.box.x, fits.box.y, fits.shortages) == (5, 6, ())
    assert fails.element["size"] == 16
    assert [(s.axis, s.available, s.required) for s in fails.shortages] == [
        ("width", 30, fails.box.width),
        ("height", 8, fails.box.height),
    ]
    assert fails.shortages[0].excess == fails.box.width - 30
