"""
Write Studio's layout metadata and TypeScript types from the schema of `odl-layout`.

The layout library defines the properties of automatic containers and their children.
Run

    python -m scripts.layout_schema

with a library installed that ships the schema, after that schema changed. With
`--check` nothing is written and the command fails if the committed files are stale.
Studio reads only the committed files, so it runs without the schema of the library.
"""

from __future__ import annotations

import argparse
import importlib
import json
import sys
import textwrap
from itertools import chain
from pathlib import Path
from typing import Any, Final, NoReturn

ROOT: Final = Path(__file__).resolve().parents[1]
METADATA: Final = ROOT / "custom_components/opendisplay_studio/layout_schema.json"
TYPES: Final = ROOT / "frontend-src/src/layout-schema.ts"

COMMAND: Final = "python -m scripts.layout_schema"
VERSION_KEY: Final = "layoutSchemaVersion"
# A new major version rejects or reinterprets old layouts, so someone has to review it.
SUPPORTED_MAJOR_VERSION: Final = "1"
# Prettier's line length, which decides where a union of types is broken.
TYPESCRIPT_WIDTH: Final = 80

# The limits that `layout_rules.py` checks for each type of value.
VALUE_LIMITS: Final[dict[str, tuple[frozenset[str], ...]]] = {
    "number": (frozenset({"minimum", "maximum"}),),
    "integer": (frozenset({"minimum", "maximum"}),),
    "string": (frozenset({"enum"}), frozenset({"pattern"})),
    "array": (frozenset({"items", "minItems", "maxItems"}),),
    "boolean": (frozenset(),),
}
VALUE_KEYWORDS: Final = frozenset({"x-kind", "x-unit", "description", "type"})
DIALECT: Final = "https://json-schema.org/draft/2020-12/schema"
# Texts about the schema itself. Everything else in it has to be understood.
ROOT_TEXTS: Final = frozenset({"$id", "$comment", "title", "description"})
ROLES: Final = frozenset({"container", "child"})


class LayoutSchemaError(Exception):
    """The layout schema is missing or has something this script does not know."""


def installed_schema() -> dict[str, Any]:
    """Return the JSON Schema shipped in the installed layout library."""
    try:
        # Imported by name because the released library does not have this module yet.
        library = importlib.import_module("odl_layout.schema")
    except ModuleNotFoundError as err:
        message = "The installed odl-layout has no layout schema"
        raise LayoutSchemaError(message) from err
    schema: dict[str, Any] = library.json_schema()
    return schema


def _unsupported(reason: str) -> NoReturn:
    message = f"Unsupported layout schema: {reason}"
    raise LayoutSchemaError(message)


def _reference(name: str) -> dict[str, str]:
    return {"$ref": f"#/$defs/{name}"}


def _referenced(schema: dict[str, Any]) -> str:
    return str(schema["$ref"]).rpartition("/")[2]


def _value(name: str, schema: dict[str, Any]) -> dict[str, Any]:
    """Return the metadata of one kind of value, such as `pixels`."""
    limits = schema.keys() - VALUE_KEYWORDS
    if limits not in VALUE_LIMITS.get(schema["type"], ()):
        found = ", ".join(sorted(limits)) or "no limits"
        _unsupported(f"{name} is of type {schema['type']} with {found}")
    value = {"description": schema["description"]}
    value |= {key: entry for key, entry in schema.items() if not key.startswith("x-")}
    if "items" in value:
        value["items"] = _referenced(value["items"])
    if "x-unit" in schema:
        value["unit"] = schema["x-unit"]
    return value


def _accepted(schema: dict[str, Any]) -> list[str]:
    """Return the names of the kinds of value that a property accepts."""
    return [_referenced(entry) for entry in schema.get("anyOf", [schema])]


def _property(schema: dict[str, Any]) -> dict[str, Any]:
    """Return the metadata of one property, without what depends on the mode."""
    result = {
        "description": schema["description"],
        "roles": schema["x-roles"],
        "modes": schema["x-modes"],
    }
    if "enum" in schema:
        result["enum"] = schema["enum"]
    else:
        result["values"] = _accepted(schema)
    if "default" in schema:
        result["default"] = schema["default"]
    if "x-fallback" in schema:
        result["fallback"] = schema["x-fallback"]
    return result


