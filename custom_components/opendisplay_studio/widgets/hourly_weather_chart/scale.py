"""Scales with round numbers, and the hours to write below a chart."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import datetime, tzinfo
from itertools import count
from math import ceil, floor
from typing import Final

from custom_components.opendisplay_studio.sdk import (
    WidgetContext,
    format_time,
    weekday_name,
)

HALF_HOUR: Final = 1800
# The least that the top of the scale stands for, in hundredths of the unit. A few
# drops would look like a flood on a scale that ends at them.
LEAST_RAIN: Final = 100
LEAST_RAIN_IN_INCHES: Final = 5


def _round_numbers() -> Iterator[int]:
    """Return 1, 2, 5, 10, 20, 50, 100 and so on."""
    for exponent in count():
        for factor in (1, 2, 5):
            yield factor * 10**exponent


def temperature_scale(lowest: float, highest: float, most_steps: int) -> list[int]:
    """
    Return the round temperatures to label, with both limits between them.

    There are at least two steps in `most_steps`, because zero may lie between the
    limits. When all temperatures are the same, theirs is in the middle.
    """
    for step in _round_numbers():
        first, last = floor(lowest / step), ceil(highest / step)
        if first == last:
            first, last = first - 1, last + 1
        # One degree more or less is no weather change, so it is not drawn as one.
        if step > 1 and last - first <= most_steps:
            return [number * step for number in range(first, last + 1)]
    raise AssertionError  # pragma: no cover - there is always a larger step


def rain_scale(largest: float, unit: str) -> float:
    """Return the round amount of rain that the highest bar may reach."""
    least = LEAST_RAIN_IN_INCHES if unit == "in" else LEAST_RAIN
    needed = max(least, largest * 100)
    return next(number for number in _round_numbers() if number >= needed) / 100


@dataclass(frozen=True, slots=True)
class FullHour:
    """A full hour on the clock of a place, and when it is."""

    moment: float
    local: datetime
    # The first one of a day is not midnight where the clocks skip that.
    starts_day: bool

    def is_written(self, hours_between: int) -> bool:
        """Tell whether it is written when only every so many hours are."""
        return self.starts_day or self.local.hour % hours_between == 0


def full_hours(start: float, end: float, zone: tzinfo | None) -> list[FullHour]:
    """
    Return every full hour on the clock of the place.

    When the clocks are set back one hour is there twice, and when they are set forward
    one is missing. In half hours, because some places are half an hour apart from the
    others and one moves its clocks by half an hour.
    """
    first = datetime.fromtimestamp(start, zone)
    moment = start - first.minute * 60 - first.second
    found: list[FullHour] = []
    while moment <= end:
        local = datetime.fromtimestamp(moment, zone)
        if moment >= start and local.minute == 0:
            before = datetime.fromtimestamp(moment - HALF_HOUR, zone)
            found.append(FullHour(moment, local, before.date() < local.date()))
        moment += HALF_HOUR
    return found


def hour_label(context: WidgetContext, hour: FullHour) -> str:
    """Return an hour as "15:00" or "3 PM", and the first of a day as its weekday."""
    if hour.starts_day:
        return weekday_name(hour.local.date(), context.language)
    label = format_time(hour.local, use_24h=context.options["use24h"])
    return label.replace(":00 ", " ")
