"""Recorded steps, gaps and scales of the History chart."""

from __future__ import annotations

import asyncio
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from itertools import combinations
from threading import current_thread, main_thread
from types import SimpleNamespace
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.data_providers.entity_history import (
    EntityHistoryProvider,
)
from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.sdk.charts import full_hours
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import context_for, load_states, with_options
from tests.test_widgets import compile_widget, texts, widget_item
from tests.widgets.test_catalog import widget_folder
from tests.widgets.test_hourly_weather_chart import assert_inside, overlap

WIDGET = "history-chart"
STATES = load_states(widget_folder(WIDGET))
ENTITY = "sensor.power"


async def test_no_recorder(hass):
    result = await EntityHistoryProvider().async_fetch(
        hass, ENTITY, {"runs": True}, "en"
    )
    assert result["runs"] == result["points"] == []


async def test_busy_recorder_keeps_peaks_and_gaps_off_the_event_loop(hass):
    hass.config.components.add("recorder")
    start = datetime(2026, 1, 1, tzinfo=UTC)

    class Record:
        def __init__(self, index):
            self.last_changed = start + timedelta(seconds=index)
            self.index = index

        @property
        def state(self):
            assert current_thread() is not main_thread()
            return {1: "2000", 30000: "unavailable"}.get(self.index, "3")

    records = [Record(index) for index in range(60000)]
    recorder = SimpleNamespace(async_add_executor_job=asyncio.to_thread)
    with (
        patch("homeassistant.components.recorder.get_instance", return_value=recorder),
        patch(
            "homeassistant.components.recorder.history.get_significant_states",
            return_value={ENTITY: records},
        ),
    ):
        result = await EntityHistoryProvider().async_fetch(
            hass, ENTITY, {"runs": True}, "en"
        )
    before, after = result["runs"]
    assert len(before) + len(after) <= 480
    assert max(point["value"] for point in before) == 2000
    assert before[-1]["datetime"] < after[0]["datetime"]
    assert len(result["points"]) == 240


def elements(state_id, frame=(400, 200), language="en", **options):
    state = with_options({**STATES[state_id], "language": language}, options)
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, frame, "spectra6")
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize(
    "state_id", ["four-rooms", "temperature-and-humidity", "week-polish", "power"]
)
def test_labels_fit(state_id, language):
    for width in (200, 225, 296, 400, 800):
        for height in (100, 125, 160, 200, 400):
            frame = (width, height)
            drawn = elements(state_id, frame, language)
            assert_inside(drawn, frame)
            labels = [primitive_box(e, frame) for e in drawn if e["type"] == "text"]
            assert len(labels) >= 4
            assert not any(overlap(*pair) for pair in combinations(labels, 2)), frame


def test_no_numbers():
    assert "No history yet" in [e.get("value") for e in elements("no-history")]


@pytest.mark.parametrize(
    ("month", "day", "hours"), [(3, 29, [1, 3, 4]), (10, 25, [2, 2, 3])]
)
def test_clock_changes(month, day, hours):
    start = datetime(2026, month, day, tzinfo=UTC).timestamp()
    assert [
        tick.local.hour
        for tick in full_hours(start, start + 7200, ZoneInfo("Europe/Berlin"))
    ] == hours


def test_quarter_hour_zone():
    start = datetime(2026, 1, 1, tzinfo=UTC).timestamp()
    ticks = full_hours(start, start + 7200, ZoneInfo("Asia/Kathmandu"))
    assert ticks[0].moment == start + 900
    assert len(ticks) == 2
    assert all(tick.local.minute == 0 for tick in ticks)


def curves(drawn):
    return [
        e for e in drawn if e["type"] == "line" and e["width"] > 1 and e["y_start"] > 45
    ]


def test_steps_hold_until_the_next_change():
    lines = curves(elements("one-temperature"))
    assert lines
    assert all(e["x_start"] == e["x_end"] or e["y_start"] == e["y_end"] for e in lines)
    assert any(e["y_start"] != e["y_end"] for e in lines)
    assert len(curves(elements("flat"))) == 1


def test_a_gap_is_left_across_an_outage():
    assert all(
        not (e["x_start"] <= 210 <= e["x_end"]) for e in curves(elements("outage"))
    )


def test_missing_first_source_keeps_the_second_style():
    drawn = elements("one-without-history", (800, 400))
    labels = [e["value"] for e in drawn if e["type"] == "text"]
    assert "Hall Unavailable" in labels
    assert "Kitchen 21.5 °C" in labels
    assert {e["fill"] for e in curves(drawn)} == {"blue"}
    assert any(e.get("dashed") for e in curves(drawn))


