"""The sun and the moon of the day, against published values."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from itertools import pairwise
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import astral  # type: ignore[import-untyped]
import pytest

from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.sun_and_moon.moon import (
    QUARTERS,
    phase_angle,
    phase_name,
)
from custom_components.opendisplay_studio.widgets.sun_and_moon.sun import daylight
from tests.test_widgets import compile_widget, widget_item

if TYPE_CHECKING:
    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

# Large cities and research stations, not a home of anyone.
PLACES = {
    "Greenwich": (51.48, 0.0, "Europe/London"),
    "Warsaw": (52.23, 21.01, "Europe/Warsaw"),
    "Quito": (-0.18, -78.47, "America/Guayaquil"),
    "Sydney": (-33.87, 151.21, "Australia/Sydney"),
    "Auckland": (-36.85, 174.76, "Pacific/Auckland"),
    "Kiritimati": (1.87, -157.4, "Pacific/Kiritimati"),
    "Honolulu": (21.31, -157.86, "Pacific/Honolulu"),
    "Tromso": (69.65, 18.96, "Europe/Oslo"),
    "McMurdo": (-77.85, 166.67, "Antarctica/McMurdo"),
}
# The times of the U.S. Naval Observatory (aa.usno.navy.mil, "Rise, Set, and Twilight").
# The days in March and October are those on which the clocks change.
PUBLISHED = [
    ("Greenwich", "2026-03-29", "06:42", "19:28"),
    ("Warsaw", "2026-03-29", "06:18", "19:05"),
    ("Warsaw", "2026-06-21", "04:14", "21:01"),
    ("Warsaw", "2026-10-25", "06:19", "16:21"),
    ("Quito", "2026-06-21", "06:12", "18:19"),
    ("Sydney", "2026-01-15", "05:59", "20:09"),
    ("Sydney", "2026-06-21", "07:00", "16:54"),
    ("Auckland", "2026-06-21", "07:34", "17:12"),
    ("Kiritimati", "2026-01-15", "06:38", "18:40"),
    ("Honolulu", "2026-01-15", "07:12", "18:11"),
    # A few minutes of daylight, which astral's own sunrise does not find.
    ("Tromso", "2026-01-15", "11:29", "12:19"),
    ("Tromso", "2026-11-27", "11:21", "11:42"),
]
# The moments of the same source for 2026, in UTC ("Phases of the Moon").
PUBLISHED_PHASES = [
    ("new_moon", "2026-01-18T19:52"),
    ("first_quarter", "2026-01-26T04:47"),
    ("full_moon", "2026-01-03T10:03"),
    ("last_quarter", "2026-01-10T15:48"),
    ("full_moon", "2026-02-01T22:09"),
    ("new_moon", "2026-02-17T12:01"),
    ("first_quarter", "2026-02-24T12:27"),
    ("full_moon", "2026-03-03T11:38"),
]


def sun_of(place: str, day: str) -> dict[str, Any]:
    latitude, longitude, zone = PLACES[place]
    noon = datetime.fromisoformat(f"{day}T12:00").replace(tzinfo=ZoneInfo(zone))
    return daylight(astral.Observer(latitude, longitude, 0), noon)


@pytest.mark.parametrize(("place", "day", "sunrise", "sunset"), PUBLISHED)
def test_the_sun_rises_and_sets_when_it_was_published(
    place: str, day: str, sunrise: str, sunset: str
) -> None:
    sun = sun_of(place, day)

    zone = ZoneInfo(PLACES[place][2])
    for moment, published in ((sun["start"], sunrise), (sun["end"], sunset)):
        expected = datetime.fromisoformat(f"{day}T{published}").replace(tzinfo=zone)
        assert abs(moment - expected) <= timedelta(minutes=1)
        assert moment.utcoffset() == expected.utcoffset()
    assert sun["always"] is None
    assert sun["minutes"] == (sun["end"] - sun["start"]) / timedelta(minutes=1)


@pytest.mark.parametrize(
    ("place", "day", "always", "minutes"),
    [
        ("Tromso", "2026-06-21", "up", 1440),
        ("Tromso", "2026-12-21", "down", 0),
        ("McMurdo", "2026-12-21", "up", 1440),
        ("McMurdo", "2026-06-21", "down", 0),
    ],
)
def test_the_sun_stays_up_or_down_near_the_poles(
    place: str, day: str, always: str, minutes: int
) -> None:
    assert sun_of(place, day) == {
        "start": None,
        "end": None,
        "always": always,
        "minutes": minutes,
    }


def test_a_sunset_after_midnight_belongs_to_the_day_before() -> None:
    sun = sun_of("Tromso", "2026-05-17")

    assert sun["start"].date() == date(2026, 5, 17)
    assert sun["end"].date() == date(2026, 5, 18)
    assert sun["end"].hour == 0


def test_the_day_before_the_midnight_sun_has_a_sunrise_and_no_sunset() -> None:
    sun = sun_of("Tromso", "2026-05-18")

    assert sun["start"] is not None
    assert sun["end"] is None
    assert sun["always"] is None
    assert 1380 < sun["minutes"] < 1440


@pytest.mark.parametrize("place", PLACES)
def test_the_length_of_the_day_never_jumps(place: str) -> None:
    first = date(2026, 1, 1)
    minutes = [
        sun_of(place, str(first + timedelta(days=day)))["minutes"] for day in range(365)
    ]

    # Most of all when the first sun after the polar night is above the horizon.
    steps = [abs(after - before) for before, after in pairwise(minutes)]
    assert max(steps) <= (100 if place in {"Tromso", "McMurdo"} else 6)


@pytest.mark.parametrize("hour", [0, 12, 23])
def test_the_sun_of_a_day_is_the_same_all_day(hour: int) -> None:
    latitude, longitude, zone = PLACES["Auckland"]
    moment = datetime(2026, 6, 21, hour, 30, tzinfo=ZoneInfo(zone))

    found = daylight(astral.Observer(latitude, longitude, 0), moment)

    assert found == sun_of("Auckland", "2026-06-21")


@pytest.mark.parametrize(("phase", "moment"), PUBLISHED_PHASES)
def test_a_phase_is_reached_when_it_was_published(phase: str, moment: str) -> None:
    published = datetime.fromisoformat(moment).replace(tzinfo=UTC)
    target = QUARTERS.index(phase) * 90
    ten_minutes = timedelta(minutes=10)

    before, after = (
        (phase_angle(published + shift) - target + 180) % 360 - 180
        for shift in (-ten_minutes, ten_minutes)
    )

    assert before < 0 < after


def test_a_phase_names_the_local_day_in_which_it_falls() -> None:
    # New moon was on 18 January at 19:52 UTC, which is the 19th in Auckland.
    auckland = ZoneInfo(PLACES["Auckland"][2])
    honolulu = ZoneInfo(PLACES["Honolulu"][2])

    def names(zone: ZoneInfo) -> list[str]:
        return [
            phase_name(datetime(2026, 1, day, 9, tzinfo=zone))
            for day in (17, 18, 19, 20)
        ]

    assert names(honolulu) == [
        "waning_crescent",
        "new_moon",
        "waxing_crescent",
        "waxing_crescent",
    ]
    assert names(auckland) == [
        "waning_crescent",
        "waning_crescent",
        "new_moon",
        "waxing_crescent",
    ]


def test_every_phase_has_its_turn_in_a_month() -> None:
    start = datetime(2026, 1, 18, 12, tzinfo=UTC)
    names = [phase_name(start + timedelta(days=day)) for day in range(30)]

    assert list(dict.fromkeys(names)) == [
        "new_moon",
        "waxing_crescent",
        "first_quarter",
        "waxing_gibbous",
        "full_moon",
        "waning_gibbous",
        "last_quarter",
        "waning_crescent",
    ]


async def drawn_at(hass: HomeAssistant, place: tuple[float, float, str]) -> Any:
    latitude, longitude, zone = place
    await hass.config.async_update(
        latitude=latitude, longitude=longitude, elevation=0, time_zone=zone
    )
    return await compile_widget(hass, widget_item("sun-and-moon"))


async def test_the_widget_uses_the_place_and_time_zone_of_home_assistant(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to("2026-06-20T20:30:00Z")

    compiled = await drawn_at(hass, PLACES["Auckland"])

    shown = {e["value"] for e in compiled.elements if e["type"] == "text"}
    assert {"07:34", "17:12"} <= shown


async def test_the_place_of_the_home_is_told_to_nobody(
    hass: HomeAssistant,
    freezer: FrozenDateTimeFactory,
    caplog: pytest.LogCaptureFixture,
) -> None:
    freezer.move_to("2026-06-20T20:30:00Z")
    provider = DEFAULT_REGISTRY.providers["sun-and-moon:sky"]

    compiled = await drawn_at(hass, PLACES["Auckland"])
    data = await provider.async_fetch(hass, "", {}, "en")

    assert compiled.warnings == []
    assert compiled.dependencies.entities == set()
    logged = [r.getMessage() for r in caplog.records if "opendisplay" in r.name]
    for told in (repr(compiled), repr(data), repr(logged)):
        assert "36.8" not in told
        assert "174.7" not in told
    assert data["southern"] is True


async def test_a_home_without_a_place_still_has_a_moon(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to("2026-01-03T12:00:00Z")

    compiled = await drawn_at(hass, (0, 0, "Europe/London"))

    shown = [e["value"] for e in compiled.elements if e["type"] == "text"]
    assert shown == ["Set your home location", "Full moon"]
