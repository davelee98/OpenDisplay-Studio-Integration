"""A button that sends the dashboard of a display again."""

from __future__ import annotations

from typing import TYPE_CHECKING, Final, override

from homeassistant.components.button import ButtonEntity

from .devices import loaded_display
from .display_entities import DisplayEntity, async_add_to_displays
from .send_checks import refusal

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
    async_add_to_displays(hass, entry, SendNowButton, async_add_entities)


class SendNowButton(DisplayEntity[str | None], ButtonEntity):
    """
    Sends the normal dashboard, even if the display shows that picture already.

    It knows which one that is while it can be used, and None otherwise.
    """

    def __init__(self, hass: HomeAssistant, device_id: str) -> None:
        """Find the dashboard to send."""
        super().__init__(hass, device_id, "send_now")

    @override
    def _read(self) -> str | None:
        schedule = self._studio.schedules.get(self._device_id)
        dashboard_id = schedule.dashboard_id if schedule else None
        is_there = loaded_display(self.hass, self._device_id) is not None
        if dashboard_id is None or not is_there:
            return None
        return dashboard_id if self._studio.dashboards.has(dashboard_id) else None

    @property
    @override
    def available(self) -> bool:
        """Whether there is a dashboard to send and a display that can get it."""
        return self._shown is not None

    @override
    async def async_press(self) -> None:
        """Send the dashboard."""
        if self._shown is None:
            raise refusal("no_dashboard_chosen")
        await self._async_send(self._shown, self._context, force=True)
