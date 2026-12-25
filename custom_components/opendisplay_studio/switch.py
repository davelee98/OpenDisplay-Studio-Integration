"""Switches that say whether Studio keeps a display up to date, and pause it."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory

from .display_entities import DisplayEntity, async_add_to_displays
from .send_checks import known_name, refusal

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
    """Add both to each display."""
    for create in (RefreshingSwitch, PauseSwitch):
        async_add_to_displays(hass, entry, create, async_add_entities)


class RefreshingSwitch(DisplayEntity[bool], SwitchEntity):
    """Turns the automatic refreshing of a display on and off."""

    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, hass: HomeAssistant, device_id: str) -> None:
        """Show what the user decided."""
        super().__init__(hass, device_id, "automatic_refreshing")

    @override
    def _read(self) -> bool:
        schedule = self._studio.schedules.get(self._device_id)
        return schedule is not None and schedule.is_automatic

    @property
    @override
    def is_on(self) -> bool:
        """Whether Studio keeps the display up to date."""
        return self._shown

    @override
    async def async_turn_on(self, **kwargs: Any) -> None:
        """Keep the display up to date with its dashboard."""
        schedule = self._studio.schedules.get(self._device_id)
        if schedule is None or schedule.dashboard_id is None:
            raise refusal("no_dashboard_chosen")
        await self._async_change(automatic=True)

    @override
    async def async_turn_off(self, **kwargs: Any) -> None:
        """Send nothing to the display by itself."""
        await self._async_change(automatic=False)


class PauseSwitch(DisplayEntity[bool], SwitchEntity):
    """
    Lets nobody but a person update a display, until it is turned off.

    It is on during any pause, also one with an end that was begun in Studio.
    """

    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, hass: HomeAssistant, device_id: str) -> None:
        """Show whether the display is paused."""
        super().__init__(hass, device_id, "paused")

    @override
    def _read(self) -> bool:
        return self._studio.pauses.current(self._device_id) is not None

    @property
    @override
    def is_on(self) -> bool:
        """Whether the display is paused."""
        return self._shown

    @override
    async def async_turn_on(self, **kwargs: Any) -> None:
        """Pause the display without an end, also if its pause has one now."""
        name = known_name(self.hass, self._device_id)
        with self._storing():
            await self._studio.pauses.async_pause(self._device_id, name, None)

    @override
    async def async_turn_off(self, **kwargs: Any) -> None:
        """End the pause."""
        name = known_name(self.hass, self._device_id)
        with self._storing():
            await self._studio.pauses.async_resume(self._device_id, name)
