"""When what an Inklet shows goes out of date, for `NEXT_CHANGE` in its renderer."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import TYPE_CHECKING, Final

if TYPE_CHECKING:
    from collections.abc import Iterable

    from custom_components.opendisplay_studio.odl import WidgetContext

EPOCH: Final = datetime(1970, 1, 1, tzinfo=UTC)
ONE_DAY: Final = timedelta(days=1)
ONE_HOUR: Final = timedelta(hours=1)


def in_utc(moment: datetime) -> datetime:
    """
    Return a moment in UTC, to compare it with another one.

    Python compares two times of the same zone by what the clock shows, which is wrong
    in the hour that comes twice when summer time ends. A time without a zone is an
    error, because Python would take it for one of the computer's own zone.
    """
    if not isinstance(moment, datetime):
        message = f"a next change must be a datetime, not {type(moment).__name__}"
        raise TypeError(message)
    if moment.utcoffset() is None:
        raise ValueError("a next change needs a time zone")
    return EPOCH + (moment - EPOCH)


def earliest(
    context: WidgetContext, moments: Iterable[datetime | None]
) -> datetime | None:
    """Return the first of the moments after `context.now`, in UTC, or None."""
    now = in_utc(context.now)
    ahead = [in_utc(moment) for moment in moments if moment is not None]
    return min((moment for moment in ahead if moment > now), default=None)


def midnight_after(moment: datetime) -> datetime:
    """
    Return the start of the next day in the zone of `moment`, in UTC.

    A day can have 23 or 25 hours. Where the clock skips midnight, this is when it does.
    """
    next_day = moment.date() + ONE_DAY
    return in_utc(datetime.combine(next_day, time.min, tzinfo=moment.tzinfo))


def next_midnight(context: WidgetContext) -> datetime:
    """Return the start of the next local day, in UTC."""
    return midnight_after(context.now)


def _since_full_hour(moment: datetime) -> timedelta:
    return timedelta(
        minutes=moment.minute, seconds=moment.second, microseconds=moment.microsecond
    )


def _hour_later(moment: datetime) -> datetime:
    """Return when the hour that `moment` is in ends, if the clock does not move."""
    # In UTC, because the hour after the next change of the clock can be the same one.
    later = in_utc(moment) - _since_full_hour(moment) + ONE_HOUR
    return later.astimezone(moment.tzinfo)


def hour_after(moment: datetime) -> datetime:
    """Return the first full hour after `moment` on the clock of its zone, in UTC."""
    moment = _hour_later(moment)
    # Where the clock moves by half an hour, it can show half past then.
    while _since_full_hour(moment):
        moment = _hour_later(moment)
    return in_utc(moment)


def next_hour(context: WidgetContext) -> datetime:
    """Return the next full hour on the local clock, in UTC."""
    return hour_after(context.now)


def is_any_read(context: WidgetContext, key: str) -> bool:
    """
    Tell whether a source was picked for `key` and could be read.

    Without one an Inklet has nothing that goes out of date. A calendar that was read
    and is empty does: the next day comes into its range at midnight.
    """
    return any(not value["missing"] for value in context.data[key])
