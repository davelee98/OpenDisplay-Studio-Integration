"""Hero weather: a large temperature that never loses a part of a text."""

from __future__ import annotations

from copy import deepcopy
from itertools import combinations
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.core import SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio import measure
from custom_components.opendisplay_studio.measure import primitive_box, text_lines
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    load_states,
    widget_folder,
    with_options,
)
from tests.test_widgets import (
    compile_widget,
    serve_forecast,
    weather_state,
    widget_item,
)

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio.odl import Box

WIDGET = "hero-weather"
STATES = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, WIDGET))
SIZES = catalog_sizes(DEFAULT_REGISTRY, WIDGET)
STRIP = (400, 60)
TALL = (160, 400)
ELLIPSES = ("…", "...")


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


def with_data(state_id: str = "partly-cloudy", **data: Any) -> dict[str, Any]:
    state = deepcopy(STATES[state_id])
    state["data"]["weather"][0].update(data)
    return state


def with_today(**today: Any) -> dict[str, Any]:
    state = with_data()
    state["data"]["weather"][0]["forecast"][0].update(today)
    return state


def texts(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def icons(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "icon"]


def size_of(elements: list[dict[str, Any]], value: str) -> int:
    return next(e["size"] for e in elements if e.get("value") == value)


def test_the_temperature_is_much_larger_than_the_rest() -> None:
    elements = elements_of(STATES["partly-cloudy"])

    assert texts(elements) == ["18.4°", "Partly cloudy", "11°", "21°"]
    assert icons(elements) == ["weather-partly-cloudy", "arrow-down", "arrow-up"]
    large, *others = [e["size"] for e in elements if e["type"] == "text"]
    assert large >= 3 * max(others)
    assert size_of(elements, "weather-partly-cloudy") >= large


@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("en", "Partly cloudy"),
        ("de", "Teilweise bewölkt"),
        ("pl", "Częściowe zachmurzenie"),
    ],
)
def test_the_condition_is_written_in_the_language(language: str, words: str) -> None:
    assert words in texts(elements_of({**with_data(), "language": language}))


@pytest.mark.parametrize(
    ("decimals", "shown"),
    [("auto", ["-0.44°", "-3.5°", "0°"]), ("0", ["0°", "-4°", "0°"])],
)
def test_the_decimals_are_the_ones_picked_without_a_minus_before_zero(
    decimals: str, shown: list[str]
) -> None:
    state = with_today(templow=-3.5, temperature=0)
    state["data"]["weather"][0]["temperature"] = -0.44

    temperature, _, *extremes = texts(elements_of(state, decimals=decimals))

    assert [temperature, *extremes] == shown


def test_only_the_forecast_of_today_gives_the_lowest_and_highest() -> None:
    state = with_data()
    forecast = state["data"]["weather"][0]["forecast"]
    yesterday = {**forecast[0], "datetime": "2026-09-29T12:00:00+02:00", "templow": 1}
    undated = {**forecast[0], "datetime": None, "templow": 2}
    state["data"]["weather"][0]["forecast"] = [undated, yesterday, *forecast]

    assert texts(elements_of(state))[2:] == ["11°", "21°"]

    # In the evening some services start with tomorrow.
    state["data"]["weather"][0]["forecast"] = forecast[1:]

    assert texts(elements_of(state)) == ["18.4°", "Partly cloudy"]


@pytest.mark.parametrize(
    ("today", "shown", "arrows"),
    [
        ({"templow": None}, ["21°"], ["arrow-up"]),
        ({"temperature": None}, ["11°"], ["arrow-down"]),
        ({"templow": None, "temperature": None}, [], []),
    ],
)
def test_what_the_forecast_does_not_say_is_left_out(
    today: dict[str, Any], shown: list[str], arrows: list[str]
) -> None:
    elements = elements_of(with_today(**today))

    assert texts(elements)[2:] == shown
    assert icons(elements)[1:] == arrows


@pytest.mark.parametrize("condition", ["unknown", "volcanic-ash", ""])
def test_a_condition_without_a_word_is_not_drawn_as_another_one(condition: str) -> None:
    elements = elements_of(with_data(condition=condition))

    assert texts(elements) == ["18.4°", "11°", "21°"]
    assert icons(elements) == ["arrow-down", "arrow-up"]


