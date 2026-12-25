"""Weeks, months and years of a sensor, from Home Assistant's long-term statistics."""

from __future__ import annotations

import asyncio
import gc
import logging
from datetime import date, datetime, timedelta
from io import BytesIO
from threading import Event, current_thread, main_thread
from typing import TYPE_CHECKING, Any
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pytest
from homeassistant.components.recorder import statistics
from homeassistant.components.recorder.models import (
    StatisticData,
    StatisticMeanType,
    StatisticMetaData,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util
from homeassistant.util.async_ import run_callback_threadsafe
from PIL import Image
from pytest_homeassistant_custom_component.components.recorder.common import (
    async_wait_recording_done,
)

from custom_components.opendisplay_studio import long_term_statistics
from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.data_providers import IncompleteData
from custom_components.opendisplay_studio.data_providers.entity_history import (
    EntityHistoryProvider,
)
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.sdk.charts import (
    LONG_SPANS,
    bar_window,
    span_start,
)

from .test_items import dashboard
from .test_media_rotation import media_picture
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Iterable, Mapping

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.components.recorder import Recorder
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio.delivery import RenderedDashboard

ENTITY = "sensor.kitchen"
WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 9, 30, 12, 0, tzinfo=WARSAW)
READ = "homeassistant.components.recorder.statistics.statistics_during_period"
HOUR = timedelta(hours=1)
ARITHMETIC = StatisticMeanType.ARITHMETIC
CIRCULAR = StatisticMeanType.CIRCULAR
NO_MEAN = StatisticMeanType.NONE