def _read_container(
    mode: str, node: dict[str, Any], properties: dict[str, dict[str, Any]]
) -> None:
    """Add what a container of one mode requires, and the values only it accepts."""
    for name in node.get("required", []):
        properties[name]["required"] = True
    for name, schema in node["properties"].items():
        if name != "display" and schema != _reference(name):
            by_mode = properties[name].setdefault("valuesByMode", {})
            by_mode[mode] = _accepted(schema)


def _check_names(metadata: dict[str, Any]) -> None:
    """Refuse roles, modes and values that the metadata names but does not define."""
    values, properties = metadata["values"], metadata["properties"]
    for name, value in values.items():
        # Neither the validation nor the types handle lists of lists or of words.
        if "items" in value:
            entry = values.get(value["items"], {"type": "array"})
            if entry["type"] == "array" or "enum" in entry:
                _unsupported(f"{name} is a list of {value['items']}")
    for name, definition in properties.items():
        accepted = {*definition.get("values", [])}
        accepted |= {*chain.from_iterable(definition.get("valuesByMode", {}).values())}
        known = (
            set(definition["roles"]) <= ROLES
            and set(definition["modes"]) <= set(metadata["modes"])
            and accepted <= values.keys()
            and definition.get("fallback", name) in properties
        )
        if not known:
            _unsupported(f"{name} has an unknown role, mode, value or fallback")


def _schema_of_value(value: dict[str, Any]) -> dict[str, Any]:
    schema = {"x-kind": "value", **value}
    if "items" in schema:
        schema["items"] = _reference(schema["items"])
    if "unit" in schema:
        schema["x-unit"] = schema.pop("unit")
    return schema


def _schema_of_property(
    definition: dict[str, Any], mode: str | None = None
) -> dict[str, Any]:
    """Return the schema of a property, or of what one mode makes of it."""
    schema = {
        "x-kind": "property",
        "x-roles": definition["roles"],
        "x-modes": definition["modes"],
        "description": definition["description"],
    }
    if "enum" in definition:
        schema |= {"type": "string", "enum": definition["enum"]}
    else:
        by_mode = definition.get("valuesByMode", {})
        names = by_mode.get(mode, definition["values"])
        references = [_reference(name) for name in names]
        schema |= references[0] if len(references) == 1 else {"anyOf": references}
    if "default" in definition:
        schema["default"] = definition["default"]
    if "fallback" in definition:
        schema["x-fallback"] = definition["fallback"]
    return schema


def _schema_of_node(
    properties: dict[str, Any], mode: str | None, parent: str | None
) -> dict[str, Any]:
    """Return the schema of a container, of a child, or of an item that is both."""
    entries: dict[str, Any] = {}
    for name, definition in properties.items():
        as_container = (
            "container" in definition["roles"] and mode in definition["modes"]
        )
        as_child = "child" in definition["roles"] and parent in definition["modes"]
        if name == "display" and as_container:
            entries[name] = {**_schema_of_property(definition), "enum": [mode]}
        elif as_container and mode in definition.get("valuesByMode", {}):
            entries[name] = _schema_of_property(definition, mode)
        elif as_container or as_child:
            entries[name] = _reference(name)
    schema: dict[str, Any] = {
        "x-kind": "node",
        "type": "object",
        "properties": entries,
        "additionalProperties": False,
    }
    if mode:
        schema["x-display"] = mode
    if parent:
        schema["x-parent"] = parent
    if required := [name for name in entries if properties[name].get("required")]:
        schema["required"] = required
    return schema


def _schema_of(metadata: dict[str, Any]) -> dict[str, Any]:
    """Return the layout schema that says exactly what the metadata says."""
    modes, properties = metadata["modes"], metadata["properties"]
    definitions = {
        name: _schema_of_value(value) for name, value in metadata["values"].items()
    }
    definitions |= {
        name: _schema_of_property(definition) for name, definition in properties.items()
    }
    for mode in modes:
        definitions[f"{mode}_container"] = _schema_of_node(properties, mode, None)
        definitions[f"{mode}_child"] = _schema_of_node(properties, None, mode)
        for parent in modes:
            node = _schema_of_node(properties, mode, parent)
            definitions[f"{mode}_container_in_{parent}"] = node
    return {
        "$schema": DIALECT,
        "x-version": metadata[VERSION_KEY],
        "anyOf": [_reference(f"{mode}_container") for mode in modes],
        "$defs": definitions,
    }


