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
from custom_components.opendisplay_studio.sdk.charts import (
    HOURS,
    LONG_SPANS,
    date_marks,
    full_hours,
    span_start,
)
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.options import option_defaults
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


LONG_STATES = {
    "4-weeks": "four-weeks",
    "3-months": "three-months",
    "12-months": "year-two-scales",
    "5-years": "five-years-meter",
}
FRAMES = [(200, 100), (225, 125), (296, 128), (400, 200), (800, 400)]


def long_chart(span, *, now=None, frame=(400, 200), language="en", **options):
    """Draw two meters with large readings and a scale each, over any span."""
    state = with_options(
        {**STATES["year-two-scales"], "language": language}, {"span": span, **options}
    )
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, frame, "spectra6")
    now = now or context.now
    start = span_start(span, now)
    for index, data in enumerate(context.data["entities"]):
        values = [(start, 14532.7 + index), (now, 14988.3 + index)]
        data["runs"] = [[{"datetime": at, "value": value} for at, value in values]]
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), replace(context, now=now))


def dates(drawn):
    """Return the labels below the chart, from left to right."""
    marks = [e for e in drawn if e.get("anchor") == "mm"]
    return [e["value"] for e in marks]


def assert_labels_fit(drawn, frame):
    assert_inside(drawn, frame)
    labels = [primitive_box(e, frame) for e in drawn if e["type"] == "text"]
    assert not any(overlap(*pair) for pair in combinations(labels, 2)), frame


def test_the_choices_are_the_spans_of_the_sdk():
    fields = DEFAULT_REGISTRY.definition(WIDGET)["options"][0]["fields"]
    assert fields[0]["key"] == "span"
    assert fields[0]["default"] == HOURS
    assert fields[0]["selector"]["select"]["options"] == [HOURS, *LONG_SPANS]


def test_every_span_has_an_english_example_of_its_own():
    examples = DEFAULT_REGISTRY.package(WIDGET).examples
    defaults = option_defaults(DEFAULT_REGISTRY.definition(WIDGET))
    for hours in (24, 48):
        for span, state_id in LONG_STATES.items():
            state = examples.select({**defaults, "hours": hours, "span": span})
            assert STATES[state_id]["language"] == "en"
            assert state["name"] == STATES[state_id]["name"], (hours, span)
        assert (
            examples.select({**defaults, "hours": hours})["name"] == "One temperature"
        )


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("state_id", [*LONG_STATES.values(), "year-polish"])
def test_long_labels_fit(state_id, language):
    for frame in FRAMES:
        drawn = elements(state_id, frame, language)
        assert_labels_fit(drawn, frame)
        assert 2 <= len(dates(drawn)) <= 9, frame


@pytest.mark.parametrize("span", LONG_SPANS)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("font", ["ppb.ttf", "IBMPlexMono-Medium.ttf"])
def test_two_scales_of_large_readings_leave_room_for_dates(span, language, font):
    """The marks move through the chart with the days."""
    first = datetime(2026, 1, 1, 9, tzinfo=ZoneInfo("Europe/Warsaw"))
    for days in range(0, 365, 9):
        now = first + timedelta(days=days)
        drawn = long_chart(
            span, now=now, frame=(200, 100), language=language, font=font
        )
        assert_labels_fit(drawn, (200, 100))
        assert len(dates(drawn)) >= 2, now


def test_four_weeks_are_marked_on_mondays():
    assert dates(long_chart("4-weeks", frame=(800, 400))) == [
        "Sep 7",
        "Sep 14",
        "Sep 21",
        "Sep 28",
    ]
    assert dates(long_chart("4-weeks", frame=(800, 400), language="de"))[0] == "7. Sep"
    assert dates(long_chart("4-weeks", frame=(800, 400), language="pl"))[0] == "7 wrz"


def test_months_have_their_names_and_january_its_year():
    now = datetime(2026, 2, 10, 9, tzinfo=ZoneInfo("Europe/Warsaw"))
    assert dates(long_chart("3-months", now=now)) == ["Dec", "2026", "Feb"]
    german = dates(long_chart("12-months", frame=(800, 400), language="de"))
    polish = dates(long_chart("12-months", frame=(800, 400), language="pl"))
    assert "2026" in german
    assert german != polish
    years = [str(year) for year in range(2022, 2027)]
    assert dates(long_chart("5-years", frame=(800, 400))) == years


def test_a_date_is_at_its_local_midnight():
    zone = ZoneInfo("Europe/Warsaw")
    now = datetime(2026, 4, 10, 9, tzinfo=zone)
    start, end = span_start("3-months", now).timestamp(), now.timestamp()
    [months, *_] = date_marks("3-months", start, end, zone, "en")
    assert [datetime.fromtimestamp(at, zone) for at, _ in months] == [
        datetime(2026, month, 1, tzinfo=zone) for month in (2, 3, 4)
    ]


@pytest.mark.parametrize("state_id", LONG_STATES.values())
def test_the_clock_does_not_change_a_long_span(state_id):
    assert elements(state_id, use24h=True) == elements(state_id, use24h=False)


def test_hours_do_not_change_a_long_span():
    assert elements("four-weeks", hours=1) == elements("four-weeks", hours=168)


def test_long_values_are_steps():
    lines = curves(elements("four-weeks", (800, 400)))
    assert lines
    assert all(e["x_start"] == e["x_end"] or e["y_start"] == e["y_end"] for e in lines)