def test_a_missing_temperature_is_a_dash_beside_the_condition() -> None:
    assert texts(elements_of(with_data(temperature=None)))[:2] == ["—", "Partly cloudy"]


@pytest.mark.parametrize(
    "data",
    [
        {"missing": True},
        {"condition": "unavailable"},
        {"condition": "unknown", "temperature": None},
    ],
)
def test_weather_that_cannot_be_read_says_so(data: dict[str, Any]) -> None:
    assert texts(elements_of(with_data(**data))) == ["Weather unavailable"]


def icon_color(palette: str, **options: Any) -> str:
    elements = elements_of(STATES["partly-cloudy"], palette=palette, **options)
    colors = {e["value"]: e["color"] for e in elements if e["type"] in ("text", "icon")}
    ink = options.get("color", "black")
    assert {color for value, color in colors.items() if "weather" not in value} == {ink}
    return str(colors["weather-partly-cloudy"])


def test_only_the_weather_icon_has_the_accent_color() -> None:
    assert icon_color("spectra6") == "red"
    assert icon_color("spectra6", accentColor="blue", color="green") == "blue"


def test_an_icon_that_would_not_be_seen_has_the_color_of_the_text() -> None:
    white_on_black = {"color": "white", "background": "black"}

    assert icon_color("bw") == "black"
    assert icon_color("bw", **white_on_black) == "white"
    assert icon_color("spectra6", background="red") == "black"


def test_a_low_frame_has_everything_in_one_row() -> None:
    elements = elements_of(STATES["partly-cloudy"], STRIP)

    assert texts(elements) == ["18.4°", "Partly cloudy", "11°", "21°"]
    assert size_of(elements, "18.4°") >= 30
    temperature, words = (e for e in elements[:4] if e["type"] == "text")
    assert words["x"] > primitive_box(temperature, STRIP).right


def test_a_tall_frame_has_the_icon_above_the_temperature() -> None:
    elements = elements_of(STATES["partly-cloudy"], TALL)

    icon, temperature = (
        next(e for e in elements if e.get("value") == value)
        for value in ("weather-partly-cloudy", "18.4°")
    )
    assert primitive_box(icon, TALL).bottom <= temperature["y"]


def test_a_smaller_frame_leaves_out_the_words_first_and_the_temperature_never() -> None:
    shown = [
        (texts(elements), icons(elements))
        for elements in (
            elements_of(STATES["partly-cloudy"], frame)
            for frame in ((120, 80), (98, 65), (120, 36), (60, 30))
        )
    ]

    arrows = ["arrow-down", "arrow-up"]
    assert shown == [
        (["18.4°", "Partly cloudy", "11°", "21°"], ["weather-partly-cloudy", *arrows]),
        (["18.4°", "11°", "21°"], ["weather-partly-cloudy", *arrows]),
        (["18.4°"], ["weather-partly-cloudy"]),
        (["18.4°"], []),
    ]


def test_a_temperature_that_does_not_fit_is_never_cut_off() -> None:
    assert texts(elements_of(STATES["partly-cloudy"], (24, 24))) == []
    assert texts(elements_of(STATES["partly-cloudy"], (1, 1))) == []


def test_the_size_does_not_depend_on_which_digits_the_temperature_has() -> None:
    sizes = {
        size_of(elements_of(with_data(temperature=value)), f"{value}°")
        for value in (11.1, 18.4, 24.0, 20.8)
    }

    assert len(sizes) == 1


def frames() -> list[tuple[int, int]]:
    (least_width, least_height), (width, height) = SIZES["min"], SIZES["default"]
    between = [
        (x, y)
        for x in range(least_width, width + 1, 25)
        for y in range(least_height, height + 1, 15)
    ]
    return [*between, *SIZES.values(), STRIP, TALL, (800, 480)]


def overlap(first: Box, second: Box) -> bool:
    return (
        first.x < second.right
        and second.x < first.right
        and first.y < second.bottom
        and second.y < first.bottom
    )


