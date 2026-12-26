"""
Validate the values a field gets from an entity, stored in the `bindings` of an element.

A binding says what a field shows without a template. The literal stays beside it, and
`bound_values.py` turns it into a plain value whenever the dashboard is drawn.
"""

from __future__ import annotations

from collections.abc import Collection
from typing import Any, Final

from .primitives import entity_id
from .validation import fail, string

type Binding = dict[str, Any]

BINDINGS: Final = "bindings"
ENTITY_KIND: Final = "entity"
# Decimals and unit as the entity has them.
AS_REPORTED: Final = "auto"
NO_UNIT: Final = "none"
MAX_PART_LENGTH: Final = 100
MAX_DECIMALS: Final = 3
MAX_KIND_LENGTH: Final = 64
_KEYS: Final = ("kind", "entity", "decimals", "unit", "before", "after")


def validate_bindings(
    value: dict[str, Any], allowed: frozenset[str], expressed: Collection[str]
) -> dict[str, Binding]:
    """
    Return the bindings of an element, each as a copy with all its keys in one order.

    Only fields in `allowed` can have one, and none that has a template (`expressed`).
    """
    raw = value.get(BINDINGS, {})
    if not isinstance(raw, dict):
        fail(f"{BINDINGS} must be an object")
    result: dict[str, Binding] = {}
    for key, binding in raw.items():
        name = f"{BINDINGS}.{key}"
        if key not in allowed:
            fail(f"{name} is not a field that can show an entity")
        if key in expressed:
            fail(f"{name}: a field has a template or a binding, not both")
        result[key] = _entity_binding(binding, name)
    return result


def _entity_binding(value: object, name: str) -> Binding:
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    kind = value.get("kind")
    if kind != ENTITY_KIND:
        text = string(kind, f"{name}.kind", MAX_KIND_LENGTH)
        fail(f'{name}.kind "{text}" is not one this version of Studio knows')
    _refuse_unknown(value, _KEYS, name)
    return {
        "kind": ENTITY_KIND,
        "entity": entity_id(value.get("entity"), f"{name}.entity"),
        "decimals": _decimals(value.get("decimals", AS_REPORTED), f"{name}.decimals"),
        "unit": _unit(value.get("unit", AS_REPORTED), f"{name}.unit"),
        "before": _part(value.get("before", ""), f"{name}.before"),
        "after": _part(value.get("after", ""), f"{name}.after"),
    }


def _refuse_unknown(value: dict[str, Any], known: Collection[str], name: str) -> None:
    for key in value:
        if key not in known:
            fail(f"{name}.{key} is not a field")


def _decimals(value: object, name: str) -> str | int:
    if value == AS_REPORTED:
        return AS_REPORTED
    is_whole = isinstance(value, int) and not isinstance(value, bool)
    if not is_whole or value not in range(MAX_DECIMALS + 1):
        fail(f"{name} must be auto or a whole number from 0 to {MAX_DECIMALS}")
    assert isinstance(value, int)
    return value


def _unit(value: object, name: str) -> str | dict[str, str]:
    if isinstance(value, str) and value in {AS_REPORTED, NO_UNIT}:
        return value
    if not isinstance(value, dict):
        fail(f"{name} must be auto, none or an object with a text")
    _refuse_unknown(value, ("text",), name)
    return {"text": _part(value.get("text"), f"{name}.text")}


def _part(value: object, name: str) -> str:
    """Return a text exactly as written: its spaces keep it apart from the value."""
    if not isinstance(value, str):
        fail(f"{name} must be a string")
    if len(value) > MAX_PART_LENGTH:
        fail(f"{name} must contain at most {MAX_PART_LENGTH} characters")
    if "\0" in value:
        fail(f"{name} must not contain a NUL character")
    return value
