"""
The layout rules of items: how a container arranges its children, and their requests.

An item keeps its rules in `layoutRules`, apart from the position and size it is stored
with. The properties and their limits come from `layout_schema.json`, which
`scripts/layout_schema.py` generates from the schema of `odl-layout`.
"""

from __future__ import annotations

import json
import re
from copy import deepcopy
from pathlib import Path
from typing import Any, Final

from .validation import fail

_SCHEMA: Final[dict[str, Any]] = json.loads(
    (Path(__file__).parent / "layout_schema.json").read_text(encoding="utf-8")
)
LAYOUT_SCHEMA_VERSION: Final[str] = _SCHEMA["layoutSchemaVersion"]
LAYOUT_MODES: Final[tuple[str, ...]] = tuple(_SCHEMA["modes"])
LAYOUT_PROPERTIES: Final[dict[str, dict[str, Any]]] = _SCHEMA["properties"]
_VALUES: Final[dict[str, dict[str, Any]]] = _SCHEMA["values"]

# The key of an item that holds its rules.
LAYOUT_RULES: Final = "layoutRules"

_TYPES: Final[dict[str, type | tuple[type, ...]]] = {
    "array": list,
    "boolean": bool,
    "integer": (int, float),
    "number": (int, float),
    "string": str,
}


def layout_mode(item: dict[str, Any]) -> str | None:
    """Return the `display` of an automatic container, or None for any other item."""
    mode: str | None = item.get(LAYOUT_RULES, {}).get("display")
    return mode


def is_child_rule(key: str) -> bool:
    """Return whether a rule asks something of the container around an item."""
    return "child" in LAYOUT_PROPERTIES[key]["roles"]


def validate_layout_rules(
    rules: object, *, is_container: bool, parent_mode: str | None
) -> dict[str, Any]:
    """
    Return the rules of an item as they were written, or name the one that is wrong.

    A container with a `display` arranges its children. `parent_mode` is the `display`
    of the container around the item, or None when the item is placed absolutely.
    """
    name = LAYOUT_RULES
    if not isinstance(rules, dict):
        fail(f"{name} must be an object")
    mode = None
    if is_container and "display" in rules:
        _check_value(f"{name}.display", rules["display"], _kinds("display", None))
        mode = rules["display"]
    elif parent_mode is None:
        if is_container:
            fail(f"{name}.display is required")
        fail(f"{name} applies only directly inside an automatic container")
    for key, value in rules.items():
        _check_allowed(name, key, mode, parent_mode)
        _check_value(f"{name}.{key}", value, _kinds(key, mode))
    for key, definition in LAYOUT_PROPERTIES.items():
        needed = definition.get("required") and mode in definition["modes"]
        if needed and key not in rules:
            fail(f"{name}.{key} is required with display: {mode}")
    return deepcopy(rules)


def accepts_layout_value(key: str, value: object) -> bool:
    """Return whether a layout property can have a value in at least one mode."""
    return any(_matches(value, kind) for kind in _kinds(key, None))


def _check_allowed(
    name: str, key: object, mode: str | None, parent_mode: str | None
) -> None:
    """Reject a property that does not exist or does not apply to the item."""
    if key not in LAYOUT_PROPERTIES:
        fail(f"{name}.{key} is not a layout property")
    definition = LAYOUT_PROPERTIES[str(key)]
    roles, modes = definition["roles"], definition["modes"]
    if parent_mode is None and {"container", "child"} <= set(roles):
        fail(
            f"{name}.{key} applies only inside an automatic container; this one has "
            "the size of its width and height"
        )
    if ("container" in roles and mode in modes) or (
        "child" in roles and parent_mode in modes
    ):
        return
    where = "to" if "container" in roles else "directly inside"
    message = f"{name}.{key} applies only {where} an automatic container"
    if len(modes) < len(LAYOUT_MODES):
        message += f" with display: {_join(modes)}"
    fail(message)


def _kinds(key: str, mode: str | None) -> list[dict[str, Any]]:
    """Return the kinds of value a property accepts."""
    definition = LAYOUT_PROPERTIES[key]
    if "enum" in definition:
        return [{"type": "string", "enum": definition["enum"]}]
    names = definition.get("valuesByMode", {}).get(mode, definition["values"])
    return [_VALUES[name] for name in names]


def _check_value(name: str, value: Any, kinds: list[dict[str, Any]]) -> None:
    if any(_matches(value, kind) for kind in kinds):
        return
    if isinstance(value, list):
        _check_entries(name, value, kinds)
    fail(f"{name} must be {_join([_describe(kind) for kind in kinds])}")


def _check_entries(name: str, value: list[Any], kinds: list[dict[str, Any]]) -> None:
    """Name the first wrong entry of a list that has a length one of `kinds` accepts."""
    for kind in kinds:
        if kind["type"] == "array" and _has_valid_length(value, kind):
            for index, entry in enumerate(value):
                _check_value(f"{name}[{index}]", entry, [_VALUES[kind["items"]]])


def _matches(value: Any, kind: dict[str, Any]) -> bool:
    kind_type = kind["type"]
    if not _has_type(value, kind_type):
        return False
    if kind_type == "boolean":
        return True
    if kind_type == "array":
        entry_kind = _VALUES[kind["items"]]
        return _has_valid_length(value, kind) and all(
            _matches(entry, entry_kind) for entry in value
        )
    if "enum" in kind:
        return value in kind["enum"]
    if kind_type == "string":
        return re.fullmatch(kind["pattern"], value) is not None
    # The comparison is false for NaN. 2.0 counts as an integer, as in JSON Schema.
    in_range = kind["minimum"] <= value <= kind["maximum"]
    return bool(in_range and (kind_type == "number" or value == int(value)))


def _has_type(value: object, kind_type: str) -> bool:
    if isinstance(value, bool):
        return kind_type == "boolean"
    return isinstance(value, _TYPES[kind_type])


def _has_valid_length(value: list[Any], kind: dict[str, Any]) -> bool:
    return bool(kind["minItems"] <= len(value) <= kind["maxItems"])


def _describe(kind: dict[str, Any]) -> str:
    if "enum" in kind:
        return _join([f'"{word}"' for word in kind["enum"]])
    return str(kind["description"])


def _join(words: list[str]) -> str:
    if len(words) == 1:
        return words[0]
    return f"{', '.join(words[:-1])} or {words[-1]}"
