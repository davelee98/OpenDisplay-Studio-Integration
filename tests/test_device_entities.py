"""Device metadata and the states a device can show."""

from __future__ import annotations

from typing import TYPE_CHECKING
from unittest.mock import patch

import pytest
from homeassistant.const import EntityCategory
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    mock_device_registry,
)

from custom_components.opendisplay_studio.data_providers import built_in_providers
from tests.test_widgets import compile_widget, texts, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


@pytest.fixture
def device(hass: HomeAssistant) -> dr.DeviceEntry:
    entry = MockConfigEntry(domain="hue")
    entry.add_to_hass(hass)
    devices = dr.async_get(hass)
    created = devices.async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={("hue", "1")},
        name="Original",
        model="Meter",
    )
    area = ar.async_get(hass).async_create("Hall")
    return devices.async_update_device(
        created.id, area_id=area.id, name_by_user="Thermostat"
    )


async def test_device_readings_and_preview(
    hass: HomeAssistant, device: dr.DeviceEntry
) -> None:
    registry = er.async_get(hass)
    for index, fields in enumerate(
        [
            {"entity_category": EntityCategory.CONFIG},
            {"disabled_by": er.RegistryEntryDisabler.USER},
            {"hidden_by": er.RegistryEntryHider.USER},
            {"entity_category": EntityCategory.DIAGNOSTIC},
        ]
    ):
        entry = registry.async_get_or_create(
            "sensor",
            "hue",
            str(index),
            device_id=device.id,
            original_device_class="power",
            **fields,
        )
        hass.states.async_set(
            entry.entity_id,
            "62",
            {"device_class": "battery", "unit_of_measurement": "%"},
        )
    registry.async_update_entity(entry.entity_id, name="Charge")
    main = registry.async_get_or_create("switch", "hue", "5", device_id=device.id)
    hass.states.async_set(main.entity_id, "on")
    value = await built_in_providers()["device_entities"].async_fetch(
        hass, device.id, {}, "de"
    )
    assert (value["name"], value["model"], value["area"]) == (
        "Thermostat",
        "Meter",
        "Hall",
    )
    battery, switch = value["entities"]
    assert (battery["device_class"], battery["category"], battery["short_name"]) == (
        "battery",
        "diagnostic",
        "Charge",
    )
    assert switch["short_name"] == ""
    item = widget_item("device-card", sources={"device": [{"id": device.id}]})
    compiled = await compile_widget(hass, item, "de")
    assert compiled.dependencies.entities == {main.entity_id, entry.entity_id}
    assert {"Schalter", "Charge", "62 %", "Ein"} <= set(texts(compiled))


async def test_device_gone(hass: HomeAssistant) -> None:
    value = await built_in_providers()["device_entities"].async_fetch(
        hass, "gone", {}, "en"
    )
    assert value["missing"]
    assert not value["name"]
    assert not value["entities"]


async def test_large_device(hass: HomeAssistant, device: dr.DeviceEntry) -> None:
    for index in range(200):
        entry = er.async_get(hass).async_get_or_create(
            "sensor", "hue", str(index), device_id=device.id
        )
        hass.states.async_set(
            entry.entity_id,
            str(index),
            {"unit_of_measurement": "W", "device_class": "power"},
        )
    value = await built_in_providers()["device_entities"].async_fetch(
        hass, device.id, {}, "en"
    )
    ids = [row["id"] for row in value["entities"]]
    assert len(ids) == 200
    assert ids == sorted(ids)


async def test_model_and_area_follow_device_ownership(
    hass: HomeAssistant, device: dr.DeviceEntry, caplog: pytest.LogCaptureFixture
) -> None:
    registry = dr.async_get(hass)
    if hasattr(registry, "async_get_or_create_child"):
        selected = registry.async_get_or_create_child(
            config_entry_id=device.config_entry_id,
            identifiers={("hue", "2")},
            parent_device_id=device.id,
            name="Child",
        )
        expected = ("Meter", "Hall")
    else:
        # A device reached through a hub does not inherit the hub's details.
        selected = registry.async_get_or_create(
            config_entry_id=next(iter(device.config_entries)),
            identifiers={("hue", "2")},
            via_device=("hue", "1"),
            name="Lamp",
            model="Bulb",
        )
        expected = ("Bulb", "")
    value = await built_in_providers()["device_entities"].async_fetch(
        hass, selected.id, {}, "en"
    )
    assert (value["model"], value["area"]) == expected
    assert "deprecated" not in caplog.text


