"""The WebSocket commands about keeping displays up to date."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final, cast

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import DOMAIN
from .devices import display_name, list_known_displays, power_source
from .schedule_store import default_minimum
from .schedules import LONGEST_INTERVAL
from .send_checks import check_choice, ready_dashboard, refusal
from .stored_file import SaveUnconfirmedError
from .validation import DashboardValidationError

if TYPE_CHECKING:
    from datetime import datetime, timedelta

    from . import OpenDisplayStudioData

# What a user can change of a schedule. Its values are checked where they are stored.
SCHEDULE_KEYS: Final = (
    "dashboardId",
    "automatic",
    "minimumMinutes",
    "longestMinutes",
    "quietHours",
)
SCHEDULE_FIELDS: Final[dict[Any, object]] = {
    vol.Optional(key): object for key in SCHEDULE_KEYS
}


def _studio(hass: HomeAssistant) -> OpenDisplayStudioData:
    return cast("OpenDisplayStudioData", hass.data[DOMAIN])


def _minutes(interval: timedelta) -> int:
    return int(interval.total_seconds() / 60)


def _pending(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """Return what waits for a display: the request of an automation goes first."""
    studio = _studio(hass)
    asked = studio.pending_sends.get(device_id)
    waiting = studio.auto_refresh.waiting_for(device_id)
    if asked is not None:
        return _describe(asked.reason, asked.dashboard_id, asked.send_at)
    if waiting is not None:
        return _describe(waiting.reason, waiting.dashboard_id, waiting.send_at)
    return None


def _describe(
    reason: str, dashboard_id: str, send_at: datetime | None
) -> dict[str, Any]:
    told = {"reason": reason, "dashboardId": dashboard_id}
    # Nobody knows how long another display takes.
    if send_at is None or reason == "other_display":
        return told
    return {**told, "sendAt": send_at.isoformat()}


def _describe_display(hass: HomeAssistant, display: dict[str, Any]) -> dict[str, Any]:
    """Return what the panel is told about a display."""
    studio = _studio(hass)
    device_id = display["deviceId"]
    schedule = studio.schedules.get(device_id)
    error = studio.schedules.error(device_id)
    delivered_at = studio.delivery_times.last(device_id)
    return {
        **display,
        "power": power_source(hass, device_id),
        "schedule": schedule and schedule.as_dict(),
        **({"error": error} if error else {}),
        "defaults": {
            "minimumMinutes": _minutes(default_minimum(hass, device_id)),
            "longestMinutes": _minutes(LONGEST_INTERVAL),
        },
        "pending": _pending(hass, device_id),
        **({"lastDeliveredAt": delivered_at.isoformat()} if delivered_at else {}),
    }


def _describe_displays(hass: HomeAssistant) -> list[dict[str, Any]]:
    return [_describe_display(hass, display) for display in list_known_displays(hass)]


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/subscribe_displays"}
)
@websocket_api.require_admin
@callback
def websocket_subscribe_displays(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Tell what each display shows by itself and what waits, now and at each change."""
    studio = _studio(hass)
    told: list[dict[str, Any]] | None = None

    @callback
    def tell(*_change: Any) -> None:
        nonlocal told
        displays = _describe_displays(hass)
        if displays == told:
            return
        told = displays
        event: dict[str, Any] = {"displays": displays}
        if not studio.schedules.is_readable:
            event["error"] = "schedules_unreadable"
        message = websocket_api.event_message(msg["id"], event)
        connection.send_message(message)

    stops = [
        studio.schedules.async_listen(tell),
        studio.auto_refresh.async_listen(tell),
        studio.pending_sends.async_listen(tell),
        # Studio itself listens since its start, so the new time is known by now.
        studio.sent_pictures.async_listen(tell),
        async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, tell),
        hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, tell),
    ]

    @callback
    def stop() -> None:
        for stop_one in stops:
            stop_one()

    connection.subscriptions[msg["id"]] = stop
    connection.send_result(msg["id"])
    tell()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/set_display_schedule",
        vol.Required("device_id"): str,
        **SCHEDULE_FIELDS,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_set_display_schedule(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Change what a display shows by itself. What is left out stays as it is.

    The first dashboard that is chosen turns the refreshing on, unless `automatic` says
    otherwise.
    """
    device_id = msg["device_id"]
    changes: dict[str, Any] = {key: msg[key] for key in SCHEDULE_KEYS if key in msg}
    try:
        name = _checked_name(hass, device_id, changes)
        await _studio(hass).schedules.async_change(device_id, name, changes)
    except ServiceValidationError as err:
        connection.send_error(msg["id"], str(err.translation_key), str(err))
    except DashboardValidationError as err:
        connection.send_error(msg["id"], "invalid_schedule", str(err))
    except SaveUnconfirmedError as err:
        connection.send_error(msg["id"], "save_unconfirmed", str(err))
    else:
        schedule = _studio(hass).schedules.get(device_id)
        connection.send_result(msg["id"], {"schedule": schedule and schedule.as_dict()})


def _checked_name(hass: HomeAssistant, device_id: str, changes: dict[str, Any]) -> str:
    """Return the name of the display, or raise why it cannot show the dashboard."""
    name = display_name(hass, device_id)
    if name is None:
        raise refusal("display_unknown", device_id=device_id)
    dashboard_id = changes.get("dashboardId")
    if isinstance(dashboard_id, str):
        dashboard = ready_dashboard(_studio(hass).dashboards, dashboard_id)
        check_choice(hass, dashboard, device_id)
    return name


def async_register_display_commands(hass: HomeAssistant) -> None:
    """Register the commands about displays."""
    websocket_api.async_register_command(hass, websocket_subscribe_displays)
    websocket_api.async_register_command(hass, websocket_set_display_schedule)
