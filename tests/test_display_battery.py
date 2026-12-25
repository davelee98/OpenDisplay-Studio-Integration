"""One place says how full the battery of a display is, and whether that is low."""

from __future__ import annotations

from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import ConfigEntryDisabler, ConfigEntryState
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.display_battery import (
    Battery,
    DisplayBatteries,
)

from .test_send_dashboard import add_display, entry_of

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

UNKNOWN = Battery(None, is_low=False)


def add_entity(  # noqa: PLR0913
    hass: HomeAssistant,
    device_id: str,
    unique_id: str,
    state: str | None = None,
    *,
    domain: str = "sensor",
    platform: str = "opendisplay",
) -> str:
    """Add an entity as an integration does, and return its ID."""
    entity = er.async_get(hass).async_get_or_create(
        domain,
        platform,
        unique_id,
        config_entry=entry_of(hass, device_id),
        device_id=device_id,
    )
    if state is not None:
        hass.states.async_set(entity.entity_id, state)
    return entity.entity_id


class Unusable:
    """A configuration of which nothing can be read."""

    def __getattr__(self, name: str) -> Any:
        raise ValueError(name)


def feed_with(hass: HomeAssistant, device_id: str, mode: str) -> None:
    """Load a display again after its power was set to another source."""
    entry = entry_of(hass, device_id)
    power = SimpleNamespace(power_mode_enum=SimpleNamespace(name=mode))
    entry.runtime_data.device_config.power = power
    entry.mock_state(hass, ConfigEntryState.NOT_LOADED)
    entry.mock_state(hass, ConfigEntryState.LOADED)


@pytest.fixture
def hall(hass: HomeAssistant) -> str:
    return add_display(hass, "Hall")


@pytest.fixture
def batteries(hass: HomeAssistant, hall: str) -> DisplayBatteries:
    assert hall
    value = DisplayBatteries(hass)
    value.start()
    return value


@pytest.fixture
def sensor(hass: HomeAssistant, hall: str, batteries: DisplayBatteries) -> str:
    """The battery sensor of the display, added while Studio runs."""
    assert batteries.get(hall) is None
    return add_entity(hass, hall, "Hall-battery")


@pytest.mark.parametrize(
    ("states", "battery"),
    [
        (["57"], Battery(57, is_low=False)),
        (["57.0"], Battery(57, is_low=False)),
        (["16"], Battery(16, is_low=False)),
        (["15"], Battery(15, is_low=True)),
        (["14"], Battery(14, is_low=True)),
        (["0"], Battery(0, is_low=True)),
        # It stays low until 20 %, because the number goes up and down around 15.
        (["15", "16"], Battery(16, is_low=True)),
        (["15", "19"], Battery(19, is_low=True)),
        (["15", "20"], Battery(20, is_low=False)),
        (["15", "20", "16"], Battery(16, is_low=False)),
        (["15", "20", "15"], Battery(15, is_low=True)),
        # Unknown is no number, and says nothing about the last one.
        ([STATE_UNKNOWN], UNKNOWN),
        ([STATE_UNAVAILABLE], UNKNOWN),
        (["abc"], UNKNOWN),
        (["nan"], UNKNOWN),
        (["-inf"], UNKNOWN),
        (["57", STATE_UNKNOWN], UNKNOWN),
        (["15", STATE_UNKNOWN], Battery(None, is_low=True)),
        (["15", STATE_UNAVAILABLE, "17"], Battery(17, is_low=True)),
        (["140"], Battery(100, is_low=False)),
        (["-3"], Battery(0, is_low=True)),
    ],
)
async def test_low_from_15_percent_until_20(  # noqa: PLR0913, PLR0917
    hass: HomeAssistant,
    hall: str,
    sensor: str,
    batteries: DisplayBatteries,
    states: list[str],
    battery: Battery,
) -> None:
    for state in states:
        hass.states.async_set(sensor, state)

    assert batteries.get(hall) == battery


async def test_a_sensor_that_was_there_before_studio(
    hass: HomeAssistant, hall: str
) -> None:
    add_entity(hass, hall, "Hall-battery", "12")
    batteries = DisplayBatteries(hass)

    batteries.start()

    assert batteries.get(hall) == Battery(12, is_low=True)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_studio_follows_the_sensors_from_its_start(
    hass: HomeAssistant, hall: str
) -> None:
    sensor = add_entity(hass, hall, "Hall-battery", "12")
    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()

    hass.states.async_set(sensor, "18")

    battery = hass.data[DOMAIN].display_batteries.get(hall)
    assert battery == Battery(18, is_low=True)


