"""The WebSocket command that offers the starter dashboards for a display."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .dashboards import checked_area, checked_language
from .palette import PALETTE_COLORS
from .starters import shipped_starters, starters_for
from .validation import DashboardValidationError


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/list_starters",
        vol.Required("width"): int,
        vol.Required("height"): int,
        vol.Required("padding"): int,
        vol.Required("palette"): vol.In(list(PALETTE_COLORS)),
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_list_starters(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return the starters that fit a display, each with its file.

    `read_dashboard_file` asks for the slots of the file and fills them, as for any
    other file.
    """
    try:
        display = {**checked_area(msg), "palette": msg["palette"]}
        language = checked_language(msg["language"])
    except DashboardValidationError as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    registry = hass.data[DOMAIN].widgets
    starters = await hass.async_add_executor_job(shipped_starters, registry)
    offers = starters_for(starters, display, language, registry)
    connection.send_result(msg["id"], {"starters": offers})


def async_register_starter_commands(hass: HomeAssistant) -> None:
    """Register the command for the starter dashboards."""
    websocket_api.async_register_command(hass, websocket_list_starters)
