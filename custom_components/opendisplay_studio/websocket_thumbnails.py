"""The WebSocket command for the pictures in the list of dashboards."""

from __future__ import annotations

from base64 import b64encode
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .websocket_failures import report_failed_drawing


def png_data_url(png: bytes) -> str:
    """Return a picture as an address that has the picture in it."""
    return f"data:image/png;base64,{b64encode(png).decode()}"


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/dashboard_picture",
        vol.Required("dashboard_id"): str,
        # Draw the picture unless it is current. Without this, only look for one.
        vol.Optional("draw", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_dashboard_picture(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return the small picture of a saved dashboard, or None when there is none.

    It comes in the answer and not as an address, so it takes no place among the
    pictures that displays fetch.
    """
    data = hass.data[DOMAIN]
    dashboard_id = msg["dashboard_id"]
    if msg["draw"]:
        try:
            await data.thumbnails.async_draw(hass, dashboard_id)
        except Exception as err:  # noqa: BLE001
            report_failed_drawing(connection, msg, err)
            return
    dashboard = data.dashboards.get(dashboard_id)
    if dashboard is None:
        connection.send_error(msg["id"], "not_found", repr(dashboard_id))
        return
    found = data.thumbnails.find(dashboard)
    connection.send_result(
        msg["id"],
        {
            "picture": None if found is None else png_data_url(found.png),
            # Another panel may have changed the display since the asking one read it.
            "display": None if found is None else found.shape,
            "isCurrent": found is not None and found.is_current(hass, dashboard),
        },
    )


def async_register_thumbnail_commands(hass: HomeAssistant) -> None:
    """Register the command for the pictures in the list."""
    websocket_api.async_register_command(hass, websocket_dashboard_picture)
