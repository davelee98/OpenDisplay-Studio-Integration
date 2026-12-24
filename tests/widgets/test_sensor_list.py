"""The sensor list: a long value leaves room for the name beside it."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import context_for, load_states
from tests.widgets.text_boxes import outside, overlapping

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