async def test_after_a_restart_only_the_present_counts(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    hass.states.async_set(sensor, "12")
    hass.states.async_set(sensor, "17")
    assert batteries.get(hall) == Battery(17, is_low=True)

    restarted = DisplayBatteries(hass)
    restarted.start()

    assert restarted.get(hall) == Battery(17, is_low=False)


async def test_a_sensor_without_a_state_is_unknown(
    hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    assert sensor

    assert batteries.get(hall) == UNKNOWN


@pytest.mark.parametrize(
    ("unique_id", "domain", "platform"),
    [
        ("Hall-battery_voltage", "sensor", "opendisplay"),
        ("Hall-battery", "binary_sensor", "opendisplay"),
        ("Hall-battery", "sensor", "template"),
    ],
)
async def test_other_entities_of_the_device_are_not_its_battery(  # noqa: PLR0913, PLR0917
    hass: HomeAssistant,
    hall: str,
    batteries: DisplayBatteries,
    unique_id: str,
    domain: str,
    platform: str,
) -> None:
    add_entity(hass, hall, unique_id, "3", domain=domain, platform=platform)

    assert batteries.get(hall) is None


async def test_a_sensor_that_is_renamed_turned_off_and_removed(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    registry = er.async_get(hass)
    hass.states.async_set(sensor, "12")
    new = "sensor.power_in_the_hall"

    registry.async_update_entity(sensor, new_entity_id=new)
    hass.states.async_remove(sensor)
    assert batteries.get(hall) == Battery(None, is_low=True)
    hass.states.async_set(new, "18")
    assert batteries.get(hall) == Battery(18, is_low=True)
    # Another entity may have the old ID now.
    hass.states.async_set(sensor, "88")
    assert batteries.get(hall) == Battery(18, is_low=True)

    by_user = er.RegistryEntryDisabler.USER
    registry.async_update_entity(new, disabled_by=by_user)
    hass.states.async_remove(new)
    assert batteries.get(hall) == Battery(None, is_low=True)

    registry.async_remove(new)
    assert batteries.get(hall) is None
    add_entity(hass, hall, "Hall-battery", "18")
    assert batteries.get(hall) == Battery(18, is_low=False)


async def test_a_display_on_a_cable_has_no_low_battery(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    """Its sensor stays in the registry after a cable took the place of the battery."""
    feed_with(hass, hall, "BATTERY")
    hass.states.async_set(sensor, "12")
    hass.states.async_set(sensor, STATE_UNAVAILABLE)
    assert batteries.get(hall) == Battery(None, is_low=True)

    feed_with(hass, hall, "USB")
    assert batteries.get(hall) is None
    entry_of(hass, hall).mock_state(hass, ConfigEntryState.SETUP_RETRY)
    assert batteries.get(hall) is None

    feed_with(hass, hall, "SOLAR")
    assert batteries.get(hall) == UNKNOWN
    hass.states.async_set(sensor, "15")
    assert batteries.get(hall) == Battery(15, is_low=True)


@pytest.mark.parametrize(
    ("before", "is_low"), [("57", False), ("12", True), (STATE_UNKNOWN, False)]
)
async def test_a_display_that_cannot_measure_its_battery(  # noqa: PLR0913
    hass: HomeAssistant,
    hall: str,
    sensor: str,
    batteries: DisplayBatteries,
    before: str,
    *,
    is_low: bool,
) -> None:
    """It sends 0 mV, which its sensor shows as an empty battery."""
    advertisement = SimpleNamespace(battery_mv=3700)
    data = SimpleNamespace(advertisement=advertisement)
    entry_of(hass, hall).runtime_data.coordinator = SimpleNamespace(data=data)
    hass.states.async_set(sensor, before)
    advertisement.battery_mv = 0
    hass.states.async_set(sensor, "0")

    assert batteries.get(hall) == Battery(None, is_low=is_low)

    advertisement.battery_mv = 2500
    hass.states.async_set(sensor, "1")
    assert batteries.get(hall) == Battery(1, is_low=True)


async def test_a_display_that_sent_nothing_since_the_start(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    entry_of(hass, hall).runtime_data.coordinator = SimpleNamespace(data=None)

    hass.states.async_set(sensor, "0")

    assert batteries.get(hall) == Battery(0, is_low=True)


async def test_one_display_that_cannot_be_read_does_not_harm_the_others(
    hass: HomeAssistant,
    hall: str,
    sensor: str,
    batteries: DisplayBatteries,
    caplog: pytest.LogCaptureFixture,
) -> None:
    den = add_display(hass, "Den")
    other = add_entity(hass, den, "Den-battery", "57")
    entry_of(hass, hall).runtime_data.device_config = Unusable()

    hass.states.async_set(sensor, "12")
    hass.states.async_set(sensor, "11")
    hass.states.async_set(other, "56")

    assert batteries.get(hall) == Battery(11, is_low=True)
    assert batteries.get(den) == Battery(56, is_low=False)
    # Not once more with each change.
    assert caplog.text.count("Could not read") == 1


async def test_a_sleeping_display_stays_low_while_it_is_not_loaded(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    hass.states.async_set(sensor, "12")

    entry_of(hass, hall).mock_state(hass, ConfigEntryState.SETUP_RETRY)
    hass.states.async_set(sensor, STATE_UNAVAILABLE)

    assert batteries.get(hall) == Battery(None, is_low=True)


async def test_displays_that_come_and_go(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    hass.states.async_set(sensor, "57")
    den = add_display(hass, "Den", loaded=False)
    assert batteries.get(den) is None
    add_entity(hass, den, "Den-battery", "3")

    assert batteries.get(hall) == Battery(57, is_low=False)
    assert batteries.get(den) == Battery(3, is_low=True)
    assert batteries.get("nowhere") is None

    dr.async_get(hass).async_remove_device(den)
    assert batteries.get(den) is None
    entry = entry_of(hass, hall)
    by_user = ConfigEntryDisabler.USER
    await hass.config_entries.async_set_disabled_by(entry.entry_id, by_user)
    assert batteries.get(hall) is None


async def test_only_news_are_told_to_who_listens(
    hass: HomeAssistant, hall: str, sensor: str, batteries: DisplayBatteries
) -> None:
    told: list[tuple[str, Any]] = []
    stop = batteries.async_listen(
        lambda device_id: told.append((device_id, batteries.get(device_id)))
    )

    hass.states.async_set(sensor, "57")
    hass.states.async_set(sensor, "57", {"a": "b"})
    hass.states.async_set(sensor, "12")
    er.async_get(hass).async_remove(sensor)
    assert told == [
        (hall, Battery(57, is_low=False)),
        (hall, Battery(12, is_low=True)),
        (hall, None),
    ]

    stop()
    add_entity(hass, hall, "Hall-battery", "12")
    assert len(told) == 3
