"""The sensor list: a long value leaves room for the name beside it."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest

from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import context_for, load_states, with_options
from tests.widgets.text_boxes import FONTS, outside, overlapping, texts_on_bars

WIDGET = "sensor-list"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "sensor_list")


DEFAULT_SIZE = (280, 200)


def _elements(state_id: str, size: tuple[int, int]) -> list[dict[str, Any]]:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size)
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


@pytest.mark.parametrize(
    ("state_id", "size", "row", "name"),
    [
        ("polish-list", (160, 200), 3, "Garaż"),
        ("polish-list", (180, 200), 3, "Garaż"),
        ("polish-list", (250, 200), 3, "Garaż"),
        ("polish-list", DEFAULT_SIZE, 3, "Garaż"),
        ("alert-list", (166, 170), 0, "Livi"),
        ("alert-list", (167, 141), 0, "Livi"),
    ],
)
def test_a_long_value_is_whole_and_leaves_room_for_the_name(
    state_id: str, size: tuple[int, int], row: int, name: str
) -> None:
    elements = _elements(state_id, size)

    texts = [e["value"] for e in elements if e["type"] == "text"]
    assert texts[2 * row].startswith(name)
    assert not any(value.endswith("...") for value in texts[1::2])
    assert overlapping(elements) == []
    assert outside(elements, size) == []


@pytest.mark.parametrize("size", [(250, 200), DEFAULT_SIZE])
def test_only_the_row_with_the_long_value_is_smaller(size: tuple[int, int]) -> None:
    texts = [e for e in _elements("polish-list", size) if e["type"] == "text"]

    *others, name, value = texts
    assert (name["value"], value["value"]) == ("Garaż", "Niedostępny")
    assert 10 <= name["size"] == value["size"] < others[0]["size"]
    assert len({text["size"] for text in others}) == 1


@pytest.mark.parametrize("width", range(185, 286, 5))
def test_no_name_is_reduced_to_dots(width: int) -> None:
    texts = [e for e in _elements("polish-list", (width, 200)) if e["type"] == "text"]

    names = texts[::2]
    assert "..." not in [name["value"] for name in names]
    assert [name["size"] < 28 for name in names] == [False, False, False, True]


@pytest.mark.parametrize("width", range(295, 326, 5))
def test_a_row_that_shows_a_letter_of_its_name_keeps_its_size(width: int) -> None:
    texts = [e for e in _elements("polish-list", (width, 200)) if e["type"] == "text"]

    assert texts[-2]["value"].startswith("G")
    assert texts[-2]["value"].endswith("...")
    assert {text["size"] for text in texts} == {28}


@pytest.mark.parametrize(
    ("rows", "value", "keeps_its_size"),
    [(1, "nicht\nverfügbar", True), (4, "nicht verfügbar", False)],
)
def test_a_value_on_two_lines_stays_in_its_row(
    rows: int, value: str, *, keeps_its_size: bool
) -> None:
    """There is room for "S..." beside the two lines, so the name is no reason."""
    state = deepcopy(STATES["polish-list"])
    state["options"]["showIcon"] = False
    state["sources"]["entities"] = state["sources"]["entities"][:rows]
    state["data"]["entities"] = state["data"]["entities"][:rows]
    state["data"]["entities"][0] |= {
        "state": "unavailable",
        "display_state": "nicht verfügbar",
        "unit": "",
        "available": False,
    }
    size = (225, 190)
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size)
    elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)

    texts = [e for e in elements if e["type"] == "text"]
    assert texts[0]["value"].startswith("S")
    assert texts[1]["value"] == value
    assert (texts[1]["size"] == 28) is keeps_its_size
    assert overlapping(elements) == []
    assert outside(elements, size) == []


def _with_bars(
    state_id: str, size: tuple[int, int] = DEFAULT_SIZE, **options: Any
) -> list[dict[str, Any]]:
    state = with_options(STATES[state_id], {"showBars": True, **options})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size)
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def _bars(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [element for element in elements if element["type"] == "progress_bar"]


def _texts(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def test_a_list_has_no_bars_until_the_user_wants_them() -> None:
    assert _bars(_elements("alert-list", DEFAULT_SIZE)) == []


def test_all_bars_share_one_scale() -> None:
    elements = _with_bars("alert-list", min=0, max=50)

    # 22.1 °C and 48 % on it, and 71 % beyond its end.
    assert [bar["progress"] for bar in _bars(elements)] == [44, 96, 100]
    assert "71 %" in _texts(elements)


def test_the_bars_line_up() -> None:
    bars = _bars(_with_bars("alert-list"))

    assert len(bars) == 3
    assert len({(bar["x_start"], bar["x_end"]) for bar in bars}) == 1


def test_the_bar_of_an_alert_has_its_color() -> None:
    bars = _bars(_with_bars("alert-list", alertColor="red"))

    assert [bar["fill"] for bar in bars] == ["black", "black", "red"]


def test_a_row_without_a_number_has_no_bar() -> None:
    elements = _with_bars("polish-list")

    assert len(_bars(elements)) == 3
    assert _texts(elements)[-2:] == ["Garaż", "Niedostępny"]


def test_a_scale_below_zero_and_one_without_a_length() -> None:
    below = _bars(_with_bars("polish-list", min=-100, max=100))
    empty = _bars(_with_bars("polish-list", min=22, max=22))

    assert [bar["progress"] for bar in below] == [61, 62, 78]
    assert [bar["progress"] for bar in empty] == [0, 100, 100]


def test_without_names_the_bars_take_the_room() -> None:
    named = _bars(_with_bars("alert-list"))[0]
    alone = _bars(_with_bars("alert-list", showName=False))[0]

    assert alone["x_end"] - alone["x_start"] > 1.5 * (named["x_end"] - named["x_start"])


def test_a_frame_too_narrow_for_bars_shows_the_readings() -> None:
    elements = _with_bars("alert-list", (100, 80))

    assert _bars(elements) == []
    assert "48 %" in _texts(elements)


@pytest.mark.parametrize("state_id", ["alert-list", "polish-list", "attributes"])
@pytest.mark.parametrize(
    "size", [(160, 80), (200, 120), DEFAULT_SIZE, (296, 128), (160, 400), (800, 480)]
)
@pytest.mark.parametrize("options", [{}, {"showIcon": False}, {"showName": False}])
def test_nothing_overlaps_beside_a_bar(
    state_id: str, size: tuple[int, int], options: dict[str, Any]
) -> None:
    elements = _with_bars(state_id, size, **options)

    assert overlapping(elements) == []
    assert outside(elements, size) == []
    assert texts_on_bars(elements) == []
    for bar in _bars(elements):
        assert bar["x_end"] - bar["x_start"] >= 20
    values = [value for value in _texts(elements) if value[:1].isdigit()]
    assert not any(value.endswith("...") for value in values)


@pytest.mark.parametrize("font", FONTS)
@pytest.mark.parametrize(
    "size",
    [
        (200, 120),
        (240, 160),
        DEFAULT_SIZE,
        (380, 300),
        (400, 300),
        (414, 167),
        (800, 480),
    ],
)
@pytest.mark.parametrize("text_size", [None, 60])
def test_a_value_beside_a_bar_is_on_one_line_in_every_font(
    font: str, size: tuple[int, int], text_size: int | None
) -> None:
    state = deepcopy(STATES["bars"])
    for entity in state["data"]["entities"]:
        entity |= {"state": "40.7", "display_state": "40.7", "unit": "µg/m³"}
    state["options"] |= {"font": font, "textSize": text_size}
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size)

    elements = render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)

    texts = _texts(elements)
    assert len(_bars(elements)) == 5
    assert texts[1::2] == ["40.7 µg/m³"] * 5
    if size[0] >= 380:
        assert texts[::2] == ["Living room", "Bedroom", "Office", "Bathroom", "Kitchen"]
