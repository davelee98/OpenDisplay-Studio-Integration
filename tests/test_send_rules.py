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
    ("minute", "origin", "last", "is_sending", "decision"),
    [
        (0, "automation", None, False, Send()),
        (0, "automation", TEN, False, Wait(at(15), "minimum_interval")),
        (14.99, "automation", TEN, False, Wait(at(15), "minimum_interval")),
        (15, "automation", TEN, False, Send()),
        (60, "automation", TEN, False, Send()),
        (6, "automation", TEN, True, Wait(at(21), "uploading")),
        (60, "automation", None, True, Wait(at(75), "uploading")),
        (1, "person", TEN, False, Send()),
        (1, "person", TEN, True, Send()),
    ],
)
def test_when_a_send_may_go(
    minute: float,
    origin: Origin,
    last: datetime | None,
    decision: Send | Wait,
    *,
    is_sending: bool,
) -> None:
    display = DisplayState(last, QUARTER, is_sending)

    decided = decide(at(minute), origin, display)

    assert (type(decided), decided) == (type(decision), decision)


@pytest.mark.parametrize(
    ("power", "minutes"), [("external", 1), ("battery", 15), ("unknown", 15)]
)
def test_the_interval_of_a_power_source(power: Power, minutes: int) -> None:
    assert MINIMUM_INTERVALS[power] == timedelta(minutes=minutes)