def test_old_history_ends_before_now():
    state = STATES["old-data"]
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, (400, 200))
    assert context.old_data_from("entities") is not None
    assert context.data["entities"][0]["available"]
    assert max(e["x_end"] for e in curves(elements("old-data"))) < 320
    assert max(e["x_end"] for e in curves(elements("one-temperature"))) > 380


def test_four_patterns_in_black_and_white():
    lines = curves(elements("four-rooms"))
    assert {e["fill"] for e in lines} == {"black"}
    assert {(e.get("dash_length"), e.get("space_length")) for e in lines} == {
        (None, None),
        (12, 9),
        (1, 8),
        (12, 15),
        (1, 26),
    }


@pytest.mark.parametrize(
    ("low", "high"),
    [(0.02, 0.03), (-100000, 100000), (-2, -2), (50, 10), (float("nan"), float("inf"))],
)
def test_limits_never_hide_a_value(low, high):
    drawn = elements("flat", low=low, high=high)
    numbers = [float(e["value"]) for e in drawn if e.get("anchor") == "rm"]
    assert min(numbers) <= 8 <= max(numbers)
    assert min(numbers) < max(numbers)


def test_one_hour_has_quarter_hours():
    labels = [e.get("value") for e in elements("flat", hours=1)]
    assert "11:15" in labels
    assert "11:45" in labels


async def test_a_dashboard_reads_constant_history_and_uses_the_picked_label(hass):
    hass.config.components.add("recorder")
    hass.states.async_set(ENTITY, "100000", {"unit_of_measurement": "W"})
    item = widget_item(
        WIDGET, sources={"entities": [{"id": ENTITY, "label": "Kitchen"}]}
    )
    record = SimpleNamespace(
        last_changed=datetime.now(UTC) - timedelta(hours=2), state="100000"
    )
    recorder = SimpleNamespace(async_add_executor_job=asyncio.to_thread)
    with (
        patch("homeassistant.components.recorder.get_instance", return_value=recorder),
        patch(
            "homeassistant.components.recorder.history.get_significant_states",
            return_value={ENTITY: [record]},
        ),
    ):
        drawn = await compile_widget(hass, item)
    assert "Kitchen 100000 W" in texts(drawn)
    assert "100000.1W" in texts(drawn)
    assert curves(drawn.elements)


def test_long_units_leave_room_for_both_scales():
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, STATES["temperature-and-humidity"], (200, 100)
    )
    for index, data in enumerate(context.data["entities"]):
        data["unit"] = "kilowatt hours per square metre" + str(index)
    drawn = DEFAULT_REGISTRY.renderer(WIDGET)(context)
    assert_inside(drawn, (200, 100))
    assert len([e for e in drawn if e["type"] == "text"]) >= 6


@pytest.mark.parametrize("font", ["BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"])
def test_short_windows_at_the_minimum(font):
    for hours in (1, 2, 3, 4, 12, 24, 48, 168):
        frame = (200, 100)
        drawn = elements(
            "temperature-and-humidity", frame, hours=hours, font=font, use24h=False
        )
        assert_inside(drawn, frame)
        labels = [primitive_box(e, frame) for e in drawn if e["type"] == "text"]
        assert not any(overlap(*pair) for pair in combinations(labels, 2)), hours
        assert len([e for e in drawn if e.get("anchor") == "mm"]) >= 2, hours


@pytest.mark.parametrize("value", [float("inf"), float("nan")])
def test_nonfinite_readings_are_not_history(value):
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES["flat"], (400, 200))
    context.data["entities"][0]["runs"][0][0]["value"] = value
    drawn = DEFAULT_REGISTRY.renderer(WIDGET)(context)
    assert "No history yet" in [e.get("value") for e in drawn]


@pytest.mark.parametrize("value", [0.02, -0.02, -100000, 100000])
def test_constant_readings_fit_the_scale(value):
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES["flat"], (400, 200))
    context.data["entities"][0]["runs"][0][0]["value"] = value
    drawn = DEFAULT_REGISTRY.renderer(WIDGET)(context)
    ticks = [float(e["value"]) for e in drawn if e.get("anchor") == "rm"]
    assert min(ticks) < value < max(ticks)
    assert ticks == sorted(set(ticks))


@pytest.mark.parametrize("closed", [False, True])
def test_cached_flat_interval_stops_at_the_read_or_outage(*, closed):
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES["flat"], (400, 200))
    read = context.now
    shifted = replace(
        context, now=read + timedelta(hours=1), old_data={"entities": [read]}
    )
    if closed:
        runs = shifted.data["entities"][0]["runs"]
        runs[0].append({"datetime": read - timedelta(hours=6), "value": 8})
        runs.append([])
    drawn = DEFAULT_REGISTRY.renderer(WIDGET)(shifted)
    [curve] = curves(drawn)
    assert curve["x_start"] < 60
    if closed:
        assert 260 < curve["x_end"] < 310
    else:
        assert 350 < curve["x_end"] < 380


