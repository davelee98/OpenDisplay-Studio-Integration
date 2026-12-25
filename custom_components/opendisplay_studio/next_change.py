"""Ask providers and Inklets when what they show goes out of date."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.util import dt as dt_util

from .sdk.changes import in_utc

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable


def _rounded_up(moment: datetime) -> datetime:
    """Return the first whole second that is not before `moment`."""
    return moment + timedelta(microseconds=-moment.microsecond % 1_000_000)


def ask_next_change(
    ask: Callable[[], Any], on_error: Callable[[BaseException], None]
) -> datetime | None:
    """
    Return the moment that `ask` gets from a hook of a package, in UTC, or None.

    The picture is right without it, so a hook that raises, or that returns anything but
    a time with a zone, only reports nothing. `on_error` writes that to the log.
    """
    try:
        moment = ask()
        if moment is None:
            return None
        utc = in_utc(moment)
        # Fails for a time so far away that the caller could not write it later.
        dt_util.as_local(_rounded_up(utc))
    # A package can raise anything, also a `SystemExit` that would end Home Assistant.
    except BaseException as err:  # noqa: BLE001
        on_error(err)
        return None
    return utc


def first_change(
    moments: Iterable[datetime | None], started_at: datetime
) -> datetime | None:
    """
    Return the first moment after `started_at`, in whole seconds of UTC, or None.

    What went out of date before the drawing began is not in the picture, or cannot be
    read again. The seconds are rounded up, so that the change has happened by then.
    """
    ahead = [moment for moment in moments if moment is not None and moment > started_at]
    return _rounded_up(min(ahead)) if ahead else None
