"""The same clock reaches every Inklet and every destination."""

from __future__ import annotations

import pytest

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.data_providers.resolver import HOME
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import with_datetimes
from tests.test_items import dashboard
from tests.test_output_matches_preview import same_picture
from tests.test_reliability import preview, saved_picture, sent_picture
from tests.test_widgets import texts, widget_item

from .test_catalog import STATES, sizes

CLOCKS = {
    "agenda": "one-event",
    "calendar": "upcoming",
    "clock": "only-time",
    "history-chart": "one-temperature",
    "hourly-weather-chart": "rain-in-the-afternoon",
    "room-status": "busy",
    "school-timetable": "school-week",
    "sun-and-moon": "both",
    "todo-list": "two-lists",
    "weather": "hourly-details",
}


@pytest.mark.parametrize("widget", CLOCKS)
async def test_all_outputs_use_the_dashboard_clock(
    hass, freezer, call, monkeypatch, widget
):
    state = with_datetimes(STATES[widget][CLOCKS[widget]])
    freezer.move_to(state["now"])
    await hass.config.async_set_time_zone("Europe/Warsaw")
    sources = state["sources"]
    readings = {
        pick["id"]: data
        for key, values in state["data"].items()
        for pick, data in zip(sources.get(key, [{"id": HOME}]), values, strict=True)
    }

    async def read(_hass, source_id, *_):
        return readings[source_id]

    for provider in DEFAULT_REGISTRY.providers.values():
        monkeypatch.setattr(provider, "async_fetch", read)

    width, height = sizes(widget)["default"]
    frame = {"x": 0, "y": 0, "width": width, "height": height}
    options = state["options"]
    pictures = {}
    for clock in ("12", "24"):
        local = dict(options)
        if widget != "weather":
            local["use24h"] = clock == "12"
        item = widget_item(widget, frame=frame, options=local, sources=sources)
        value = dashboard([item])
        value["display"]["deviceId"] = "device-1"
        value["language"] = state["language"]
        value["timeFormat"] = clock
        shown, warnings = await preview(hass, call, value)
        assert not warnings
        assert same_picture(shown, await saved_picture(hass, value))
        assert same_picture(shown, await sent_picture(hass, call, value))
        pictures[clock] = shown
    assert not same_picture(pictures["12"], pictures["24"])
    del value["timeFormat"]
    legacy, _ = await preview(hass, call, value)
    assert same_picture(legacy, pictures["24" if widget == "weather" else "12"])


@pytest.mark.parametrize(("clock", "shown"), [("12", "4:00 PM"), ("24", "16:00")])
async def test_editor_examples_use_the_dashboard_clock(hass, clock, shown):
    item = widget_item(
        "agenda",
        options={"use24h": clock == "12"},
        frame={"x": 0, "y": 0, "width": 500, "height": 300},
    )
    value = validate_dashboard(
        {**dashboard([item]), "timeFormat": clock}, DEFAULT_REGISTRY
    )
    editor = await async_compile_dashboard(hass, value, DEFAULT_REGISTRY, examples=True)
    assert shown in texts(editor)
    assert shown not in editor.yaml
