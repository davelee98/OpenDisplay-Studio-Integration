"""The WebSocket command that takes elements out of an automatic layout."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .compiler import async_free_container
from .const import DOMAIN
from .dashboards import validate_dashboard
from .items import every_item
from .validation import DashboardValidationError
from .websocket_failures import report_failed_drawing


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/free_container",
        vol.Required("dashboard"): dict,
        vol.Required("container_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_free_container(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return a container with its elements stored where its layout puts them now.

    The panel asks for this when an automatic container becomes absolute. It still has
    its layout rules, and `changed` names the elements that will look different.
    """
    data = hass.data[DOMAIN]
    try:
        dashboard = validate_dashboard(msg["dashboard"], data.widgets)
    except DashboardValidationError as err:
        connection.send_error(msg["id"], "invalid_dashboard", str(err))
        return
    # The panel gets its own elements back, and not what validation made of them.
    container = next(
        (
            item
            for item in every_item(msg["dashboard"].get("items", []))
            if item["id"] == msg["container_id"] and item["kind"] == "container"
        ),
        None,
    )
    if container is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No container")
        return
    try:
        freed = await async_free_container(
            hass, dashboard, container, data.widgets, data.renderer.async_run_job
        )
    except Exception as err:  # noqa: BLE001
        report_failed_drawing(connection, msg, err)
        return
    connection.send_result(
        msg["id"], {"container": freed.container, "changed": freed.changed}
    )


def async_register_automatic_commands(hass: HomeAssistant) -> None:
    """Register the command for containers that stop arranging their elements."""
    websocket_api.async_register_command(hass, websocket_free_container)
