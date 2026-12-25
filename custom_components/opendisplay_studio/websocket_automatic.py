"""The WebSocket commands that store what Studio places or draws as plain elements."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .compiler import async_convert_widget, async_free_container
from .const import DOMAIN
from .converted_widget import NOT_STORABLE, ConversionError, with_group
from .dashboards import validate_dashboard
from .items import every_item
from .primitives import DEFAULT_PRIMITIVES
from .validation import DashboardValidationError, fail
from .websocket_failures import report_failed_drawing
from .widgets import WidgetRegistry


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


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/convert_widget",
        vol.Required("dashboard"): dict,
        vol.Required("item_id"): str,
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_convert_widget(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return the group of elements that can take the place of an Inklet.

    It looks the same to the pixel, and the elements in it are ready to be stored. The
    placeholders of an error are what the panel needs to say it in `language`, in which
    the elements get their names.
    """
    data = hass.data[DOMAIN]
    try:
        dashboard = validate_dashboard(msg["dashboard"], data.widgets)
        if dashboard["mode"] == "basic":
            fail("only an advanced dashboard can have a group")
    except DashboardValidationError as err:
        connection.send_error(msg["id"], "invalid_dashboard", str(err))
        return
    item = next(
        (
            item
            for item in every_item(dashboard["items"])
            if item["id"] == msg["item_id"] and item["kind"] == "widget"
        ),
        None,
    )
    if item is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No Inklet")
        return
    names = {
        definition["type"]: definition["name"]
        for definition in DEFAULT_PRIMITIVES.localized(msg["language"])
    }
    try:
        group = await async_convert_widget(
            hass,
            dashboard,
            item,
            data.widgets,
            names,
            run_job=data.renderer.async_run_job,
            run_limited=data.renderer.async_run_limited,
        )
        _check_group(dashboard, item, group, data.widgets)
    except ConversionError as err:
        connection.send_error(
            msg["id"],
            err.code,
            str(err),
            translation_key=err.code,
            translation_domain=DOMAIN,
            translation_placeholders=err.details,
        )
        return
    except Exception as err:  # noqa: BLE001
        report_failed_drawing(connection, msg, err)
        return
    connection.send_result(msg["id"], {"container": group})


def _check_group(
    dashboard: dict[str, Any],
    item: dict[str, Any],
    group: dict[str, Any],
    registry: WidgetRegistry,
) -> None:
    """Refuse a group with which the whole dashboard could not be saved."""
    try:
        validate_dashboard(with_group(dashboard, group), registry)
    except DashboardValidationError as err:
        message = str(err)
        raise ConversionError(
            NOT_STORABLE, message, item, reason="invalid_dashboard"
        ) from err


def async_register_automatic_commands(hass: HomeAssistant) -> None:
    """Register the commands that turn a container or an Inklet into plain elements."""
    websocket_api.async_register_command(hass, websocket_free_container)
    websocket_api.async_register_command(hass, websocket_convert_widget)
