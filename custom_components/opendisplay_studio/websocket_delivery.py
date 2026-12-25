"""The WebSocket command that tells the panel what became of a sent picture."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN

if TYPE_CHECKING:
    from .delivery_record import Delivery
    from .sent_pictures import SentPictures


def describe_delivery(delivery: Delivery) -> dict[str, Any]:
    """Return what the panel is told about a sent picture, as far as it is known."""
    known = {
        "uploadId": delivery.generation,
        "dashboardId": delivery.dashboard_id,
        "dashboardName": delivery.dashboard_name,
        "status": delivery.status,
        "reason": delivery.reason,
        "expiresAt": delivery.expires_at and delivery.expires_at.isoformat(),
        "settledAt": delivery.settled_at and delivery.settled_at.isoformat(),
    }
    return {key: value for key, value in known.items() if value is not None}


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/subscribe_delivery",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@callback
def websocket_subscribe_delivery(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Tell what is known about the pictures sent to a display, now and at each change.

    `latest` is the newest one. `waiting` has those that OpenDisplay may still bring to
    the display once it wakes up, also when a newer one got through before. `ended` is
    one that waited until now, and is told only once.
    """
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures
    device_id = msg["device_id"]
    told: dict[str, Any] | None = None

    @callback
    def tell(ended: Delivery | None = None) -> None:
        nonlocal told
        latest = sent_pictures.latest(device_id)
        waiting = sent_pictures.waiting(device_id)
        state = {
            "latest": latest and describe_delivery(latest),
            "waiting": [describe_delivery(delivery) for delivery in waiting],
        }
        # One step can change several pictures, and each of them is reported.
        if ended is None and state == told:
            return
        told = state
        message = {**state, "ended": ended and describe_delivery(ended)}
        connection.send_message(websocket_api.event_message(msg["id"], message))

    @callback
    def note_change(delivery: Delivery, has_ended_waiting: bool) -> None:  # noqa: FBT001
        if delivery.device_id == device_id:
            tell(delivery if has_ended_waiting else None)

    connection.subscriptions[msg["id"]] = sent_pictures.async_listen(note_change)
    connection.send_result(msg["id"])
    tell()


def async_register_delivery_commands(hass: HomeAssistant) -> None:
    """Register the command about sent pictures."""
    websocket_api.async_register_command(hass, websocket_subscribe_delivery)