@pytest.fixture
async def warsaw(
    recorder_mock: Recorder,
    hass: HomeAssistant,
    freezer: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> FrozenDateTimeFactory:
    """A recorder that runs in Warsaw at the end of September."""
    del recorder_mock
    # Only some callers would get the stopped clock from `freezer`.
    monkeypatch.setattr(long_term_statistics, "monotonic", lambda: 1000.0)
    await hass.config.async_set_time_zone("Europe/Warsaw")
    freezer.move_to(NOW)
    return freezer


def set_state(hass: HomeAssistant, value: str = "21.5", unit: str = "°C") -> None:
    hass.states.async_set(ENTITY, value, {"unit_of_measurement": unit})


async def import_rows(
    hass: HomeAssistant,
    rows: Mapping[datetime, float],
    *,
    unit: str = "°C",
    unit_class: str | None = "temperature",
    mean_type: StatisticMeanType = ARITHMETIC,
) -> None:
    """Store one value for each of the hours: a mean, or the reading of a meter."""
    has_mean = mean_type is not NO_MEAN
    metadata: StatisticMetaData = {
        "has_sum": not has_mean,
        "mean_type": mean_type,
        "name": None,
        "source": "recorder",
        "statistic_id": ENTITY,
        "unit_class": unit_class,
        "unit_of_measurement": unit,
    }
    hours = [
        StatisticData(start=moment, mean=value, min=value - 1, max=value + 1)
        if has_mean
        # The sum goes on when a meter begins again, so it is never the reading.
        else StatisticData(start=moment, state=value, sum=value + 1000)
        for moment, value in rows.items()
    ]
    if mean_type is CIRCULAR:
        hours = [{**hour, "mean_weight": 1.0} for hour in hours]
    statistics.async_import_statistics(hass, metadata, hours)
    await async_wait_recording_done(hass)


def hours_of(day: date, zone: ZoneInfo = WARSAW) -> list[datetime]:
    """Return each hour of a local day: 23, 24 or 25 of them."""
    moment = datetime(day.year, day.month, day.day, tzinfo=zone).astimezone(
        ZoneInfo("UTC")
    )
    hours = []
    while moment.astimezone(zone).date() == day:
        hours.append(moment)
        moment += HOUR
    return hours


def days(first: date, values: Iterable[float | None]) -> dict[datetime, float]:
    """Return a value for every hour of each day; None leaves the day out."""
    return {
        moment: value
        for index, value in enumerate(values)
        if value is not None
        for moment in hours_of(first + timedelta(days=index))
        if moment < NOW
    }


async def fetch(hass: HomeAssistant, span: str = "4-weeks") -> dict[str, Any]:
    result = await EntityHistoryProvider().async_fetch(
        hass, ENTITY, {"hours": 24, "runs": True, "span": span}, "en"
    )
    assert isinstance(result, dict)
    return result


def written(run: list[dict[str, Any]], zone: ZoneInfo = WARSAW) -> list[Any]:
    return [
        (f"{point['datetime'].astimezone(zone):%m-%d %H:%M}", round(point["value"], 3))
        for point in run
    ]


@pytest.mark.usefixtures("warsaw")
async def test_each_day_is_its_mean_until_now(hass: HomeAssistant) -> None:
    set_state(hass)
    await import_rows(hass, days(date(2026, 9, 28), [18, 20, 22]))

    result = await fetch(hass)

    assert result["state"] == "21.5"
    assert result["points"] == []
    assert [written(run) for run in result["runs"]] == [
        [
            ("09-28 00:00", 18),
            ("09-29 00:00", 20),
            ("09-30 00:00", 22),
            ("09-30 12:00", 22),
        ]
    ]
    assert all(point["datetime"].tzinfo for point in result["runs"][0])


@pytest.mark.parametrize(
    ("span", "oldest", "first", "second"),
    [
        ("4-weeks", date(2026, 9, 2), "2026-09-02", "2026-09-03"),
        ("3-months", date(2026, 7, 1), "2026-07-01", "2026-07-02"),
        # Weeks start on Monday and months on the first, also before the span does.
        ("12-months", date(2025, 9, 30), "2025-09-29", "2025-10-06"),
        ("5-years", date(2021, 9, 30), "2021-09-01", "2021-10-01"),
    ],
)
@pytest.mark.usefixtures("warsaw")
async def test_each_span_starts_at_its_own_midnight(
    hass: HomeAssistant,
    span: str,
    oldest: date,
    first: str,
    second: str,
) -> None:
    set_state(hass)
    before = datetime.fromisoformat(first).replace(tzinfo=WARSAW) - HOUR
    after = datetime.fromisoformat(second).replace(tzinfo=WARSAW)
    start = after - HOUR
    await import_rows(hass, {before: 1, start: 2, after + HOUR: 3})

    assert span_start(span, NOW) == datetime.combine(
        oldest, datetime.min.time(), WARSAW
    )
    run = (await fetch(hass, span))["runs"][0]

    assert [f"{p['datetime'].astimezone(WARSAW):%Y-%m-%d}" for p in run[:2]] == [
        first,
        second,
    ]
    assert [point["value"] for point in run[:2]] == [2, 3]


@pytest.mark.parametrize(
    ("changed", "length"), [(date(2026, 3, 29), 23), (date(2026, 10, 25), 25)]
)
async def test_a_day_of_a_clock_change_keeps_all_its_hours(
    warsaw: FrozenDateTimeFactory,
    hass: HomeAssistant,
    changed: date,
    length: int,
) -> None:
    set_state(hass)
    hours = hours_of(changed)
    assert len(hours) == length
    rows = {moment: float(index) for index, moment in enumerate(hours)}
    before = hours_of(changed - timedelta(days=1))
    after = hours_of(changed + timedelta(days=1))
    await import_rows(hass, dict.fromkeys(before, 5) | rows | dict.fromkeys(after, 7))
    warsaw.move_to(after[-1] + HOUR)

    (run,) = (await fetch(hass))["runs"]

    mean = (length - 1) / 2
    assert [point["value"] for point in run] == [5, mean, 7, 7]
    assert run[2]["datetime"] - run[1]["datetime"] == length * HOUR
    assert {point["datetime"].astimezone(WARSAW).hour for point in run} == {0}


async def test_the_first_hour_of_the_longest_day_is_not_an_outage(
    warsaw: FrozenDateTimeFactory, hass: HomeAssistant
) -> None:
    set_state(hass)
    first, *_ = hours_of(date(2026, 10, 25))
    yesterday = hours_of(date(2026, 10, 24))
    await import_rows(hass, dict.fromkeys(yesterday, 5) | {first: 9})
    warsaw.move_to(first + timedelta(minutes=90))

    (run,) = (await fetch(hass))["runs"]

    assert run[0]["value"] == 5
    assert run[-1]["datetime"] <= first + timedelta(minutes=90)


@pytest.mark.usefixtures("warsaw")
async def test_days_are_cut_at_a_midnight_between_two_full_hours(
    hass: HomeAssistant,
) -> None:
    zone = ZoneInfo("Asia/Kathmandu")
    await hass.config.async_set_time_zone("Asia/Kathmandu")
    set_state(hass)
    first = datetime(2026, 9, 28, 18, 0, tzinfo=ZoneInfo("UTC"))
    # 23:45 on the 28th belongs to that day, 00:45 already to the next.
    await import_rows(hass, {first: 1, first + HOUR: 2, first + 2 * HOUR: 4})

    run = (await fetch(hass))["runs"][0]

    assert written(run, zone) == [
        ("09-28 00:00", 1),
        ("09-29 00:00", 3),
        ("09-30 00:00", 3),
    ]


@pytest.mark.usefixtures("warsaw")
async def test_a_day_without_a_value_is_a_gap(hass: HomeAssistant) -> None:
    set_state(hass)
    await import_rows(hass, days(date(2026, 9, 27), [18, 19, None, 22]))

    runs = (await fetch(hass))["runs"]

    assert [written(run) for run in runs] == [
        [("09-27 00:00", 18), ("09-28 00:00", 19), ("09-29 00:00", 19)],
        [("09-30 00:00", 22), ("09-30 12:00", 22)],
    ]


@pytest.mark.usefixtures("warsaw")
async def test_a_sensor_that_stopped_ends_with_an_outage(hass: HomeAssistant) -> None:
    set_state(hass, "unavailable")
    await import_rows(hass, days(date(2026, 9, 24), [18, 19]))

    result = await fetch(hass)

    assert not result["available"]
    assert [written(run) for run in result["runs"]] == [
        [("09-24 00:00", 18), ("09-25 00:00", 19), ("09-26 00:00", 19)],
        [],
    ]


async def test_just_after_midnight_the_new_day_is_not_an_outage(
    warsaw: FrozenDateTimeFactory, hass: HomeAssistant
) -> None:
    set_state(hass)
    await import_rows(hass, days(date(2026, 9, 28), [18, 19]))
    warsaw.move_to(NOW.replace(hour=0, minute=20))

    (run,) = (await fetch(hass))["runs"]

    assert written(run)[-1] == ("09-30 00:00", 19)


@pytest.mark.parametrize("readings", [(100, 110, 125), (100, 110, 5)])
@pytest.mark.usefixtures("warsaw")
async def test_a_meter_shows_its_reading_at_the_end_of_each_day(
    hass: HomeAssistant,
    readings: tuple[float, ...],
) -> None:
    """A lower reading is a meter that began again, not an error."""
    set_state(hass, "126", "kWh")
    ends = [hours_of(date(2026, 9, day))[-1] for day in (28, 29)]
    ends.append(NOW - HOUR)
    rows = {}
    for end, reading in zip(ends, readings, strict=True):
        rows |= {end - HOUR: reading - 4, end: reading}
    await import_rows(
        hass,
        rows,
        unit="kWh",
        unit_class="energy",
        mean_type=NO_MEAN,
    )

    result = await fetch(hass)

    (run,) = result["runs"]
    assert [point["value"] for point in run] == [*readings, readings[-1]]
    assert result["unit"] == "kWh"


@pytest.mark.usefixtures("warsaw")
async def test_a_wind_direction_has_the_mean_of_a_circle(hass: HomeAssistant) -> None:
    set_state(hass, "0", "°")
    await import_rows(
        hass,
        {NOW - 2 * HOUR: 350, NOW - HOUR: 20},
        unit="°",
        unit_class=None,
        mean_type=CIRCULAR,
    )

    (run,) = (await fetch(hass))["runs"]

    assert run[0]["value"] == pytest.approx(5)


@pytest.mark.usefixtures("warsaw")
async def test_stored_watts_are_shown_in_the_unit_of_the_sensor(
    hass: HomeAssistant,
) -> None:
    set_state(hass, "2.5", "kW")
    await import_rows(hass, {NOW - HOUR: 1500}, unit="W", unit_class="power")

    result = await fetch(hass)

    assert result["runs"][0][0]["value"] == 1.5
    assert result["unit"] == result["state_unit"] == "kW"


@pytest.mark.usefixtures("warsaw")
async def test_values_that_cannot_be_converted_keep_their_own_unit(
    hass: HomeAssistant,
) -> None:
    set_state(hass, "2.5", "m³")
    await import_rows(hass, {NOW - HOUR: 1500}, unit="W", unit_class="power")

    result = await fetch(hass)

    assert result["runs"][0][0]["value"] == 1500
    assert result["unit"] == "W"
    assert result["state_unit"] == "m³"


@pytest.mark.usefixtures("warsaw")
async def test_a_removed_entity_has_no_curve(hass: HomeAssistant) -> None:
    """Home Assistant keeps the statistics of an entity that is gone."""
    await import_rows(hass, {NOW - HOUR: 20})

    with patch(READ, side_effect=AssertionError):
        result = await fetch(hass)

    assert result == EntityHistoryProvider().placeholder(ENTITY)


@pytest.mark.usefixtures("warsaw")
async def test_an_entity_without_statistics_has_a_state_and_no_runs(
    hass: HomeAssistant,
) -> None:
    hass.states.async_set("input_number.target", "21", {"unit_of_measurement": "°C"})

    result = await EntityHistoryProvider().async_fetch(
        hass, "input_number.target", {"span": "5-years"}, "en"
    )

    assert isinstance(result, dict)
    assert (result["state"], result["unit"], result["runs"]) == ("21", "°C", [])


@pytest.mark.usefixtures("warsaw")
async def test_a_new_sensor_has_no_runs(hass: HomeAssistant) -> None:
    set_state(hass)
    await import_rows(hass, {NOW - timedelta(days=60): 20})

    assert (await fetch(hass))["runs"] == []
    assert (await fetch(hass, "3-months"))["runs"]


async def test_without_a_recorder_there_are_no_runs(hass: HomeAssistant) -> None:
    set_state(hass)

    assert (await fetch(hass))["runs"] == []


async def test_an_unknown_span_is_refused(hass: HomeAssistant) -> None:
    set_state(hass)

    with pytest.raises(ValueError, match="2-years"):
        await fetch(hass, "2-years")


@pytest.mark.usefixtures("warsaw")
async def test_hours_ignore_the_statistics(hass: HomeAssistant) -> None:
    set_state(hass)
    await import_rows(hass, {NOW - HOUR: 99})

    with patch(READ, side_effect=AssertionError):
        plain = await EntityHistoryProvider().async_fetch(
            hass, ENTITY, {"hours": 24, "runs": True}, "en"
        )
        named = await fetch(hass, "hours")

    assert plain == named
    assert "state_unit" not in named


METER = {"state_class": "total_increasing", "unit_of_measurement": "kWh"}


async def import_amounts(
    hass: HomeAssistant,
    rows: Mapping[datetime, float],
    *,
    unit: str = "kWh",
    unit_class: str | None = "energy",
    replaced_after: datetime | None = None,
) -> None:
    """Store what a meter counted in each of the hours, as Home Assistant adds it up."""
    metadata: StatisticMetaData = {
        "has_sum": True,
        "mean_type": NO_MEAN,
        "name": None,
        "source": "recorder",
        "statistic_id": ENTITY,
        "unit_class": unit_class,
        "unit_of_measurement": unit,
    }
    hours = []
    total = reading = 0.0
    for moment, amount in sorted(rows.items()):
        total += amount
        # The reading of a new meter begins again, and the sum goes on.
        reading = amount if moment == replaced_after else reading + amount
        hours.append(StatisticData(start=moment, state=reading, sum=total))
    statistics.async_import_statistics(hass, metadata, hours)
    await async_wait_recording_done(hass)


async def fetch_amounts(
    hass: HomeAssistant, span: str = "4-weeks", hours: int = 24
) -> dict[str, Any]:
    params = {"amounts": True, "hours": hours, "runs": True, "span": span}
    result = await EntityHistoryProvider().async_fetch(hass, ENTITY, params, "en")
    assert isinstance(result, dict)
    return result


def amounts_of(result: dict[str, Any], zone: ZoneInfo = WARSAW) -> list[Any]:
    return [
        (f"{entry['start'].astimezone(zone):%m-%d %H:%M}", round(entry["value"], 3))
        for entry in result["amounts"]
    ]


class TestAmounts:
    """What a meter counted in each hour, day, week, month or year."""

    @pytest.fixture(autouse=True)
    def meter(self, warsaw: FrozenDateTimeFactory, hass: HomeAssistant) -> None:
        del warsaw
        hass.states.async_set(ENTITY, "126", METER)

    @pytest.mark.parametrize("state_class", ["total", "total_increasing"])
    async def test_each_hour_has_its_amount(
        self, hass: HomeAssistant, state_class: str
    ) -> None:
        hass.states.async_set(ENTITY, "126", {**METER, "state_class": state_class})
        await import_amounts(
            hass, {NOW - 25 * HOUR: 50, NOW - 24 * HOUR: 2, NOW - HOUR: 0.5}
        )

        result = await fetch_amounts(hass, "hours")

        # The hours between have no rows, so nobody knows what was used in them.
        assert amounts_of(result) == [("09-29 12:00", 2), ("09-30 11:00", 0.5)]
        first = result["amounts"][0]
        assert first["end"] - first["start"] == HOUR
        assert first["start"].tzinfo is not None
        assert result["points"] == result["runs"] == []
        assert result["unit"] == result["state_unit"] == "kWh"
        assert result["state"] == "126"

    @pytest.mark.parametrize(
        ("span", "hours", "first", "second"),
        [
            ("hours", 72, "2026-09-27", "2026-09-28"),
            ("4-weeks", 24, "2026-09-02", "2026-09-03"),
            ("3-months", 24, "2026-06-29", "2026-07-06"),
            ("12-months", 24, "2025-09-01", "2025-10-01"),
            ("5-years", 24, "2021-01-01", "2022-01-01"),
        ],
    )
    async def test_each_period_has_its_amount(
        self, hass: HomeAssistant, span: str, hours: int, first: str, second: str
    ) -> None:
        start = datetime.fromisoformat(first).replace(tzinfo=WARSAW)
        after = datetime.fromisoformat(second).replace(tzinfo=WARSAW)
        # In the first hour of October, Home Assistant has no row for that month yet.
        await import_amounts(
            hass, {start - HOUR: 900, start: 1, after - HOUR: 2, after + HOUR: 4}
        )

        result = await fetch_amounts(hass, span, hours)

        assert bar_window(span, hours, NOW).start == start
        one, two = result["amounts"]
        assert one == {"start": start, "end": after, "value": 3}
        assert (two["start"], two["value"]) == (after, 4)

    async def test_the_first_amount_ever_counts_from_zero(
        self, hass: HomeAssistant
    ) -> None:
        await import_amounts(hass, {NOW - 2 * HOUR: 3, NOW - HOUR: 1})

        assert amounts_of(await fetch_amounts(hass, "hours")) == [
            ("09-30 10:00", 3),
            ("09-30 11:00", 1),
        ]

    async def test_a_new_meter_goes_on_counting(self, hass: HomeAssistant) -> None:
        rows = days(date(2026, 9, 27), [1, 1, 1, 1])
        new = hours_of(date(2026, 9, 29))[5]
        await import_amounts(hass, rows, replaced_after=new)

        result = await fetch_amounts(hass)

        assert amounts_of(result) == [
            ("09-27 00:00", 24),
            ("09-28 00:00", 24),
            ("09-29 00:00", 24),
            ("09-30 00:00", 12),
        ]

    async def test_a_gap_a_day_of_nothing_and_a_correction(
        self, hass: HomeAssistant
    ) -> None:
        """What was used in a gap is in the first period after it."""
        rows = days(date(2026, 9, 25), [1, 0, None, 2])
        rows[hours_of(date(2026, 9, 29))[0]] = -3
        await import_amounts(hass, rows)

        assert amounts_of(await fetch_amounts(hass)) == [
            ("09-25 00:00", 24),
            ("09-26 00:00", 0),
            ("09-28 00:00", 48),
            ("09-29 00:00", -3),
        ]

    @pytest.mark.parametrize(
        ("changed", "length"), [(date(2026, 3, 29), 23), (date(2026, 10, 25), 25)]
    )
    async def test_a_day_of_a_clock_change_has_all_its_hours(
        self,
        warsaw: FrozenDateTimeFactory,
        hass: HomeAssistant,
        changed: date,
        length: int,
    ) -> None:
        before = hours_of(changed - timedelta(days=1))
        after = hours_of(changed + timedelta(days=1))
        await import_amounts(
            hass, dict.fromkeys([*before, *hours_of(changed), *after], 1)
        )
        warsaw.move_to(after[-1] + HOUR)

        amounts = (await fetch_amounts(hass))["amounts"]

        assert [entry["value"] for entry in amounts] == [24, length, 24]
        assert amounts[1]["end"] - amounts[1]["start"] == length * HOUR

    async def test_days_are_cut_at_a_midnight_between_two_full_hours(
        self, hass: HomeAssistant
    ) -> None:
        zone = ZoneInfo("Asia/Kathmandu")
        await hass.config.async_set_time_zone("Asia/Kathmandu")
        first = datetime(2026, 9, 28, 18, 0, tzinfo=ZoneInfo("UTC"))
        await import_amounts(hass, {first: 1, first + HOUR: 2, first + 2 * HOUR: 4})

        assert amounts_of(await fetch_amounts(hass), zone) == [
            ("09-28 00:00", 1),
            ("09-29 00:00", 6),
        ]
        by_hour = await fetch_amounts(hass, "hours", 48)
        assert amounts_of(by_hour, zone)[0] == ("09-28 23:45", 1)

    async def test_the_year_begins_on_new_years_day(
        self, warsaw: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        old = datetime(2026, 12, 31, 23, tzinfo=WARSAW)
        await import_amounts(hass, {old: 5, old + HOUR: 7})
        warsaw.move_to(old + 3 * HOUR)

        years = (await fetch_amounts(hass, "5-years"))["amounts"]

        assert [
            (entry["start"].astimezone(WARSAW).year, entry["value"]) for entry in years
        ] == [(2026, 5), (2027, 7)]

    async def test_stored_watt_hours_are_shown_in_the_unit_of_the_meter(
        self, hass: HomeAssistant
    ) -> None:
        await import_amounts(hass, {NOW - HOUR: 1500}, unit="Wh")

        result = await fetch_amounts(hass)

        assert amounts_of(result) == [("09-30 00:00", 1.5)]
        assert result["unit"] == "kWh"

    async def test_amounts_that_cannot_be_converted_keep_their_own_unit(
        self, hass: HomeAssistant
    ) -> None:
        hass.states.async_set(ENTITY, "2", {**METER, "unit_of_measurement": "m³"})
        await import_amounts(hass, {NOW - HOUR: 1500}, unit="Wh")

        result = await fetch_amounts(hass)

        assert result["amounts"][0]["value"] == 1500
        assert (result["unit"], result["state_unit"]) == ("Wh", "m³")

    async def test_an_unavailable_meter_keeps_its_amounts(
        self, hass: HomeAssistant
    ) -> None:
        await import_amounts(hass, {NOW - HOUR: 2})
        hass.states.async_set(ENTITY, "unavailable", METER)

        result = await fetch_amounts(hass)

        assert not result["available"]
        assert amounts_of(result) == [("09-30 00:00", 2)]

    async def test_a_meter_without_rows_has_no_amounts(
        self, hass: HomeAssistant
    ) -> None:
        result = await fetch_amounts(hass)

        assert result["amounts"] == result["runs"] == []
        assert result["unit"] == "kWh"

    @pytest.mark.parametrize("span", ["hours", "4-weeks"])
    async def test_a_removed_meter_is_missing(
        self, hass: HomeAssistant, span: str
    ) -> None:
        await import_amounts(hass, {NOW - HOUR: 2})
        hass.states.async_remove(ENTITY)

        result = await fetch_amounts(hass, span)

        assert result == EntityHistoryProvider().placeholder(ENTITY)

    @pytest.mark.parametrize("span", ["4-weeks", "3-months", "12-months", "5-years"])
    async def test_a_temperature_stays_a_line(
        self, hass: HomeAssistant, span: str
    ) -> None:
        """Its line begins where the axis of the bars does."""
        hass.states.async_set(
            ENTITY, "21", {"state_class": "measurement", "unit_of_measurement": "°C"}
        )
        await import_rows(hass, days(date(2026, 9, 28), [18, 20, 22]))

        result = await fetch_amounts(hass, span)

        assert result == await fetch(hass, span)
        early = bar_window(span, 24, NOW).start
        await import_rows(hass, {early: 15})
        hass.data.pop(long_term_statistics.ANSWERS)
        first = (await fetch_amounts(hass, span))["runs"][0][0]
        assert first["datetime"] <= early
        assert first["value"] == 15

    async def test_a_helper_stays_a_line(
        self, warsaw: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        hass.states.async_set("input_number.target", "21", {})
        await async_wait_recording_done(hass)
        warsaw.move_to(NOW + HOUR)

        result = await EntityHistoryProvider().async_fetch(
            hass, "input_number.target", {"amounts": True, "runs": True}, "en"
        )

        assert isinstance(result, dict)
        assert "amounts" not in result
        assert result["runs"]

    async def test_two_renders_in_an_hour_read_once(
        self, warsaw: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        await import_amounts(hass, {NOW - 2 * HOUR: 2, NOW - HOUR: 3})

        with patch(READ, side_effect=statistics.statistics_during_period) as spy:
            await fetch_amounts(hass, "hours", 2)
            warsaw.move_to(NOW + timedelta(minutes=50))
            assert len((await fetch_amounts(hass, "hours", 2))["amounts"]) == 2
            assert spy.call_count == 1
            warsaw.move_to(NOW + timedelta(minutes=61))
            assert amounts_of(await fetch_amounts(hass, "hours", 2)) == [
                ("09-30 11:00", 3)
            ]
            assert spy.call_count == 2

    async def test_a_failed_read_leaves_the_amounts_out(
        self, hass: HomeAssistant
    ) -> None:
        with patch(READ, side_effect=RuntimeError("locked")):
            failed = await EntityHistoryProvider().async_fetch(
                hass, ENTITY, {"amounts": True}, "en"
            )

        assert isinstance(failed, IncompleteData)
        assert failed.missing_keys == ("amounts", "runs", "unit")
        assert "amounts" not in failed.value
        assert "runs" not in failed.value
        assert failed.value["state"] == "126"


async def test_a_line_beside_bars_of_days_begins_at_midnight(
    warsaw: FrozenDateTimeFactory, hass: HomeAssistant
) -> None:
    """72 hours ago was noon, and the first bar is the whole of that day."""
    for value, hours in (("15", 80), ("16", 74)):
        warsaw.move_to(NOW - timedelta(hours=hours))
        set_state(hass, value)
        await async_wait_recording_done(hass)
    warsaw.move_to(NOW)

    beside = await fetch_amounts(hass, "hours", 72)
    params = {"hours": 72, "runs": True}
    alone = await EntityHistoryProvider().async_fetch(hass, ENTITY, params, "en")

    assert isinstance(alone, dict)
    assert "amounts" not in beside
    assert [point["value"] for point in beside["runs"][0]] == [15, 16]
    assert [point["value"] for point in alone["runs"][0]] == [16]


async def test_without_a_recorder_there_are_no_amounts(hass: HomeAssistant) -> None:
    hass.states.async_set(ENTITY, "126", METER)

    assert (await fetch_amounts(hass))["amounts"] == []


class TestReading:
    """The statistics are read outside the event loop, and not at every refresh."""

    @staticmethod
    async def reads(hass: HomeAssistant, times: int = 1) -> int:
        read = statistics.statistics_during_period

        def outside_the_loop(*args: Any) -> Any:
            assert current_thread() is not main_thread()
            return read(*args)

        with patch(READ, side_effect=outside_the_loop) as spy:
            for _ in range(times):
                assert (await fetch(hass))["runs"]
        return spy.call_count

    @pytest.mark.usefixtures("warsaw")
    async def test_two_renders_read_once(self, hass: HomeAssistant) -> None:
        set_state(hass)
        await import_rows(hass, {NOW - HOUR: 20})

        assert await self.reads(hass, 2) == 1

        set_state(hass, "22")
        assert await self.reads(hass) == 0
        assert (await fetch(hass))["state"] == "22"

    @pytest.mark.usefixtures("warsaw")
    async def test_reads_again_after_five_minutes(
        self,
        hass: HomeAssistant,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        set_state(hass)
        await import_rows(hass, {NOW - HOUR: 20})

        assert await self.reads(hass) == 1
        monkeypatch.setattr(long_term_statistics, "monotonic", lambda: 1299.0)
        assert await self.reads(hass) == 0
        monkeypatch.setattr(long_term_statistics, "monotonic", lambda: 1301.0)
        assert await self.reads(hass) == 1

    async def test_reads_again_on_a_new_day(
        self, warsaw: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        set_state(hass)
        await import_rows(hass, {NOW - HOUR: 20})
        await self.reads(hass)

        warsaw.move_to(NOW + timedelta(hours=13))

        assert await self.reads(hass) == 1

    @pytest.mark.usefixtures("warsaw")
    async def test_reads_again_for_another_unit_or_time_zone(
        self, hass: HomeAssistant
    ) -> None:
        set_state(hass)
        await import_rows(hass, {NOW - HOUR: 20})
        await self.reads(hass)

        set_state(hass, "70", "°F")
        assert await self.reads(hass) == 1
        assert (await fetch(hass))["runs"][0][0]["value"] == pytest.approx(68)
        # The same midnight, and from October another one.
        await hass.config.async_set_time_zone("Africa/Johannesburg")
        assert await self.reads(hass) == 1

    @pytest.mark.usefixtures("warsaw")
    async def test_a_failure_and_an_empty_answer_are_not_kept(
        self, hass: HomeAssistant
    ) -> None:
        set_state(hass)
        assert (await fetch(hass))["runs"] == []
        await import_rows(hass, {NOW - HOUR: 20})
        with patch(READ, side_effect=RuntimeError("locked")):
            failed = await EntityHistoryProvider().async_fetch(
                hass, ENTITY, {"span": "4-weeks"}, "en"
            )
        assert isinstance(failed, IncompleteData)
        assert failed.value["state"] == "21.5"
        # Without older data a chart must not say that there are no statistics.
        assert "runs" not in failed.value

        assert await self.reads(hass) == 1

    @pytest.mark.usefixtures("warsaw")
    async def test_only_the_latest_answers_are_kept(self, hass: HomeAssistant) -> None:
        set_state(hass)
        await import_rows(hass, {NOW - HOUR: 20})
        await self.reads(hass)

        with patch.object(long_term_statistics, "MAX_ENTRIES", 2):
            await fetch(hass, "3-months")
            await fetch(hass, "12-months")

        assert await self.reads(hass) == 1

    @pytest.mark.usefixtures("warsaw")
    async def test_several_entities_and_kinds_are_read_at_once(
        self, hass: HomeAssistant
    ) -> None:
        set_state(hass)
        await import_rows(hass, {NOW - HOUR: 20})
        query = long_term_statistics.StatisticsQuery(
            frozenset({ENTITY, "sensor.other"}),
            span_start("4-weeks", NOW),
            "day",
            frozenset({"min", "max"}),
        )

        found = await long_term_statistics.async_read_statistics(
            hass, query, pytest.fail
        )

        assert list(found) == [ENTITY]
        assert found[ENTITY].unit == "°C"
        assert [period.values for period in found[ENTITY].periods] == [
            {"min": 19, "max": 21}
        ]


class HeldRead:
    """A database that answers, or fails, only when the test tells it to."""

    def __init__(self) -> None:
        self._loop = asyncio.get_running_loop()
        self.calls = 0
        self.error: Exception | None = None
        self.released = Event()
        # What happens in Home Assistant while the answer is on its way.
        self.answered: Callable[[], None] | None = None
        self._read = statistics.statistics_during_period

    def __call__(self, *args: Any) -> Any:
        self.calls += 1
        assert self.released.wait(10)
        if self.error is not None:
            raise self.error
        answer = self._read(*args)
        if self.answered is not None:
            run_callback_threadsafe(self._loop, self.answered).result(10)
        return answer


class TestSlowRead:
    """The recorder cannot stop a read, so renders share the one that runs."""

    @pytest.fixture
    async def held(
        self, recorder_mock: Recorder, hass: HomeAssistant, studio: Any
    ) -> AsyncIterator[HeldRead]:
        del recorder_mock, studio
        set_state(hass)
        hour = dt_util.utcnow().replace(minute=0, second=0, microsecond=0)
        await import_rows(hass, {hour - HOUR: 20})
        read = HeldRead()
        with patch(READ, read):
            yield read
            read.released.set()

    @staticmethod
    async def late(hass: HomeAssistant) -> None:
        limit = "custom_components.opendisplay_studio.contained_reading"
        with patch(f"{limit}.PART_TIMEOUT_SECONDS", 0.01):
            result = await EntityHistoryProvider().async_fetch(
                hass, ENTITY, {"span": "4-weeks"}, "en"
            )
        assert isinstance(result, IncompleteData)
        assert str(result.error) == "no answer within 0.01 s"

    @staticmethod
    async def release(hass: HomeAssistant, held: HeldRead) -> None:
        """Let the read end while no render waits for it."""
        (reading,) = hass.data[long_term_statistics.ANSWERS].running.values()
        held.released.set()
        await asyncio.wait([reading.future])
        # Its other callbacks may come after this one.
        await asyncio.sleep(0)

    async def test_renders_at_the_same_time_read_once(
        self, held: HeldRead, hass: HomeAssistant
    ) -> None:
        renders = asyncio.gather(*(fetch(hass) for _ in range(3)))
        await asyncio.sleep(0.05)
        held.released.set()

        assert all(result["runs"] for result in await renders)
        assert held.calls == 1
        assert not hass.data[long_term_statistics.ANSWERS].running

    async def test_an_answer_in_a_unit_that_changed_is_not_shown_or_kept(
        self, held: HeldRead, hass: HomeAssistant
    ) -> None:
        """Home Assistant converts before the change, and names the unit after it."""
        render = asyncio.ensure_future(
            EntityHistoryProvider().async_fetch(hass, ENTITY, {"span": "4-weeks"}, "en")
        )
        await asyncio.sleep(0.05)
        held.answered = lambda: set_state(hass, "70", "°F")
        held.released.set()

        result = await render
        assert isinstance(result, IncompleteData)
        assert "runs" not in result.value
        held.answered = None

        set_state(hass)
        again = await fetch(hass)
        assert held.calls == 2
        assert (again["runs"][0][0]["value"], again["unit"]) == (20, "°C")

    async def test_renders_after_one_that_gave_up_read_once(
        self, held: HeldRead, hass: HomeAssistant
    ) -> None:
        await self.late(hass)
        await self.late(hass)
        third = asyncio.ensure_future(fetch(hass))
        await asyncio.sleep(0.05)
        held.released.set()

        assert (await third)["runs"]
        assert (await fetch(hass))["runs"]
        assert held.calls == 1

    async def test_an_answer_for_nobody_is_kept_for_the_next_render(
        self, held: HeldRead, hass: HomeAssistant
    ) -> None:
        await self.late(hass)
        await self.release(hass, held)

        assert (await fetch(hass))["runs"]
        assert held.calls == 1
        assert not hass.data[long_term_statistics.ANSWERS].running

    @pytest.mark.parametrize(
        ("error", "entries"),
        [(RuntimeError("locked"), 1), (HomeAssistantError("locked"), 0)],
    )
    async def test_failures_for_nobody_are_logged_once(
        self,
        held: HeldRead,
        hass: HomeAssistant,
        caplog: pytest.LogCaptureFixture,
        error: Exception,
        entries: int,
    ) -> None:
        """An expected error is no mistake, and only for debugging."""
        held.error = error
        for _ in range(3):
            held.released.clear()
            await self.late(hass)
            await self.late(hass)
            await self.release(hass, held)
        gc.collect()
        await asyncio.sleep(0)

        def errors() -> list[logging.LogRecord]:
            return [entry for entry in caplog.records if entry.levelno >= logging.ERROR]

        assert len(errors()) == entries
        # In time it is the same failure, so it is not written again either.
        await draw_four_weeks(hass)

        assert held.calls == 4
        assert not hass.data[long_term_statistics.ANSWERS].running
        assert len(errors()) == entries
        assert all(ENTITY in entry.getMessage() for entry in errors())

        held.error = None
        assert (await fetch(hass))["runs"]


async def draw_four_weeks(hass: HomeAssistant) -> None:
    chart = widget_item(
        "history-chart",
        sources={"entities": [{"id": ENTITY}]},
        options={"span": "4-weeks"},
    )
    registry = hass.data[DOMAIN].widgets
    checked = validate_dashboard(dashboard([chart]), registry)
    await async_compile_dashboard(hass, checked, registry)


@pytest.mark.parametrize("span", LONG_SPANS)
@pytest.mark.usefixtures("warsaw")
async def test_the_editor_and_the_display_show_the_same_statistics(
    hass: HomeAssistant, studio: Any, span: str
) -> None:
    set_state(hass)
    first = date(2026, 9, 10)
    await import_rows(hass, days(first, [15 + index % 7 for index in range(21)]))
    frame = {"x": 0, "y": 0, "width": 400, "height": 200}
    chart = widget_item(
        "history-chart",
        frame=frame,
        sources={"entities": [{"id": ENTITY}]},
        options={"span": span, "showLegend": False},
    )
    checked = validate_dashboard(
        {**dashboard([chart]), "id": "hall", "status": "ready"}, studio.widgets
    )

    preview = await async_render_dashboard(hass, checked, for_device=False)

    assert preview.compiled.warnings == []
    assert await media_picture(hass, checked) == preview.picture.png
    steps = [
        element
        for element in preview.compiled.elements
        if element["type"] == "line" and element["width"] > 1
    ]
    assert steps
    picture = Image.open(BytesIO(preview.picture.png)).convert("RGB")
    for step in steps:
        middle = (
            (step["x_start"] + step["x_end"]) // 2,
            (step["y_start"] + step["y_end"]) // 2,
        )
        assert picture.getpixel(middle) == (0, 0, 0)


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
@pytest.mark.usefixtures("warsaw")
async def test_the_editor_and_the_display_show_the_same_bars(
    hass: HomeAssistant, studio: Any, rotation: int
) -> None:
    hass.states.async_set(ENTITY, "126", METER)
    await import_amounts(hass, days(date(2026, 9, 10), [1, 2, 0, None, 3, 2, 4] * 3))
    chart = widget_item(
        "history-chart",
        frame={"x": 0, "y": 0, "width": 400, "height": 200},
        sources={"entities": [{"id": ENTITY}]},
        options={"span": "4-weeks", "bars": True},
    )
    value = {**dashboard([chart]), "id": "hall", "status": "ready"}
    value["display"] = {**value["display"], "rotation": rotation}
    checked = validate_dashboard(value, studio.widgets)

    preview = await async_render_dashboard(hass, checked, for_device=False)
    received = Image.open(BytesIO(await media_picture(hass, checked))).convert("RGB")

    assert preview.compiled.warnings == []
    texts = [e["value"] for e in preview.compiled.elements if e["type"] == "text"]
    assert f"{ENTITY} kWh per day" in texts
    shown = Image.open(BytesIO(preview.picture.png)).convert("RGB")
    # The picture for the display was turned clockwise.
    assert received.rotate(rotation, expand=True).tobytes() == shown.tobytes()


@pytest.mark.usefixtures("warsaw")
async def test_a_stored_chart_without_the_option_draws_the_readings(
    hass: HomeAssistant, studio: Any
) -> None:
    hass.states.async_set(ENTITY, "126", METER)
    await import_amounts(hass, days(date(2026, 9, 10), [1] * 21))
    chart = widget_item(
        "history-chart",
        sources={"entities": [{"id": ENTITY}]},
        options={"span": "4-weeks"},
    )
    chart["widget"]["version"] = "1.1.0"
    checked = validate_dashboard(
        {**dashboard([chart]), "id": "hall", "status": "ready"}, studio.widgets
    )

    rendered = await async_render_dashboard(hass, checked, for_device=False)

    texts = [e["value"] for e in rendered.compiled.elements if e["type"] == "text"]
    assert f"{ENTITY} 126 kWh" in texts


@pytest.mark.parametrize(
    ("span", "example"),
    [
        ("4-weeks", "Living room"),
        ("3-months", "Cellar humidity"),
        ("12-months", "Outdoor"),
        ("5-years", "Electricity"),
    ],
)
async def test_without_sources_only_the_editor_shows_an_example(
    hass: HomeAssistant, studio: Any, span: str, example: str
) -> None:
    frame = {"x": 0, "y": 0, "width": 400, "height": 200}
    chart = widget_item("history-chart", frame=frame, options={"span": span})
    checked = validate_dashboard(
        {**dashboard([chart]), "id": "hall", "status": "ready"}, studio.widgets
    )

    editor = await async_render_dashboard(
        hass, checked, for_device=False, examples=True
    )
    sent = await async_render_dashboard(hass, checked, for_device=True, examples=True)

    def texts(rendered: RenderedDashboard) -> list[str]:
        elements = rendered.compiled.elements
        return [element["value"] for element in elements if element["type"] == "text"]

    assert any(text.startswith(example) for text in texts(editor))
    assert " ".join(texts(sent)) == "Choose entities"
    assert await media_picture(hass, checked) == sent.picture.png
    assert sent.picture.png != editor.picture.png
