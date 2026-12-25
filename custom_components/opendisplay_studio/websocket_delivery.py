"""The WebSocket command that tells the panel what became of a sent picture."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN

if TYPE_CHECKING:
    from .sent_pictures import SentPictures
    from .upload_record import Upload


def describe_upload(upload: Upload) -> dict[str, Any]:
    """Return what the panel is told about an upload, without what is not known."""
    known = {
        "uploadId": upload.generation,
        "dashboardId": upload.dashboard_id,
        "dashboardName": upload.dashboard_name,
        "status": upload.status,
        "reason": upload.reason,
        "expiresAt": upload.expires_at and upload.expires_at.isoformat(),
        "settledAt": upload.settled_at and upload.settled_at.isoformat(),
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

    `latest` is the newest upload. `waiting` has those that OpenDisplay may still bring
    to the display once it wakes up, also when a newer one got through before.
    """
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures
    device_id = msg["device_id"]
    told: dict[str, Any] | None = None

    @callback
    def tell() -> None:
        nonlocal told
        latest = sent_pictures.latest(device_id)
        waiting = sent_pictures.waiting(device_id)
        state = {
            "latest": latest and describe_upload(latest),
            "waiting": [describe_upload(upload) for upload in waiting],
        }
        # One step can end several uploads, and each of them is reported.
        if state != told:
            told = state
            connection.send_message(websocket_api.event_message(msg["id"], state))

    @callback
    def note_change(upload: Upload) -> None:
        if upload.device_id == device_id:
            tell()

    connection.subscriptions[msg["id"]] = sent_pictures.async_listen(note_change)
    connection.send_result(msg["id"])
    tell()


def async_register_delivery_commands(hass: HomeAssistant) -> None:
    """Register the command about sent pictures."""
    websocket_api.async_register_command(hass, websocket_subscribe_delivery)
