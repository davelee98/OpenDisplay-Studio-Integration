"""Report an item that failed: a warning for the editor, the whole error for the log."""

from __future__ import annotations

import logging
from typing import Any, Final

from .const import LOGGER
from .render_warnings import RenderWarning, WarningCode, item_warning

MAX_MESSAGE_LENGTH: Final = 300
MAX_REMEMBERED: Final = 256


def error_text(error: BaseException) -> str:
    """Return the type and message of an error, even of one that cannot be read."""
    kind = type(error).__name__
    try:
        message = str(error)
    except Exception:  # noqa: BLE001 - an Inklet can define an error that cannot be read
        message = ""
    # Half of a surrogate pair could not be sent to the panel.
    readable = message.encode("utf-8", "replace").decode()[:MAX_MESSAGE_LENGTH]
    return f"{kind}: {readable}" if readable else kind


class FailureLog:
    """
    Log the traceback of a failure once.

    The editor draws a dashboard again after every change, and a failing Inklet would
    fill the log. A repeated failure is only logged at the debug level.
    """

    def __init__(self) -> None:
        """Start without a remembered failure."""
        self._known: set[tuple[str, str]] = set()

    def write(self, item: dict[str, Any], message: str, error: BaseException) -> None:
        """Log that `item` failed with `error`."""
        key = (item["id"], message)
        level = logging.DEBUG if key in self._known else logging.ERROR
        if len(self._known) >= MAX_REMEMBERED:
            self._known.clear()
        self._known.add(key)
        kind = item["widget"]["type"] if item["kind"] == "widget" else item["kind"]
        LOGGER.log(
            level,
            "Could not draw %s (item %s): %s",
            kind,
            item["id"],
            message,
            exc_info=error,
        )


def report_failure(
    item: dict[str, Any],
    error: BaseException,
    log: FailureLog,
    warnings: list[RenderWarning],
) -> None:
    """Log the failure of an item and add its warning."""
    message = error_text(error)
    log.write(item, message, error)
    code = (
        WarningCode.WIDGET_FAILED
        if item["kind"] == "widget"
        else WarningCode.ELEMENT_FAILED
    )
    warnings.append(item_warning(item, code, message=message))
