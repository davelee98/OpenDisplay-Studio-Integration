"""The agenda: every event has one line, whatever is in its texts."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import context_for, load_states, with_options
from tests.widgets.text_boxes import overlapping, text_boxes

WIDGET = "agenda"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / WIDGET)


def _elements(state: dict[str, Any]) -> list[dict[str, Any]]:
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, (360, 240))
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def test_texts_with_line_breaks_are_drawn_on_one_line() -> None:
    options = {"showLocation": True, "showCalendarLabel": True}
    state = with_options(deepcopy(STATES["two-children"]), options)
    state["sources"]["calendars"][0]["label"] = "Ola\nand Jan"
    events = state["data"]["calendars"][0]["events"]
    events[0] |= {"summary": "Swim\n2 pm", "location": "Pool\r\n2nd floor"}

    elements = _elements(state)

    texts = text_boxes(elements)
    assert {"Swim 2 pm", "Pool 2nd floor", "Ola and Jan"} <= texts.keys()
    assert overlapping(elements) == []


def test_a_location_of_blank_lines_has_no_line_of_its_own() -> None:
    state = with_options(deepcopy(STATES["two-children"]), {"showLocation": True})
    for data in state["data"]["calendars"]:
        for event in data["events"]:
            event["location"] = "\n"

    without = _elements(with_options(deepcopy(state), {"showLocation": False}))

    assert _elements(state) == without
