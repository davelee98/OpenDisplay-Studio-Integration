"""When Bluetooth last heard a display, and how well."""

from __future__ import annotations

from datetime import timedelta
from time import monotonic
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

from .devices import list_display_ids, loaded_display
from .guarded_readings import GuardedReadings

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.core import HomeAssistant

# What stands for a signal that nobody measured.
NO_SIGNAL: Final = -127


class Contact(NamedTuple):
    """The last time that a display was heard."""

    at: datetime
    # In dBm. None if the display is silent since.
    signal: int | None
    # The same moment on the clock of Bluetooth, which tells one contact from another.
    heard: float


def _bluetooth_infos(hass: HomeAssistant, device_id: str) -> list[Any]:
    """
    Return what Bluetooth has of a display: from all adapters, and the connectable ones.

    The sensors of OpenDisplay for this are turned off by default, or missing.
    """
    if "bluetooth" not in hass.config.components:
        return []
    # Not every Home Assistant has what this needs, so it is imported only here.
    from homeassistant.components.bluetooth import (  # noqa: PLC0415
        async_last_service_info,
    )

    device = dr.async_get(hass).async_get(device_id)
    # A part of a device has none, since Home Assistant 2026.10.
    connections = getattr(device, "connections", ())
    infos = [
        async_last_service_info(hass, address, connectable=connectable)
        for kind, address in connections
        if kind == dr.CONNECTION_BLUETOOTH
        for connectable in (False, True)
    ]
    return [info for info in infos if info is not None]


def _seen_by_opendisplay(hass: HomeAssistant, device_id: str) -> float | None:
    """Return when OpenDisplay last heard a display, None if it does not know."""
    coordinator = getattr(loaded_display(hass, device_id), "coordinator", None)
    # It is 0.0 for one that it never heard.
    return getattr(coordinator, "last_seen", None) or None


class BluetoothContacts:
    """
    Tells real contacts from displays that Bluetooth only remembers.

    When Home Assistant starts, the adapter still knows displays from before. Bluetooth
    takes them as heard at that moment, but without a signal. After some minutes it
    forgets them, and OpenDisplay keeps that moment as the last one.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know nothing until the start."""
        self._hass = hass
        self._guarded = GuardedReadings(hass)
        # When each display was only remembered, on the clock of Bluetooth.
        self._remembered: dict[str, float] = {}

    @callback
    def start(self) -> None:
        """Notice which displays are only remembered, before Bluetooth forgets them."""
        for device_id in list_display_ids(self._hass):
            self._guarded.read(self.last, device_id)

    def signal(self, device_id: str) -> int | None:
        """Return how well a display is heard, in dBm. None if it is silent."""
        contact = self._guarded.read(self.last, device_id)
        return None if contact is None else contact.signal

    def last(self, hass: HomeAssistant, device_id: str) -> Contact | None:
        """Return the last contact with a display, None if nobody knows of one."""
        infos = _bluetooth_infos(hass, device_id)
        for info in infos:
            if info.rssi <= NO_SIGNAL:
                self._remembered[device_id] = info.time
        real = [info for info in infos if info.rssi > NO_SIGNAL]
        if real:
            info = max(real, key=lambda info: info.time)
            return _contact(info.time, info.rssi)
        seen = _seen_by_opendisplay(hass, device_id)
        if seen is None or seen == self._remembered.get(device_id):
            return None
        return _contact(seen, None)


def _contact(heard: float, signal: int | None) -> Contact:
    at = dt_util.utcnow() - timedelta(seconds=monotonic() - heard)
    return Contact(at, signal, heard)


class LastContacts:
    """The last contact with each display, as it was at the last look."""

    def __init__(
        self,
        hass: HomeAssistant,
        contacts: BluetoothContacts,
        guarded: GuardedReadings,
    ) -> None:
        """Know no display yet."""
        self._hass = hass
        self._read = contacts.last
        self._guarded = guarded
        self._last: dict[str, Contact | None] = {}

    def get(self, device_id: str) -> Contact | None:
        """Return the contact of the last look, and look now at a new display."""
        if device_id not in self._last:
            self._last[device_id] = self._guarded.read(self._read, device_id)
        return self._last[device_id]

    def look(self) -> None:
        """Take in what was heard since."""
        self._last = {
            device_id: self._newer(device_id)
            for device_id in list_display_ids(self._hass)
        }

    def _newer(self, device_id: str) -> Contact | None:
        """
        Return the contact of now, unless the last one is as new or newer.

        That one keeps its time, because the two clocks do not agree to the microsecond.
        Only its signal is not known any more.
        """
        last = self._last.get(device_id)
        now = self._guarded.read(self._read, device_id)
        if last is None:
            return now
        if now is None:
            return last._replace(signal=None)
        return now if now.heard > last.heard else last._replace(signal=now.signal)
