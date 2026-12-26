"""Change what a display shows by itself, for the panel and the entities."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, cast

from .const import DOMAIN
from .send_checks import check_choice, known_name, ready_dashboard

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData


async def async_change_schedule(
    hass: HomeAssistant, device_id: str, changes: dict[str, Any]
) -> None:
    """
    Store what a user changed for a display. What is left out stays as it is.

    Raises `ServiceValidationError` if the display is gone or cannot show the dashboard,
    and what `ScheduleStore.async_change` raises.
    """
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    name = known_name(hass, device_id)
    dashboard_id = changes.get("dashboardId")
    if isinstance(dashboard_id, str):
        check_choice(hass, ready_dashboard(studio.dashboards, dashboard_id), device_id)
    await studio.schedules.async_change(device_id, name, changes)
    if isinstance(dashboard_id, str):
        # What the user has just chosen is shown.
        studio.running_rules.end_all(device_id, "chosen")
