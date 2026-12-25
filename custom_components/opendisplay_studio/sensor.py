"""When Studio last updated each display."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Final, override

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity

from .display_entities import DisplayEntity, async_add_to_displays

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

    from . import OpenDisplayStudioConfigEntry

PARALLEL_UPDATES: Final = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: OpenDisplayStudioConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add one to each display."""
    async_add_to_displays(hass, entry, LastUpdateSensor, async_add_entities)


class LastUpdateSensor(DisplayEntity[datetime | None], SensorEntity):
    """Shows the time from which the shortest interval of a display counts."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, hass: HomeAssistant, device_id: str) -> None:
        """Show the last delivery."""
        super().__init__(hass, device_id, "last_update")

    @override
    def _read(self) -> datetime | None:
        return self._studio.delivery_times.last(self._device_id)

    @property
    @override
    def native_value(self) -> datetime | None:
        """When a picture of Studio last got to the display."""
        return self._shown
