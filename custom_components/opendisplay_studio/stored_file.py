"""Save what a user decided, and be sure that it is on the disk."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final

from homeassistant.core import CoreState, callback
from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.storage import Store


# How long to wait for more of what must not get lost if the power fails.
SOON: Final = timedelta(seconds=1)


class SaveUnconfirmedError(Exception):
    """A file could not be verified after saving."""


async def async_save_confirmed(
    hass: HomeAssistant, store: Store[dict[str, Any]], data: dict[str, Any], name: str
) -> None:
    """
    Write a file and read it back, or raise `SaveUnconfirmedError`.

    The caller holds its lock meanwhile, and publishes the change only after this.
    """
    # At shutdown Store would return a queued write without touching the disk.
    if hass.state is CoreState.stopping:
        raise SaveUnconfirmedError("Home Assistant is stopping")
    try:
        # Store logs some write failures without raising them.
        await store.async_save(data)
        stored = await store.async_load()
    except Exception as err:
        message = f"could not verify the {name} file"
        raise SaveUnconfirmedError(message) from err
    if stored != data:
        message = f"the {name} file differs from the save"
        raise SaveUnconfirmedError(message)


class SparingSave:
    """
    Writes a file soon after a change, and then only after a while again.

    What may change often is saved so, because the file may be on an SD card. Home
    Assistant writes what is left when it stops, so only a crash loses something.
    """

    def __init__(
        self,
        store: Store[dict[str, Any]],
        get_data: Callable[[], dict[str, Any]],
        delay: timedelta,
        interval: timedelta,
    ) -> None:
        """Wait `delay` after a change, and `interval` between two saves."""
        self._store = store
        self._get_data = get_data
        self._delay = delay
        self._interval = interval
        self._is_planned = False
        self._saved_at: datetime | None = None

    @callback
    def plan(self) -> None:
        """Write the file soon, or later if that was done a short time ago."""
        if self._is_planned:
            return
        self._is_planned = True
        delay = self._delay
        if self._saved_at is not None:
            # The clock may have gone back meanwhile.
            passed = abs(dt_util.utcnow() - self._saved_at)
            delay = max(delay, self._interval - passed)
        self._store.async_delay_save(self._data, delay.total_seconds())

    @callback
    def plan_unless_saved_since(self, interval: timedelta) -> None:
        """
        Write the file soon if that was not done for some time, else do nothing.

        For what also follows from an older file.
        """
        last = self._saved_at
        if last is None or abs(dt_util.utcnow() - last) >= interval:
            self.plan()

    @callback
    def plan_soon(self) -> None:
        """Write the file soon, also if that was done a short time ago."""
        self._is_planned = True
        self._store.async_delay_save(self._data, SOON.total_seconds())

    def _data(self) -> dict[str, Any]:
        """Return what is written now."""
        self._is_planned = False
        self._saved_at = dt_util.utcnow()
        return self._get_data()
