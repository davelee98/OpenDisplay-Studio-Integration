"""Report an item that failed: a warning for the editor, the whole error for the log."""

from __future__ import annotations

import logging
from typing import Any, Final

from .const import LOGGER
from .render_warnings import RenderWarning, WarningCode, item_warning

MAX_MESSAGE_LENGTH: Final = 300
MAX_REMEMBERED: Final = 1024


def error_text(error: BaseException) -> str:
    """Return the type and message of an error, even of one that cannot be read."""
    kind = type(error).__name__
    try:
        message = str(error)
    # An Inklet can define an error that cannot be read, or that exits when it is.
    except BaseException:  # noqa: BLE001
        message = ""
    # Half of a surrogate pair could not be sent to the panel.
    readable = message.encode("utf-8", "replace").decode()[:MAX_MESSAGE_LENGTH]
    return f"{kind}: {readable}" if readable else kind


class FailureLog:
    """
    Log the traceback of the first failure of each item.

    The editor draws a dashboard again after every change, and a failing Inklet would
    fill the log. Later failures of the item are only logged at the debug level,
    whatever they say, because a message can change each time.
    """

    def __init__(self) -> None:
        """Start without a remembered item."""
        self._known: set[str] = set()

    def write(self, item: dict[str, Any], message: str, error: BaseException) -> None:
        """Log that `item` failed with `error`."""
        level = logging.DEBUG if item["id"] in self._known else logging.ERROR
        if len(self._known) >= MAX_REMEMBERED:
            self._known.clear()
        self._known.add(item["id"])
        kind = item["widget"]["type"] if item["kind"] == "widget" else item["kind"]
        LOGGER.log(
            level,
            "Could not draw %s (item %s): %s",
            kind,
            item["id"],
            message,
            # An error can count as false; alone it would have no traceback here.
            exc_info=(type(error), error, error.__traceback__),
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
