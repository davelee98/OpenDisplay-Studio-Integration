"""Which dashboard a display should show because of its rules, without a display."""

from __future__ import annotations

import random
from datetime import UTC, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.rules import Rule
from custom_components.opendisplay_studio.what_runs import (
    Running,
    ends_at,
    next_time,
    restored_running,
    still_running,
    what_should_show,
    with_started,
)

BERLIN = ZoneInfo("Europe/Berlin")
TEN = datetime(2026, 12, 24, 10, tzinfo=UTC)


def at(minute: float) -> datetime:
    return TEN + timedelta(minutes=minute)


def rule(name: str, minutes: int | None = None, until: time | None = None) -> Rule:
    return Rule(
        id=name,
        name=name,
        is_enabled=True,
        triggers=[],
        dashboard_id=name,
        for_minutes=minutes,
        until=until,
        is_urgent=False,
    )


@pytest.mark.parametrize(
    ("moment", "clock", "expected"),
    [
        # From nine until nine is until tomorrow.
        ("2026-06-01T09:00", time(9), "2026-06-02T09:00"),
        ("2026-06-01T06:00", time(9), "2026-06-01T09:00"),
        ("2026-06-01T22:00", time(6), "2026-06-02T06:00"),
        # Half past two is skipped. It is over as if the clock had not gone forward.
        ("2026-03-29T00:30", time(2, 30), "2026-03-29T03:30"),
        ("2026-03-29T03:30", time(2, 30), "2026-03-30T02:30"),
        # It comes twice, and the first one after the start counts.
        ("2026-10-25T01:30", time(2, 30), "2026-10-25T02:30"),
    ],
)
def test_the_next_time_of_a_clock(moment: str, clock: time, expected: str) -> None:
    start = datetime.fromisoformat(moment).replace(tzinfo=BERLIN).astimezone(UTC)
    end = datetime.fromisoformat(expected).replace(tzinfo=BERLIN).astimezone(UTC)

    assert next_time(start, clock, BERLIN) == end


def test_a_time_that_comes_twice_ends_a_later_start_the_second_time() -> None:
    first = datetime(2026, 10, 25, 0, 30, tzinfo=UTC)

    assert next_time(first, time(2, 30), BERLIN) == first + timedelta(hours=1)


def test_minutes_are_real_ones_also_when_the_clock_changes() -> None:
    start = datetime(2026, 3, 29, 0, 30, tzinfo=UTC)

    end = ends_at(rule("L", minutes=120), start, BERLIN)

    assert end == start + timedelta(hours=2)
    assert ends_at(rule("G"), start, BERLIN) is None


@pytest.mark.parametrize(
    "damaged",
    [
        None,
        [],
        {},
        {"ruleId": "a"},
        {"ruleId": 1, "startedAt": "2026-12-24T10:00:00+00:00"},
        {"ruleId": "a", "startedAt": "ten"},
        {"ruleId": "a", "startedAt": 10},
    ],
)
def test_a_damaged_entry_runs_nothing(damaged: object) -> None:
    assert restored_running(damaged) is None


def test_what_is_stored_comes_back_with_what_only_a_newer_studio_knows() -> None:
    stored = {
        "kind": "rule",
        "ruleId": "a",
        "startedAt": "2026-12-24T10:00:00+00:00",
        "step": 3,
    }

    running = restored_running(stored)

    assert running is not None
    assert (running.rule_id, running.started_at) == ("a", TEN)
    assert running.as_dict() == stored


def test_one_that_lasts_longer_is_stored_with_its_begin() -> None:
    lasting = Running("L", TEN).lasting_from(at(5)).lasting_from(at(9))

    stored = lasting.as_dict()

    assert (lasting.started_at, lasting.shown_since) == (at(9), TEN)
    assert restored_running(stored) == lasting
    # Without a begin that can be read it began when it was started last.
    for damaged in ("ten", 10, at(12).isoformat()):
        known = restored_running({**stored, "shownSince": damaged})
        assert known is not None
        assert known.shown_since == at(9)


def test_a_start_that_lies_ahead_counts_from_now() -> None:
    rules = {"L": rule("L", minutes=10)}
    ahead = (Running("L", at(60)),)

    assert still_running(ahead, rules.get, TEN, UTC) == (Running("L", TEN),)


@pytest.mark.parametrize("seed", range(300))
def test_the_newest_that_is_not_over_is_shown(seed: int) -> None:
    """Whatever starts, ends and cannot be shown. The normal dashboard is the last."""
    dice = random.Random(seed)  # noqa: S311
    rules = {
        name: rule(name, minutes=dice.randint(1, 40) if name in "ABC" else None)
        for name in "ABCDE"
    }
    running: tuple[Running, ...] = ()
    starts: dict[str, datetime] = {}
    now = TEN
    for _ in range(20):
        now += timedelta(minutes=dice.randint(1, 30))
        running = still_running(running, rules.get, now, UTC)
        name = dice.choice("ABCDE")
        if dice.random() < 0.7:
            running = with_started(running, Running(name, now), rules.get)
            starts[name] = now
        hidden = set(dice.sample("ABCDE", dice.randint(0, 2)))

        target = what_should_show(
            running, rules.get, "N", lambda one, hidden=hidden: one not in hidden
        )

        expected = _newest(rules, starts, now, hidden)
        assert target is not None
        assert target.dashboard_id == expected
        assert target.is_normal == (expected == "N")


def test_a_start_does_not_change_the_order_of_the_others() -> None:
    """After the clock went back, all of them started at the same moment."""
    rules = {name: rule(name, 60) for name in "KLC"}
    running = (Running("K", at(1), asked=7), Running("L", at(1), asked=5))

    later = with_started(running, Running("C", at(3), asked=9), rules.get)
    assert [one.rule_id for one in later] == ["K", "L", "C"]
    earlier = with_started(running, Running("C", at(0), asked=9), rules.get)
    assert [one.rule_id for one in earlier] == ["C", "K", "L"]


def _newest(
    rules: dict[str, Rule], starts: dict[str, datetime], now: datetime, hidden: set[str]
) -> str:
    """Return the same from the list of all starts, without what `what_runs` keeps."""
    untimed = [name for name in starts if rules[name].for_minutes is None]
    newest_untimed = max(untimed, key=lambda name: starts[name], default=None)
    alive: dict[str, Any] = {}
    for name, start in starts.items():
        minutes = rules[name].for_minutes
        if minutes is None:
            is_alive = name == newest_untimed
        else:
            is_alive = start + timedelta(minutes=minutes) > now
        if is_alive and name not in hidden:
            alive[name] = start
    return max(alive, key=lambda name: alive[name], default="N")


def test_a_rule_can_ask_for_the_normal_dashboard() -> None:
    day = Rule("D", "Day", True, [], None, None, None, False)  # noqa: FBT003
    running = (Running("D", TEN),)

    target = what_should_show(running, {"D": day}.get, "N", lambda _: True)

    assert target is not None
    assert (target.dashboard_id, target.is_normal, target.rule) == ("N", True, day)
    assert what_should_show(running, {"D": day}.get, None, lambda _: True) is None
