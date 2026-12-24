"""Hourly weather chart: a curve and bars at the right hours, with honest scales."""

from __future__ import annotations

from copy import deepcopy
from dataclasses import replace
from datetime import datetime, timedelta
from itertools import combinations, pairwise
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.core import SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio import measure
from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.hourly_weather_chart.scale import (
    rain_scale,
    temperature_scale,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    load_states,
    widget_folder,
    with_options,
)
from tests.test_widgets import compile_widget, weather_state, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio.odl import Box

WIDGET = "hourly-weather-chart"
STATES = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, WIDGET))
SIZES = catalog_sizes(DEFAULT_REGISTRY, WIDGET)
RAINY = "rain-in-the-afternoon"
UTC = ZoneInfo("UTC")
BERLIN = ZoneInfo("Europe/Berlin")
KOLKATA = ZoneInfo("Asia/Kolkata")


def elements_of(
    state: dict[str, Any],
    frame: tuple[int, int] = SIZES["default"],
    palette: str = "bw",
    **options: Any,
) -> list[dict[str, Any]]:
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, with_options(state, options), frame, palette
    )
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


def with_forecast(
    entries: list[dict[str, Any]], state_id: str = RAINY, **data: Any
) -> dict[str, Any]:
    state = deepcopy(STATES[state_id])
    state["data"]["weather"][0].update(data, forecast=entries)
    return state


def hourly(
    temperatures: list[float | None],
    amounts: list[float | None] | None = None,
    chances: list[float | None] | None = None,
) -> list[dict[str, Any]]:
    """Return a forecast that starts with the hour in which the states are drawn."""
    start = datetime.fromisoformat("2026-09-30T08:00:00+02:00")
    nothing: list[float | None] = [None] * len(temperatures)
    rows = zip(temperatures, amounts or nothing, chances or nothing, strict=True)
    return [
        {
            "datetime": (start + timedelta(hours=index)).isoformat(),
            "temperature": temperature,
            "precipitation": amount,
            "precipitation_probability": chance,
        }
        for index, (temperature, amount, chance) in enumerate(rows)
    ]


