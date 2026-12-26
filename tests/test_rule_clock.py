"""The fixed times in the triggers of a rule come when Home Assistant fires them."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.opendisplay_studio.rule_clock import (
    fixed_times,
    last_time,
    times_between,
)
from custom_components.opendisplay_studio.rule_triggers import (
    async_checked,
    async_listen_to,
)

if TYPE_CHECKING:
    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

BERLIN = ZoneInfo("Europe/Berlin")
THURSDAY = datetime(2026, 12, 24, 10, tzinfo=UTC)
A_YEAR = timedelta(days=365)


def trigger(*at: Any, **fields: Any) -> dict[str, Any]:
    """Return a time trigger as Home Assistant returns it after its check."""
    return {"platform": "time", "at": list(at), **fields}


class TestWhatIsFixed:
    def test_a_time_on_some_days(self) -> None:
        [every_day] = fixed_times([trigger(time(6))])
        [one_day] = fixed_times([trigger(time(6), weekday="mon")])
        [some_days] = fixed_times([trigger(time(6), weekday=["sat", "sun"])])

        assert every_day == (time(6), frozenset(range(7)))
        assert (one_day.weekdays, some_days.weekdays) == ({0}, {5, 6})

    @pytest.mark.parametrize(
        "unknown",
        [
            trigger("input_datetime.alarm", {"entity_id": "sensor.next"}),
            trigger(time(6), enabled=False),
            # Home Assistant decides what a template says.
            trigger(time(6), enabled="{{ true }}"),
            {"platform": "time_pattern", "minutes": "/5"},
            {"platform": "state", "entity_id": ["light.hall"]},
        ],
    )
    def test_nobody_knows_when_others_fire(self, unknown: dict[str, Any]) -> None:
        assert fixed_times([unknown]) == []


class TestTheLastOne:
    def last(self, since: timedelta, **fields: Any) -> datetime | None:
        times = fixed_times([trigger(time(6), time(9, 30), **fields)])
        return last_time(times, THURSDAY - since, THURSDAY, UTC)

    def test_it_is_after_the_begin_and_not_later_than_now(self) -> None:
        half_past = THURSDAY - timedelta(minutes=30)
        assert self.last(timedelta(hours=1)) == half_past
        assert self.last(timedelta(minutes=31)) == half_past
        assert self.last(timedelta(minutes=30)) is None
        times = fixed_times([trigger(time(10))])
        assert last_time(times, half_past, THURSDAY, UTC) == THURSDAY

    def test_it_was_a_week_ago(self) -> None:
        """Home Assistant can have been off for a year."""
        last_thursday = THURSDAY.replace(day=17, hour=11)
        times = fixed_times([trigger(time(11), weekday="thu")])
        assert last_time(times, THURSDAY - A_YEAR, THURSDAY, UTC) == last_thursday

    def test_the_begin_lies_ahead(self) -> None:
        """The clock went back."""
        assert self.last(timedelta(days=-3)) is None


@pytest.mark.parametrize(
    ("begin", "expected"),
    [
        # The clock goes forward at two. Nobody ever sees half past two.
        ("2026-03-28T10:00", ["2026-03-30T00:30"]),
        # It goes back at three, so half past two comes twice.
        (
            "2026-10-24T10:00",
            ["2026-10-25T00:30", "2026-10-25T01:30", "2026-10-26T01:30"],
        ),
    ],
)
async def test_the_clock_changes(
    hass: HomeAssistant,
    freezer: FrozenDateTimeFactory,
    begin: str,
    expected: list[str],
) -> None:
    """It is as Home Assistant does it, whichever version that is."""
    await hass.config.async_set_time_zone("Europe/Berlin")
    after = datetime.fromisoformat(begin).replace(tzinfo=UTC)
    until = after + timedelta(hours=40)
    freezer.move_to(after)
    checked = await async_checked(hass, [{"trigger": "time", "at": "02:30"}])
    fired = []

    def note(_variables: dict[str, Any], _context: Any = None) -> None:
        fired.append(dt_util.utcnow())

    stop = await async_listen_to(hass, checked[0], note, "Night")
    while dt_util.utcnow() < until:
        freezer.tick(timedelta(minutes=30))
        async_fire_time_changed(hass, dt_util.utcnow())
        await hass.async_block_till_done()
    stop()

    known = times_between(fixed_times(checked), after, until, BERLIN)
    moments = [datetime.fromisoformat(one).replace(tzinfo=UTC) for one in expected]
    assert known == moments
    assert fired == moments
