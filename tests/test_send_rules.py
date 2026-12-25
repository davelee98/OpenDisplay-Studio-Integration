"""The one decision whether a picture may go to a display now."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from custom_components.opendisplay_studio.send_rules import (
    MINIMUM_INTERVALS,
    DisplayState,
    Origin,
    Power,
    Send,
    Wait,
    decide,
)

TEN = datetime(2026, 12, 24, 10, tzinfo=UTC)
QUARTER = timedelta(minutes=15)


def at(minute: float) -> datetime:
    return TEN + timedelta(minutes=minute)


@pytest.mark.parametrize(
    ("minute", "origin", "last", "since", "decision"),
    [
        (0, "automation", None, None, Send()),
        (0, "automation", TEN, None, Wait(at(15), "minimum_interval")),
        (14.99, "automation", TEN, None, Wait(at(15), "minimum_interval")),
        (15, "automation", TEN, None, Send()),
        (60, "automation", TEN, None, Send()),
        (6, "automation", TEN, at(5), Wait(at(20), "uploading")),
        (60, "automation", None, at(50), Wait(at(65), "uploading")),
        # An upload that never ends, and a clock that went back a year during one.
        (60, "automation", None, at(45.01), Wait(at(60.01), "uploading")),
        (60, "automation", None, at(45), Send()),
        (0, "automation", None, at(14), Wait(at(15), "uploading")),
        (60, "automation", at(50), at(45), Wait(at(65), "minimum_interval")),
        (0, "automation", None, at(525600), Send()),
        (1, "person", TEN, None, Send()),
        (1, "person", TEN, TEN, Send()),
    ],
)
def test_when_a_send_may_go(
    minute: float,
    origin: Origin,
    last: datetime | None,
    since: datetime | None,
    decision: Send | Wait,
) -> None:
    display = DisplayState(last, QUARTER, since, None)

    decided = decide(at(minute), origin, display)

    assert (type(decided), decided) == (type(decision), decision)


@pytest.mark.parametrize(
    ("minute", "origin", "last", "since", "decision"),
    [
        (30, "automation", None, None, Wait(at(60), "person_picture")),
        (59, "automation", TEN, None, Wait(at(60), "person_picture")),
        # The clock can be ahead of the timers that end the wait.
        (60, "automation", TEN, None, Wait(at(61), "person_picture")),
        (59.5, "automation", TEN, None, Wait(at(60.5), "person_picture")),
        (9999, "automation", TEN, None, Wait(at(10000), "person_picture")),
        # The interval of a delivery meanwhile can be longer.
        (55, "automation", at(50), None, Wait(at(65), "person_picture")),
        (60, "automation", at(50), None, Wait(at(65), "person_picture")),
        (30, "automation", None, at(29), Wait(at(44), "uploading")),
        (30, "person", TEN, None, Send()),
    ],
)
def test_the_picture_of_a_person_that_waits_until_eleven(
    minute: float,
    origin: Origin,
    last: datetime | None,
    since: datetime | None,
    decision: Send | Wait,
) -> None:
    display = DisplayState(last, QUARTER, since, at(60))

    decided = decide(at(minute), origin, display)

    assert (type(decided), decided) == (type(decision), decision)


def test_an_upload_holds_back_a_short_interval_no_longer() -> None:
    minute = timedelta(minutes=1)
    for now, until in ((5, 6), (14.5, 15)):
        decided = decide(at(now), "automation", DisplayState(None, minute, TEN, None))
        assert decided == Wait(at(until), "uploading")


@pytest.mark.parametrize(
    ("power", "minutes"), [("external", 1), ("battery", 15), ("unknown", 15)]
)
def test_the_interval_of_a_power_source(power: Power, minutes: int) -> None:
    assert MINIMUM_INTERVALS[power] == timedelta(minutes=minutes)
