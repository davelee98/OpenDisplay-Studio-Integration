"""Read what a picture needs, so that a source that fails or hangs cannot stop it."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Final

from homeassistant.exceptions import HomeAssistantError

from .const import DATA_TIMEOUT_SECONDS, LOGGER
from .item_failures import error_text, message_of

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable

    from .item_failures import FailureKey, FailureLog

# What a provider gives to a part of a source, so that the rest is not lost with it.
PART_TIMEOUT_SECONDS: Final = DATA_TIMEOUT_SECONDS - 2
# How a source says that it has no data. Any other error is a mistake in the code.
EXPECTED_ERRORS: Final = (HomeAssistantError, KeyError, ValueError)


class ReadError(Exception):
    """A source could not be read. The text is for the editor."""

    def __init__(self, message: str, mistake: BaseException | None = None) -> None:
        """Keep the error that belongs in the log, if there is one."""
        super().__init__(message)
        self.mistake = mistake

    def log(self, log: FailureLog, key: FailureKey, what: str) -> None:
        """Write a mistake in the code to the log, and any other failure to debug it."""
        if self.mistake is None:
            LOGGER.debug("Could not %s: %s", what, self)
        else:
            log.write_once(key, what, str(self), self.mistake)

    def log_source(self, log: FailureLog, provider_name: str, source_id: str) -> None:
        """Log that a provider could not read a source."""
        what = f"read {source_id or 'the home'} with {provider_name}"
        self.log(log, ("source", provider_name, source_id), what)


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
    task = asyncio.current_task()
    cancelled_before = task.cancelling() if task else 0
    try:
        async with limit:
            return await read()
    # A source can raise anything, also the panic of a library written in Rust.
    except BaseException as err:
        if task and task.cancelling() > cancelled_before:
            raise asyncio.CancelledError from err
        if limit.expired():
            message = f"no answer within {limit_seconds} s"
            raise ReadError(message) from err
        if isinstance(err, ReadError):
            raise
        raise read_error(err) from err


async def async_read_part[T](read: Callable[[], Awaitable[T]]) -> T | ReadError:
    """Return a part of a source, or why it could not be read, in time for the rest."""
    try:
        return await async_read(read, PART_TIMEOUT_SECONDS)
    except ReadError as err:
        return err
