"""When a picture was drawn, and the battery and signal of the display it is for."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.const import DOMAIN

from . import DataProvider

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

# From how many dBm on the signal has one bar more.
BAR_LEVELS: Final = (-90, -80, -70, -60)


def signal_bars(signal: int | None) -> int | None:
    """Return a signal as 0 to 4 bars, because its number changes all the time."""
    if signal is None:
        return None
    return sum(signal >= level for level in BAR_LEVELS)


class DisplayStatusProvider(DataProvider):
    """
    What a display can say about itself. What nobody knows is None.

    It is data about the display that a picture is for, so there is nothing to pick.
    """

    name = "display_status"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any]:
        return await self.async_fetch_for_display(
            hass, source_id, params, language, dt_util.now()
        )

    @override
    async def async_fetch_for_display(
        self,
        hass: HomeAssistant,
        device_id: str,
        params: dict[str, Any],
        language: str,
        now: datetime,
    ) -> dict[str, Any]:
        del params, language
        nothing_known = self._status(now)
        if not device_id:
            return nothing_known
        studio: OpenDisplayStudioData = hass.data[DOMAIN]
        battery = studio.display_batteries.get(device_id)
        signal = studio.bluetooth_contacts.signal(device_id)
        status = nothing_known | {
            "battery_entity": studio.display_batteries.sensor(device_id),
            "signal": signal_bars(signal),
        }
        if battery is not None:
            status |= {"battery": battery.level, "battery_low": battery.is_low}
        return status

    @staticmethod
    def _status(drawn_at: datetime) -> dict[str, Any]:
        """Return the status of a display of which nothing is known."""
        return {
            "drawn_at": drawn_at,
            "battery": None,
            "battery_low": False,
            "battery_entity": None,
            "signal": None,
        }

    @override
    def entities_read(self, source_id: str, value: dict[str, Any]) -> set[str]:
        """
        Return only the battery sensor.

        The signal changes with every message, and would draw a preview without end.
        """
        sensor = value["battery_entity"]
        return {sensor} if sensor else set()

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {"id": source_id, "missing": True, **self._status(dt_util.now())}
