"""The WebSocket commands for the catalog of widgets, and for widgets being edited."""

from __future__ import annotations

from typing import Any, cast

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN
from .items import MAX_ITEMS, convert_widget
from .validation import DashboardValidationError
from .widget_reload import async_reload_widgets
from .widgets import WidgetRegistry


def widget_catalog(hass: HomeAssistant, language: str) -> dict[str, Any]:
    """Return the widgets, the dashboards that depend on them, and what is wrong."""
    data = hass.data[DOMAIN]
    registry = cast("WidgetRegistry", data.widgets)
    return {
        "widgetsRevision": registry.revision,
        "widgets": registry.definitions(language),
        "widgetErrors": [
            # The panel offers to remove only a package of the user.
            {**error.as_dict(), "builtin": error.builtin}
            for error in registry.errors
        ],
        "dashboards": data.dashboards.list(),
        "brokenDashboards": data.dashboards.broken(),
    }


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/subscribe_widgets"}
)
@websocket_api.require_admin
@callback
def websocket_subscribe_widgets(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Tell which catalog there is, now and after each reload."""
    data = hass.data[DOMAIN]

    @callback
    def tell() -> None:
        event = {"widgetsRevision": data.widgets.revision}
        connection.send_message(websocket_api.event_message(msg["id"], event))

    connection.subscriptions[msg["id"]] = data.widget_reloads.async_listen(tell)
    connection.send_result(msg["id"])
    tell()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/list_widgets",
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@callback
def websocket_list_widgets(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the catalog and the dashboards as a reload does, without loading."""
    connection.send_result(msg["id"], widget_catalog(hass, msg["language"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/reload_widgets",
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_reload_widgets(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Load the widget packages again; return the catalog and the dashboards."""
    try:
        await async_reload_widgets(hass)
    except HomeAssistantError as err:
        connection.send_error(
            msg["id"],
            "reload_failed",
            str(err),
            translation_key=err.translation_key,
            translation_domain=err.translation_domain,
            translation_placeholders=err.translation_placeholders,
        )
        return
    connection.send_result(msg["id"], widget_catalog(hass, msg["language"]))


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
    """Register the commands about widgets."""
    websocket_api.async_register_command(hass, websocket_subscribe_widgets)
    websocket_api.async_register_command(hass, websocket_list_widgets)
    websocket_api.async_register_command(hass, websocket_reload_widgets)
    websocket_api.async_register_command(hass, websocket_migrate_widgets)
