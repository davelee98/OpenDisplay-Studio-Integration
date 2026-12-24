"""The section title shows one line of plain text, whatever it is and however long."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio import measure
from custom_components.opendisplay_studio.measure import primitive_box, text_lines
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.options import normalize_options
from scripts.widget_devkit.scenario import catalog_sizes, context_for, draw
from tests.test_widgets import compile_widget, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from PIL import Image

    from custom_components.opendisplay_studio.odl import WidgetContext

WIDGET = "section-title"
SIZES = catalog_sizes(DEFAULT_REGISTRY, WIDGET)
FLAT = (400, 30)
REGION = (400, 240)
TALL = (160, 400)
LONG = "Everything that happens in our house this week and all of the next one"
WORD = "Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen" * 3
FONTS = ["ppb.ttf", "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"]
RENDERER = DEFAULT_REGISTRY.renderer(WIDGET)
# Room around the frame shows what would leave it.
MARGIN = 40


def context_of(
    text: str = "",
    frame: tuple[int, int] = SIZES["default"],
    language: str = "en",
    **options: Any,
) -> WidgetContext:
    state = {
        "language": language,
        "now": datetime(2026, 9, 30, 8, 5, tzinfo=UTC),
        "options": {"text": text, **options},
        "sources": {},
        "data": {},
    }
    return context_for(DEFAULT_REGISTRY, WIDGET, state, frame)


def elements_of(*arguments: Any, **options: Any) -> dict[str, dict[str, Any]]:
    """Return the drawn elements by type; a heading has at most one of each."""
    elements = render_in_font(RENDERER, context_of(*arguments, **options))
    by_type = {element["type"]: element for element in elements}
    assert len(by_type) == len(elements)
    return by_type


def shown_text(*arguments: Any, **options: Any) -> str:
    value: str = elements_of(*arguments, **options)["text"]["value"]
    return value


async def surrounded_picture(context: WidgetContext) -> Image.Image:
    """Return the picture of a heading with empty room around its frame."""
    elements = render_in_font(RENDERER, context)
    moved = [
        {
            key: value + MARGIN if key in {"x", "y", "x_start", "y_start"} else value
            for key, value in element.items()
        }
        for element in elements
    ]
    for element in moved:
        for key in ("x_end", "y_end"):
            if key in element:
                element[key] += MARGIN
    box = context.box
    around = Box(0, 0, box.width + 2 * MARGIN, box.height + 2 * MARGIN)
    image, _ = await draw(replace(context, box=around), lambda _: moved)
    return image


def ink_box(image: Image.Image) -> tuple[int, int, int, int] | None:
    """Return the corners of what is drawn, without the room around the frame."""
    ink = image.convert("L").point(lambda level: 255 - level).getbbox()
    if ink is None:
        return None
    left, top, right, bottom = ink
    return left - MARGIN, top - MARGIN, right - MARGIN, bottom - MARGIN


def test_a_heading_is_the_text_with_a_line_under_it() -> None:
    elements = elements_of("Living room")

    assert set(elements) == {"text", "line"}
    assert elements["text"]["value"] == "Living room"
    text = primitive_box(elements["text"], SIZES["default"])
    assert elements["line"]["y_start"] >= text.bottom


@pytest.mark.parametrize(
    ("language", "word"), [("en", "Title"), ("de", "Titel"), ("pl", "Tytuł")]
)
@pytest.mark.parametrize("empty", ["", "   ", "\n"])
def test_without_a_text_it_shows_a_word_in_the_language(
    empty: str, language: str, word: str
) -> None:
    assert shown_text(empty, language=language) == word


@pytest.mark.parametrize(
    "text",
    [
        "[red]Hot[/red]",
        "[",
        "{{ states('sun.sun') }}",
        "{% if %}",
        "{title}",
        "50 % & <b>",
        "Küche ☕ 🏠👨‍👩‍👧",
        "مرحبا",
        "\u200b",
        "\x00",
    ],
)
async def test_the_text_is_drawn_as_it_is(hass: HomeAssistant, text: str) -> None:
    item = widget_item(WIDGET, options={"text": text})
    item["frame"] = {**item["frame"], "width": 480, "height": 48}

    compiled = await compile_widget(hass, item)

    texts = [e["value"] for e in compiled.elements if e["type"] == "text"]
    assert texts == [text]
    assert compiled.warnings == []
    await draw(context_of(text), RENDERER)


async def test_square_brackets_do_not_color_the_text() -> None:
    image, _ = await draw(context_of("[red]Hot[/red]"), RENDERER)

    colors = {color for _, color in image.getcolors(maxcolors=1 << 16)}
    assert colors == {(0, 0, 0), (255, 255, 255)}


@pytest.mark.parametrize("text", ["Living\nroom", " Living \r\n room ", "Living\troom"])
def test_a_line_break_becomes_a_space(text: str) -> None:
    assert shown_text(text) == "Living room"


def test_a_long_title_gets_smaller_and_is_then_cut() -> None:
    short = elements_of("Garden")["text"]
    longer = elements_of("Upcoming events and tasks")["text"]
    cut = elements_of(LONG)["text"]

    assert longer["value"] == "Upcoming events and tasks"
    assert cut["size"] == 12 < longer["size"] < short["size"]
    assert cut["value"].endswith("…")
    assert LONG.startswith(cut["value"].removesuffix("…"))


def test_titles_of_different_lengths_have_the_same_size_while_they_fit() -> None:
    sizes = {
        elements_of(title)["text"]["size"] for title in ("Garden", "Bath", "Kitchen")
    }

    assert len(sizes) == 1


def test_the_size_option_makes_the_title_smaller() -> None:
    small, medium, automatic = (
        elements_of("Garden", size=size)["text"]["size"]
        for size in ("small", "medium", "auto")
    )

    assert small < medium < automatic


def test_a_new_one_is_only_a_text_and_a_line() -> None:
    assert set(elements_of("Garden")) == {"text", "line"}


def test_the_icon_is_in_front_of_the_text() -> None:
    elements = elements_of("Garden", icon="mdi:tree")

    assert elements["icon"]["value"] == "mdi:tree"
    icon = primitive_box(elements["icon"], SIZES["default"])
    text = primitive_box(elements["text"], SIZES["default"])
    assert icon.right < text.x


@pytest.mark.parametrize("icon", [["mdi:tree"], [], None, 3, "x" * 257])
def test_an_icon_that_is_no_name_is_rejected_when_it_is_stored(icon: object) -> None:
    manifest = DEFAULT_REGISTRY.package(WIDGET).manifest

    with pytest.raises(DashboardValidationError, match=r"widget\.options\.icon"):
        normalize_options(manifest, {"icon": icon})


@pytest.mark.parametrize("name", ["mdi:no-such-icon", "phu:eggs", "mdi:", " "])
async def test_an_icon_that_cannot_be_drawn_is_left_out(name: str) -> None:
    _, elements = await draw(context_of("Garden", icon=name), RENDERER)

    assert "icon" not in {element["type"] for element in elements}


def test_the_line_can_be_off() -> None:
    with_line = elements_of("Garden")
    without_line = elements_of("Garden", showLine=False)

    assert "line" not in without_line
    assert without_line["text"]["size"] > with_line["text"]["size"]


@pytest.mark.parametrize("icon", ["", "mdi:square"])
async def test_the_alignment_moves_the_title_and_not_the_line(icon: str) -> None:
    spaces = {}
    lines = set()
    for align in ("left", "center", "right"):
        options = {"align": align, "icon": icon, "showFrame": False}
        elements = elements_of("Garden", **options)
        lines.add((elements["line"]["x_start"], elements["line"]["x_end"]))
        context = context_of("Garden", showLine=False, **options)
        ink = ink_box(await surrounded_picture(context))
        assert ink is not None
        spaces[align] = ink[0], context.box.width - ink[2]

    ((start, end),) = lines
    # Letters and icons have a little room of their own at their sides.
    assert 0 <= spaces["left"][0] - start <= 5
    assert 0 <= spaces["right"][1] - (SIZES["default"][0] - 1 - end) <= 5
    assert abs(spaces["center"][0] - spaces["center"][1]) <= 5


@pytest.mark.parametrize("font", FONTS)
@pytest.mark.parametrize("text", ["", "Święty Ąg", LONG, WORD, "W" * 4096])
@pytest.mark.parametrize("icon", ["", "mdi:square"])
@pytest.mark.parametrize(
    "switches",
    [
        {"showLine": show_line, "showFrame": framed}
        for show_line in (True, False)
        for framed in (True, False)
    ],
)
@pytest.mark.parametrize("size", ["auto", "medium", "small"])
def test_nothing_overlaps_or_leaves_the_frame(
    size: str, icon: str, text: str, font: str, switches: dict[str, bool]
) -> None:
    options = {"icon": icon, "font": font, "size": size, **switches}
    show_line = switches["showLine"]
    for frame in (*SIZES.values(), FLAT, REGION, TALL, (800, 480), (200, 24)):
        for align in ("left", "center", "right"):
            elements = elements_of(text, frame, align=align, **options)
            title = elements["text"]
            box = primitive_box(title, frame)
            assert len(text_lines(title)) == 1
            assert box.x >= 0
            assert box.y >= 0
            assert box.right <= frame[0]
            assert box.bottom <= frame[1]
            assert ("line" in elements) == show_line
            assert ("icon" in elements) == bool(icon)
            if show_line:
                assert box.bottom <= elements["line"]["y_start"] < frame[1]
            if icon:
                assert primitive_box(elements["icon"], frame).right <= box.x


SMALL_SIDES = (2, 6, 10, 14, 18, 24, 31, 46, 80)


@pytest.mark.parametrize("text", ["", LONG])
@pytest.mark.parametrize("framed", [True, False])
@pytest.mark.parametrize("width", [*SMALL_SIDES, 400])
@pytest.mark.parametrize("height", [*SMALL_SIDES, 240])
async def test_a_tiny_frame_leaves_out_what_does_not_fit(
    width: int, height: int, text: str, *, framed: bool
) -> None:
    context = context_of(text, (width, height), icon="mdi:square", showFrame=framed)

    ink = ink_box(await surrounded_picture(context))

    if ink is not None:
        assert ink[0] >= 0
        assert ink[1] >= 0
        assert ink[2] <= width
        assert ink[3] <= height


def test_a_small_frame_loses_the_line_then_the_icon_and_the_text_last() -> None:
    def shown(width: int, height: int) -> set[str]:
        frame = (width, height)
        return set(elements_of("Garden", frame, icon="mdi:tree", showFrame=False))

    assert shown(80, 24) == {"icon", "text", "line"}
    assert shown(80, 19) == {"icon", "text"}
    assert shown(24, 24) == {"text", "line"}
    assert shown(80, 8) == set()


@pytest.mark.parametrize("font", FONTS)
@pytest.mark.parametrize("title", ["Święty Ąg", LONG, WORD, "Bad"])
@pytest.mark.parametrize("height", [14, 24, 40, 80])
def test_the_icon_stays_from_the_smallest_size_on(
    height: int, title: str, font: str
) -> None:
    for frame in ((80, max(24, height)), (80, 480)):
        for text in (title, "WWWW WWWW"):
            assert "icon" in elements_of(text, frame, icon="mdi:sofa", font=font)


@pytest.mark.parametrize("font", FONTS)
@pytest.mark.parametrize("title", ["Święty Ąg", LONG, WORD, "Bad"])
@pytest.mark.parametrize("height", [14, 24, 40, 80])
def test_an_icon_never_leaves_less_than_three_letters_of_the_title(
    height: int, title: str, font: str
) -> None:
    for width in range(8, 100):
        elements = elements_of(title, (width, height), icon="mdi:sofa", font=font)
        if "icon" in elements:
            shown = elements["text"]["value"]
            assert shown == title or len(shown) >= len("abc…")


@pytest.mark.parametrize("text", ["Living room", "W" * 4096])
@pytest.mark.parametrize("frame", [(400, 300), (800, 480), (1600, 1200)])
def test_a_large_frame_needs_few_measurements(
    frame: tuple[int, int], text: str
) -> None:
    measure._measured_size.cache_clear()

    elements_of(text, frame, icon="mdi:sofa")

    assert measure._measured_size.cache_info().misses <= 60