def three_units(empty_count, frame, language="en", **options):
    context = context_for(
        DEFAULT_REGISTRY,
        WIDGET,
        with_options(
            {**STATES["temperature-and-humidity"], "language": language}, options
        ),
        frame,
        "spectra6",
    )
    entities = context.data["entities"]
    context.sources["entities"].append({"id": "sensor.power", "color": "green"})
    entities.append({**entities[0], "unit": "W", "name": "Power"})
    for entity in entities[:empty_count]:
        entity["runs"] = []
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("show_legend", [True, False])
@pytest.mark.parametrize("font", ["ppb.ttf", "IBMPlexMono-Medium.ttf"])
def test_legend_only_message_stays_inside_small_frames(language, font, *, show_legend):
    for frame in (
        (200, 20),
        (200, 1),
        (1, 200),
        (12, 100),
        (64, 40),
        (120, 50),
        (200, 52),
        (200, 53),
        (200, 54),
        (200, 100),
    ):
        drawn = three_units(2, frame, language, showLegend=show_legend, font=font)
        assert_inside(drawn, frame)
        labels = [primitive_box(e, frame) for e in drawn if e["type"] == "text"]
        assert not any(overlap(*pair) for pair in combinations(labels, 2)), frame
        if frame in {(200, 20), (200, 1), (1, 200)}:
            assert not labels
        if frame == (200, 100):
            assert len(labels) == (4 if show_legend else 1)


@pytest.mark.parametrize(
    ("empty_count", "expected"), [(0, {"red", "blue"}), (1, {"blue"}), (2, set())]
)
def test_only_the_first_two_units_have_axes_and_curves(empty_count, expected):
    drawn = three_units(empty_count, (800, 400))
    assert any(e.get("value") == "Power 21.5 W" for e in drawn)
    assert all(e.get("value") != "No history yet" for e in drawn)
    assert {e["fill"] for e in curves(drawn) if e["y_start"] > 100} == expected
    labels = [e for e in drawn if e.get("value", "").endswith("%") and e["y"] > 100]
    if not expected:
        assert any(
            e.get("value") == "Only the first two units are plotted" for e in drawn
        )
    assert bool(labels) == bool(expected)
    assert all(e["anchor"] == "lm" for e in labels)


@pytest.mark.parametrize("values", [(1e16,), (1e308,), (-1e308, 1e308)])
def test_extreme_finite_values_do_not_lose_either_curve(values):
    context = context_for(
        DEFAULT_REGISTRY,
        WIDGET,
        STATES["temperature-and-humidity"],
        (400, 200),
        "spectra6",
    )
    data = context.data["entities"][0]
    data["runs"] = [
        [
            dict(point, value=value)
            for point, value in zip(data["runs"][0][: len(values)], values, strict=True)
        ]
    ]
    drawn = DEFAULT_REGISTRY.renderer(WIDGET)(context)
    assert_inside(drawn, (400, 200))
    assert {e["fill"] for e in curves(drawn)} == {"red", "blue"}


@pytest.mark.parametrize("state", ["missing-sources", "no-history"])
@pytest.mark.parametrize("frame", [(200, 1), (1, 200), (12, 100), (200, 20)])
def test_tiny_frames_omit_empty_messages_that_cannot_fit(state, frame):
    drawn = elements(state, frame)
    assert_inside(drawn, frame)
    assert [element["type"] for element in drawn] == ["rectangle"]
    assert elements(state, frame, showFrame=False) == []


@pytest.mark.parametrize("frame", [(200, 100), (400, 200), (800, 400)])
def test_cached_curve_and_labels_fit_above_the_warning(frame):
    drawn = elements("old-data", frame)
    [clock] = [e for e in drawn if e.get("value") == "clock-alert-outline"]
    top = drawn[drawn.index(clock) - 1]["y_start"]
    labels = [
        primitive_box(e, frame) for e in drawn if e["type"] == "text" and e["y"] < top
    ]
    assert len(labels) >= 4
    assert all(label.bottom <= top for label in labels)
    assert not any(overlap(*pair) for pair in combinations(labels, 2))
    assert "clock-alert-outline" not in [
        e.get("value") for e in elements("one-temperature", frame)
    ]


def test_localized_history_reading() -> None:
    drawn = elements("one-without-history", (800, 400), language="de")
    assert "Kitchen 21,5 °C" in [e.get("value") for e in drawn]
