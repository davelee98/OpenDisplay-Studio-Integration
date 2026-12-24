"""
When it is light on one day at one place.

The sun is followed through the day instead of asking astral for the sunrise, because
near the polar day and night astral misses days on which the sun does rise.
"""

from __future__ import annotations

from datetime import datetime, time, timedelta
from typing import TYPE_CHECKING, Any, Final

import astral.sun  # type: ignore[import-untyped]

if TYPE_CHECKING:
    from collections.abc import Callable

HALF_DAY: Final = timedelta(hours=12)
MINUTE: Final = timedelta(minutes=1)
SECOND: Final = timedelta(seconds=1)
# The height in degrees of the sun's center when its upper edge is at the horizon.
RISING: Final = -0.833
UP: Final = "up"
DOWN: Final = "down"


def _whole_minute(moment: datetime) -> datetime:
    """Return the nearest whole minute, as calendars print it."""
    return (moment + MINUTE / 2).replace(second=0, microsecond=0)


def _solar_noon(observer: astral.Observer, clock_noon: datetime) -> datetime:
    """Return when the sun is highest on the local day of `clock_noon`."""
    # The local day can be another date in UTC.
    noons = [
        astral.sun.noon(observer, clock_noon.date() + timedelta(days=offset))
        for offset in (-1, 0, 1)
    ]
    nearest: datetime = min(noons, key=lambda noon: abs(noon - clock_noon))
    return nearest


def _sun_is_up(observer: astral.Observer) -> Callable[[datetime], bool]:
    """Return a test of whether the sun is above the horizon that the observer sees."""
    # From a height one sees over the horizon. Home Assistant counts that in as well.
    dip = astral.sun.adjust_to_horizon(max(0.0, float(observer.elevation)))

    def is_up(moment: datetime) -> bool:
        height = astral.sun.elevation(observer, moment, with_refraction=False)
        return bool(height > RISING - dip)

    return is_up


def _crossing(
    dark: datetime, light: datetime, is_up: Callable[[datetime], bool]
) -> datetime | None:
    """Return when the sun crosses the horizon between midnight and noon, if it does."""
    if is_up(dark) or not is_up(light):
        return None
    while abs(light - dark) > SECOND:
        middle = dark + (light - dark) / 2
        if is_up(middle):
            light = middle
        else:
            dark = middle
    return _whole_minute(light)


def daylight(observer: astral.Observer, moment: datetime) -> dict[str, Any]:
    """
    Return when the sun rises and sets on the local day of `moment`.

    Both belong to the same noon, so that a sunset after midnight stays with its day.
    `start` or `end` is None when the sun does not cross the horizon in that half of the
    day, and `always` tells whether it stays up or down when it does so in neither.
    `minutes` is how long it is light, at most a whole day.
    """
    zone = moment.tzinfo
    noon = _solar_noon(observer, datetime.combine(moment.date(), time(12), zone))
    first, last = noon - HALF_DAY, noon + HALF_DAY
    is_up = _sun_is_up(observer)
    start = _crossing(first, noon, is_up)
    end = _crossing(last, noon, is_up)
    always = None
    if start is None and end is None:
        always = UP if is_up(noon) else DOWN
    light = timedelta(0) if always == DOWN else (end or last) - (start or first)
    return {
        "start": start and start.astimezone(zone),
        "end": end and end.astimezone(zone),
        "always": always,
        "minutes": round(light / MINUTE),
    }
