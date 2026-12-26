"""
What a rule for a display may hold: when this happens, show that dashboard.

It knows nothing of Home Assistant, so it can be tested as a table. Whether Home
Assistant takes the triggers is up to `rule_triggers`.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, Final, Literal, cast

from .validation import (
    MAX_ID_LENGTH,
    DashboardValidationError,
    boolean,
    check_nesting,
    clock_time,
    fail,
    integer,
    string,
)

if TYPE_CHECKING:
    from datetime import time

# Where a rule can go in the list of dashboards of its display.
type Move = Literal["next", "previous"]

MOVES: Final[tuple[Move, ...]] = ("next", "previous")
MAX_RULES: Final = 20
MAX_TRIGGERS: Final = 10
MAX_RULE_BYTES: Final = 16 * 1024
MAX_NAME_LENGTH: Final = 100
# How long a rule can show its dashboard, in minutes.
FOR_MINUTES: Final = (1, 7 * 24 * 60)
KEYS: Final = frozenset(
    {"id", "name", "enabled", "triggers", "show", "forMinutes", "until", "urgent"}
)
SHOW_KEYS: Final = frozenset({"dashboardId", "move"})


class RuleRefusedError(DashboardValidationError):
    """A rule cannot be stored, for a reason that the panel knows by its code."""

    def __init__(self, code: str, message: str) -> None:
        """Keep the code beside the message."""
        super().__init__(message)
        self.code = code


@dataclass(frozen=True, slots=True)
class Rule:
    """
    When one of its triggers fires, a display shows a dashboard.

    With a `move` that is the one beside the dashboard of now in the list of the
    display. Such a rule never runs: it is over once the list has moved.
    """

    id: str
    name: str
    is_enabled: bool
    # Exactly as Home Assistant's picker gave them. What its validation returns holds
    # templates and times that JSON cannot.
    triggers: list[dict[str, Any]]
    # None is the normal dashboard of the display. A rule with a `move` has none either.
    dashboard_id: str | None
    # A rule ends after some minutes or at a time of the day. Without both it stays.
    for_minutes: int | None
    until: time | None
    # Whether one without an end goes out before the shortest interval is over.
    is_urgent: bool
    move: Move | None = None

    @property
    def has_end(self) -> bool:
        """Whether it shows its dashboard only for a while."""
        return self.for_minutes is not None or self.until is not None

    def runs_like(self, other: Rule) -> bool:
        """Return whether both start and end at the same times, whatever they show."""
        return (self.triggers, self.for_minutes, self.until) == (
            other.triggers,
            other.for_minutes,
            other.until,
        )

    def as_dict(self) -> dict[str, Any]:
        """Return it as it is stored and as the panel gets it."""
        return {
            "id": self.id,
            "name": self.name,
            "enabled": self.is_enabled,
            "triggers": self.triggers,
            "show": {"move": self.move}
            if self.move
            else {"dashboardId": self.dashboard_id},
            "forMinutes": self.for_minutes,
            "until": self.until and self.until.isoformat("minutes"),
            "urgent": self.is_urgent,
        }


@dataclass(frozen=True, slots=True)
class DamagedRule:
    """A stored rule that cannot be used. It stays in the file and does nothing."""

    # Made from its content, because its own ID may be missing or that of another rule.
    id: str
    name: str | None
    error: str


def parse_rule(name: str, value: object) -> Rule:
    """
    Return a rule, or raise `DashboardValidationError`.

    `name` is what the error calls it. A key that is not known is an error: a rule that
    is understood only in part would do something else than the user wanted.
    """
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    check_nesting(value, name)
    if len(_json(value)) > MAX_RULE_BYTES:
        fail(f"{name} must be at most {MAX_RULE_BYTES // 1024} KB")
    _check_keys(value, KEYS, name)
    for_minutes = value.get("forMinutes")
    until = value.get("until")
    if for_minutes is not None and until is not None:
        fail(f"{name} can have forMinutes or until, but not both")
    dashboard_id, move = _shown(value.get("show"), f"{name}.show")
    if move is not None:
        for key in ("forMinutes", "until"):
            if value.get(key) is not None:
                fail(f"{name}.{key} cannot be used with show.move, which has no end")
    return Rule(
        id=string(value.get("id"), f"{name}.id", MAX_ID_LENGTH),
        name=string(value.get("name"), f"{name}.name", MAX_NAME_LENGTH),
        is_enabled=boolean(value.get("enabled", True), f"{name}.enabled"),
        triggers=_triggers(value.get("triggers"), f"{name}.triggers"),
        dashboard_id=dashboard_id,
        for_minutes=None
        if for_minutes is None
        else integer(for_minutes, f"{name}.forMinutes", *FOR_MINUTES),
        until=None if until is None else clock_time(until, f"{name}.until"),
        is_urgent=boolean(value.get("urgent", False), f"{name}.urgent"),
        move=move,
    )


def _json(value: object) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True).encode()


def _check_keys(value: dict[str, Any], known: frozenset[str], name: str) -> None:
    for key in value:
        if key not in known:
            fail(f"{name}.{key} is not a setting of a rule")


def _triggers(value: object, name: str) -> list[dict[str, Any]]:
    """Check only the form. Home Assistant decides what is in a trigger."""
    if not isinstance(value, list) or not all(isinstance(one, dict) for one in value):
        fail(f"{name} must be a list of objects")
    if len(value) > MAX_TRIGGERS:
        fail(f"{name} can have at most {MAX_TRIGGERS} triggers")
    return value


def _shown(show: object, name: str) -> tuple[str | None, Move | None]:
    """Return which dashboard a rule shows, or where it goes in the list."""
    if not isinstance(show, dict) or not SHOW_KEYS & show.keys():
        fail(f"{name} must be an object with dashboardId or move")
    _check_keys(show, SHOW_KEYS, name)
    if "move" in show:
        if "dashboardId" in show:
            fail(f"{name}.move is not a setting of a rule with a dashboardId")
        if show["move"] not in MOVES:
            fail(f"{name}.move must be {' or '.join(MOVES)}")
        return None, cast("Move", show["move"])
    dashboard_id = show["dashboardId"]
    if dashboard_id is None:
        return None, None
    return string(dashboard_id, f"{name}.dashboardId", MAX_ID_LENGTH), None


def stored_rules(value: object) -> list[object]:
    """Return the rules of a stored schedule. What is no list counts as one of them."""
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def parse_rules(display: str, value: object) -> tuple[Rule | DamagedRule, ...]:
    """Return the stored rules in their order. One that is damaged harms no other."""
    found: list[Rule | DamagedRule] = []
    taken: set[str] = set()
    for index, raw in enumerate(stored_rules(value)):
        try:
            rule = parse_rule(f"{display}: rules[{index}]", raw)
            if rule.id in taken:
                fail(f"{display}: rules[{index}].id belongs to another rule")
        except DashboardValidationError as err:
            found.append(_damaged(raw, str(err)))
        else:
            taken.add(rule.id)
            found.append(rule)
    return tuple(found)


def _damaged(raw: object, error: str) -> DamagedRule:
    name = raw.get("name") if isinstance(raw, dict) else None
    return DamagedRule(
        id=f"damaged-{hashlib.sha256(_json(raw)).hexdigest()[:16]}",
        name=name[:MAX_NAME_LENGTH] if isinstance(name, str) else None,
        error=error,
    )
