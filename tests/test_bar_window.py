"""How long one bar is, and where the axis below the bars begins and ends."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from itertools import pairwise
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.sdk.charts import HOURS, bar_window

WARSAW = ZoneInfo("Europe/Warsaw")
# A Wednesday.
NOW = datetime(2026, 9, 30, 12, 20, tzinfo=WARSAW)


def local(text: str, zone: ZoneInfo = WARSAW) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=zone)


@pytest.mark.parametrize(
    ("span", "hours", "period", "axis", "count"),
    [
        (HOURS, 1, "hour", ("2026-09-30T11:00", "2026-09-30T12:20"), 1),
        (HOURS, 24, "hour", ("2026-09-29T12:00", "2026-09-30T12:20"), 24),
        (HOURS, 48, "hour", ("2026-09-28T12:00", "2026-09-30T12:20"), 48),
        (HOURS, 49, "day", ("2026-09-28T00:00", "2026-10-01T00:00"), 3),
        (HOURS, 168, "day", ("2026-09-23T00:00", "2026-10-01T00:00"), 8),
        ("4-weeks", 24, "day", ("2026-09-02T00:00", "2026-10-01T00:00"), 29),
        ("3-months", 24, "week", ("2026-06-29T00:00", "2026-10-05T00:00"), 14),
        ("12-months", 24, "month", ("2025-09-01T00:00", "2026-10-01T00:00"), 13),
        ("5-years", 24, "year", ("2021-01-01T00:00", "2027-01-01T00:00"), 6),
    ],
)
def test_the_time_of_a_bar_follows_the_time_shown(
    span: str, hours: int, period: str, axis: tuple[str, str], count: int
) -> None:
    window = bar_window(span, hours, NOW)

    assert window.period == period
    assert (window.start, window.end) == tuple(map(local, axis))
    assert len(window.periods()) == count


@pytest.mark.parametrize(
    ("span", "now", "start", "end"),
    [
        # A Monday, New Year's Day and the first of a month begin a period of their own.
        ("3-months", "2026-10-05T00:10", "2026-07-06", "2026-10-12"),
        ("12-months", "2026-10-01T00:10", "2025-10-01", "2026-11-01"),
        ("12-months", "2026-12-31T23:50", "2025-12-01", "2027-01-01"),
        ("5-years", "2027-01-01T00:10", "2022-01-01", "2028-01-01"),
        ("4-weeks", "2027-01-01T00:10", "2026-12-04", "2027-01-02"),
    ],
)
def test_the_axis_has_whole_periods(span: str, now: str, start: str, end: str) -> None:
    window = bar_window(span, 24, local(now))

    assert (window.start, window.end) == (local(start), local(end))


@pytest.mark.parametrize(
    ("now", "lengths"),
    [
        ("2026-03-30T01:00", [24, 24, 23, 24]),
        ("2026-10-26T01:00", [24, 25, 24]),
    ],
)
def test_a_day_of_a_clock_change_is_one_period(now: str, lengths: list[int]) -> None:
    window = bar_window(HOURS, 49, local(now))

    assert [(end - start) / 3600 for start, end in window.periods()] == lengths


def test_hours_go_on_when_the_clocks_change() -> None:
    window = bar_window(HOURS, 5, local("2026-10-25T04:30"))

    assert window.start == datetime(2026, 10, 24, 22, tzinfo=UTC)
    assert len(window.periods()) == 5


def test_an_hour_begins_with_the_hour_of_home_assistant() -> None:
    """The statistics have full hours in UTC, which are none in Kathmandu."""
    zone = ZoneInfo("Asia/Kathmandu")
    now = local("2026-09-30T15:20", zone)
    window = bar_window(HOURS, 2, now)

    starts = [datetime.fromtimestamp(start, zone) for start, _ in window.periods()]
    assert [f"{moment:%H:%M}" for moment in starts] == ["12:45", "13:45"]
    later = bar_window(HOURS, 2, now + timedelta(minutes=20))
    assert later.start == window.start
    assert bar_window(HOURS, 49, now).start == local("2026-09-28T00:00", zone)


@pytest.mark.parametrize("span", ["4-weeks", "3-months", "12-months", "5-years"])
def test_the_periods_leave_no_gap(span: str) -> None:
    window = bar_window(span, 24, NOW)
    periods = window.periods()

    assert periods[0][0] == window.start.timestamp()
    assert periods[-1][1] == window.end.timestamp()
    assert all(end == start for (_, end), (start, _) in pairwise(periods))
