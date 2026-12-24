"""The words of the room status: until when, and what is next."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import TYPE_CHECKING, Final

from custom_components.opendisplay_studio.sdk import (
    format_time,
    short_date,
    weekday_name,
)

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.sdk import WidgetContext

    from .schedule import BusyTime

# From here on the name of a day could also mean today.
DAYS_NEED_DATE: Final = 7
DAYS_NEED_YEAR: Final = 365
RANGE_DASH: Final = chr(0x2013)  # an en dash, between two times
ONE_DAY: Final = timedelta(days=1)


def _clock(context: WidgetContext, moment: datetime) -> str:
    return format_time(moment, use_24h=context.options["use24h"])


def _is_midnight(moment: datetime) -> bool:
    return moment.time() == time.min


def _days_ahead(context: WidgetContext, moment: datetime) -> int:
    return (moment.date() - context.now.date()).days


def _day(context: WidgetContext, moment: datetime) -> str:
    """Return the day of a moment that is not today, in a few words."""
    days = _days_ahead(context, moment)
    if days == 1:
        return context.t("tomorrow")
    if days < DAYS_NEED_DATE:
        return weekday_name(moment.date(), context.language)
    year = f" {moment.year}" if days >= DAYS_NEED_YEAR else ""
    return short_date(moment.date(), context.language) + year


def _day_and_clock(context: WidgetContext, moment: datetime) -> str:
    """Return a time, after its day when that is not today."""
    clock = _clock(context, moment)
    days = _days_ahead(context, moment)
    if days <= 0:
        return clock
    # A comma keeps the numbers of a date and a time apart.
    separator = " " if days < DAYS_NEED_DATE else ", "
    return f"{_day(context, moment)}{separator}{clock}"


def until(context: WidgetContext, moment: datetime) -> str:
    """Return "until 14:00", with the day when that is not today."""
    if _days_ahead(context, moment) == 1:
        if _is_midnight(moment):
            return context.t("until_midnight")
        return context.t("until_tomorrow", time=_clock(context, moment))
    return context.t("until", when=_day_and_clock(context, moment))


def next_start(context: WidgetContext, busy: BusyTime) -> str:
    """Return when the next busy time begins: a day, a time or both."""
    if _is_midnight(busy.start) and _is_midnight(busy.end):
        when = _day(context, busy.start)
    else:
        when = _day_and_clock(context, busy.start)
    return context.t("next", when=when)


def next_time(context: WidgetContext, busy: BusyTime) -> str:
    """
    Return from when until when the next busy time lasts.

    One of more than a day gets no end, which would seem to be on its first day.
    """
    if _is_midnight(busy.start) and _is_midnight(busy.end):
        when = context.t("all_day", day=_day(context, busy.start))
        return context.t("next", when=when)
    if busy.end.astimezone(UTC) - busy.start.astimezone(UTC) >= ONE_DAY:
        return next_start(context, busy)
    return f"{next_start(context, busy)}{RANGE_DASH}{_clock(context, busy.end)}"
