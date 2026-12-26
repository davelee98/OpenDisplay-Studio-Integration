"""
How full the battery of a display is, and the only place that says whether it is low.

The number of OpenDisplay comes from the voltage, which goes down during a send and up
again after it. So a battery that got low stays low until it was charged.
"""

from __future__ import annotations

from math import isfinite
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from .devices import loaded_display, power_source
from .followed_entities import async_follow_entities, find_entities
from .guarded_readings import GuardedReadings
from .listeners import Listeners

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant, State

# In percent: low from this one down, until it is this one or more.
LOW_LEVEL: Final = 15
CHARGED_LEVEL: Final = 20
# The sensor that both OpenDisplay integrations have for a battery or a solar panel.
BATTERY_ENTITY: Final = ("sensor", "battery")


class Battery(NamedTuple):
    """The battery of a display, as far as Home Assistant knows."""

    # From 0 to 100, or None if nobody knows now.
    level: int | None
    # Also with an unknown level, for a display that sleeps since.
    is_low: bool

    def as_dict(self) -> dict[str, Any]:
        """Return what the panel is told."""
        return {"level": self.level, "isLow": self.is_low}


def _read_level(state: State | None) -> int | None:
    """Return the whole percent of a battery sensor, None if it does not tell."""
    try:
        level = float(state.state if state else "")
    except ValueError:
        return None
    return round(min(max(level, 0), 100)) if isfinite(level) else None


def _is_unmeasured(hass: HomeAssistant, device_id: str) -> bool:
    """
    Return whether a display says that it does not know the voltage of its battery.

    It sends 0 mV then, and both OpenDisplay integrations show that as 0 %.
    """
    coordinator = getattr(loaded_display(hass, device_id), "coordinator", None)
    advertisement = getattr(getattr(coordinator, "data", None), "advertisement", None)
    return getattr(advertisement, "battery_mv", None) == 0


class DisplayBatteries:
    """
    Follows the battery sensor of each display.

    What was low is only kept in memory. After a restart the present level decides.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no battery until the start."""
        self._hass = hass
        self._batteries: dict[str, Battery] = {}
        self._sensors: dict[str, str] = {}
        self._guarded = GuardedReadings(hass)
        # The displays on a cable, as far as known. Their sensors may still be there.
        self._wired: set[str] = set()
        self._listeners = Listeners[str]("Could not tell of a battery")

    def start(self) -> None:
        """Follow the sensors from now on, as long as Home Assistant runs."""
        async_follow_entities(self._hass, *BATTERY_ENTITY, self._look)
        self._look()

    def get(self, device_id: str) -> Battery | None:
        """Return the battery of a display, or None if it has none or no sensor."""
        return self._batteries.get(device_id)

    def sensor(self, device_id: str) -> str | None:
        """Return the entity ID of the battery sensor of a display, if it has one."""
        return self._sensors.get(device_id)

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """Call `listener` with the device ID after each change of a battery."""
        return self._listeners.add(listener)

    def _look(self) -> None:
        """Read all sensors. There are few, and mostly one of them has changed."""
        before = self._batteries
        self._sensors = find_entities(self._hass, *BATTERY_ENTITY)
        self._batteries = {
            device_id: self._read(device_id, entity_id)
            for device_id, entity_id in self._sensors.items()
            if not self._is_wired(device_id)
        }
        for device_id in {**before, **self._batteries}:
            if before.get(device_id) != self._batteries.get(device_id):
                self._listeners.tell(device_id)

    def _is_wired(self, device_id: str) -> bool:
        """Return whether a cable feeds a display. Only a loaded one can tell."""
        if loaded_display(self._hass, device_id) is not None:
            if self._guarded.read(power_source, device_id) == "external":
                self._wired.add(device_id)
            else:
                self._wired.discard(device_id)
        return device_id in self._wired

    def _read(self, device_id: str, entity_id: str) -> Battery:
        level = _read_level(self._hass.states.get(entity_id))
        last = self._batteries.get(device_id)
        was_low = last is not None and last.is_low
        if level is None or self._guarded.read(_is_unmeasured, device_id):
            return Battery(None, is_low=was_low)
        limit = CHARGED_LEVEL - 1 if was_low else LOW_LEVEL
        return Battery(level, is_low=level <= limit)
