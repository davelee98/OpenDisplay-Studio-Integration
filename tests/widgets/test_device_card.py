"""Automatic selection and the rows visible to a user."""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.device_card.choice import choose
from scripts.widget_devkit.scenario import context_for, load_states


def card(
    state: str = "climate-sensor",
    size: tuple[int, int] = (240, 160),
    language: str = "en",
    **options: Any,
) -> list[dict[str, Any]]:
    scenario = load_states(BUILTIN_WIDGET_DIRECTORY / "device_card")[state]
    scenario["language"] = language
    scenario["options"].update(options)
    context = context_for(DEFAULT_REGISTRY, "device-card", scenario, size, "bw")
    return DEFAULT_REGISTRY.renderer("device-card")(context)


def captions(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


@pytest.mark.parametrize(
    "size", [(160, 80), (170, 91), (240, 160), (400, 130), (800, 480), (160, 400)]
)
def test_first_two_readings(size: tuple[int, int]) -> None:
    assert {"Meter", "21.7 °C", "48 %"} <= set(captions(card(size=size)))


def test_card_options() -> None:
    assert {"Hall", "86 %"} <= set(captions(card()))
    small = card(
        title="Desk",
        showArea=False,
        showIcon=False,
        showDividers=False,
        decimals="0",
        maxRows=1,
        textSize=12,
    )
    assert captions(small) == ["Desk", "Temperature", "22 °C"]
    assert not any(row["type"] in {"icon", "line"} for row in small)
    assert all(row["size"] <= 12 for row in small if row["type"] == "text")


def test_messages_and_small_sizes() -> None:
    assert captions(card(size=(140, 70))) == ["21.7 °C"]
    assert captions(card("missing-sources")) == ["Choose a device"]
    assert captions(card("device-removed")) == ["Device not found"]
    assert captions(card("nothing-useful")) == ["Meter", "Nothing to show"]
    assert captions(card("unavailable")) == ["Meter", "Unavailable"]


def test_priority_and_exclusions() -> None:
    entries = [
        {"id": "sensor.energy", "device_class": "energy", "unit": "kWh"},
        {"id": "sensor.b", "device_class": "temperature"},
        {"id": "sensor.a", "device_class": "temperature"},
        {"id": "sensor.power", "device_class": "power"},
        {"id": "sensor.battery", "device_class": "battery", "category": "diagnostic"},
        {"id": "sensor.humidity", "device_class": "humidity"},
        {"id": "binary_sensor.door", "device_class": "door"},
        {
            "id": "binary_sensor.problem",
            "device_class": "motion",
            "category": "diagnostic",
        },
        {"id": "switch.extra", "short_name": "Extra"},
        {"id": "switch.main"},
        {"id": "sensor.time", "device_class": "timestamp"},
        {"id": "sensor.text", "unit": "W", "state": "Invalid"},
    ]
    defaults = {
        "category": "",
        "device_class": None,
        "short_name": "",
        "unit": "",
        "state": "24",
    }
    entities = [
        defaults | item | {"domain": item["id"].split(".")[0]} for item in entries
    ]
    assert [item["id"] for item in choose(entities)] == [
        "switch.main",
        "sensor.a",
        "sensor.humidity",
        "sensor.power",
        "sensor.battery",
        "binary_sensor.door",
        "switch.extra",
        "sensor.b",
        "sensor.energy",
    ]


def test_unavailable_readings_keep_their_place() -> None:
    scenario = load_states(BUILTIN_WIDGET_DIRECTORY / "device_card")["climate-sensor"]
    entities = scenario["data"]["device"][0]["entities"]
    entities.reverse()
    context = context_for(DEFAULT_REGISTRY, "device-card", scenario, (240, 160), "bw")
    draw = DEFAULT_REGISTRY.renderer("device-card")
    assert draw(context) == card()
    entities[1].update(
        state="unavailable", display_state="Unavailable", available=False
    )
    entities[0].update(state="unknown", display_state="Unknown", available=False)
    context = context_for(DEFAULT_REGISTRY, "device-card", scenario, (240, 160), "bw")
    assert captions(draw(context))[-4:] == [
        "Humidity",
        "Unavailable",
        "Battery",
        "Unknown",
    ]


def test_two_columns_and_names() -> None:
    elements = card("two-channels", (600, 180))
    assert {"Inlet temperature", "Outlet temperature"} <= set(captions(elements))
    assert (
        len({item["y"] for item in elements if str(item.get("value")).endswith("°C")})
        == 1
    )
    assert {"Verriegelt", "Geschlossen"} <= set(
        captions(card("front-door-german", (160, 80)))
    )


def test_show_fewer_rows_with_a_number_from_yaml() -> None:
    assert "48 %" not in captions(card(maxRows=1.0))


def test_row_limit_keeps_the_name_of_an_unavailable_reading() -> None:
    scenario = load_states(BUILTIN_WIDGET_DIRECTORY / "device_card")["climate-sensor"]
    scenario["data"]["device"][0]["entities"][0].update(
        state="unavailable", display_state="Unavailable", available=False
    )
    scenario["options"]["maxRows"] = 1
    context = context_for(DEFAULT_REGISTRY, "device-card", scenario, (240, 160), "bw")
    assert captions(DEFAULT_REGISTRY.renderer("device-card")(context)) == [
        "Meter",
        "Hall",
        "Temperature",
        "Unavailable",
    ]


def test_localized_device_reading() -> None:
    assert "21,7 °C" in captions(card(language="pl"))
