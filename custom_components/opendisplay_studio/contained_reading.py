"""Read what a picture needs, so that a source that fails or hangs cannot stop it."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Final

from homeassistant.exceptions import HomeAssistantError

from .const import DATA_TIMEOUT_SECONDS
from .item_failures import error_text, message_of

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable

    from .item_failures import FailureKey, FailureLog

# How a source says that it has no data. Any other error is a mistake in the code.
EXPECTED_ERRORS: Final = (HomeAssistantError, KeyError, ValueError)


class ReadError(Exception):
    """A source could not be read. The text is for the editor."""

    def __init__(self, message: str, mistake: BaseException | None = None) -> None:
        """Keep the error that belongs in the log, if there is one."""
        super().__init__(message)
        self.mistake = mistake

    def log(self, log: FailureLog, key: FailureKey, what: str) -> None:
        """Write a mistake in the code to the log; other failures need no traceback."""
        if self.mistake is not None:
            log.write_once(key, what, str(self), self.mistake)


def read_error(error: BaseException) -> ReadError:
    """Return what the editor and the log are told about an error of a source."""
    if isinstance(error, ReadError):
        return error
    if isinstance(error, EXPECTED_ERRORS):
        return ReadError(message_of(error) or error_text(error))
    return ReadError(error_text(error), error)


async def async_read[T](
    read: Callable[[], Awaitable[T]], seconds: float | None = None
) -> T:
    """
    Return what `read` returns, or raise `ReadError` when it fails or takes too long.

    Errors are caught here and not around the task that runs this: a `SystemExit` that
    leaves a task ends the event loop of Home Assistant.
    """
    limit_seconds = DATA_TIMEOUT_SECONDS if seconds is None else seconds
    limit = asyncio.timeout(limit_seconds)
    try:
        async with limit:
            return await read()
    except ReadError:
        raise
    except asyncio.CancelledError as err:
        task = asyncio.current_task()
        if task is not None and task.cancelling():
            raise
        # Nobody cancelled this render: the source waited for something that was.
        raise read_error(err) from err
    except (Exception, SystemExit) as err:
        if limit.expired() and isinstance(err, TimeoutError):
            message = f"no answer within {limit_seconds} s"
            raise ReadError(message) from err
        raise read_error(err) from err
