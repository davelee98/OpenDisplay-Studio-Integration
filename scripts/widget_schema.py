"""Publish the widget manifest's structural rules for YAML editors."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import voluptuous as vol

from custom_components.opendisplay_studio.widgets.manifest import (
    FIELD_SCHEMA,
    KEY_PATTERN,
    MANIFEST_SCHEMA,
    MAX_VERSION_LENGTH,
    OPTION_SCHEMA,
    SHOW_WHEN,
    SIZE_SCHEMA,
    VERSION_PATTERN,
    WIDGET_API,
    WIDGET_ID_PATTERN,
    check_pick_field,
    package_path,
)

OUTPUT = Path("examples/widgets/hello_world/widget.schema.json")
# Custom validators are opaque to Voluptuous. Identify them by the actual
# validator in the schema so repeated fields use the same rule everywhere.
LEAF_RULES: dict[Any, dict[str, Any]] = {
    str: {"type": "string"},
    int: {"type": "integer"},
    bool: {"type": "boolean"},
    object: {},
    SIZE_SCHEMA.schema["width"]: {"type": "integer", "minimum": 1, "maximum": 4096},
    MANIFEST_SCHEMA.schema["api"]: {"const": WIDGET_API},
    MANIFEST_SCHEMA.schema["id"]: {
        "type": "string",
        "pattern": WIDGET_ID_PATTERN.pattern,
    },
    MANIFEST_SCHEMA.schema["version"]: {
        "type": "string",
        "pattern": VERSION_PATTERN.pattern,
        "maxLength": MAX_VERSION_LENGTH,
    },
    # Not absolute, also not on Windows, without `..` and without a backslash.
    package_path: {
        "type": "string",
        "pattern": r"^(?!/|.:|(?:.*/)?\.\.(?:/|$))[^\\]*$",
    },
    FIELD_SCHEMA["key"]: {"type": "string", "pattern": KEY_PATTERN.pattern},
    FIELD_SCHEMA["selector"]: {
        "type": "object",
        "minProperties": 1,
        "maxProperties": 1,
    },
    # Not a rule that an editor can check: it depends on two keys.
    check_pick_field: {},
    OPTION_SCHEMA.schema[SHOW_WHEN]: {
        "type": "object",
        "propertyNames": {"type": "string", "pattern": KEY_PATTERN.pattern},
        "minProperties": 1,
        "maxProperties": 1,
    },
}


def _mapping(fields: dict[Any, Any]) -> dict[str, Any]:
    if str in fields:
        return {"type": "object", "additionalProperties": _rule(fields[str])}
    if FIELD_SCHEMA["key"] in fields:
        return {
            "type": "object",
            "propertyNames": _rule(FIELD_SCHEMA["key"]),
            "additionalProperties": _rule(fields[FIELD_SCHEMA["key"]]),
        }
    properties = {}
    required = []
    for field, validator in fields.items():
        if isinstance(field, vol.Required):
            required.append(field.schema)
        properties[field.schema] = _rule(validator)
    return {
        "type": "object",
        "properties": properties,
        "required": required,
        "additionalProperties": False,
    }


def _rule(validator: Any) -> dict[str, Any]:
    if isinstance(validator, vol.Schema):
        validator = validator.schema
    if isinstance(validator, dict):
        return _mapping(validator)
    if isinstance(validator, list):
        (item,) = validator
        return {"type": "array", "items": _rule(item)}
    if isinstance(validator, vol.All):
        result = {}
        for rule in validator.validators:
            result.update(_rule(rule))
        return result
    if isinstance(validator, vol.Range):
        return {"minimum": validator.min, "maximum": validator.max}
    if isinstance(validator, vol.Length):
        return {"minLength": validator.min}
    return LEAF_RULES[validator]


def generate() -> str:
    """Return the same JSON for a given manifest schema on every platform."""
    schema = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "title": "Widget manifest",
        **_rule(MANIFEST_SCHEMA),
    }
    return json.dumps(schema, indent=2) + "\n"


if __name__ == "__main__":
    OUTPUT.write_text(generate(), encoding="utf-8")