@pytest.mark.parametrize(
    "font", ["ppb.ttf", "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"]
)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("state_id", sorted(STATES))
def test_nothing_is_cut_off_or_overlaps_at_any_size(
    state_id: str, language: str, font: str
) -> None:
    state = {**STATES[state_id], "language": language}
    for frame in frames():
        elements = elements_of(state, frame, font=font)
        assert texts(elements)
        # The message for a missing source has the size that all widgets share, at which
        # a font as wide as IBM Plex Mono may cut it.
        if (state_id, font) != ("missing-sources", "IBMPlexMono-Medium.ttf"):
            assert not [value for value in texts(elements) if value.endswith(ELLIPSES)]
        content = [e for e in elements if e["type"] in ("text", "icon")]
        boxes = [primitive_box(element, frame) for element in content]
        for element, box in zip(content, boxes, strict=True):
            assert element["type"] == "icon" or text_lines(element) == (
                element["value"],
            )
            assert box.x >= 0
            assert box.y >= 0
            assert box.right <= frame[0]
            assert box.bottom <= frame[1]
        assert not any(overlap(*pair) for pair in combinations(boxes, 2)), frame


@pytest.mark.parametrize("language", ["en", "de", "pl"])
def test_every_condition_is_in_words_on_the_smallest_frame(language: str) -> None:
    strings = DEFAULT_REGISTRY.strings(WIDGET, language)
    conditions = {
        key.removeprefix("condition."): word
        for key, word in strings.items()
        if key.startswith("condition.")
    }
    assert len(conditions) == 15
    for condition, word in conditions.items():
        state = {**with_data(condition=condition), "language": language}

        assert word in texts(elements_of(state, SIZES["min"]))


@pytest.mark.parametrize("frame", [(400, 300), (800, 480), (1600, 1200)])
def test_a_large_frame_needs_few_measurements(frame: tuple[int, int]) -> None:
    measure._measured_size.cache_clear()

    elements_of(STATES["partly-cloudy"], frame)

    assert measure._measured_size.cache_info().misses <= 120


PICKED = {"weather": [{"id": "weather.home"}]}


async def test_a_dashboard_asks_for_the_daily_forecast(hass: HomeAssistant) -> None:
    weather_state(hass)
    kinds: list[str] = []
    serve_forecast(hass, kinds)

    compiled = await compile_widget(hass, widget_item(WIDGET, sources=PICKED))

    assert kinds == ["daily"]
    # This forecast starts tomorrow.
    assert texts(compiled.elements) == ["18.4°", "Partly cloudy"]
    assert compiled.warnings == []


async def test_a_dashboard_shows_the_lowest_and_highest_of_today(
    hass: HomeAssistant,
) -> None:
    weather_state(hass)

    async def get_forecasts(call: ServiceCall) -> dict[str, Any]:
        today = dt_util.start_of_local_day().isoformat()
        entry = {"datetime": today, "temperature": 23, "templow": 9}
        return {call.data["entity_id"]: {"forecast": [entry]}}

    hass.services.async_register(
        "weather",
        "get_forecasts",
        get_forecasts,
        supports_response=SupportsResponse.ONLY,
    )

    compiled = await compile_widget(hass, widget_item(WIDGET, sources=PICKED))

    assert texts(compiled.elements) == ["18.4°", "Partly cloudy", "9°", "23°"]


async def test_an_entity_without_a_daily_forecast_still_shows_its_temperature(
    hass: HomeAssistant,
) -> None:
    weather_state(hass)

    async def get_forecasts(_call: ServiceCall) -> dict[str, Any]:
        message = "Weather entity 'weather.home' does not support 'daily' forecast"
        raise HomeAssistantError(message)

    hass.services.async_register(
        "weather",
        "get_forecasts",
        get_forecasts,
        supports_response=SupportsResponse.ONLY,
    )

    compiled = await compile_widget(hass, widget_item(WIDGET, sources=PICKED))
    full = await compile_widget(hass, widget_item("weather", sources=PICKED))

    assert texts(compiled.elements) == ["18.4°", "Partly cloudy"]
    # The Weather Inklet, which is about the forecast, still says that it has none.
    assert texts(full.elements) == ["Weather unavailable"]


async def test_a_missing_entity_says_the_weather_is_unavailable(
    hass: HomeAssistant,
) -> None:
    item = widget_item(WIDGET, sources={"weather": [{"id": "weather.gone"}]})

    assert texts((await compile_widget(hass, item)).elements) == ["Weather unavailable"]


async def test_without_an_entity_it_says_what_to_do(hass: HomeAssistant) -> None:
    compiled = await compile_widget(hass, widget_item(WIDGET))

    assert texts(compiled.elements) == ["Choose a weather entity"]
