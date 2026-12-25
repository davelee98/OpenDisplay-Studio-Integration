"""The WebSocket command that tells the panel the last sends to a display."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN

if TYPE_CHECKING:
    from .send_log import SendLog


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/subscribe_sends",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@callback
def websocket_subscribe_sends(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Tell the last sends to a display, the newest first, now and at each change."""
    log: SendLog = hass.data[DOMAIN].send_log
    device_id = msg["device_id"]

    @callback
    def tell(changed_id: str) -> None:
        if changed_id != device_id:
            return
        sends = [send.as_dict() for send in log.sends(device_id)]
        connection.send_message(
            websocket_api.event_message(msg["id"], {"sends": sends})
        )

    connection.subscriptions[msg["id"]] = log.async_listen(tell)
    connection.send_result(msg["id"])
    tell(device_id)


def async_register_send_commands(hass: HomeAssistant) -> None:
    """Register the command about the last sends."""
    websocket_api.async_register_command(hass, websocket_subscribe_sends)
