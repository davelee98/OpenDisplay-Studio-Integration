"""The sensor list: a long value leaves room for the name beside it."""

from __future__ import annotations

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


def _elements(state_id: str, size: tuple[int, int]) -> list[dict[str, Any]]:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size)
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


@pytest.mark.parametrize(
    ("state_id", "size", "row", "name"),
    [
        ("polish-list", (160, 200), 3, "Garaż"),
        ("polish-list", (180, 200), 3, "Garaż"),
        ("polish-list", (250, 200), 3, "Garaż"),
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


def test_only_the_row_with_the_long_value_is_smaller() -> None:
    texts = [e for e in _elements("polish-list", (250, 200)) if e["type"] == "text"]

    *others, name, value = texts
    assert (name["value"], value["value"]) == ("Garaż", "Niedostępny")
    assert 10 <= name["size"] == value["size"] < others[0]["size"]
    assert len({text["size"] for text in others}) == 1