def _differences(found: dict[str, Any], understood: dict[str, Any]) -> list[str]:
    """Return the keys that differ; as JSON text, where 1 is not the same as true."""
    missing = object()
    return sorted(
        key
        for key in found.keys() | understood.keys()
        if (one := found.get(key, missing)) is missing
        or (other := understood.get(key, missing)) is missing
        or json.dumps(one, sort_keys=True) != json.dumps(other, sort_keys=True)
    )


def _check_understood(schema: dict[str, Any], metadata: dict[str, Any]) -> None:
    """
    Refuse a schema that says anything the metadata does not.

    The schema is written again from the metadata and compared. So whatever this script
    does not read shows up as a difference, without a list of what that could be.
    """
    found = {key: entry for key, entry in schema.items() if key not in ROOT_TEXTS}
    # Nothing uses the description of a node.
    found["$defs"] = {
        name: {key: entry for key, entry in definition.items() if key != "description"}
        if definition["x-kind"] == "node"
        else definition
        for name, definition in schema["$defs"].items()
    }
    understood = _schema_of(metadata)
    definitions = _differences(found["$defs"], understood["$defs"])
    if changed := definitions or _differences(found, understood):
        _unsupported(f"{', '.join(changed)} has something this script does not read")


def _read_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """Return the metadata of a schema that has the expected structure."""
    version = str(schema["x-version"])
    if version.partition(".")[0] != SUPPORTED_MAJOR_VERSION:
        _unsupported(f"version {version}, not {SUPPORTED_MAJOR_VERSION}.x")
    definitions = schema["$defs"]
    values = {
        name: _value(name, entry)
        for name, entry in definitions.items()
        if entry["x-kind"] == "value"
    }
    properties = {
        name: _property(entry)
        for name, entry in definitions.items()
        if entry["x-kind"] == "property"
    }
    modes = properties["display"]["enum"]
    for mode in modes:
        _read_container(mode, definitions[f"{mode}_container"], properties)
    metadata = {
        VERSION_KEY: version,
        "modes": modes,
        "values": values,
        "properties": properties,
    }
    _check_names(metadata)
    _check_understood(schema, metadata)
    return metadata


def metadata_of(schema: dict[str, Any]) -> dict[str, Any]:
    """Return what Studio needs of a layout schema; raise if any of it is unknown."""
    try:
        return _read_schema(schema)
    except (AttributeError, IndexError, KeyError, TypeError, ValueError) as err:
        message = f"Unsupported layout schema: unexpected structure ({err!r})"
        raise LayoutSchemaError(message) from err


def render_metadata(metadata: dict[str, Any]) -> str:
    """Return the JSON file the Python validation reads."""
    # The descriptions of the properties are for people, who read them in the types.
    properties = {
        name: {key: entry for key, entry in definition.items() if key != "description"}
        for name, definition in metadata["properties"].items()
    }
    content = {
        "$comment": f"Generated by `{COMMAND}`. Do not edit.",
        **metadata,
        "properties": properties,
    }
    return json.dumps(content, indent=2) + "\n"


def _value_type(name: str, values: dict[str, Any]) -> str:
    """Return the TypeScript type of one kind of value."""
    value = values[name]
    if value["type"] == "array":
        item = _value_type(value["items"], values)
        if value["minItems"] == value["maxItems"]:
            return f"[{', '.join([item] * value['minItems'])}]"
        return f"{item}[]"
    if value["type"] == "string":
        if "enum" in value:
            return " | ".join(json.dumps(word) for word in value["enum"])
        return f"`${{number}}{value['unit']}`" if "unit" in value else "string"
    return "boolean" if value["type"] == "boolean" else "number"


def _accepted_types(
    definition: dict[str, Any], metadata: dict[str, Any], mode: str | None = None
) -> list[str]:
    """Return the TypeScript types a property accepts, in one mode if it is given."""
    if "enum" in definition:
        return [json.dumps(word) for word in definition["enum"]]
    names = definition.get("valuesByMode", {}).get(mode, definition["values"])
    types = [_value_type(name, metadata["values"]) for name in names]
    return list(dict.fromkeys(types))


