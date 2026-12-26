"""The WebSocket command that helps to find out which way up a display hangs."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from .const import LOGGER
from .devices import list_display_devices, png_digest
from .kept_pictures import KeptPicture
from .orientation_card import async_draw_orientation_card
from .rendering import OdlRenderError
from .send_history import Cause
from .sending import SendRequest, async_send_picture, without_addresses


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/send_orientation_card",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_send_orientation_card(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Send a card with a number in each corner to a display.

    Its size is that of the display, never the one of a dashboard: a dashboard that is
    turned has its width and height swapped.
    """
    device_id = msg["device_id"]
    devices = {device["id"]: device for device in list_display_devices(hass)}
    device = devices.get(device_id)
    if device is None:
        connection.send_error(msg["id"], "no_device", "The display is not available")
        return
    size = (device["width"], device["height"])

    async def draw() -> KeptPicture:
        begun_at = dt_util.utcnow()
        png = await async_draw_orientation_card(hass, *size)
        return KeptPicture(png, png_digest(png), {}, size, rotation=0, at=begun_at)

    request = SendRequest(
        "person",
        force=True,
        context=connection.context(msg),
        cause=Cause("orientation_card"),
    )
    try:
        sent = await async_send_picture(hass, device_id, draw, request)
        sent.delivery_to(device_id)
    except OdlRenderError as err:
        connection.send_error(msg["id"], "render_failed", without_addresses(err))
        return
    except HomeAssistantError as err:
        LOGGER.warning("Could not send the card to the display: %s", err)
        connection.send_error(msg["id"], "send_failed", str(err))
        return
    connection.send_result(msg["id"])


def async_register_orientation_commands(hass: HomeAssistant) -> None:
    """Register the command about the way a display hangs."""
    websocket_api.async_register_command(hass, websocket_send_orientation_card)
