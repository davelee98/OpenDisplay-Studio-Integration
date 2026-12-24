"""The weather widget writes temperatures as reported, or to the places picked."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import context_for, draw, load_states, with_options
from tests.widgets.text_boxes import outside, overlapping

WIDGET = "weather"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / WIDGET)
SIZE = (360, 200)


async def words_of(state: dict[str, Any]) -> list[str]:
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, SIZE, "bwr")
    _, elements = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
    return [element["value"] for element in elements if element["type"] == "text"]


def with_temperatures(**options: Any) -> dict[str, Any]:
    state = with_options(deepcopy(STATES["daily"]), options)
    data = state["data"]["weather"][0]
    data["temperature"] = 18.46
    data["apparent_temperature"] = 16.04
    return state


@pytest.mark.parametrize(
    ("decimals", "temperature"),
    [("auto", "18.46°C"), ("0", "18°C"), ("1", "18.5°C"), ("2", "18.46°C")],
)
async def test_the_temperature_has_the_places_the_user_picks(
    decimals: str, temperature: str
) -> None:
    words = await words_of(with_temperatures(decimals=decimals))

    assert temperature in words


async def test_the_feels_like_temperature_has_the_same_places() -> None:
    words = await words_of(with_temperatures(decimals="1", showFeelsLike=True))

    assert any("16.0°C" in word for word in words)


async def test_the_forecast_has_the_same_places() -> None:
    state = with_temperatures(decimals="1")
    state["data"]["weather"][0]["forecast"][0]["temperature"] = 21.26

    words = await words_of(state)

    assert any(word.startswith("21.3°/") for word in words)


async def test_temperatures_are_written_as_reported_by_default() -> None:
    words = await words_of(with_options(deepcopy(STATES["daily"]), {}))

    assert "18.4°C" in words


async def test_no_temperature_is_minus_zero() -> None:
    state = with_temperatures(decimals="0")
    data = state["data"]["weather"][0]
    data["temperature"] = -0.4
    data["forecast"][0] |= {"temperature": -0.2, "templow": -3.6}

    words = await words_of(state)

    assert "0°C" in words
    assert "0°/-4°" in words


@pytest.mark.parametrize("condition", ["unknown", "exceptional-frogs"])
async def test_a_condition_without_words_shows_none(condition: str) -> None:
    state = deepcopy(STATES["daily"])
    state["data"]["weather"][0]["condition"] = condition

    words = await words_of(state)

    assert not any("condition" in word for word in words)
    assert "18.4°C" in words


@pytest.mark.parametrize("state_id", ["daily", "hourly-details"])
@pytest.mark.parametrize("size", [(160, 175), (160, 200), (160, 100), (162, 110)])
async def test_the_temperatures_of_a_small_frame_can_be_read(
    state_id: str, size: tuple[int, int]
) -> None:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size, "bwr")

    elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)

    assert outside(elements, size) == []
    assert overlapping(elements) == []


async def test_the_rows_of_the_forecast_have_one_text_size() -> None:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES["daily"], (160, 200), "bwr")

    elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)

    rows = [e for e in elements if e["type"] == "text" and "/" in e["value"]]
    assert len(rows) > 1
    assert len({row["size"] for row in rows}) == 1


@pytest.mark.parametrize("state_id", ["daily", "hourly-details"])
@pytest.mark.parametrize("size", [(1, 1), (24, 24), (60, 100), (100, 24), (24, 400)])
async def test_a_tiny_frame_can_be_drawn(state_id: str, size: tuple[int, int]) -> None:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size, "bwr")

    image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))

    assert image.size == size


async def test_polish_hourly_weather_with_twelve_hours() -> None:
    state = with_options(deepcopy(STATES["hourly-details"]), {"use24h": False})
    words = await words_of(state)
    assert "15,2°C" in words
    assert any(word.endswith(" AM") for word in words)
