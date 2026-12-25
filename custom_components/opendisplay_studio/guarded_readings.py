"""Read something of one display, so that a failure does not harm the others."""

from __future__ import annotations

from typing import TYPE_CHECKING

from .const import LOGGER

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant


class GuardedReadings:
    """
    Reads displays whose configuration may be unusable.

    What OpenDisplay keeps for a display comes from a library that Studio does not
    choose, and from the display itself.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no failure."""
        self._hass = hass
        self._failed: set[tuple[str, str]] = set()

    def read[Reading](
        self, reading: Callable[[HomeAssistant, str], Reading], device_id: str
    ) -> Reading | None:
        """Return a reading of a display, or None if it fails. That is logged once."""
        key = (reading.__name__, device_id)
        try:
            value = reading(self._hass, device_id)
        except Exception:  # noqa: BLE001
            if key not in self._failed:
                self._failed.add(key)
                LOGGER.exception("Could not read %s of display %s", *key)
            return None
        self._failed.discard(key)
        return value
