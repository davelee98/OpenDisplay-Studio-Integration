"""The WebSocket command that converts the widgets of a dashboard being edited."""

from __future__ import annotations

from typing import Any, cast

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .items import MAX_ITEMS, convert_widget
from .validation import DashboardValidationError
from .widgets import WidgetRegistry


def _answer(widget: dict[str, Any], registry: WidgetRegistry) -> dict[str, Any]:
    """Return the converted widget, or the same one and why it cannot be converted."""
    try:
        return {"widget": convert_widget(widget, registry)}
    except DashboardValidationError as err:
        return {"widget": widget, "error": str(err)}


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/migrate_widgets",
        vol.Required("widgets"): vol.All([dict], vol.Length(max=MAX_ITEMS)),
    }
)
@websocket_api.require_admin
def websocket_migrate_widgets(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return what the editor holds for widgets in the form of the installed versions.

    After a reload the panel converts the open dashboard, its undo steps and what it
    copied with this command. The answers are in the order of the question, and a
    widget that fails does not keep the others from being converted.
    """
    registry = cast("WidgetRegistry", hass.data[DOMAIN].widgets)
    answers = [_answer(widget, registry) for widget in msg["widgets"]]
    connection.send_result(msg["id"], {"widgets": answers})


def async_register_widget_commands(hass: HomeAssistant) -> None:
    """Register the commands about single widgets."""
    websocket_api.async_register_command(hass, websocket_migrate_widgets)
