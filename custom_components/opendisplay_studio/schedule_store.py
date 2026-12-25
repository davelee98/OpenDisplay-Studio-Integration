"""The schedule of each display, in a file beside the dashboards."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final

from .const import DOMAIN
from .devices import power_source
from .display_entries import DisplayEntries, EntryKind
from .schedules import (
    LONGEST_INTERVAL,
    Schedule,
    check_longest,
    parse_schedule,
    with_changes,
)
from .send_rules import MINIMUM_INTERVALS

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

SCHEDULES: Final = EntryKind(
    name="schedules",
    parse=parse_schedule,
    damaged_entry="A schedule cannot be used and is kept unchanged",
    damaged_file=(
        "Could not read which dashboard each display shows. No display is kept up to "
        "date"
    ),
)
SCHEDULES_KEY: Final = f"{DOMAIN}.{SCHEDULES.name}"


def default_minimum(hass: HomeAssistant, device_id: str) -> timedelta:
    """Return the shortest interval of a display that the user did not choose."""
    return MINIMUM_INTERVALS[power_source(hass, device_id)]


class ScheduleStore(DisplayEntries[Schedule]):
    """Keeps which dashboard each display shows by itself, and how often."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no schedule."""
        super().__init__(hass, SCHEDULES)

    def all(self) -> dict[str, Schedule]:
        """Return the schedules that can be used, by device ID."""
        return dict(self._entries)

    def automatic(self) -> dict[str, Schedule]:
        """Return the schedules of the displays that are kept up to date."""
        return {
            device_id: schedule
            for device_id, schedule in self._entries.items()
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

        def change(stored: object) -> dict[str, Any]:
            entry = with_changes(stored, changes)
            schedule = parse_schedule(name, entry)
            # The default can grow. The user can still change everything else then.
            is_changed = "minimumMinutes" in changes or "longestMinutes" in changes
            if is_changed and schedule.minimum_minutes is None:
                minimum = default_minimum(self._hass, device_id)
                check_longest(name, schedule, minimum)
            return entry | schedule.as_dict()

        await self._async_store(device_id, name, change)
