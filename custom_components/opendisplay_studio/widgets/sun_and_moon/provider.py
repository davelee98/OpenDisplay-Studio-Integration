"""The sun and the moon today, calculated for where the home is."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, override

from homeassistant.helpers.sun import get_astral_observer
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.data_providers import DataProvider
from custom_components.opendisplay_studio.sdk.changes import midnight_after
from custom_components.opendisplay_studio.widgets.sun_and_moon.moon import (
    phase_angle,
    phase_name,
)
from custom_components.opendisplay_studio.widgets.sun_and_moon.sun import daylight

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.core import HomeAssistant


class SkyProvider(DataProvider):
    """
    When it is light today and which phase the moon has.

    The place of the home is private, so nothing here says where it is, except on which
    half of the earth: there the moon is seen the other way round.
    """

    name = "sky"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any]:
        del source_id, params, language
        now = dt_util.now()
        latitude, longitude = hass.config.latitude, hass.config.longitude
        # Home Assistant has no other sign of a home without a place.
        placed = bool(latitude or longitude)
        return {
            "sun": daylight(get_astral_observer(hass), now) if placed else None,
            "moon": {"phase": phase_name(now), "angle": phase_angle(now)},
            "southern": latitude < 0,
            "until": midnight_after(now),
        }

    @override
    def next_change(self, source_id: str, value: dict[str, Any]) -> datetime:
        """Return the start of the next day: everything here is about one day."""
        del source_id
        until: datetime = value["until"]
        return until


PROVIDER = SkyProvider()
