"""When a picture of Studio last got to each display, also after a restart."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any, Final

from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER
from .delivery_record import as_moment

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .delivery_record import Delivery

DELIVERIES_KEY: Final = f"{DOMAIN}.deliveries"
DELIVERIES_VERSION: Final = 1
# Home Assistant also writes what is left when it stops.
SAVE_DELAY_SECONDS: Final = 10


def _stored_time(entry: object) -> datetime | None:
    """Return the time in a stored entry, or None if it has none that can be read."""
    text = entry.get("lastDeliveredAt") if isinstance(entry, dict) else None
    return as_moment(text) if isinstance(text, str) else None


class DeliveryTimes:
    """
    Remembers the times from which the minimum interval of each display counts.

    Without the file every restart would shorten the interval. It is only a help: what
    cannot be read counts as if nothing was ever delivered.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know of no delivery."""
        self._hass = hass
        self._store = Store[dict[str, Any]](hass, DELIVERIES_VERSION, DELIVERIES_KEY)
        self._times: dict[str, datetime] = {}

    async def async_load(self) -> None:
        """Read the times that were stored."""
        try:
            data = await self._store.async_load()
        except Exception as err:  # noqa: BLE001 - whatever is wrong with the file
            LOGGER.warning("Could not read when displays were last updated: %s", err)
            return
        if data is None:
            return
        displays = data.get("displays") if isinstance(data, dict) else None
        entries = displays if isinstance(displays, dict) else {}
        times = {device_id: _stored_time(entry) for device_id, entry in entries.items()}
        self._times = {
            device_id: moment for device_id, moment in times.items() if moment
        }
        if displays is not entries or len(self._times) < len(times):
            LOGGER.warning(
                "Not every time at which a display was last updated could be read. "
                "Those displays can be updated at once"
            )

    def last(self, device_id: str) -> datetime | None:
        """
        Return when a picture last got to a display.

        A time that lies ahead becomes the present once and for all: the clock went
        back, and the display must not wait until it has caught up.
        """
        moment = self._times.get(device_id)
        now = dt_util.utcnow()
        if moment is not None and moment > now:
            moment = self._times[device_id] = now
        return moment

    @callback
    def note(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Take in what became of a picture."""
        if delivery.counts_from is None:
            return
        last = self.last(delivery.device_id)
        if last is None or delivery.counts_from > last:
            self._times[delivery.device_id] = delivery.counts_from
            self._store.async_delay_save(self._data, SAVE_DELAY_SECONDS)

    def _data(self) -> dict[str, Any]:
        """Return what is stored, without displays that were removed."""
        devices = dr.async_get(self._hass)
        return {
            "displays": {
                device_id: {"lastDeliveredAt": moment.isoformat()}
                for device_id, moment in self._times.items()
                if devices.async_get(device_id) is not None
            }
        }