async def test_original_device_id_still_reads_all_parts(
    hass: HomeAssistant, device: dr.DeviceEntry, caplog: pytest.LogCaptureFixture
) -> None:
    names = ("heat", "light")
    split = hasattr(dr.DeviceRegistry, "async_get_devices_for_composite_device_id")
    if split:
        parts = {}
        for name in names:
            entry = MockConfigEntry(domain=name)
            entry.add_to_hass(hass)
            parts[name] = dr.DeviceEntry(
                id=name,
                config_entry_id=entry.entry_id,
                name="Lamp",
                composite_device_id=device.id,
            )
        mock_device_registry(hass, parts)
    switches = set()
    for name in names:
        item = er.async_get(hass).async_get_or_create(
            "switch", name, name, device_id=name if split else device.id
        )
        hass.states.async_set(item.entity_id, "on")
        switches.add(item.entity_id)
    value = await built_in_providers()["device_entities"].async_fetch(
        hass, device.id, {}, "en"
    )
    assert value["id"] == device.id
    assert [row["id"] for row in value["entities"]] == sorted(switches)
    assert "deprecated" not in caplog.text


async def test_unavailable_sensor_keeps_its_kind(
    hass: HomeAssistant, device: dr.DeviceEntry
) -> None:
    registry = er.async_get(hass)
    sensor = registry.async_get_or_create(
        "sensor",
        "hue",
        "temp",
        device_id=device.id,
        original_device_class="temperature",
    )
    hass.states.async_set(sensor.entity_id, "unavailable")
    switch = registry.async_get_or_create("switch", "hue", "main", device_id=device.id)
    hass.states.async_set(switch.entity_id, "on")
    item = widget_item("device-card", sources={"device": [{"id": device.id}]})
    compiled = await compile_widget(hass, item)
    assert {"Temperature", "Unavailable", "On"} <= set(texts(compiled))


async def test_preview_watches_registered_entities_during_reload(
    hass: HomeAssistant, device: dr.DeviceEntry
) -> None:
    registry = er.async_get(hass)
    switch = registry.async_get_or_create("switch", "hue", "main", device_id=device.id)
    for index, fields in enumerate(
        [
            {"disabled_by": er.RegistryEntryDisabler.USER},
            {"hidden_by": er.RegistryEntryHider.USER},
            {"entity_category": EntityCategory.CONFIG},
        ]
    ):
        registry.async_get_or_create(
            "switch", "hue", str(index), device_id=device.id, **fields
        )
    registry.async_get_or_create("button", "hue", "reset", device_id=device.id)
    item = widget_item("device-card", sources={"device": [{"id": device.id}]})

    for state in (None, "on", None, "off"):
        if state is None:
            hass.states.async_remove(switch.entity_id)
        else:
            hass.states.async_set(switch.entity_id, state)
        compiled = await compile_widget(hass, item)
        assert compiled.dependencies.entities == {switch.entity_id}
        assert (state.title() if state else "Nothing to show") in texts(compiled)


async def test_card_marks_reused_readings_until_the_device_recovers(
    hass: HomeAssistant, device: dr.DeviceEntry
) -> None:
    switch = er.async_get(hass).async_get_or_create(
        "switch", "hue", "main", device_id=device.id
    )
    item = widget_item("device-card", sources={"device": [{"id": device.id}]})
    hass.states.async_set(switch.entity_id, "on")
    fresh = await compile_widget(hass, item)
    assert "On" in texts(fresh)
    assert "Some data is old" not in texts(fresh)

    hass.states.async_set(switch.entity_id, "off")
    with patch.object(
        er, "async_entries_for_device", side_effect=ValueError("offline")
    ):
        old = await compile_widget(hass, item)
    assert "On" in texts(old)
    assert texts(old).count("Some data is old") == 1
    assert old.dependencies.entities == {switch.entity_id}

    recovered = await compile_widget(hass, item)
    assert "Off" in texts(recovered)
    assert "Some data is old" not in texts(recovered)
