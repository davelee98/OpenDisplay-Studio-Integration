"""What the panel is told, and what the log keeps, when a picture cannot be drawn."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .compiler import DashboardCompileError
from .const import LOGGER
from .rendering import OdlRenderError
from .sending import traceback_without_addresses, without_addresses

if TYPE_CHECKING:
    from homeassistant.components import websocket_api


def report_failed_drawing(
    connection: websocket_api.ActiveConnection, msg: dict[str, Any], err: Exception
) -> None:
    """Answer a command whose picture failed. Only a surprise logs a traceback."""
    message = without_addresses(err)
    if isinstance(err, DashboardCompileError | OdlRenderError):
        LOGGER.warning("Live preview render failed: %s", message)
    else:
        LOGGER.error(
            "Unexpected live preview failure:\n%s", traceback_without_addresses(err)
        )
    connection.send_error(msg["id"], "preview_failed", message)
