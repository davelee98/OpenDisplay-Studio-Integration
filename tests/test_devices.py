"""A new dashboard can start from the display of an OpenDisplay device."""

from __future__ import annotations

from enum import Enum
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import (
    SOURCE_IGNORE,
    ConfigEntryDisabler,
    ConfigEntryState,
    ConfigFlow,
)
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers import device_registry as dr
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    MockModule,
    mock_config_flow,
    mock_integration,
    mock_platform,
)

from custom_components.opendisplay_studio.devices import list_display_devices

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]


class ColorScheme(Enum):
    """Stands in for the colour scheme enum of the `opendisplay` library."""

    MONO = 0
    BWR = 1
    BWGBRY = 4


def add_device(
    hass: HomeAssistant,
    title: str,
    display: tuple[int, int, ColorScheme] | None,
    custom_name: str | None = None,
    **configuration: Any,
) -> None:
    """Set up an entry for a device; without a `display` it is not loaded."""
    entry = MockConfigEntry(domain="opendisplay", title=title, unique_id=title)
    entry.add_to_hass(hass)
    if display is not None:
        width, height, scheme = display
        panel = SimpleNamespace(
            pixel_width=width,
            pixel_height=height,
            color_scheme_enum=scheme,
            **configuration,
        )
        entry.runtime_data = SimpleNamespace(
            device_config=SimpleNamespace(displays=[panel])
        )
    registry = dr.async_get(hass)
    device = registry.async_get_or_create(
        config_entry_id=entry.entry_id,
        connections={(dr.CONNECTION_BLUETOOTH, title)},
        name=title,
        manufacturer="Seeed",
        model='7.5" BWR',
    )
    if custom_name:
        registry.async_update_device(device.id, name_by_user=custom_name)


async def test_every_loaded_device_is_listed_with_its_size_and_colors(
    hass: HomeAssistant,
) -> None:
    add_device(hass, "Hall", (800, 480, ColorScheme.BWR))

    [device] = list_display_devices(hass)

    assert device["name"] == "Hall"
    assert (device["width"], device["height"]) == (800, 480)
    assert device["palette"] == "bwr"
    assert device["colors"] == ["black", "white", "red"]
    assert device["model"] == '7.5" BWR'


@pytest.mark.parametrize(
    ("configuration", "size"),
    [
        ({"rotation_enum": 0}, (800, 480)),
        ({"rotation_enum": 90}, (480, 800)),
        ({"rotation_enum": 180}, (800, 480)),
        ({"rotation_enum": 270}, (480, 800)),
        # What a library without this field, or with a value it does not know, gives.
        ({}, (800, 480)),
        ({"rotation_enum": None}, (800, 480)),
        ({"rotation_enum": 45}, (800, 480)),
    ],
)
async def test_a_device_has_the_size_of_its_configured_rotation(
    hass: HomeAssistant, configuration: dict[str, Any], size: tuple[int, int]
) -> None:
    add_device(hass, "Hall", (800, 480, ColorScheme.BWR), **configuration)

    [device] = list_display_devices(hass)

    assert (device["width"], device["height"]) == size


async def test_the_name_the_user_gave_the_device_wins(hass: HomeAssistant) -> None:
    add_device(hass, "AA:BB", (296, 128, ColorScheme.MONO), "Kitchen")

    assert list_display_devices(hass)[0]["name"] == "Kitchen"


async def test_devices_are_sorted_by_name_and_unloaded_ones_left_out(
    hass: HomeAssistant,
) -> None:
    add_device(hass, "bedroom", (400, 300, ColorScheme.MONO))
    add_device(hass, "Attic", (1200, 825, ColorScheme.BWGBRY))
    add_device(hass, "Offline", None)

    devices = list_display_devices(hass)

    assert [device["name"] for device in devices] == ["Attic", "bedroom"]
    assert devices[0]["palette"] == "spectra6"
    assert len(devices[0]["colors"]) == 6


async def test_without_the_integration_there_are_no_devices(
    hass: HomeAssistant,
) -> None:
    assert list_display_devices(hass) == []


class TestDisplaysThatCannotBeReached:
    """The answer names what is set up but not loaded, apart from the devices."""

    async def test_they_are_named_and_the_devices_stay_as_they_are(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        add_device(hass, "Hall", (800, 480, ColorScheme.BWR))
        add_device(hass, "office", None)
        add_device(hass, "AA:BB", None, "Kitchen")
        # Set up, but never reached: OpenDisplay adds the device only after that.
        MockConfigEntry(domain="opendisplay", title="Attic").add_to_hass(hass)

        result = (await call("list_devices"))["result"]

        assert result["unavailable"] == ["Attic", "Kitchen", "office"]
        assert result["devices"] == list_display_devices(hass)
        assert [device["name"] for device in result["devices"]] == ["Hall"]

    async def test_ignored_and_disabled_ones_are_left_out(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        for options in (
            {"source": SOURCE_IGNORE},
            {"disabled_by": ConfigEntryDisabler.USER},
        ):
            MockConfigEntry(domain="opendisplay", **options).add_to_hass(hass)

        result = (await call("list_devices"))["result"]

        assert result == {"devices": [], "unavailable": []}

    async def test_a_display_that_stops_answering_changes_its_place(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        add_device(hass, "Hall", (800, 480, ColorScheme.BWR))
        [entry] = hass.config_entries.async_entries("opendisplay")
        configuration = entry.runtime_data
        asleep = False

        async def set_up(_hass: HomeAssistant, entry: Any) -> bool:
            if asleep:
                raise ConfigEntryNotReady
            entry.runtime_data = configuration
            return True

        async def unload(_hass: HomeAssistant, _entry: Any) -> bool:
            return True

        mock_integration(
            hass,
            MockModule(
                "opendisplay", async_setup_entry=set_up, async_unload_entry=unload
            ),
        )
        mock_platform(hass, "opendisplay.config_flow", None)
        with mock_config_flow("opendisplay", ConfigFlow):
            assert await hass.config_entries.async_setup(entry.entry_id)
            awake = (await call("list_devices"))["result"]
            asleep = True
            await hass.config_entries.async_reload(entry.entry_id)
            assert entry.state is ConfigEntryState.SETUP_RETRY
            gone = (await call("list_devices"))["result"]
            await hass.config_entries.async_unload(entry.entry_id)

        assert [device["name"] for device in awake["devices"]] == ["Hall"]
        assert awake["unavailable"] == []
        assert gone == {"devices": [], "unavailable": ["Hall"]}
