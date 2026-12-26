"""The WebSocket command that tells the panel the condition of each display."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import async_track_time_interval

from .const import DOMAIN
from .devices import list_display_ids, list_never_reached
from .display_contacts import LastContacts
from .display_readings import REACHABLE_ENTITY, capabilities, is_reachable
from .followed_entities import async_follow_entities
from .guarded_readings import GuardedReadings
from .last_deliveries import describe_last_deliveries

if TYPE_CHECKING:
    from . import OpenDisplayStudioData
    from .display_battery import DisplayBatteries

# A display can send several advertisements a second, and each is a new contact.
CONTACT_INTERVAL: Final = timedelta(minutes=1)


def _describe_battery(
    batteries: DisplayBatteries, device_id: str
) -> dict[str, Any] | None:
    battery = batteries.get(device_id)
    if battery is None:
        return None
    return {"level": battery.level, "isLow": battery.is_low}


def _describe_health(
    hass: HomeAssistant,
    device_id: str,
    contacts: LastContacts,
    guarded: GuardedReadings,
) -> dict[str, Any]:
    """Return what is known about the condition of a display. None is unknown."""
    device = dr.async_get(hass).async_get(device_id)
    contact = contacts.get(device_id)
    return {
        "deviceId": device_id,
        "battery": _describe_battery(hass.data[DOMAIN].display_batteries, device_id),
        "isReachable": guarded.read(is_reachable, device_id),
        "signal": contact and contact.signal,
        "lastContactAt": contact and contact.at.isoformat(),
        "firmware": getattr(device, "sw_version", None) or None,
        "model": getattr(device, "model", None) or None,
        "capabilities": guarded.read(capabilities, device_id),
        **describe_last_deliveries(hass.data[DOMAIN], device_id),
    }


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/subscribe_display_health"}
)
@websocket_api.require_admin
@callback
def websocket_subscribe_display_health(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Tell the condition of each display, now and at each change.

    Signal and last contact only change once a minute.
    """
    guarded = GuardedReadings(hass)
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    contacts = LastContacts(hass, studio.bluetooth_contacts, guarded)
    told: dict[str, Any] | None = None

    @callback
    def tell(*_change: Any) -> None:
        nonlocal told
        health = {
            "displays": [
                _describe_health(hass, device_id, contacts, guarded)
                for device_id in list_display_ids(hass)
            ],
            "neverReached": list_never_reached(hass),
        }
        if health == told:
            return
        told = health
        connection.send_message(websocket_api.event_message(msg["id"], health))

    @callback
    def look(_now: Any) -> None:
        contacts.look()
        tell()

    stops = [
        studio.display_batteries.async_listen(tell),
        studio.send_log.async_listen(tell),
        studio.sent_pictures.async_listen_to_others(tell),
        async_follow_entities(hass, *REACHABLE_ENTITY, tell),
        async_track_time_interval(
            hass, look, CONTACT_INTERVAL, cancel_on_shutdown=True
        ),
    ]

    @callback
    def stop() -> None:
        for stop_one in stops:
            stop_one()

    connection.subscriptions[msg["id"]] = stop
    connection.send_result(msg["id"])
    tell()


def async_register_health_commands(hass: HomeAssistant) -> None:
    """Register the command about the condition of the displays."""
    websocket_api.async_register_command(hass, websocket_subscribe_display_health)
