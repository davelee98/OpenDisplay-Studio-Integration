"""Scales with round numbers, spans of time, and the marks to write below a chart."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta, tzinfo
from itertools import count, pairwise
from math import ceil, floor, ulp
from typing import Final, Literal

from custom_components.opendisplay_studio.sdk import (
    WidgetContext,
    format_time,
    month_name,
    short_date,
    weekday_name,
)

HALF_HOUR: Final = 1800
SECONDS_PER_HOUR: Final = 3600
MONTHS_PER_YEAR: Final = 12

type BarPeriod = Literal["hour", "day", "week", "month", "year"]


@dataclass(frozen=True, slots=True)
class LongSpan:
    """A span that is longer than Home Assistant keeps every state."""

    days: int
    # A chart has one value for each of these.
    period: Literal["day", "week", "month"]
    # A bar needs more room than a point of a line, so it can cover a longer time.
    bar: BarPeriod
    # Whether the marks are Mondays. The others are the first days of months.
    marks_weeks: bool = False


# The value of an option for a span that is counted in hours.
HOURS: Final = "hours"
LONG_SPANS: Final = {
    "4-weeks": LongSpan(28, "day", "day", marks_weeks=True),
    "3-months": LongSpan(91, "day", "week"),
    "12-months": LongSpan(365, "week", "month"),
    "5-years": LongSpan(1826, "month", "year"),
}
# More bars than this do not fit on a small display, so longer times have one per day.
MOST_HOURLY_BARS: Final = 48


def span_start(span: str, now: datetime) -> datetime:
    """Return the local midnight at which a long span that ends now begins."""
    first = now.date() - timedelta(days=LONG_SPANS[span].days)
    return datetime.combine(first, time.min, now.tzinfo)


@dataclass(frozen=True, slots=True)
class BarWindow:
    """How long one bar is, and the axis below the bars."""

    period: BarPeriod
    start: datetime
    end: datetime

    def periods(self) -> list[tuple[float, float]]:
        """Return the start and the end of each bar, without an hour that still runs."""
        if self.period == "hour":
            return [
                (moment, moment + SECONDS_PER_HOUR)
                for moment in range(
                    int(self.start.timestamp()),
                    int(self.end.timestamp()) - SECONDS_PER_HOUR + 1,
                    SECONDS_PER_HOUR,
                )
            ]
        days = [self.start.date()]
        while days[-1] < self.end.date():
            days.append(_next_period(self.period, days[-1]))
        moments = [
            datetime.combine(day, time.min, self.start.tzinfo).timestamp()
            for day in days
        ]
        return list(pairwise(moments))


def bar_window(span: str, hours: int, now: datetime) -> BarWindow:
    """
    Return the bars for a span; `hours` counts only when the span is `HOURS`.

    The axis begins with a whole bar. It ends with the period that runs now, except for
    hours, which end now: Home Assistant knows the amount of an hour only after it.
    """
    if span == HOURS and hours <= MOST_HOURLY_BARS:
        # Home Assistant counts full hours in UTC, also where the clock is between two.
        running = now.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
        return BarWindow("hour", running - timedelta(hours=hours), now)
    period: BarPeriod = "day"
    if span == HOURS:
        first = (now.astimezone(UTC) - timedelta(hours=hours)).astimezone(now.tzinfo)
    else:
        first, period = span_start(span, now), LONG_SPANS[span].bar
    last = _next_period(period, _period_start(period, now.date()))
    return BarWindow(
        period,
        datetime.combine(_period_start(period, first.date()), time.min, now.tzinfo),
        datetime.combine(last, time.min, now.tzinfo),
    )


def _period_start(period: BarPeriod, day: date) -> date:
    """Return the first day of the week, month or year that has this day."""
    if period == "week":
        return day - timedelta(days=day.weekday())
    if period == "month":
        return day.replace(day=1)
    if period == "year":
        return day.replace(month=1, day=1)
    return day


def _next_period(period: BarPeriod, first: date) -> date:
    """Return the day on which the period after the one from `first` begins."""
    # At least to the first day of the next one, and never past it by a whole period.
    longest = {"day": 1, "week": 7, "month": 31, "year": 366}[period]
    return _period_start(period, first + timedelta(days=longest))


def round_numbers() -> Iterator[int]:
    """Return 1, 2, 5, 10, 20, 50, 100 and so on."""
    for exponent in count():
        for factor in (1, 2, 5):
            yield factor * 10**exponent


def round_scale(
    lowest: float, highest: float, most_steps: int, minimum: int = 1
) -> list[int]:
    """Enclose both limits in round ticks, leaving room above and below a constant."""
    for step in round_numbers():
        first, last = floor(lowest / step), ceil(highest / step)
        if first == last:
            first, last = first - 1, last + 1
        if step >= minimum and last - first <= max(2, most_steps):
            return [number * step for number in range(first, last + 1)]
    raise AssertionError  # pragma: no cover - there is always a larger step


def decimal_scale(
    lowest: float, highest: float, most_steps: int, decimals: int = 1
) -> list[float]:
    """Include tenths in the series of round steps, or as many decimals as given."""
    parts = 10**decimals
    # Once these steps cannot be distinguished, use the range to zero. Multiplying
    # could overflow or collapse adjacent ticks to the same float.
    if ulp(max(abs(lowest), abs(highest))) >= 1 / parts:
        return [min(lowest, 0.0), max(highest, 0.0)]
    ticks = round_scale(lowest * parts, highest * parts, most_steps)
    return [tick / parts for tick in ticks]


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


def full_hours(
    start: float, end: float, zone: tzinfo | None, *, quarters: bool = False
) -> list[FullHour]:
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
        if moment >= start and local.minute % (15 if quarters else 60) == 0:
            before = datetime.fromtimestamp(moment - HALF_HOUR, zone)
            found.append(
                FullHour(
                    moment, local, local.minute == 0 and before.date() < local.date()
                )
            )
        moment += HALF_HOUR // 2 if quarters else HALF_HOUR
    return found


def hour_label(context: WidgetContext, hour: FullHour) -> str:
    """Return an hour as "15:00" or "3 PM", and the first of a day as its weekday."""
    if hour.starts_day:
        return weekday_name(hour.local.date(), context.language)
    label = format_time(hour.local, use_24h=context.options["use24h"])
    return label.replace(":00 ", " ")


type Marks = list[tuple[float, str]]


def date_marks(
    span: str, start: float, end: float, zone: tzinfo | None, language: str
) -> Iterator[Marks]:
    """
    Return the dates to write below a long span, from the closest marks to the widest.

    Each is the moment of a local midnight with its label: a Monday such as "Sep 7", or
    the first of a month such as "Oct", which is the year in January.
    """
    first = datetime.fromtimestamp(start, zone).date()
    last = datetime.fromtimestamp(end, zone).date()
    days = [first + timedelta(days=index) for index in range((last - first).days + 1)]
    if LONG_SPANS[span].marks_weeks:
        mondays = [day for day in days if day.weekday() == 0]
        # The even weeks first, then the odd ones where an even one is cut off.
        choices = [
            mondays,
            *(
                [day for day in mondays if day.toordinal() // 7 % 2 == remainder]
                for remainder in (0, 1)
            ),
        ]
        labels = {day: short_date(day, language) for day in mondays}
    else:
        months = [day for day in days if day.day == 1]
        choices = [
            [day for day in months if _month_number(day) % step == 0]
            for step in (1, 2, 3, 6, MONTHS_PER_YEAR, 2 * MONTHS_PER_YEAR)
        ]
        labels = {
            day: str(day.year)
            if day.month == 1
            else month_name(day.month, language, "short")
            for day in months
        }
    for choice in choices:
        yield [
            (datetime.combine(day, time.min, zone).timestamp(), labels[day])
            for day in choice
        ]


def _month_number(day: date) -> int:
    """Count the months, so that every step has a mark in January."""
    return day.year * MONTHS_PER_YEAR + day.month - 1
