"""
What Home Assistant knows about the condition of a display, besides its battery.

Nothing here is guessed: what nobody knows is None, and never 0 or False.
"""

from __future__ import annotations

from datetime import timedelta
from time import monotonic
from typing import TYPE_CHECKING, Any, Final, NamedTuple, cast

from homeassistant.const import STATE_OFF, STATE_ON
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

from .devices import (
    display_size,
    known_palette,
    list_display_ids,
    loaded_display,
    power_source,
)
from .followed_entities import find_entity
from .palette import PALETTE_COLORS

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import HomeAssistant

# The sensor that both OpenDisplay integrations have for whether a display can be heard.
# For one that sleeps, OpenDisplay from HACS waits until it missed its times to wake up.
REACHABLE_ENTITY: Final = ("binary_sensor", "connectivity")
# What an adapter that does not know the signal says.
NO_SIGNAL: Final = -127


class Contact(NamedTuple):
    """The last time that Bluetooth heard a display."""

    at: datetime
    # In dBm.
    signal: int | None
    # The same moment on the clock of Bluetooth, which tells one contact from another.
    heard: float


def is_reachable(hass: HomeAssistant, device_id: str) -> bool | None:
    """Return whether OpenDisplay can reach a display now, None if nobody knows."""
    if loaded_display(hass, device_id) is None:
        return False
    entity_id = find_entity(hass, device_id, *REACHABLE_ENTITY)
    state = hass.states.get(entity_id) if entity_id else None
    return {STATE_ON: True, STATE_OFF: False}.get(state.state) if state else None


def last_contact(hass: HomeAssistant, device_id: str) -> Contact | None:
    """
    Return when Bluetooth last heard a display, None if it does not know.

    The sensors of OpenDisplay for this are turned off by default, or missing.
    """
    if "bluetooth" not in hass.config.components:
        return None
    # Not every Home Assistant has what this needs, so it is imported only here.
    from homeassistant.components.bluetooth import (  # noqa: PLC0415
        async_last_service_info,
    )

    device = dr.async_get(hass).async_get(device_id)
    # A part of a device has none, since Home Assistant 2026.10.
    for kind, address in getattr(device, "connections", ()):
        if kind != dr.CONNECTION_BLUETOOTH:
            continue
        info = async_last_service_info(hass, address, connectable=False)
        if info is not None:
            at = dt_util.utcnow() - timedelta(seconds=monotonic() - info.time)
            signal = info.rssi if info.rssi > NO_SIGNAL else None
            return Contact(at, signal, info.time)
    return None


class LastContacts:
    """The last contact with each display, as it was at the last look."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Look for the first time."""
        self._hass = hass
        self._contacts: dict[str, Contact | None] = {}

    def get(self, device_id: str) -> Contact | None:
        """Return the contact of the last look, and look now at a new display."""
        if device_id not in self._contacts:
            self._contacts[device_id] = last_contact(self._hass, device_id)
        return self._contacts[device_id]

    def look(self) -> None:
        """Take in what Bluetooth heard since."""
        self._contacts = {
            device_id: self._newer(device_id)
            for device_id in list_display_ids(self._hass)
        }

    def _newer(self, device_id: str) -> Contact | None:
        """Return the contact of now. The same one keeps its time to the microsecond."""
        last = self._contacts.get(device_id)
        now = last_contact(self._hass, device_id)
        return last if last and now and last.heard == now.heard else now


def capabilities(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """
    Return what a display has, as its own configuration says.

    None means that it is not loaded. Each OpenDisplay integration brings its own
    version of the library, and what that does not know is None too.
    """
    size = display_size(hass, device_id)
    if size is None:
        return None
    config = cast("Any", loaded_display(hass, device_id)).device_config
    palette = known_palette(getattr(config.displays[0], "color_scheme_enum", None))
    width, height = size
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
        "hasClimateSensor": _has(config, "sensors", _is_climate_sensor),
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


def _is_climate_sensor(sensor: Any) -> bool:
    kind = getattr(sensor, "sensor_type_enum", None)
    return getattr(kind, "name", None) == "SHT40"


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