def texts(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def hours(elements: list[dict[str, Any]]) -> list[str]:
    return [e["value"] for e in elements if e.get("anchor") == "ma"]


def scale(elements: list[dict[str, Any]]) -> list[str]:
    return [e["value"] for e in elements if e.get("anchor") == "rm"]


def words(elements: list[dict[str, Any]]) -> list[str]:
    return [e["value"] for e in elements if e.get("anchor") == "mm"]


def curve(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [e for e in elements if e["type"] == "line" and e["width"] > 1]


def bars(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # The frame is a rectangle too, and the only one that starts at the edge.
    return [e for e in elements if e["type"] == "rectangle" and e["x_start"] > 0]


def points(elements: list[dict[str, Any]]) -> list[tuple[int, int]]:
    lines = curve(elements)
    first = (lines[0]["x_start"], lines[0]["y_start"])
    return [first, *((line["x_end"], line["y_end"]) for line in lines)]


def test_the_chart_has_round_scales_and_the_hours_with_the_next_day() -> None:
    elements = elements_of(STATES[RAINY])

    assert scale(elements) == ["10°", "15°", "20°", "25°", "5 mm"]
    assert hours(elements) == ["08:00", "12:00", "16:00", "20:00", "Thu", "04:00"]
    assert words(elements) == []


def test_a_12_hour_clock_has_short_hours() -> None:
    elements = elements_of(STATES["inches-and-fahrenheit"])

    assert hours(elements)[:4] == ["12 PM", "3 PM", "6 PM", "9 PM"]
    assert scale(elements)[-1] == "1 in"


def test_the_chart_starts_with_the_hour_that_it_is() -> None:
    # It is half past eight, and the forecast starts at seven.
    elements = elements_of(STATES[RAINY], hours=6)

    assert hours(elements)[:2] == ["08:00", "09:00"]
    # The curve goes on until the hour at which the chart ends.
    assert len(points(elements)) == 7
    assert hours(elements)[-1] == "13:00"


def test_the_bar_of_an_hour_begins_below_its_temperature() -> None:
    elements = elements_of(with_forecast(hourly([10.0] * 7, [0, 2, 0, 0, 1, 1, 0])))
    columns = [x for x, _ in points(elements)]

    assert [bar["x_start"] for bar in bars(elements)] == [
        columns[1],
        columns[4],
        columns[5],
    ]
    # Two bars never touch, so that they are two.
    assert bars(elements)[1]["x_end"] < bars(elements)[2]["x_start"] - 1


def test_more_rain_is_a_higher_bar_and_a_little_is_seen() -> None:
    elements = elements_of(with_forecast(hourly([10.0] * 4, [0.01, 1, 2, 0])))
    little, some, much = (bar["y_end"] - bar["y_start"] for bar in bars(elements))
    curve_bottom = max(y for _, y in points(elements))

    assert little >= 1
    assert much == pytest.approx(2 * some, abs=1)
    # The curve and the bars never cross, so they are told apart without colors.
    assert min(bar["y_start"] for bar in bars(elements)) > curve_bottom


@pytest.mark.parametrize(
    ("choice", "amounts", "chances", "label", "said"),
    [
        ("auto", [0.4, 0], [90, 10], "1 mm", []),
        ("auto", None, [90, 10], "100%", []),
        ("amount", [0.4, 0], [90, 10], "1 mm", []),
        ("chance", [0.4, 0], [90, 10], "100%", []),
        ("amount", None, [90, 10], None, ["No rain data"]),
        ("chance", [0.4, 0], None, None, ["No rain data"]),
        ("auto", None, None, None, ["No rain data"]),
        # Services round a little rain to 0, so the chance says more than the amount.
        ("auto", [0, 0], [30, 0], "100%", []),
        ("auto", [0, None], [None, 90], "100%", []),
        ("auto", [0, 0], [0, 0], None, ["Stays dry"]),
        ("amount", [0, 0], [30, 10], None, ["Stays dry"]),
        ("none", [0.4, 0], [90, 10], None, []),
    ],
)
def test_amount_and_chance_are_told_apart_by_their_unit(
    choice: str,
    amounts: list[float | None] | None,
    chances: list[float | None] | None,
    label: str | None,
    said: list[str],
) -> None:
    elements = elements_of(
        with_forecast(hourly([10, 12], amounts, chances)), rain=choice
    )

    units = [value for value in scale(elements) if not value.endswith("°")]
    assert units == ([label] if label else [])
    assert words(elements) == said
    assert bool(bars(elements)) == (label is not None)


def known_rain(elements: list[dict[str, Any]]) -> list[tuple[int, int]]:
    """Return where the line below the bars is solid."""
    dotted = [e for e in elements if e.get("dashed")]
    bottom = max(line["y_start"] for line in dotted)
    return [
        (e["x_start"], e["x_end"])
        for e in elements
        if e["type"] == "line" and e["y_start"] == e["y_end"] == bottom
        if not e.get("dashed")
    ]


def test_an_hour_without_rain_data_does_not_look_dry() -> None:
    elements = elements_of(with_forecast(hourly([10.0] * 4, [0, None, 0, 0])))
    columns = [x for x, _ in points(elements)]

    assert words(elements) == []
    assert [start for start, _ in known_rain(elements)] == [
        columns[0],
        columns[2],
        columns[3],
    ]
    assert known_rain(elements)[0][1] == columns[1]


@pytest.mark.parametrize("choice", ["amount", "chance"])
@pytest.mark.parametrize("missing", [slice(1, 22), slice(3, 4), slice(23, 24)])
def test_missing_hours_are_not_said_to_be_dry(choice: str, missing: slice) -> None:
    nothing: list[float | None] = [0] * 25
    entries = hourly([10.0] * 25, nothing, nothing)

    assert words(elements_of(with_forecast(entries), rain=choice)) == ["Stays dry"]

    del entries[missing]

    assert words(elements_of(with_forecast(entries), rain=choice)) == []


def test_the_curve_has_a_gap_where_hours_are_missing() -> None:
    entries = hourly([10, 11, None, 12, None, 13, 14, 15, 16])
    del entries[7]

    elements = elements_of(with_forecast(entries))

    assert len(curve(elements)) == 2
    # 12° and 16° have no neighbor, so there is a dot for each.
    assert len([e for e in elements if e["type"] == "circle"]) == 2


def test_entries_in_any_order_and_without_a_time_are_read() -> None:
    entries = hourly([10, 11, 12, 13])
    undated = {**entries[0], "datetime": None, "temperature": 40}

    shuffled = [entries[2], undated, entries[0], entries[3], entries[1], entries[2]]

    assert elements_of(with_forecast(shuffled)) == elements_of(with_forecast(entries))


def test_every_third_hour_is_a_curve_too() -> None:
    elements = elements_of(STATES["every-three-hours"])

    # The first period began at 12:00, and it is 13:40.
    assert hours(elements)[0] == "12:00"
    assert len(curve(elements)) == 8
    assert len(known_rain(elements)) == 8


@pytest.mark.parametrize(
    "entries",
    [
        [],
        [{**entry, "datetime": None} for entry in hourly([10, 11])],
        [
            {**entry, "datetime": "2026-09-29T08:00:00+02:00"}
            for entry in hourly([10, 11])
        ],
        hourly([None, None]),
    ],
)
def test_a_forecast_that_says_nothing_is_none(entries: list[dict[str, Any]]) -> None:
    assert texts(elements_of(with_forecast(entries))) == ["No hourly forecast"]


def test_rain_without_temperatures_has_the_whole_chart() -> None:
    entries = hourly([None, None], [1, 2])

    elements = elements_of(with_forecast(entries))

    assert scale(elements) == ["2 mm"]
    assert bars(elements)[1]["y_end"] - bars(elements)[1]["y_start"] > 100
    assert texts(elements_of(with_forecast(entries), rain="none")) == [
        "No hourly forecast"
    ]


@pytest.mark.parametrize(
    "data", [{"missing": True}, {"condition": "unavailable", "forecast": []}]
)
def test_weather_that_cannot_be_read_says_so(data: dict[str, Any]) -> None:
    state = deepcopy(STATES[RAINY])
    state["data"]["weather"][0].update(data)

    assert texts(elements_of(state)) == ["Weather unavailable"]


@pytest.mark.parametrize(
    ("lowest", "highest", "most", "expected"),
    [
        (11.5, 20.1, 4, [10, 15, 20, 25]),
        (7, 7, 4, [6, 8]),
        (8, 8, 4, [6, 8, 10]),
        (6.9, 7.2, 4, [6, 8]),
        (-6.4, 2.4, 4, [-10, -5, 0, 5]),
        (-18.6, -11, 3, [-20, -15, -10]),
        (-0.4, 0.3, 3, [-2, 0, 2]),
        (78, 101, 3, [60, 80, 100, 120]),
    ],
)
def test_the_temperatures_of_the_scale_are_round(
    lowest: float, highest: float, most: int, expected: list[int]
) -> None:
    assert temperature_scale(lowest, highest, most) == expected


@pytest.mark.parametrize(
    ("largest", "unit", "expected"),
    [
        (0.1, "mm", 1),
        (1.1, "mm", 2),
        (4.2, "mm", 5),
        (12, "mm", 20),
        (0.01, "in", 0.05),
        (0.12, "in", 0.2),
        (0.62, "in", 1),
        (3, "", 5),
    ],
)
def test_the_scale_of_the_rain_ends_at_a_round_amount(
    largest: float, unit: str, expected: float
) -> None:
    assert rain_scale(largest, unit) == expected


def elements_in(
    zone: ZoneInfo, start: datetime, width: int = 1600, **options: Any
) -> list[dict[str, Any]]:
    """Return the chart of 24 hours from `start` for a place in `zone`."""
    entries = hourly([10.0 + index % 5 for index in range(25)])
    for index, entry in enumerate(entries):
        moment = start.astimezone(UTC) + timedelta(hours=index)
        entry["datetime"] = moment.astimezone(zone)
    context = context_for(
        DEFAULT_REGISTRY,
        WIDGET,
        with_options(with_forecast(entries), options),
        (width, 480),
    )
    context = replace(context, now=start.astimezone(zone))
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


@pytest.mark.parametrize(
    ("day", "shown", "hours_before_three"),
    [
        # The clocks go forward: 02:00 is missing, and 03:00 comes after two hours.
        (
            datetime(2026, 3, 28, 18, tzinfo=BERLIN),
            ["18:00", "21:00", "Sun", "03:00", "06:00", "09:00", "12:00", "15:00"],
            2,
        ),
        # They go back: 02:00 is there twice, and 03:00 comes after four hours.
        (
            datetime(2026, 10, 24, 18, tzinfo=BERLIN),
            ["18:00", "21:00", "Sun", "03:00", "06:00", "09:00", "12:00", "15:00"],
            4,
        ),
    ],
)
def test_the_hours_are_right_when_the_clocks_change(
    day: datetime, shown: list[str], hours_before_three: int
) -> None:
    elements = elements_in(BERLIN, day)
    columns = {e["value"]: e["x"] for e in elements if e.get("anchor") == "ma"}
    steps = {after[0] - before[0] for before, after in pairwise(points(elements))}

    assert hours(elements)[: len(shown)] == shown
    # One hour is always equally wide.
    assert max(steps) - min(steps) <= 1
    wide = (columns["09:00"] - columns["03:00"]) / 6
    assert columns["03:00"] - columns["Sun"] == pytest.approx(
        hours_before_three * wide, abs=2
    )


def test_an_hour_that_is_there_twice_is_written_twice() -> None:
    night = datetime(2026, 10, 25, 1, tzinfo=BERLIN)

    elements = elements_in(BERLIN, night, hours=6)

    assert hours(elements)[:4] == ["01:00", "02:00", "02:00", "03:00"]


@pytest.mark.parametrize(
    ("zone", "evening", "shown"),
    [
        ("Africa/Cairo", (2026, 4, 23, 18), ["18:00", "21:00", "Fri", "03:00"]),
        ("America/Havana", (2026, 3, 7, 18), ["18:00", "21:00", "Sun", "03:00"]),
        # Here midnight is there twice, and the day starts with the first one.
        ("Atlantic/Azores", (2026, 10, 24, 18), ["18:00", "21:00", "Sun", "00:00"]),
    ],
)
def test_a_day_is_named_when_its_midnight_is_skipped_or_repeated(
    zone: str, evening: tuple[int, int, int, int], shown: list[str]
) -> None:
    place = ZoneInfo(zone)

    elements = elements_in(place, datetime(*evening, tzinfo=place), width=2400)

    assert hours(elements)[:4] == shown


@pytest.mark.parametrize("huge", [1e308, -1e308, 10**400, float("inf"), float("nan")])
def test_absurd_numbers_are_unknown(huge: float) -> None:
    absurd = hourly([10, huge, 12], [1, huge, 0])
    unknown = hourly([10, None, 12], [1, None, 0])

    assert elements_of(with_forecast(absurd)) == elements_of(with_forecast(unknown))


def test_full_hours_are_written_where_the_forecast_is_at_half_past() -> None:
    elements = elements_in(KOLKATA, datetime(2026, 9, 30, 5, 30, tzinfo=KOLKATA))
    first, second, *_ = points(elements)
    labels = {e["value"]: e["x"] for e in elements if e.get("anchor") == "ma"}

    assert list(labels)[:2] == ["06:00", "09:00"]
    assert labels["06:00"] == pytest.approx((first[0] + second[0]) / 2, abs=1)


def test_the_rain_has_a_color_that_the_display_can_show() -> None:
    def colors(palette: str, **options: Any) -> set[str]:
        return {
            bar["fill"]
            for bar in bars(elements_of(STATES[RAINY], palette=palette, **options))
        }

    assert colors("bw") == {"black"}
    assert colors("bwr") == {"red"}
    assert colors("spectra6", accentColor="blue") == {"blue"}
    assert colors("bw", color="white", background="black") == {"white"}
    assert {
        line["fill"] for line in curve(elements_of(STATES[RAINY], palette="bwr"))
    } == {"black"}


def frames() -> list[tuple[int, int]]:
    (least_width, least_height), (width, height) = SIZES["min"], SIZES["default"]
    between = [
        (x, y)
        for x in range(least_width, width + 1, 40)
        for y in range(least_height, height + 1, 20)
    ]
    return [*between, *SIZES.values(), (800, 120), (200, 480), (800, 480)]


def overlap(first: Box, second: Box) -> bool:
    return (
        first.x < second.right
        and second.x < first.right
        and first.y < second.bottom
        and second.y < first.bottom
    )


def assert_inside(elements: list[dict[str, Any]], frame: tuple[int, int]) -> None:
    for element in elements:
        box = primitive_box(element, frame)
        assert box.x >= 0
        assert box.y >= 0
        assert box.right <= frame[0]
        assert box.bottom <= frame[1]


@pytest.mark.parametrize(
    "font", ["ppb.ttf", "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"]
)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("state_id", sorted(STATES))
def test_nothing_is_cut_off_or_overlaps_at_any_size(
    state_id: str, language: str, font: str
) -> None:
    state = {**STATES[state_id], "language": language}
    is_message = "forecast" not in str(state["data"]) or not any(
        data["forecast"] for data in state["data"]["weather"]
    )
    for frame in frames():
        for options in ({}, {"hours": 48, "use24h": False}, {"hours": 6}):
            elements = elements_of(state, frame, font=font, **options)
            assert_inside(elements, frame)
            written = [e for e in elements if e["type"] == "text"]
            boxes = [primitive_box(element, frame) for element in written]
            assert not any(overlap(*pair) for pair in combinations(boxes, 2)), frame
            # A chart has two temperatures and two hours at least.
            assert is_message or len(hours(elements)) >= 2, (frame, options)
            assert is_message or len(scale(elements)) >= 2, (frame, options)


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize(
    "state_id", ["no-hourly-forecast", "unavailable", "missing-sources"]
)
def test_the_messages_fit_the_smallest_frame(state_id: str, language: str) -> None:
    (message,) = texts(
        elements_of({**STATES[state_id], "language": language}, SIZES["min"])
    )

    assert not message.endswith(("…", "..."))


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("state_id", ["every-three-hours", "few-hours"])
def test_the_smallest_frame_says_why_there_are_no_bars(
    state_id: str, language: str
) -> None:
    state = {**STATES[state_id], "language": language}

    assert len(words(elements_of(state, SIZES["min"]))) == 1


@pytest.mark.parametrize("frame", [(120, 80), (60, 40), (30, 30)])
def test_a_tiny_frame_has_the_chart_without_labels(frame: tuple[int, int]) -> None:
    elements = elements_of(STATES[RAINY], frame)

    assert texts(elements) == []
    assert curve(elements)
    assert bars(elements)
    assert_inside(elements, frame)


def test_a_frame_without_room_for_a_chart_stays_empty() -> None:
    for frame in ((16, 16), (1, 1)):
        elements = elements_of(STATES[RAINY], frame)

        assert [e["type"] for e in elements if e["type"] != "rectangle"] == []


@pytest.mark.parametrize("frame", [(400, 200), (800, 480), (1600, 1200)])
def test_a_large_frame_needs_few_measurements(frame: tuple[int, int]) -> None:
    measure._measured_size.cache_clear()

    elements_of(STATES[RAINY], frame, hours=48)

    assert measure._measured_size.cache_info().misses <= 120


PICKED = {"weather": [{"id": "weather.home"}]}


def serve(hass: HomeAssistant, kinds: list[str], **fields: list[float]) -> None:
    """Answer with one value of each field per hour, from the current hour on."""

    async def get_forecasts(call: ServiceCall) -> dict[str, Any]:
        kinds.append(call.data["type"])
        start = dt_util.utcnow().replace(minute=0, second=0, microsecond=0)
        entries = [
            {
                "datetime": (start + timedelta(hours=index)).isoformat(),
                **{field: values[index] for field, values in fields.items()},
            }
            for index in range(len(fields["temperature"]))
        ]
        return {call.data["entity_id"]: {"forecast": entries}}

    hass.services.async_register(
        "weather",
        "get_forecasts",
        get_forecasts,
        supports_response=SupportsResponse.ONLY,
    )


async def test_a_dashboard_shows_the_hourly_forecast_with_the_unit_of_the_entity(
    hass: HomeAssistant,
) -> None:
    weather_state(hass)
    home = hass.states.get("weather.home")
    assert home is not None
    attributes = {**home.attributes, "precipitation_unit": "in"}
    hass.states.async_set("weather.home", home.state, attributes)
    kinds: list[str] = []
    serve(
        hass,
        kinds,
        temperature=[10, 12, 14],
        precipitation=[0, 0.4, 0],
        precipitation_probability=[0, 60, 0],
    )

    amount = await compile_widget(hass, widget_item(WIDGET, sources=PICKED))
    chance = await compile_widget(
        hass, widget_item(WIDGET, sources=PICKED, options={"rain": "chance"})
    )

    assert kinds[0] == "hourly"
    assert scale(amount.elements)[-1] == "0.5 in"
    assert scale(chance.elements)[-1] == "100%"
    assert amount.warnings == []


async def test_an_entity_without_an_hourly_forecast_says_so(
    hass: HomeAssistant,
) -> None:
    weather_state(hass)

    async def get_forecasts(_call: ServiceCall) -> dict[str, Any]:
        message = "Weather entity 'weather.home' does not support 'hourly' forecast"
        raise HomeAssistantError(message)

    hass.services.async_register(
        "weather",
        "get_forecasts",
        get_forecasts,
        supports_response=SupportsResponse.ONLY,
    )

    compiled = await compile_widget(hass, widget_item(WIDGET, sources=PICKED))

    assert texts(compiled.elements) == ["No hourly forecast"]
    assert compiled.warnings == []


async def test_a_missing_entity_says_the_weather_is_unavailable(
    hass: HomeAssistant,
) -> None:
    item = widget_item(WIDGET, sources={"weather": [{"id": "weather.gone"}]})

    assert texts((await compile_widget(hass, item)).elements) == ["Weather unavailable"]


async def test_without_an_entity_it_says_what_to_do(hass: HomeAssistant) -> None:
    compiled = await compile_widget(hass, widget_item(WIDGET))

    assert texts(compiled.elements) == ["Choose a weather entity"]
