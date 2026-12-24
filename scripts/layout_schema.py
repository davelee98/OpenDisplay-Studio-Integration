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
PROPERTY_KEYWORDS: Final = frozenset(
    {
        "x-kind",
        "x-roles",
        "x-modes",
        "x-fallback",
        "description",
        "default",
        "type",
        "enum",
        "$ref",
        "anyOf",
    }
)
NODE_KEYWORDS: Final = frozenset(
    {
        "x-kind",
        "x-display",
        "x-parent",
        "description",
        "type",
        "properties",
        "required",
        "additionalProperties",
    }
)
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
    value = {key: entry for key, entry in schema.items() if not key.startswith("x-")}
    if "items" in value:
        value["items"] = _referenced(value["items"])
    if "x-unit" in schema:
        value["unit"] = schema["x-unit"]
    return value


def _accepted(name: str, schema: dict[str, Any], values: dict[str, Any]) -> list[str]:
    """Return the names of the kinds of value that a property accepts."""
    entries = schema.get("anyOf", [schema])
    accepted = [_referenced(entry) for entry in entries if "$ref" in entry]
    if len(accepted) != len(entries) or not values.keys() >= set(accepted):
        _unsupported(f"{name} accepts values other than the defined ones")
    return accepted


def _property(
    name: str, schema: dict[str, Any], values: dict[str, Any]
) -> dict[str, Any]:
    """Return the metadata of one property, without what depends on the mode."""
    if unknown := schema.keys() - PROPERTY_KEYWORDS:
        _unsupported(f"{name} has the keywords {sorted(unknown)}")
    if unknown := set(schema["x-roles"]) - ROLES:
        _unsupported(f"{name} has the roles {sorted(unknown)}")
    result = {
        "description": schema["description"],
        "roles": schema["x-roles"],
        "modes": schema["x-modes"],
    }
    if "enum" in schema:
        result["enum"] = schema["enum"]
    else:
        result["values"] = _accepted(name, schema, values)
    if "default" in schema:
        result["default"] = schema["default"]
    if "x-fallback" in schema:
        result["fallback"] = schema["x-fallback"]
    return result


def _check_variant(name: str, variant: dict[str, Any], schema: dict[str, Any]) -> None:
    """Refuse a mode that changes more of a property than the values it accepts."""
    choices = {"$ref", "anyOf"}
    changed = {
        key
        for key in (variant.keys() | schema.keys()) - choices
        if variant.get(key) != schema.get(key)
    }
    if changed:
        _unsupported(f"{name} differs by mode in {sorted(changed)}")


def _read_container(
    mode: str,
    node: dict[str, Any],
    schemas: dict[str, Any],
    metadata: dict[str, Any],
) -> None:
    """Add what a container of one mode requires, and the values only it accepts."""
    properties = metadata["properties"]
    if unknown := {*node["properties"], *node.get("required", [])} - schemas.keys():
        _unsupported(f"{mode} has undefined properties {sorted(unknown)}")
    for name in node.get("required", []):
        properties[name]["required"] = True
    for name, variant in node["properties"].items():
        if name == "display" or variant == _reference(name):
            continue
        _check_variant(name, variant, schemas[name])
        accepted = _accepted(name, variant, metadata["values"])
        properties[name].setdefault("valuesByMode", {})[mode] = accepted


def _expected_node(
    properties: dict[str, Any], mode: str | None, parent: str | None
) -> tuple[set[str], set[str]]:
    """Return the properties and the required ones that the metadata gives a node."""
    allowed = {
        name
        for name, definition in properties.items()
        if ("container" in definition["roles"] and mode in definition["modes"])
        or ("child" in definition["roles"] and parent in definition["modes"])
    }
    return allowed, {name for name in allowed if properties[name].get("required")}


def _check_nodes(nodes: dict[str, Any], metadata: dict[str, Any]) -> None:
    """Refuse a schema whose nodes follow other rules than the roles and modes."""
    modes = metadata["modes"]
    expected = {f"{mode}_container": (mode, None) for mode in modes}
    expected |= {f"{parent}_child": (None, parent) for parent in modes}
    expected |= {
        f"{mode}_container_in_{parent}": (mode, parent)
        for mode in modes
        for parent in modes
    }
    if nodes.keys() != expected.keys():
        _unsupported(f"nodes {sorted(nodes.keys() ^ expected.keys())}")
    for name, (mode, parent) in expected.items():
        node = nodes[name]
        found = (set(node["properties"]), set(node.get("required", [])))
        # A container inside another takes its own rules and those of any child.
        variants = nodes[f"{mode}_container"]["properties"] if mode else {}
        same = all(
            entry == variants.get(key, _reference(key))
            for key, entry in node["properties"].items()
        )
        if (
            not same
            or node.get("additionalProperties") is not False
            or not node.keys() <= NODE_KEYWORDS
            or found != _expected_node(metadata["properties"], mode, parent)
        ):
            _unsupported(f"{name} does not follow the roles and modes")


def metadata_of(schema: dict[str, Any]) -> dict[str, Any]:
    """Return what Studio needs of a layout schema; raise if any of it is unknown."""
    version = str(schema["x-version"])
    if version.partition(".")[0] != SUPPORTED_MAJOR_VERSION:
        _unsupported(f"version {version}, not {SUPPORTED_MAJOR_VERSION}.x")
    by_kind: dict[str, dict[str, Any]] = {"value": {}, "property": {}, "node": {}}
    for name, definition in schema["$defs"].items():
        kind = definition.get("x-kind")
        if kind not in by_kind:
            _unsupported(f"{name} is of the kind {kind}")
        by_kind[kind][name] = definition
    values = {name: _value(name, entry) for name, entry in by_kind["value"].items()}
    properties = {
        name: _property(name, entry, values)
        for name, entry in by_kind["property"].items()
    }
    metadata = {
        VERSION_KEY: version,
        "modes": properties["display"]["enum"],
        "values": values,
        "properties": properties,
    }
    for mode in metadata["modes"]:
        node = by_kind["node"].get(f"{mode}_container", {"properties": {}})
        _read_container(mode, node, by_kind["property"], metadata)
    _check_nodes(by_kind["node"], metadata)
    return metadata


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