def test_the_legend_of_a_long_span_shows_the_value_of_now():
    drawn = elements("five-years-meter", (800, 400))
    state = STATES["five-years-meter"]["data"]["entities"][0]
    last = state["runs"][-1][-1]["value"]
    assert state["state"] != f"{last:g}"
    assert f"{state['name']} {state['state']} kWh" in [e.get("value") for e in drawn]


def with_other_entity(data, frame=(800, 400), language="en"):
    context = context_for(
        DEFAULT_REGISTRY,
        WIDGET,
        {**STATES["year-two-scales"], "language": language},
        frame,
        "spectra6",
    )
    context.data["entities"][0].update(data)
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


@pytest.mark.parametrize(
    ("language", "words"),
    [("en", "no statistics"), ("de", "keine Statistik"), ("pl", "brak statystyk")],
)
def test_an_entity_without_statistics_is_named_beside_one_with(language, words):
    drawn = with_other_entity({"name": "Target", "runs": []}, language=language)
    assert f"Target {words}" in [e.get("value") for e in drawn]
    assert {e["fill"] for e in curves(drawn)} == {"blue"}
    small = with_other_entity({"name": "Target", "runs": []}, (200, 100), language)
    assert_labels_fit(small, (200, 100))


@pytest.mark.parametrize("language", ["en", "de", "pl"])
def test_a_long_name_gives_way_to_the_reason_for_a_missing_curve(language):
    words = DEFAULT_REGISTRY.package(WIDGET).translations[language]
    for frame in [(400, 200), (800, 400)]:
        context = context_for(
            DEFAULT_REGISTRY,
            WIDGET,
            {**STATES["year-two-scales"], "language": language},
            frame,
            "spectra6",
        )
        first, second = context.data["entities"]
        first["name"] = second["name"] = "Temperature of the cellar under the kitchen"
        for reason in ("no_statistics", "unavailable"):
            first["runs"] = []
            if reason == "unavailable":
                del first["runs"]
            drawn = render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)
            assert_labels_fit(drawn, frame)
            legend = [e["value"] for e in drawn if e.get("anchor") == "lm"][:2]
            name, reason_shown = legend[0].split("… ")
            assert name.startswith("T")
            assert reason_shown == words[f"runtime.{reason}"]
            # A value is left out as before: its curve is there.
            assert legend[1].endswith("…")


def test_a_reason_without_room_for_a_name_stands_alone():
    data = {"name": "Temperature of the cellar", "runs": []}
    drawn = with_other_entity(data, (225, 125), "de")
    assert "keine Statistik" in [e.get("value") for e in drawn]


def three_long(*without):
    """Draw min, °C and % over a year; those in `without` have no statistics."""
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, STATES["year-two-scales"], (800, 400), "spectra6"
    )
    entities = context.data["entities"]
    context.sources["entities"].insert(0, {"id": "input_number.time", "color": "green"})
    entities.insert(0, {**entities[0], "name": "Time", "unit": "min"})
    for index in without:
        entities[index]["runs"] = []
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


@pytest.mark.parametrize(
    ("without", "colors", "units"),
    [((0,), {"red", "blue"}, {"°C", "%"}), ((0, 1), {"blue"}, {"%"})],
)
def test_an_entity_without_statistics_takes_no_scale(without, colors, units):
    drawn = three_long(*without)
    # The legend has up to two lines.
    chart = [e for e in drawn if max(e.get("y", 0), e.get("y_start", 0)) > 100]
    assert {e["fill"] for e in curves(chart)} == colors
    marks = [e["value"] for e in chart if e.get("anchor") in {"lm", "rm"}]
    assert {text.lstrip("-0123456789.") for text in marks} == units
    assert all("first two" not in e.get("value", "") for e in drawn)


@pytest.mark.parametrize(
    ("language", "word"),
    [("en", "Unavailable"), ("de", "Nicht verfügbar"), ("pl", "Niedostępna")],
)
def test_a_failed_read_does_not_say_that_there_are_no_statistics(language, word):
    context = context_for(
        DEFAULT_REGISTRY,
        WIDGET,
        {**STATES["year-two-scales"], "language": language},
        (800, 400),
        "spectra6",
    )
    outdoor, humidity = context.data["entities"]
    del outdoor["runs"]

    def lines():
        drawn = render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)
        return [e["value"] for e in drawn if e["type"] == "text"]

    assert f"{outdoor['name']} {word}" in lines()
    humidity["runs"] = []
    # One could not be read, so nobody knows whether there are none.
    assert lines() == [word]


def test_an_unavailable_entity_keeps_its_curve():
    drawn = with_other_entity({"state": "unavailable", "available": False})
    assert any("Unavailable" in e.get("value", "") for e in drawn)
    assert {e["fill"] for e in curves(drawn)} == {"red", "blue"}


def test_the_legend_keeps_the_unit_of_the_state():
    drawn = with_other_entity(
        {"name": "Gas", "state": "12.5", "unit": "ft³", "state_unit": "m³"}
    )
    values = [e.get("value", "") for e in drawn]
    assert "Gas 12.5 m³" in values
    assert any(value.endswith("ft³") for value in values)


@pytest.mark.parametrize(
    ("language", "message"),
    [
        ("en", "No long-term statistics"),
        ("de", "Keine Langzeitstatistik"),
        ("pl", "Brak statystyk długoterminowych"),
    ],
)
def test_no_statistics_at_all(language, message):
    for frame in FRAMES:
        drawn = elements("no-statistics", frame, language)
        assert_inside(drawn, frame)
        written = " ".join(e["value"] for e in drawn if e["type"] == "text")
        assert written == message
