"""
Whether a display can be reached, and what it has, as far as Home Assistant knows.

Nothing here is guessed: what nobody knows is None, and never 0 or False.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

from homeassistant.const import STATE_OFF, STATE_ON

from .devices import (
    display_size,
    known_palette,
    loaded_display,
    power_source,
)
from .followed_entities import find_entity
from .palette import PALETTE_COLORS

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant

# The sensor that both OpenDisplay integrations have for whether a display can be heard.
# For one that sleeps, OpenDisplay from HACS waits until it missed its times to wake up.
REACHABLE_ENTITY: Final = ("binary_sensor", "connectivity")
# The sensors for temperature or humidity, by the names of the OpenDisplay library. Its
# older versions do not know the last one.
CLIMATE_SENSORS: Final = frozenset({"TEMPERATURE", "HUMIDITY", "SHT40", "AHT20"})


def is_reachable(hass: HomeAssistant, device_id: str) -> bool | None:
    """Return whether OpenDisplay can reach a display now, None if nobody knows."""
    if loaded_display(hass, device_id) is None:
        return False
    entity_id = find_entity(hass, device_id, *REACHABLE_ENTITY)
    state = hass.states.get(entity_id) if entity_id else None
    return {STATE_ON: True, STATE_OFF: False}.get(state.state) if state else None


def capabilities(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """
    Return what a display has, as its own configuration says.

    None means that it is not loaded. Each OpenDisplay integration brings its own
    version of the library, and what that does not know is None too.
    """
    config = getattr(loaded_display(hass, device_id), "device_config", None)
    if config is None:
        return None
    panels = getattr(config, "displays", None)
    width, height = (panels and display_size(hass, device_id)) or (None, None)
    scheme = getattr(panels[0], "color_scheme_enum", None) if panels else None
    palette = known_palette(scheme)
    return {
        "width": width,
        "height": height,
        "colors": list(PALETTE_COLORS[palette]) if palette else None,
        "power": power_source(hass, device_id),
        "buttons": _count_buttons(config),
        "hasTouch": _has(config, "touch_controllers"),
        "hasLight": _has(config, "leds"),
        "hasBuzzer": _has(config, "buzzers"),
        "hasNfc": _has(config, "nfc_configs", _is_enabled),
        "hasWifi": _has_wifi(config),
        "hasClimateSensor": _has_climate_sensor(config),
    }


def _has(
    config: Any, name: str, counts: Callable[[Any], bool] | None = None
) -> bool | None:
    """Return whether a list of the configuration has a part, or one that counts."""
    parts = getattr(config, name, None)
    if parts is None:
        return None
    return any(counts is None or counts(part) for part in parts)


def _is_enabled(part: Any) -> bool:
    return bool(getattr(part, "enabled", True))


def _has_climate_sensor(config: Any) -> bool | None:
    """Return whether a sensor measures the climate. One without a name may do so."""
    sensors = getattr(config, "sensors", None)
    if sensors is None:
        return None
    kinds = (getattr(sensor, "sensor_type_enum", None) for sensor in sensors)
    names = {getattr(kind, "name", None) for kind in kinds}
    if names & CLIMATE_SENSORS:
        return True
    return None if None in names else False


def _has_wifi(config: Any) -> bool | None:
    """Return whether a display was set up for Wi-Fi: it has settings for it then."""
    return config.wifi_config is not None if hasattr(config, "wifi_config") else None


def _count_buttons(config: Any) -> int | None:
    """Count the buttons like OpenDisplay, which has an event entity for each."""
    inputs = getattr(config, "binary_inputs", None)
    if inputs is None:
        return None
    # Each bit is one of eight pins.
    return sum((getattr(part, "input_flags", 0) & 0xFF).bit_count() for part in inputs)
