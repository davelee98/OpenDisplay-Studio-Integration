"""Report an item that failed: a warning for the editor, the whole error for the log."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from traceback import format_exception, walk_tb
from types import TracebackType
from typing import Any, Final

from .const import LOGGER
from .hanging_runs import HangingRunError
from .render_warnings import RenderWarning, WarningCode, item_warning

MAX_MESSAGE_LENGTH: Final = 300
MAX_ITEMS: Final = 1024
MAX_KINDS: Final = 20

# The type of an error, and the file and line that raised it.
type FailureKind = tuple[str, str, int]
# What failed: an item of a dashboard, or a source.
type FailureKey = tuple[str | None, ...]
type ErrorInfo = tuple[type[BaseException], BaseException, TracebackType | None]


def _type_name(error: BaseException) -> str:
    """Return the name of the type of an error, also of a class that hides it."""
    name: str = type.__dict__["__name__"].__get__(type(error))
    return name


def _traceback_of(error: BaseException) -> TracebackType | None:
    """Return the traceback of an error, also of one whose class hides or fakes it."""
    traceback: TracebackType | None = vars(BaseException)["__traceback__"].__get__(
        error
    )
    return traceback


def message_of(error: BaseException) -> str:
    """Return the message of an error, or nothing when it cannot be read."""
    try:
        message = str(error)
    # An Inklet can define an error that cannot be read, or that exits when it is.
    except BaseException:  # noqa: BLE001
        message = ""
    # Half of a surrogate pair could not be sent to the panel.
    return message.encode("utf-8", "replace").decode()[:MAX_MESSAGE_LENGTH]


def error_text(error: BaseException) -> str:
    """Return the type and message of an error, even of one that cannot be read."""
    kind = _type_name(error)
    message = message_of(error)
    return f"{kind}: {message}" if message else kind


def _kind_of(error: BaseException) -> FailureKind:
    """Return the type of an error and where it was raised, but not its message."""
    file, line = "", 0
    for frame, number in walk_tb(_traceback_of(error)):
        file, line = frame.f_code.co_filename, number
    return _type_name(error), file, line


def _loggable(error: BaseException) -> ErrorInfo | None:
    """
    Return what the log needs to write an error with its traceback, or None.

    Writing it reads the causes and notes of the error, and an Inklet can define one
    that raises then, even a `SystemExit`. So this tries it before the log does.
    """
    info = (type(error), error, _traceback_of(error))
    try:
        format_exception(*info)
    except BaseException:  # noqa: BLE001
        return None
    return info


def _name_for_log(dashboard_id: str | None, item: dict[str, Any]) -> str:
    kind = item["widget"]["type"] if item["kind"] == "widget" else item["kind"]
    return f"{kind} (item {item['id']} of dashboard {dashboard_id or 'unsaved'})"


class FailureLog:
    """
    Log the traceback of each kind of failure of an item or a source once.

    The editor draws a dashboard again after every change, and a failing Inklet would
    fill the log. A failure of the same type from the same line is only logged at the
    debug level the next time, even with another message.
    """

    def __init__(self, *, is_trial: bool = False) -> None:
        """
        Start without a remembered failure.

        What fails in a trial is told to the person who began it. It was never in use,
        so the log has it only for debugging.
        """
        self._is_trial = is_trial
        self._known: dict[FailureKey, set[FailureKind]] = {}

    def write(
        self,
        dashboard_id: str | None,
        item: dict[str, Any],
        message: str,
        error: BaseException,
        *,
        action: str = "draw",
    ) -> None:
        """Log that `item` failed with `error`; copied dashboards share item ids."""
        what = f"{action} {_name_for_log(dashboard_id, item)}"
        self.write_once((dashboard_id, item["id"]), what, message, error)

    def write_once(
        self, key: FailureKey, what: str, message: str, error: BaseException
    ) -> None:
        """Log that Studio could not do `what`, the next times only for debugging."""
        LOGGER.log(
            logging.ERROR if self._is_new(key, error) else logging.DEBUG,
            "Could not %s: %s",
            what,
            message,
            # An error can count as false; alone it would have no traceback here.
            exc_info=_loggable(error),
        )

    def _is_new(self, key: FailureKey, error: BaseException) -> bool:
        """Remember a failure; return whether this is its first time."""
        if self._is_trial:
            return False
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
    # The message of an error can hold a value, a folder or the id of an entity.
    tells_messages: bool = True

    @classmethod
    def of_drawing(
        cls,
        log: FailureLog,
        dashboard_id: str | None,
        warnings: list[RenderWarning],
        *,
        is_check: bool,
    ) -> ItemFailures:
        """
        Return them for one drawing, or for the check of a proposal.

        The warnings of a check are told to an assistant. A failure there is none of a
        dashboard that is in use, so `log` does not remember it.
        """
        if is_check:
            trial = FailureLog(is_trial=True)
            return cls(trial, dashboard_id, warnings, tells_messages=False)
        return cls(log, dashboard_id, warnings)

    def report(self, item: dict[str, Any], error: BaseException) -> None:
        """Log the failure of an item and add its warning."""
        message = error_text(error)
        self.log.write(self.dashboard_id, item, message, error)
        code = (
            WarningCode.WIDGET_FAILED
            if item["kind"] == "widget"
            else WarningCode.ELEMENT_FAILED
        )
        told = message if self.tells_messages else _type_name(error)
        self.warnings.append(item_warning(item, code, message=told))

    def report_hanging(self, item: dict[str, Any], error: HangingRunError) -> None:
        """Add the warning of an Inklet that hangs; `log_hanging` told the log once."""
        self.warnings.append(
            item_warning(item, WarningCode.WIDGET_FAILED, message=str(error))
        )

    def log_hanging(self, item: dict[str, Any]) -> None:
        """Log that an Inklet still draws. Its thread cannot be stopped."""
        LOGGER.warning(
            "%s still draws after a long time. It is not drawn again on any dashboard "
            "until it ends, its updated code is loaded or Home Assistant restarts. "
            "Until then it keeps a thread of Home Assistant",
            _name_for_log(self.dashboard_id, item),
        )

    def log_next_change(self, item: dict[str, Any], error: BaseException) -> None:
        """Log that an Inklet could not tell when it changes; its picture is right."""
        self.log.write(
            self.dashboard_id,
            item,
            error_text(error),
            error,
            action="get the next change of",
        )
