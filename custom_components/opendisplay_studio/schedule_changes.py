"""Change what a display shows by itself, for the panel and the entities."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, cast

from .const import DOMAIN
from .dashboard_list import changed_list
from .schedules import Schedule
from .send_checks import check_choice, known_name, ready_dashboard

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData


async def async_change_schedule(
    hass: HomeAssistant, device_id: str, changes: dict[str, Any]
) -> None:
    """
    Store what a user changed for a display. What is left out stays as it is.

    Raises `ServiceValidationError` if the display is gone or cannot show a dashboard,
    and what `ScheduleStore.async_change` raises.
    """
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    name = known_name(hass, device_id)
    dashboard_id = changes.get("dashboardId")
    before = studio.schedules.get(device_id) or Schedule()
    chosen = [dashboard_id] if isinstance(dashboard_id, str) else []
    if changes.get("list") is not None:
        entries = changed_list(name, changes["list"], before.entries)
        known = {(entry.id, entry.dashboard_id) for entry in before.entries}
        # One that is in the list already may be a Draft by now.
        chosen += [
            entry.dashboard_id
            for entry in entries
            if (entry.id, entry.dashboard_id) not in known
        ]
        changes = {**changes, "list": [entry.as_dict() for entry in entries]}
    for one in dict.fromkeys(chosen):
        check_choice(hass, ready_dashboard(studio.dashboards, one), device_id)
    await studio.schedules.async_change(device_id, name, changes)
    after = studio.schedules.get(device_id) or Schedule()
    begins_list = after.uses_list and not before.uses_list
    if isinstance(dashboard_id, str) or begins_list:
        # What the user has just chosen is shown.
        studio.running_rules.end_all(device_id, "chosen")
