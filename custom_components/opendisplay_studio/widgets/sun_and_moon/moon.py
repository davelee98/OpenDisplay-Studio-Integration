"""
The phase of the moon.

The position of the moon is a sum of waves around its even movement. The largest ones
are enough here: they give the time of a phase to a few minutes. They come from chapter
47 of "Astronomical Algorithms" by Jean Meeus.
"""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from math import radians, sin
from typing import Final

EPOCH: Final = datetime(2000, 1, 1, 12, tzinfo=UTC)
CENTURY: Final = timedelta(days=36525)
QUARTER: Final = 90
FULL_TURN: Final = 360
# The names of the days on which a quarter of the turn is reached.
QUARTERS: Final = ("new_moon", "first_quarter", "full_moon", "last_quarter")
# The names of the days between them.
BETWEEN: Final = (
    "waxing_crescent",
    "waxing_gibbous",
    "waning_gibbous",
    "waning_crescent",
)
# How far the moon runs ahead, in degrees, for every wave, and how often the wave counts
# the moon's angle from the sun, the sun's and the moon's own way around since they were
# nearest, and the moon's way since it crossed the plane of the earth's path.
WAVES: Final = (
    (6.288774, 0, 0, 1, 0),
    (1.274027, 2, 0, -1, 0),
    (0.658314, 2, 0, 0, 0),
    (0.213618, 0, 0, 2, 0),
    (-0.185116, 0, 1, 0, 0),
    (-0.114332, 0, 0, 0, 2),
    (0.058793, 2, 0, -2, 0),
    (0.057066, 2, -1, -1, 0),
    (0.053322, 2, 0, 1, 0),
    (0.045758, 2, -1, 0, 0),
    (-0.040923, 0, 1, -1, 0),
    (-0.034720, 1, 0, 0, 0),
    (-0.030383, 0, 1, 1, 0),
    (0.015327, 2, 0, 0, -2),
    (-0.012528, 0, 0, 1, 2),
    (0.010980, 0, 0, 1, -2),
    (0.010675, 4, 0, -1, 0),
    (0.010034, 0, 0, 3, 0),
    # The sun does not move evenly either, and its light takes a while to arrive.
    (-1.914602, 0, 1, 0, 0),
    (-0.019993, 0, 2, 0, 0),
)
SUNLIGHT_DELAY: Final = 0.0057


def phase_angle(moment: datetime) -> float:
    """
    Return how far the moon is past new moon, in degrees from 0 to 360.

    0 is new moon, 90 the first quarter, 180 full moon and 270 the last quarter.
    """
    centuries = (moment - EPOCH) / CENTURY
    even = 297.8501921 + 445267.1114034 * centuries
    angles = (
        even,
        357.5291092 + 35999.0502909 * centuries,
        134.9633964 + 477198.8675055 * centuries,
        93.2720950 + 483202.0175233 * centuries,
    )
    waves = sum(
        size
        * sin(
            radians(
                sum(count * angle for count, angle in zip(counts, angles, strict=True))
            )
        )
        for size, *counts in WAVES
    )
    return (even + waves + SUNLIGHT_DELAY) % FULL_TURN


def phase_name(moment: datetime) -> str:
    """
    Return the key of the phase on the local day of `moment`.

    New moon, full moon and the quarters are moments. Their names belong to the whole
    day in which the moment falls, as in a calendar.
    """
    midnight = datetime.combine(moment.date(), time(), moment.tzinfo)
    next_midnight = datetime.combine(
        moment.date() + timedelta(days=1), time(), moment.tzinfo
    )
    first = int(phase_angle(midnight) // QUARTER)
    last = int(phase_angle(next_midnight) // QUARTER)
    return BETWEEN[first] if first == last else QUARTERS[last]
