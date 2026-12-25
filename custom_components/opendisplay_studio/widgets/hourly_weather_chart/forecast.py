"""The hours of a weather forecast that a chart shows, by their absolute time."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from itertools import pairwise
from statistics import median_low
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import number_text
from custom_components.opendisplay_studio.widgets.hourly_weather_chart.scale import (
    rain_scale,
)

HOUR: Final = 3600
PERCENT: Final = "%"
FULL_CHANCE: Final = 100.0
# Two entries further apart than this many usual steps have something missing between.
LONGEST_STEP: Final = 1.5
# No weather has more degrees or rain than this, whatever the unit.
LARGEST_VALUE: Final = 10_000


@dataclass(frozen=True, slots=True)
class Hour:
    """What the forecast says about the time from `start`; None is what it does not."""

    start: float
    temperature: float | None
    amount: float | None
    chance: float | None


@dataclass(frozen=True, slots=True)
class Forecast:
    """
    The part of a forecast that is shown.

    Times are seconds since the epoch. The clock of a place skips or repeats an hour
    twice a year, and two hours on it may be drawn at the same distance only when they
    are as far apart in reality.
    """

    hours: list[Hour]
    step: float
    start: float
    end: float

    @property
    def first_end(self) -> float:
        """Return when the first hour is over, and the forecast begins with the next."""
        return self.start + self.step

    @property
    def periods(self) -> list[Hour]:
        """Return the hours whose rain is shown: the last one only ends the curve."""
        return [hour for hour in self.hours if hour.start < self.end]

    @property
    def has_gaps(self) -> bool:
        """Tell whether a part of the time is in no entry."""
        starts = [*(hour.start for hour in self.hours), self.end]
        return any(after - before > self.step for before, after in pairwise(starts))

    @property
    def temperatures(self) -> list[float]:
        """Return every temperature that is known."""
        return [hour.temperature for hour in self.hours if hour.temperature is not None]

    @property
    def curves(self) -> list[list[tuple[float, float]]]:
        """Return the known temperatures by time, a new curve after each gap."""
        curves: list[list[tuple[float, float]]] = []
        last = float("-inf")
        for hour in self.hours:
            if hour.temperature is None:
                continue
            if hour.start - last > self.step * LONGEST_STEP:
                curves.append([])
            curves[-1].append((hour.start, hour.temperature))
            last = hour.start
        return curves


@dataclass(frozen=True, slots=True)
class Rain:
    """How much rain falls, or how likely it is, in each period of the forecast."""

    values: list[float | None]
    unit: str
    # What the top of the scale stands for.
    top: float
    has_gaps: bool
    language: str = "en"

    @property
    def known(self) -> list[float]:
        """Return the values that the forecast has."""
        return [value for value in self.values if value is not None]

    @property
    def stays_dry(self) -> bool:
        """Tell whether the forecast says for the whole time that no rain falls."""
        is_known = not self.has_gaps and None not in self.values
        return is_known and not any(self.values)

    @property
    def label(self) -> str:
        """Return the top of the scale as it is written, "" when there are no bars."""
        if self.stays_dry:
            return ""
        separator = "" if self.unit == PERCENT else " "
        top = number_text(f"{self.top:g}", self.language)
        return f"{top}{separator}{self.unit}".strip()


def _number(value: object) -> float | None:
    """Return a value of the forecast, None when it cannot be one."""
    if isinstance(value, int | float) and abs(value) <= LARGEST_VALUE:
        return float(value)
    return None


def _hours(entries: list[dict[str, Any]]) -> list[Hour]:
    """Return the entries that have a time, the earliest first and each time once."""
    by_start: dict[float, Hour] = {}
    for entry in entries:
        moment: datetime | None = entry["datetime"]
        if moment is not None:
            start = moment.timestamp()
            by_start[start] = Hour(
                start=start,
                temperature=_number(entry["temperature"]),
                amount=_number(entry.get("precipitation")),
                chance=_number(entry.get("precipitation_probability")),
            )
    return [by_start[start] for start in sorted(by_start)]


def forecast_of(
    entries: list[dict[str, Any]], now: datetime, length: int
) -> Forecast | None:
    """
    Return the next `length` hours of a forecast, from the one that `now` is in.

    It is shorter when the forecast is, and None when no hour is left that says
    anything.
    """
    hours = _hours(entries)
    steps = [after.start - before.start for before, after in pairwise(hours)]
    # A few services forecast every third hour only.
    step = median_low(steps) if steps else HOUR
    hours = [hour for hour in hours if hour.start + step > now.timestamp()]
    if not hours:
        return None
    start = hours[0].start
    end = min(start + length * HOUR, hours[-1].start + step)
    shown = [hour for hour in hours if hour.start <= end]
    says_nothing = all(
        value is None
        for hour in shown
        for value in (hour.temperature, hour.amount, hour.chance)
    )
    return None if says_nothing else Forecast(shown, step, start, end)


def rain_of(
    forecast: Forecast, choice: str, unit: str, language: str = "en"
) -> Rain | None:
    """
    Return the amount or the chance of rain, None when the forecast does not have it.

    `choice` is one of the two, or "auto". That is the amount, unless it is not known
    or 0 all the time although it may rain: services round a little rain to 0.
    """
    amounts = [hour.amount for hour in forecast.periods]
    chances = [hour.chance for hour in forecast.periods]
    known = [amount for amount in amounts if amount is not None]
    if choice == "auto":
        may_rain_anyway = any(chances) and not any(known)
        choice = "chance" if may_rain_anyway or not known else "amount"
    if choice == "amount" and known:
        return Rain(
            amounts, unit, rain_scale(max(known), unit), forecast.has_gaps, language
        )
    if choice == "chance" and any(chance is not None for chance in chances):
        return Rain(chances, PERCENT, FULL_CHANCE, forecast.has_gaps, language)
    return None
