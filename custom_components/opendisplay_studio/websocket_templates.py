"""The WebSocket commands for the groups that the user saved as templates."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .dashboard_files import DashboardFileError
from .group_templates import TemplateError
from .stored_file import SaveUnconfirmedError
from .websocket_files import FILE_CHOICES, async_installation, choices_from

if TYPE_CHECKING:
    from .group_templates import GroupTemplates

FAILURES: Final = (KeyError, TemplateError, DashboardFileError, SaveUnconfirmedError)


def _templates(hass: HomeAssistant) -> GroupTemplates:
    templates: GroupTemplates = hass.data[DOMAIN].group_templates
    return templates


def _refuse(
    connection: websocket_api.ActiveConnection, msg: dict[str, Any], err: Exception
) -> None:
    code = "save_unconfirmed"
    if isinstance(err, KeyError):
        code = websocket_api.ERR_NOT_FOUND
    elif isinstance(err, TemplateError | DashboardFileError):
        code = err.code
    connection.send_error(msg["id"], code, str(err))


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/subscribe_group_templates"}
)
@websocket_api.require_admin
@callback
def websocket_subscribe_group_templates(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Tell the name and the size of each template, now and after each change."""
    templates = _templates(hass)

    @callback
    def tell() -> None:
        event: dict[str, Any] = {"templates": templates.list()}
        if not templates.is_readable:
            event["error"] = "templates_unreadable"
        connection.send_message(websocket_api.event_message(msg["id"], event))

    connection.subscriptions[msg["id"]] = templates.async_listen(tell)
    connection.send_result(msg["id"])
    tell()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/save_group_template",
        vol.Required("name"): str,
        vol.Required("file"): object,
        # What the user chose when the file was inserted in a dashboard.
        vol.Optional("choices", default=dict): FILE_CHOICES,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_save_group_template(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Store the group of a file as a new template."""
    installation = await async_installation(hass)
    try:
        template = await _templates(hass).async_save(
            msg["name"], msg["file"], choices_from(msg["choices"]), installation
        )
    except FAILURES as err:
        _refuse(connection, msg, err)
        return
    connection.send_result(msg["id"], {"template": template})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/get_group_template",
        vol.Required("template_id"): str,
    }
)
@websocket_api.require_admin
def websocket_get_group_template(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return a template as a file, or a broken one as `record`, just as it is."""
    templates = _templates(hass)
    try:
        file = templates.file(msg["template_id"])
    except KeyError as err:
        _refuse(connection, msg, err)
        return
    if file is None:
        result = {"record": templates.stored(msg["template_id"])}
    else:
        result = {"file": file}
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/rename_group_template",
        vol.Required("template_id"): str,
        vol.Required("name"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_rename_group_template(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Give a template another name."""
    try:
        template = await _templates(hass).async_rename(msg["template_id"], msg["name"])
    except FAILURES as err:
        _refuse(connection, msg, err)
        return
    connection.send_result(msg["id"], {"template": template})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/delete_group_template",
        vol.Required("template_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_delete_group_template(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Remove a template, also a broken one."""
    try:
        await _templates(hass).async_delete(msg["template_id"])
    except FAILURES as err:
        _refuse(connection, msg, err)
        return
    connection.send_result(msg["id"], {})


def async_register_template_commands(hass: HomeAssistant) -> None:
    """Register the commands for group templates."""
    websocket_api.async_register_command(hass, websocket_subscribe_group_templates)
    websocket_api.async_register_command(hass, websocket_save_group_template)
    websocket_api.async_register_command(hass, websocket_get_group_template)
    websocket_api.async_register_command(hass, websocket_rename_group_template)
    websocket_api.async_register_command(hass, websocket_delete_group_template)
