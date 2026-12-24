"""Only Inklets reusing a source show a clock, even when several picks are old."""

from __future__ import annotations

from dataclasses import replace
from typing import Any

import pytest

from custom_components.opendisplay_studio.sdk.layout_overflow import (
    render_with_overflows,
)
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import context_for, draw, load_states, with_options

from .test_catalog import anchors_inside, sizes, widget_folder


def uses_data(widget_id: str) -> bool:
    definition = DEFAULT_REGISTRY.definition(widget_id)
    return bool(definition.get("homeData")) or any(
        source.get("data") for source in definition.get("sources", [])
    )


@pytest.mark.parametrize(
    "widget_id", sorted(filter(uses_data, DEFAULT_REGISTRY.widget_types))
)
@pytest.mark.parametrize(
    ("size", "options"),
    [
        ("min", {"showFrame": True}),
        ("default", {"showFrame": False}),
        ("default", {"showFrame": True, "color": "white", "background": "black"}),
    ],
)
async def test_a_clock_has_its_own_space_below_the_content(
    widget_id: str, size: str, options: dict[str, Any]
) -> None:
    states = load_states(widget_folder(widget_id))
    state = next(state for state in states.values() if any(state["data"].values()))
    dimensions = sizes(widget_id)[size]
    context = context_for(
        DEFAULT_REGISTRY, widget_id, with_options(state, options), dimensions
    )
    times = {key: [context.now] * len(picks) for key, picks in context.data.items()}
    old = replace(context, old_data=times)
    image, elements = await draw(old, DEFAULT_REGISTRY.renderer(widget_id))

    (clock,) = [e for e in elements if e.get("value") == "clock-alert-outline"]
    index = elements.index(clock)
    strip = elements[index - 1]
    top = strip["y_start"]
    width, height = dimensions
    assert anchors_inside(elements[: index - 1], (width, top)) == []
    assert strip["y_end"] == height - 1
    assert len(image.crop((0, 0, width, top)).getcolors()) > 1
    right = elements[index + 1]["x"] if index + 1 < len(elements) else width
    glyph = image.crop((0, top, right, height))
    assert len(glyph.getcolors()) == 2
    if width == 24:
        assert elements[-1] == clock


@pytest.mark.parametrize(
    ("language", "label"),
    [
        ("en", "Some data is old"),
        ("de", "Einige Daten sind veraltet"),
        ("pl", "Część danych jest nieaktualna"),
    ],
)
async def test_one_old_pick_marks_the_list_once(language: str, label: str) -> None:
    state = load_states(widget_folder("sensor-list"))["alert-list"]
    context = context_for(
        DEFAULT_REGISTRY, "sensor-list", {**state, "language": language}, (400, 240)
    )
    renderer = DEFAULT_REGISTRY.renderer("sensor-list")
    fresh = replace(context, old_data={"entities": [None, None, None]})
    assert renderer(fresh) == renderer(context)
    old = replace(context, old_data={"entities": [None, context.now, None]})

    image, elements = await draw(old, renderer)

    values = [element.get("value") for element in elements]
    assert values.count(label) == values.count("clock-alert-outline") == 1
    assert {"Hall", "Garage", "Living room"} <= set(values)
    text = elements[-1]
    assert text["value"] == label
    assert len(image.crop((text["x"], text["y"], 400, 240)).getcolors()) == 2


async def test_the_last_collection_date_clears_the_frame_above_the_strip() -> None:
    widget_id = "waste-collection"
    state = load_states(widget_folder(widget_id))["four-bins"]
    context = context_for(DEFAULT_REGISTRY, widget_id, state, sizes(widget_id)["min"])
    old = replace(context, old_data={"bins": [context.now, None, None, None]})

    image, elements = await draw(old, DEFAULT_REGISTRY.renderer(widget_id))

    top = elements[0]["y_end"]
    assert image.crop((8, top - 2, 75, top)).getcolors() == [(134, (255, 255, 255))]


async def test_a_charged_battery_still_has_fill_above_the_clock() -> None:
    widget_id = "battery"
    states = load_states(widget_folder(widget_id))
    pictures = []
    for state in ("charged", "empty"):
        context = context_for(
            DEFAULT_REGISTRY, widget_id, states[state], sizes(widget_id)["min"]
        )
        old = replace(context, old_data={"entities": [context.now]})
        image, _ = await draw(old, DEFAULT_REGISTRY.renderer(widget_id))
        pictures.append(image)
    assert pictures[0] != pictures[1]


def test_every_lesson_fits_above_the_warning_at_minimum_size() -> None:
    widget_id = "school-timetable"
    state = load_states(widget_folder(widget_id))["school-week"]
    context = context_for(DEFAULT_REGISTRY, widget_id, state, sizes(widget_id)["min"])
    old = replace(context, old_data={"calendars": [context.now]})

    elements, overflows = render_with_overflows(
        DEFAULT_REGISTRY.renderer(widget_id), old
    )

    assert any(element.get("value") == "Biologia" for element in elements)
    assert overflows == []
