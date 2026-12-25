"""
Every built-in widget becomes elements that can be saved and look the same.

The smallest and the default size are drawn, each in another palette. Run with
`EVERY_SIZE=1` for larger and flat ones too, also on a very large display.
"""

from __future__ import annotations

import os
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.automatic_layout import Arrangement
from custom_components.opendisplay_studio.converted_widget import (
    ConversionError,
    DrawnWidget,
    converted_widget,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.element_check import checked_elements
from custom_components.opendisplay_studio.flatten import (
    flatten_items,
    translate_elements,
)
from custom_components.opendisplay_studio.items import MAX_ITEMS
from custom_components.opendisplay_studio.odl import Box, DisplayContext
from custom_components.opendisplay_studio.prepared_primitives import prepare_primitives
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widget_fit import inside
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.manifest import is_awaiting_source
from custom_components.opendisplay_studio.widgets.options import option_defaults
from scripts.widget_devkit.scenario import context_for, picture_of, with_options
from tests.test_items import dashboard

from .test_catalog import STATES, sizes
from .test_hidden_options import FIELDS, making_shown, values_of

if TYPE_CHECKING:
    from collections.abc import Iterator

    from custom_components.opendisplay_studio.odl import WidgetContext

type Element = dict[str, Any]

# The palette for each size, so that both are tried without drawing all of it twice.
USUAL = {"min": "spectra6", "default": "bw"}
FURTHER = {"large": "bwr", "small": "bw", "flat": "bwy", "huge": "bwry"}
UNUSUAL_SIZES = {"small": (150, 100), "flat": (1200, 160), "huge": (1600, 1200)}
PALETTES = USUAL | (FURTHER if os.environ.get("EVERY_SIZE") else {})
# The Inklet is not at the corner, so that each place has to be moved.
OFFSET = (13, 29)
TYPE_NAMES = {name: name for name in DEFAULT_PRIMITIVES.types}
CASES = [
    pytest.param(widget_id, state_id, size, id=f"{widget_id}-{state_id}-{size}")
    for widget_id, states in STATES.items()
    for state_id, state in states.items()
    for size in PALETTES
    # Without a source there is only a prompt to choose one, which is not converted.
    if not is_awaiting_source(DEFAULT_REGISTRY.definition(widget_id), state["sources"])
]


def drawn_elements(widget_id: str, context: WidgetContext) -> list[Element]:
    """Return what the compiler takes over of an Inklet, on the display."""
    elements = checked_elements(
        render_in_font(DEFAULT_REGISTRY.renderer(widget_id), context)
    )
    kept = [element for element in elements if inside(context.box, element)]
    return translate_elements(kept, *OFFSET)


def saved_elements(
    group: dict[str, Any], display: DisplayContext, palette: str
) -> list[Element]:
    """Return what is drawn for the group in a dashboard that was saved."""
    value = dashboard([group])
    value["display"] |= {
        "width": display.width,
        "height": display.height,
        "palette": palette,
    }
    placed = flatten_items(validate_dashboard(value, DEFAULT_REGISTRY)["items"])
    prepared = prepare_primitives(placed, (display.width, display.height))
    return [
        element
        for primitive in prepared.values()
        if (element := primitive.element) is not None
    ]


async def assert_same_as_elements(
    hass: Any, widget_id: str, state: dict[str, Any], size_name: str
) -> None:
    """Convert a widget and compare the pictures, unless its refusal is known."""
    size = (sizes(widget_id) | UNUSUAL_SIZES)[size_name]
    palette = PALETTES[size_name]
    context = context_for(DEFAULT_REGISTRY, widget_id, state, size, palette)
    elements = drawn_elements(widget_id, context)
    frame = Box(*OFFSET, *size)
    display = DisplayContext(
        width=max(64, frame.right),
        height=max(64, frame.bottom),
        palette=palette,
        background="white",
        accent_color=context.display.accent_color,
    )
    item = {
        "id": "w",
        "name": widget_id,
        "kind": "widget",
        "locked": False,
        "hidden": False,
    }
    widget = DrawnWidget(item, frame, frame, elements, [item], Arrangement())

    try:
        group = await hass.async_add_executor_job(
            converted_widget, widget, DEFAULT_REGISTRY, display, TYPE_NAMES
        )
    except ConversionError as refusal:
        assert_known(refusal, widget_id, size_name, len(elements))
        return

    whole = (display.width, display.height)
    before = await picture_of(context, elements, whole)
    saved = await hass.async_add_executor_job(saved_elements, group, display, palette)
    after = await picture_of(context, saved, whole)
    assert before.tobytes() == after.tobytes()


def assert_known(
    refusal: ConversionError, widget_id: str, size_name: str, count: int
) -> None:
    """Only a year of history is too much, and letters are too tall when huge."""
    if refusal.code == "too_many_elements":
        assert widget_id == "history-chart"
        assert count > refusal.details["room"] == MAX_ITEMS - 1
        return
    assert (refusal.code, size_name) == ("cannot_be_stored", "huge")
    assert refusal.details["reason"] == "out_of_range"
    assert refusal.details["element"] in {"text", "icon"}
    assert refusal.details["value"] > refusal.details["maximum"] == 256


@pytest.mark.parametrize(("widget_id", "state_id", "size_name"), CASES)
async def test_a_built_in_widget_looks_the_same_as_elements(
    hass: Any, widget_id: str, state_id: str, size_name: str
) -> None:
    state = deepcopy(STATES[widget_id][state_id])

    await assert_same_as_elements(hass, widget_id, state, size_name)


def option_cases() -> Iterator[Any]:
    """Give each value of each option that the first state of a widget does not have."""
    for widget_id, fields in FIELDS.items():
        states = STATES[widget_id].values()
        manifest = DEFAULT_REGISTRY.definition(widget_id)
        state = next(
            s for s in states if not is_awaiting_source(manifest, s["sources"])
        )
        used = option_defaults(manifest) | state["options"]
        for key, field in fields.items():
            for value in values_of(field):
                if value != used.get(key):
                    chosen = with_options(state, making_shown(widget_id, key))
                    changed = with_options(chosen, {key: value})
                    case_id = f"{widget_id}-{key}-{value}"
                    yield pytest.param(widget_id, changed, id=case_id)


@pytest.mark.parametrize(("widget_id", "state"), option_cases())
async def test_every_option_can_be_converted(
    hass: Any, widget_id: str, state: dict[str, Any]
) -> None:
    await assert_same_as_elements(hass, widget_id, state, "default")
