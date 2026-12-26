"""The WebSocket commands that review, install and remove packages of Inklets."""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .dashboard_usage import stored_dashboards_with_widgets
from .installed_packages import (
    change_by,
    check_not_provided,
    read_installed,
    read_package_text,
)
from .package_installation import (
    ConfirmedUpload,
    async_install_package,
    async_remove_package,
)
from .package_upload import PackageError, shown_text
from .websocket_widgets import widget_catalog
from .widget_reload import installed_widgets_path

if TYPE_CHECKING:
    from . import OpenDisplayStudioData

MAX_NAME_SHOWN: Final = 100
MAX_DESCRIPTION_SHOWN: Final = 300


def _report(
    text: str, installed_root: Path, provided: Mapping[str, str]
) -> dict[str, Any]:
    """Describe an uploaded package and what it would replace, without its users."""
    upload = read_package_text(text)
    check_not_provided(upload, installed_root, provided)
    manifest = upload.manifest
    installed = read_installed(installed_root / upload.folder)
    replaces = installed and {
        "version": installed.version,
        "author": shown_text(installed.author, MAX_NAME_SHOWN),
        "change": change_by(upload, installed),
        "fingerprint": installed.fingerprint,
        "isCheckout": installed.is_checkout,
    }
    return {
        "digest": upload.digest,
        "id": manifest["id"],
        "name": shown_text(manifest["name"], MAX_NAME_SHOWN) or manifest["id"],
        "version": manifest["version"],
        "author": shown_text(manifest["author"], MAX_NAME_SHOWN),
        "description": shown_text(manifest["description"], MAX_DESCRIPTION_SHOWN),
        "preview": upload.preview,
        "replaces": replaces,
    }


def _send_failure(
    connection: websocket_api.ActiveConnection, msg_id: int, err: PackageError
) -> None:
    if err.details is None:
        connection.send_error(msg_id, err.code, str(err))
        return
    # Home Assistant sends the values only together with a key.
    connection.send_error(
        msg_id,
        err.code,
        str(err),
        translation_key=err.code,
        translation_domain=DOMAIN,
        translation_placeholders=err.details,
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/review_widget_package",
        # The bytes of the ZIP file, in base64.
        vol.Required("data"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_review_widget_package(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Tell what an uploaded package is and what it would replace.

    Nothing of it runs, nothing is written, and nothing is kept for the next command.
    """
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    try:
        async with data.package_reviews:
            report = await hass.async_add_executor_job(
                _report,
                msg["data"],
                installed_widgets_path(hass),
                data.widget_platforms.names_by_folder(hass),
            )
    except PackageError as err:
        _send_failure(connection, msg["id"], err)
        return
    if report["replaces"] is not None:
        report["replaces"]["usedBy"] = stored_dashboards_with_widgets(
            data.dashboards, {report["id"]}
        )
    connection.send_result(msg["id"], report)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/install_widget_package",
        # The same bytes as in the review, and what it answered about them.
        vol.Required("data"): str,
        vol.Required("digest"): str,
        vol.Required("replaces"): vol.Any(str, None),
        # Without it nothing is installed that would break a dashboard.
        vol.Optional("accept_broken", default=False): bool,
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_install_widget_package(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Install exactly the package that was reviewed, and return the new catalog."""
    confirmed = ConfirmedUpload(
        msg["data"], msg["digest"], msg["replaces"], msg["accept_broken"]
    )
    try:
        widget_id = await async_install_package(hass, confirmed)
    except PackageError as err:
        _send_failure(connection, msg["id"], err)
        return
    connection.send_result(
        msg["id"], {"id": widget_id, **widget_catalog(hass, msg["language"])}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/remove_widget_package",
        # The ID with `_` for each `-`, or the folder of one that did not load.
        vol.Required("folder"): str,
        # Without `force` a package that dashboards still use is kept.
        vol.Optional("force", default=False): bool,
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_remove_widget_package(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Remove a package of the user, and return the new catalog."""
    try:
        await async_remove_package(hass, msg["folder"], force=msg["force"])
    except PackageError as err:
        _send_failure(connection, msg["id"], err)
        return
    connection.send_result(msg["id"], widget_catalog(hass, msg["language"]))


def async_register_package_commands(hass: HomeAssistant) -> None:
    """Register the commands about packages of Inklets."""
    websocket_api.async_register_command(hass, websocket_review_widget_package)
    websocket_api.async_register_command(hass, websocket_install_widget_package)
    websocket_api.async_register_command(hass, websocket_remove_widget_package)
