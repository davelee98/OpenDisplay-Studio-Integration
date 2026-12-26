"""The WebSocket command that reports on an uploaded package without installing it."""

from __future__ import annotations

from base64 import b64decode
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .dashboard_usage import stored_dashboards_with_widget
from .installed_packages import change_by, is_built_in, read_installed
from .package_upload import PackageError, PackageUpload, read_upload, shown_text
from .widget_reload import installed_widgets_path

if TYPE_CHECKING:
    from . import OpenDisplayStudioData

MAX_NAME_SHOWN: Final = 100
MAX_DESCRIPTION_SHOWN: Final = 300


def _decoded(text: str) -> bytes:
    try:
        return b64decode(text, validate=True)
    except ValueError as err:
        message = "The file is not valid base64"
        raise PackageError("invalid_package", message) from err


def _checked_upload(text: str) -> PackageUpload:
    """Return the package in the base64 text of a ZIP file, or raise `PackageError`."""
    upload = read_upload(_decoded(text))
    if is_built_in(upload.folder):
        message = (
            f"The ID {upload.manifest['id']} belongs to a widget that comes with "
            "OpenDisplay Studio. The author has to choose another ID"
        )
        raise PackageError("reserved_id", message)
    return upload


def _report(text: str, installed_root: Path) -> dict[str, Any]:
    """Describe an uploaded package and what it would replace, without its users."""
    upload = _checked_upload(text)
    manifest = upload.manifest
    installed = read_installed(installed_root / upload.folder)
    replaces = installed and {
        "version": installed.version,
        "author": shown_text(installed.author, MAX_NAME_SHOWN),
        "change": change_by(upload, installed),
        "fingerprint": installed.fingerprint,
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
                _report, msg["data"], installed_widgets_path(hass)
            )
    except PackageError as err:
        connection.send_error(msg["id"], err.code, str(err))
        return
    if report["replaces"] is not None:
        report["replaces"]["usedBy"] = stored_dashboards_with_widget(
            data.dashboards, report["id"]
        )
    connection.send_result(msg["id"], report)


def async_register_package_commands(hass: HomeAssistant) -> None:
    """Register the commands about uploaded packages."""
    websocket_api.async_register_command(hass, websocket_review_widget_package)
