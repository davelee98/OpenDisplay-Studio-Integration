"""Report an item that failed: a warning for the editor, the whole error for the log."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from traceback import walk_tb
from typing import Any, Final

from .const import LOGGER
from .render_warnings import RenderWarning, WarningCode, item_warning

MAX_MESSAGE_LENGTH: Final = 300
MAX_ITEMS: Final = 1024
MAX_KINDS: Final = 20

# The type of an error, and the file and line that raised it.
type FailureKind = tuple[str, str, int]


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


def _kind_of(error: BaseException) -> FailureKind:
    """Return the type of an error and where it was raised, but not its message."""
    file, line = "", 0
    for frame, number in walk_tb(error.__traceback__):
        file, line = frame.f_code.co_filename, number
    return type(error).__name__, file, line


class FailureLog:
    """
    Log the traceback of each kind of failure of an item once.

    The editor draws a dashboard again after every change, and a failing Inklet would
    fill the log. A failure of the same type from the same line is only logged at the
    debug level the next time, even with another message.
    """

    def __init__(self) -> None:
        """Start without a remembered failure."""
        self._known: dict[tuple[str | None, str], set[FailureKind]] = {}

    def write(
        self,
        dashboard_id: str | None,
        item: dict[str, Any],
        message: str,
        error: BaseException,
    ) -> None:
        """Log that `item` failed with `error`; copied dashboards share item ids."""
        kind = item["widget"]["type"] if item["kind"] == "widget" else item["kind"]
        LOGGER.log(
            logging.ERROR if self._is_new(dashboard_id, item, error) else logging.DEBUG,
            "Could not draw %s (item %s of dashboard %s): %s",
            kind,
            item["id"],
            dashboard_id or "unsaved",
            message,
            # An error can count as false; alone it would have no traceback here.
            exc_info=(type(error), error, error.__traceback__),
        )

    def _is_new(
        self, dashboard_id: str | None, item: dict[str, Any], error: BaseException
    ) -> bool:
        """Remember a failure; return whether this is its first time."""
        key = (dashboard_id, item["id"])
        if key not in self._known and len(self._known) >= MAX_ITEMS:
            self._known.clear()
        known = self._known.setdefault(key, set())
        kind = _kind_of(error)
        # An Inklet can make up a new type of error each time.
        if kind in known or len(known) >= MAX_KINDS:
            return False
        known.add(kind)
        return True


@dataclass(frozen=True, slots=True)
class ItemFailures:
    """Where the failures of the items of one dashboard are reported."""

    log: FailureLog
    dashboard_id: str | None
    warnings: list[RenderWarning]

    def report(self, item: dict[str, Any], error: BaseException) -> None:
        """Log the failure of an item and add its warning."""
        message = error_text(error)
        self.log.write(self.dashboard_id, item, message, error)
        code = (
            WarningCode.WIDGET_FAILED
            if item["kind"] == "widget"
            else WarningCode.ELEMENT_FAILED
        )
        self.warnings.append(item_warning(item, code, message=message))
