"""The same clock reaches every Inklet and every destination."""

from __future__ import annotations

import pytest

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.data_providers.resolver import HOME
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import with_datetimes
from tests.test_failing_sources import MANIFEST, PROVIDER, READ_BOOK
from tests.test_items import dashboard
from tests.test_output_matches_preview import same_picture
from tests.test_reliability import install, preview, saved_picture, sent_picture
from tests.test_widgets import package, texts, widget_item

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

    async def read(_provider, _hass, source_id, *_):
        return readings[source_id]

    # On the class: undone on the object, which all tests share, it would stay there.
    for provider in DEFAULT_REGISTRY.providers.values():
        monkeypatch.setattr(type(provider), "async_fetch", read)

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


PROVIDER_CLOCK = """
from opendisplay_studio.sdk import text


def render(context):
    source = context.data["books"][0]
    clock = "24" if context.options["use24h"] else "12"
    return [text(source["clock"] + "/" + clock, x=context.box.x, y=context.box.y)]


RENDERER = render
"""


@pytest.fixture
def clock_registry(studio, hass, tmp_path):
    manifest = (
        MANIFEST.partition("options:")[0]
        + """
options:
  - section: clock
    fields:
      - key: use24h
        label: Clock
        default: true
        selector: { boolean: {} }
data:
  "shelf:books":
    use24h: "@options.use24h"
"""
    )
    directory = package(tmp_path, "shelf", manifest, PROVIDER_CLOCK)
    (directory / "provider.py").write_text(PROVIDER, encoding="utf-8")
    install(studio, tmp_path)

    async def clock_for(_source, params, _language):
        return {"clock": "24" if params["use24h"] else "12"}

    hass.data[READ_BOOK] = clock_for
    return studio.widgets


@pytest.mark.parametrize(
    ("clock", "stored", "expected"),
    [
        ("12", True, "12/12"),
        ("24", False, "24/24"),
        (None, True, "24/24"),
        (None, False, "12/12"),
    ],
)
async def test_provider_and_renderer_share_the_clock(
    clock_registry, hass, clock, stored, expected
):
    item = widget_item(
        "shelf", sources={"books": [{"id": "dune"}]}, options={"use24h": stored}
    )
    value = dashboard([item])
    if clock:
        value["timeFormat"] = clock
    checked = validate_dashboard(value, clock_registry)
    rendered = await async_compile_dashboard(hass, checked, clock_registry)
    assert texts(rendered) == [expected]
    assert checked["items"][0]["widget"]["options"]["use24h"] is stored
