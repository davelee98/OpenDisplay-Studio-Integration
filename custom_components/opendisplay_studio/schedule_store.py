"""The schedule of each display, in a file beside the dashboards."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final

from homeassistant.helpers.storage import Store

from .const import DOMAIN, LOGGER
from .devices import power_source
from .listeners import Listeners
from .schedules import (
    LONGEST_INTERVAL,
    Schedule,
    check_longest,
    parse_schedule,
    with_changes,
)
from .send_rules import MINIMUM_INTERVALS
from .stored_file import SaveUnconfirmedError, async_save_confirmed
from .validation import DashboardValidationError

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

SCHEDULES_KEY: Final = f"{DOMAIN}.schedules"
SCHEDULES_VERSION: Final = 1


def default_minimum(hass: HomeAssistant, device_id: str) -> timedelta:
    """Return the shortest interval of a display that the user did not choose."""
    return MINIMUM_INTERVALS[power_source(hass, device_id)]


class ScheduleStore:
    """
    Keeps what the user decided for each display.

    An entry that cannot be used is kept as it is and does nothing until the user
    changes something for the display. That starts from the defaults. A file that cannot
    be read is never written over.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no schedule."""
        self._hass = hass
        self._store: Store[dict[str, Any]] = Store(
            hass, SCHEDULES_VERSION, SCHEDULES_KEY, atomic_writes=True
        )
        self._data: dict[str, Any] = {"displays": {}}
        self._is_readable = True
        self._schedules: dict[str, Schedule] = {}
        self._errors: dict[str, str] = {}
        self._lock = asyncio.Lock()
        self._listeners = Listeners[()]("Could not tell of a changed schedule")

    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` after each change, and return what stops this."""
        return self._listeners.add(listener)

    async def async_load(self) -> None:
        """Read the schedules that were stored."""
        try:
            data = await self._store.async_load()
        except Exception as err:  # noqa: BLE001 - whatever is wrong with the file
            self._give_up(str(err))
            return
        if data is None:
            return
        if not isinstance(data, dict) or not isinstance(data.get("displays"), dict):
            self._give_up("it has no displays")
            return
        self._data = data
        for device_id, entry in data["displays"].items():
            self._check(device_id, entry)

    def _give_up(self, reason: str) -> None:
        self._is_readable = False
        LOGGER.error(
            "Could not read which dashboard each display shows. No display is kept up "
            "to date: %s",
            reason,
        )

    def _check(self, device_id: str, entry: object) -> None:
        try:
            self._schedules[device_id] = parse_schedule(device_id, entry)
        except DashboardValidationError as err:
            self._errors[device_id] = str(err)
            LOGGER.warning("A schedule cannot be used and is kept unchanged: %s", err)

    @property
    def is_readable(self) -> bool:
        """Whether the file could be read. If not, no schedule can be changed."""
        return self._is_readable

    def get(self, device_id: str) -> Schedule | None:
        """Return the schedule of a display; None without one that can be used."""
        return self._schedules.get(device_id)

    def all(self) -> dict[str, Schedule]:
        """Return the schedules that can be used, by device ID."""
        return dict(self._schedules)

    def error(self, device_id: str) -> str | None:
        """Return why the stored schedule of a display cannot be used."""
        return self._errors.get(device_id)

    def automatic(self) -> dict[str, Schedule]:
        """Return the schedules of the displays that are kept up to date."""
        return {
            device_id: schedule
            for device_id, schedule in self._schedules.items()
            if schedule.is_automatic
        }

    def minimum_interval(self, device_id: str) -> timedelta:
        """Return how long automatic sends to a display wait after a delivery."""
        schedule = self.get(device_id)
        if schedule is None or schedule.minimum_minutes is None:
            return default_minimum(self._hass, device_id)
        return timedelta(minutes=schedule.minimum_minutes)

    def longest_interval(self, device_id: str) -> timedelta:
        """Return after how long the picture of a display is checked in any case."""
        schedule = self.get(device_id)
        chosen = schedule and schedule.longest_minutes
        longest = timedelta(minutes=chosen) if chosen else LONGEST_INTERVAL
        return max(longest, self.minimum_interval(device_id))

    async def async_change(
        self, device_id: str, name: str, changes: dict[str, Any]
    ) -> None:
        """
        Store what the user changed for a display, or raise what is wrong with it.

        `name` is that of the display, for the error.
        """
        async with self._lock:
            if not self._is_readable:
                message = "the schedules file could not be read"
                raise SaveUnconfirmedError(message)
            displays = self._data["displays"]
            stored = None if device_id in self._errors else displays.get(device_id)
            entry = with_changes(stored, changes)
            schedule = parse_schedule(name, entry)
            # The default can grow. The user can still change everything else then.
            is_changed = "minimumMinutes" in changes or "longestMinutes" in changes
            if is_changed and schedule.minimum_minutes is None:
                minimum = default_minimum(self._hass, device_id)
                check_longest(name, schedule, minimum)
            entry |= schedule.as_dict()
            data = {**self._data, "displays": {**displays, device_id: entry}}
            await async_save_confirmed(self._hass, self._store, data, "schedules")
            self._data = data
            self._schedules[device_id] = schedule
            self._errors.pop(device_id, None)
            self._listeners.tell()
