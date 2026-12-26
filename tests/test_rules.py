"""What a rule for a display may hold, and what a damaged one does to the others."""

from __future__ import annotations

from datetime import time
from typing import Any

import pytest

from custom_components.opendisplay_studio.rules import (
    MAX_RULE_BYTES,
    DamagedRule,
    Rule,
    parse_rule,
    parse_rules,
)
from custom_components.opendisplay_studio.schedules import parse_schedule
from custom_components.opendisplay_studio.validation import DashboardValidationError

WASHER = {"trigger": "state", "entity_id": ["binary_sensor.washer"], "to": ["off"]}
LAUNDRY: dict[str, Any] = {
    "id": "9c1e",
    "name": "Laundry",
    "enabled": True,
    "triggers": [WASHER],
    "show": {"dashboardId": "6f1c"},
    "forMinutes": 10,
    "until": None,
    "urgent": False,
}


def test_it_is_stored_as_it_was_read() -> None:
    rule = parse_rule("rule", LAUNDRY)

    assert rule == Rule(
        id="9c1e",
        name="Laundry",
        is_enabled=True,
        triggers=[WASHER],
        dashboard_id="6f1c",
        for_minutes=10,
        until=None,
        is_urgent=False,
    )
    assert rule.as_dict() == LAUNDRY


def test_what_can_be_left_out() -> None:
    short = {key: LAUNDRY[key] for key in ("id", "name", "triggers")}

    rule = parse_rule("rule", {**short, "show": {"dashboardId": None}})

    assert rule.as_dict() == {
        **LAUNDRY,
        "show": {"dashboardId": None},
        "forMinutes": None,
    }


MOVE = {**LAUNDRY, "show": {"move": "next"}, "forMinutes": None}


@pytest.mark.parametrize("move", ["next", "previous"])
def test_one_that_moves_the_list(move: str) -> None:
    value = {**MOVE, "show": {"move": move}}

    rule = parse_rule("rule", value)

    assert (rule.move, rule.dashboard_id, rule.has_end) == (move, None, False)
    assert rule.as_dict() == value


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"show": {"move": "first"}}, "show.move must be next or previous"),
        ({"show": {"move": None}}, "show.move must be next or previous"),
        ({"show": {"move": ["next"]}}, "show.move must be next or previous"),
        ({"show": {"move": "next", "by": 2}}, "show.by is not a setting"),
        ({"forMinutes": 10}, "forMinutes cannot be used with show.move"),
        ({"until": "09:00"}, "until cannot be used with show.move"),
    ],
)
def test_what_it_cannot_have(changes: dict[str, Any], message: str) -> None:
    with pytest.raises(DashboardValidationError, match=f"Hall: rule.{message}"):
        parse_rule("Hall: rule", {**MOVE, **changes})


def test_an_unknown_move_in_the_file_harms_no_other() -> None:
    odd = {**MOVE, "id": "odd", "show": {"move": "random"}}
    first, second, third = parse_rules("Hall", [LAUNDRY, odd, MOVE | {"id": "b"}])

    assert isinstance(first, Rule)
    assert first.move is None
    assert isinstance(second, DamagedRule)
    assert "show.move" in second.error
    assert isinstance(third, Rule)


def test_an_end_at_a_time_of_the_day() -> None:
    value = {**LAUNDRY, "forMinutes": None, "until": "09:00"}

    rule = parse_rule("rule", value)

    assert rule.until == time(9)
    assert rule.as_dict() == value


NESTED: list[Any] = []
for _ in range(201):
    NESTED = [NESTED]


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"id": None}, "id must be a string"),
        ({"id": "x" * 65}, "id must contain 1-64 characters"),
        ({"name": " "}, "name must contain 1-100 characters"),
        ({"name": "x" * 101}, "name must contain 1-100 characters"),
        ({"enabled": "on"}, "enabled must be a boolean"),
        ({"urgent": 1}, "urgent must be a boolean"),
        ({"triggers": None}, "triggers must be a list"),
        ({"triggers": WASHER}, "triggers must be a list"),
        ({"triggers": ["state"]}, "triggers must be a list"),
        ({"triggers": [WASHER] * 11}, "triggers can have at most 10"),
        ({"triggers": [{"value": NESTED}]}, "can be nested at most"),
        ({"triggers": [{"value": "ü" * (MAX_RULE_BYTES // 2)}]}, "at most 16 KB"),
        ({"show": None}, "show must be an object"),
        ({"show": {}}, "show must be an object with dashboardId"),
        ({"show": {"dashboardId": 5}}, "show.dashboardId must be a string"),
        # A later version may know more. Showing something else would be wrong.
        ({"show": {"dashboardId": None, "move": "next"}}, "show.move is not a setting"),
        ({"forMinute": 5}, "forMinute is not a setting"),
        ({"forMinutes": 0}, "forMinutes must be between 1 and 10080"),
        ({"forMinutes": 10081}, "forMinutes must be between"),
        ({"forMinutes": True}, "forMinutes must be an integer"),
        ({"forMinutes": None, "until": "9:00"}, "until must be a time"),
        ({"forMinutes": None, "until": "24:00"}, "until must be a time"),
        # The first digit after the zero is an Arabic one.
        ({"forMinutes": None, "until": "0\u0669:00"}, "until must be a time"),
        ({"until": "09:00"}, "forMinutes or until, but not both"),
    ],
)
def test_an_error_names_the_field(changes: dict[str, Any], message: str) -> None:
    with pytest.raises(DashboardValidationError, match=f"Hall: rule.*{message}"):
        parse_rule("Hall: rule", {**LAUNDRY, **changes})


def test_the_largest_values_that_are_allowed() -> None:
    value = {
        **LAUNDRY,
        "id": "x" * 64,
        "name": "x" * 100,
        "triggers": [WASHER] * 10,
        "forMinutes": 10080,
    }

    assert parse_rule("rule", value).as_dict() == value


@pytest.mark.parametrize(
    "damaged",
    [
        3,
        None,
        {},
        {**LAUNDRY, "id": "other", "forMinutes": "long"},
        # Two with one ID could not be told apart.
        {**LAUNDRY, "name": "Copy"},
    ],
)
def test_a_damaged_one_harms_no_other(damaged: Any) -> None:
    schedule = parse_schedule("Hall", {"rules": [LAUNDRY, damaged]})

    first, second = schedule.rules
    assert first == parse_rule("rule", LAUNDRY)
    assert isinstance(second, DamagedRule)
    assert second.id not in {"9c1e", "other"}
    assert "Hall: rules[1]" in second.error
    assert schedule.rule(second.id) is second


def test_a_damaged_one_never_takes_the_id_of_a_good_one() -> None:
    damaged = {**LAUNDRY, "forMinutes": "long"}

    first, second = parse_rules("Hall", [damaged, LAUNDRY])

    assert isinstance(first, DamagedRule)
    assert first.name == "Laundry"
    assert isinstance(second, Rule)


def test_rules_that_are_no_list_are_one_damaged_rule() -> None:
    [damaged] = parse_rules("Hall", {"a": 1})

    assert isinstance(damaged, DamagedRule)
    assert parse_rules("Hall", None) == ()


def test_a_schedule_is_told_without_its_rules() -> None:
    """The file keeps them as they came, beside what this returns."""
    assert "rules" not in parse_schedule("Hall", {"rules": [LAUNDRY]}).as_dict()