def _declaration(start: str, types: list[str], indent: str = "") -> str:
    """Declare a union of types with the line breaks Prettier gives it."""
    union = " | ".join(types)
    line = f"{indent}{start} {union};"
    if len(line) <= TYPESCRIPT_WIDTH:
        return line
    if len(f"{indent}  {union};") <= TYPESCRIPT_WIDTH:
        return f"{indent}{start}\n{indent}  {union};"
    broken = "".join(f"\n{indent}  | {entry}" for entry in types)
    return f"{indent}{start}{broken};"


def _documentation(definition: dict[str, Any], values: dict[str, Any]) -> str:
    """Return the comment above a property."""
    text = definition["description"]
    if "values" in definition:
        kinds = [values[name]["description"] for name in definition["values"]]
        text += f" Accepts {'; or '.join(kinds)}."
    width = TYPESCRIPT_WIDTH - len("   * ")
    lines = textwrap.wrap(text, width, break_on_hyphens=False)
    if "default" in definition:
        lines.append(f"@default {json.dumps(definition['default'])}")
    return "\n".join(["  /**", *(f"   * {line}" for line in lines), "   */"])


def _node_type(
    title: str, comment: str, role: str, mode: str, metadata: dict[str, Any]
) -> str:
    """Declare the rules one role has in one mode."""
    lines = [f"/** {comment} */", f"export interface {title} {{"]
    for name, definition in metadata["properties"].items():
        if role not in definition["roles"] or mode not in definition["modes"]:
            continue
        types = [f'LayoutRuleValues["{name}"]']
        if name == "display":
            types = [json.dumps(mode)]
        elif mode in definition.get("valuesByMode", {}):
            types = _accepted_types(definition, metadata, mode)
        optional = "" if definition.get("required") else "?"
        lines.append(_declaration(f"{name}{optional}:", types, "  "))
    return "\n".join([*lines, "}"])


def render_types(metadata: dict[str, Any]) -> str:
    """Return the TypeScript file with the types of the layout rules."""
    modes = metadata["modes"]
    properties = "\n".join(
        _documentation(definition, metadata["values"])
        + "\n"
        + _declaration(f"{name}:", _accepted_types(definition, metadata), "  ")
        for name, definition in metadata["properties"].items()
    )
    containers = {mode: f"{mode.capitalize()}ContainerRules" for mode in modes}
    children = {mode: f"{mode.capitalize()}ChildRules" for mode in modes}
    header = f"/** Generated by `{COMMAND}`. Do not edit. */"
    version = (
        "/** The version of the layout schema of odl-layout these types come from. */\n"
        f"export const LAYOUT_SCHEMA_VERSION = {json.dumps(metadata[VERSION_KEY])};"
    )
    values = (
        "/** Every layout property and the values it accepts. */\n"
        f"export interface LayoutRuleValues {{\n{properties}\n}}"
    )
    nodes = [
        _node_type(
            name, f"The rules of {where} with `display: {mode}`.", role, mode, metadata
        )
        for role, where, names in (
            ("container", "a container", containers),
            ("child", "an item inside a container", children),
        )
        for mode, name in names.items()
    ]
    unions = [
        _declaration("export type LayoutContainerRules =", list(containers.values())),
        _declaration("export type LayoutChildRules =", list(children.values())),
    ]
    return "\n\n".join([header, version, values, *nodes, *unions]) + "\n"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.exists() else ""


def _check(metadata: dict[str, Any], outputs: dict[Path, str]) -> None:
    """Raise unless the committed files are what the installed schema gives."""
    committed = json.loads(_read(METADATA) or "{}").get(VERSION_KEY)
    if committed != metadata[VERSION_KEY]:
        message = (
            f"The committed files have layout schema {committed}, "
            f"but the installed odl-layout has {metadata[VERSION_KEY]}"
        )
        raise LayoutSchemaError(message)
    for path, content in outputs.items():
        if _read(path) != content:
            message = f"{path.name} is stale. Run: {COMMAND}"
            raise LayoutSchemaError(message)


def main(argv: list[str] | None = None) -> int:
    """Write the generated files, or check them with `--check`."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="fail if the committed files are stale"
    )
    args = parser.parse_args(argv)
    try:
        metadata = metadata_of(installed_schema())
        outputs = {
            METADATA: render_metadata(metadata),
            TYPES: render_types(metadata),
        }
        if args.check:
            _check(metadata, outputs)
            return 0
    except LayoutSchemaError as err:
        sys.stderr.write(f"{err}\n")
        return 1
    for path, content in outputs.items():
        path.write_text(content, encoding="utf-8", newline="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
