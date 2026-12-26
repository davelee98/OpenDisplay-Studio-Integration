"""The WebSocket commands about the rules of a display."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .rule_changes import async_delete_rule, async_set_rule
from .send_checks import known_name
from .websocket_displays import answered_errors


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/set_display_rule",
        vol.Required("device_id"): str,
        # Checked where it is stored, like a schedule.
        vol.Required("rule"): object,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_set_display_rule(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Store a rule of a display. One without an ID is new and gets one."""
    with answered_errors(connection, msg, "invalid_rule"):
        rule = await async_set_rule(hass, msg["device_id"], msg["rule"])
        connection.send_result(msg["id"], {"rule": rule.as_dict()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/delete_display_rule",
        vol.Required("device_id"): str,
        vol.Required("rule_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_delete_display_rule(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Delete a rule of a display, also one that is damaged."""
    with answered_errors(connection, msg, "invalid_rule"):
        await async_delete_rule(hass, msg["device_id"], msg["rule_id"])
        connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/end_display_rules",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@callback
def websocket_end_display_rules(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Let a display go back to its normal dashboard, whatever rules run."""
    device_id = msg["device_id"]
    with answered_errors(connection, msg, "invalid_rule"):
        known_name(hass, device_id)
        hass.data[DOMAIN].running_rules.end_all(device_id)
        connection.send_result(msg["id"])


def async_register_rule_commands(hass: HomeAssistant) -> None:
    """Register the commands about rules."""
    websocket_api.async_register_command(hass, websocket_set_display_rule)
    websocket_api.async_register_command(hass, websocket_delete_display_rule)
    websocket_api.async_register_command(hass, websocket_end_display_rules)
