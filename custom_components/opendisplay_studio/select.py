"""The dashboard of each display, to choose another one in Home Assistant."""

from __future__ import annotations

from typing import TYPE_CHECKING, Final, NamedTuple, override

from homeassistant.components.select import SelectEntity

from .dashboard_names import unique_names
from .display_entities import DisplayEntity, async_add_to_displays
from .send_checks import fits, last_display_size
from .send_rules import origin_of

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
    async_add_to_displays(hass, entry, DashboardSelect, async_add_entities)


class Offer(NamedTuple):
    """The dashboards to choose from, by their names, and the chosen one."""

    chosen: str | None
    dashboard_ids: dict[str, str]


class DashboardSelect(DisplayEntity[Offer], SelectEntity):
    """
    Shows the normal dashboard of a display. Choosing another one also sends it.

    A chosen dashboard that cannot be shown any more stays, so that the state does not
    get lost. Choosing it says what is wrong with it.
    """

    def __init__(self, hass: HomeAssistant, device_id: str) -> None:
        """Offer what fits the display."""
        super().__init__(hass, device_id, "dashboard")

    @override
    def _read(self) -> Offer:
        size = last_display_size(self.hass, self._device_id)
        dashboards = self._studio.dashboards.summaries()
        names = unique_names(dashboards)
        chosen_id = self._studio.schedules.normal_dashboard_id(self._device_id)
        offered = [
            (names[dashboard.id], dashboard.id)
            for dashboard in dashboards
            if dashboard.id in names
            and (
                dashboard.id == chosen_id
                or (
                    dashboard.status == "ready"
                    and fits(
                        self._device_id,
                        size,
                        dashboard.own_display,
                        dashboard.picture_size,
                    )
                )
            )
        ]
        offered.sort(key=lambda option: option[0].casefold())
        return Offer(names.get(chosen_id or ""), dict(offered))

    @property
    @override
    def options(self) -> list[str]:
        """The names of the dashboards."""
        return list(self._shown.dashboard_ids)

    @property
    @override
    def current_option(self) -> str | None:
        """The name of the chosen one."""
        return self._shown.chosen

    @override
    async def async_select_option(self, option: str) -> None:
        """Make a dashboard the normal one of the display, and send it."""
        # The next call replaces it, perhaps while this one is still being stored.
        context = self._context
        dashboard_id = self._shown.dashboard_ids[option]
        if option != self._shown.chosen:
            await self._async_change(dashboardId=dashboard_id)
        elif origin_of(context) == "person":
            self._studio.running_rules.end_all(self._device_id, "chosen")
        await self._async_send(dashboard_id, context, force=False)
