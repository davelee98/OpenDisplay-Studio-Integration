"""The generated layout metadata and types follow the schema of the layout library."""

from __future__ import annotations

import json
from collections.abc import Callable
from copy import deepcopy
from pathlib import Path
from typing import Any

import pytest

from scripts import layout_schema
from scripts.layout_schema import LayoutSchemaError, installed_schema, main

type Change = Callable[[dict[str, Any]], object]


DISPLAY: dict[str, Any] = {
    "x-kind": "property",
    "x-roles": ["container"],
    "x-modes": ["flex"],
    "description": "How the box arranges its children.",
    "type": "string",
    "enum": ["flex"],
}


def reference(name: str) -> dict[str, str]:
    return {"$ref": f"#/$defs/{name}"}


def node(properties: list[str], **keywords: str) -> dict[str, Any]:
    display = {**DISPLAY, "enum": ["flex"]}
    schema: dict[str, Any] = {
        "x-kind": "node",
        **keywords,
        "description": "A node.",
        "type": "object",
        "properties": {
            name: display if name == "display" else reference(name)
            for name in properties
        },
        "additionalProperties": False,
    }
    if "display" in properties:
        schema["required"] = ["display"]
    return schema


def small_schema() -> dict[str, Any]:
    """Return a schema with one mode, so that these tests run without the library."""
    schema = {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "x-version": "1.0",
        "anyOf": [reference("flex_container")],
        "$defs": {
            "pixels": {
                "x-kind": "value",
                "x-unit": "px",
                "description": "pixels",
                "type": "number",
                "minimum": 0,
                "maximum": 100,
            },
            "pair": {
                "x-kind": "value",
                "description": "[vertical, horizontal] pixels",
                "type": "array",
                "items": reference("pixels"),
                "minItems": 2,
                "maxItems": 2,
            },
            "display": DISPLAY,
            "gap": {
                "x-kind": "property",
                "x-roles": ["container"],
                "x-modes": ["flex"],
                "description": "Space between children.",
                **reference("pixels"),
                "default": 0,
            },
            "w": {
                "x-kind": "property",
                "x-roles": ["container", "child"],
                "x-modes": ["flex"],
                "description": "Width.",
                "anyOf": [reference("pixels"), reference("pair")],
            },
            "flex_container": node(["display", "gap", "w"], **{"x-display": "flex"}),
            "flex_child": node(["w"], **{"x-parent": "flex"}),
            "flex_container_in_flex": node(
                ["display", "gap", "w"], **{"x-display": "flex", "x-parent": "flex"}
            ),
        },
    }
    # Each test changes its own copy.
    return deepcopy(schema)


@pytest.fixture
def schema(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> dict[str, Any]:
    """The schema that `main` finds installed; its files are written to `tmp_path`."""
    schema = small_schema()
    monkeypatch.setattr(layout_schema, "installed_schema", lambda: schema)
    monkeypatch.setattr(layout_schema, "METADATA", tmp_path / "layout_schema.json")
    monkeypatch.setattr(layout_schema, "TYPES", tmp_path / "layout-schema.ts")
    return schema


def test_the_committed_files_follow_the_installed_library(
    capsys: pytest.CaptureFixture[str],
) -> None:
    try:
        installed_schema()
    except LayoutSchemaError as err:
        pytest.skip(str(err))

    assert main(["--check"]) == 0, capsys.readouterr().err


def test_the_committed_files_have_the_same_schema_version() -> None:
    metadata = json.loads(layout_schema.METADATA.read_text(encoding="utf-8"))
    types = layout_schema.TYPES.read_text(encoding="utf-8")

    version = metadata["layoutSchemaVersion"]
    assert f'export const LAYOUT_SCHEMA_VERSION = "{version}";' in types


def test_units_limits_defaults_and_required_properties_are_carried_over(
    schema: dict[str, Any],
) -> None:
    assert main([]) == 0
    metadata = json.loads(layout_schema.METADATA.read_text(encoding="utf-8"))
    types = layout_schema.TYPES.read_text(encoding="utf-8")

    pixels = metadata["values"]["pixels"]
    assert (pixels["unit"], pixels["minimum"], pixels["maximum"]) == ("px", 0, 100)
    assert metadata["properties"]["gap"]["default"] == 0
    assert metadata["properties"]["display"]["required"] is True
    assert '  display: "flex";\n  gap?: LayoutRuleValues["gap"];\n' in types
    assert "   * @default 0\n   */\n  gap: number;\n" in types


def test_check_passes_on_current_and_fails_on_stale_files(
    schema: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    assert main([]) == 0
    assert main(["--check"]) == 0

    for path in (layout_schema.METADATA, layout_schema.TYPES):
        current = path.read_text(encoding="utf-8")
        path.write_text(f"{current}\n", encoding="utf-8")
        assert main(["--check"]) == 1
        assert f"{path.name} is stale" in capsys.readouterr().err
        path.write_text(current, encoding="utf-8")


def test_check_names_both_versions_when_they_differ(
    schema: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    main([])
    schema["x-version"] = "1.1"

    assert main(["--check"]) == 1
    error = capsys.readouterr().err
    assert "layout schema 1.0" in error
    assert "has 1.1" in error


# What changes: the definition, or None for the root, and its new keys.
UNSUPPORTED: dict[str, tuple[str | None, dict[str, Any]]] = {
    "a new major version": (None, {"x-version": "2.0"}),
    "a version that is a number": (None, {"x-version": 1.0}),
    "another dialect": (None, {"$schema": "https://example.com/schema"}),
    "a rule for the whole schema": (None, {"allOf": [{"required": ["gap"]}]}),
    "an excluded case for the whole schema": (None, {"not": {"required": ["gap"]}}),
    "a mode missing at the root": (None, {"anyOf": []}),
    "a keyword beside a reference at the root": (
        None,
        {"anyOf": [{**reference("flex_container"), "minProperties": 2}]},
    ),
    "a new kind of definition": ("gap", {"x-kind": "preset"}),
    "a new type of value": ("pixels", {"type": "object"}),
    "a new limit": ("pixels", {"multipleOf": 2}),
    "a new annotation of a value": ("pixels", {"x-step": 2}),
    "a keyword beside the reference of a list": (
        "pair",
        {"items": {**reference("pixels"), "maximum": 9}},
    ),
    "a list with an inline value": ("pair", {"items": {"type": "number"}}),
    "a list of an undefined value": ("pair", {"items": reference("ems")}),
    "a list of lists": ("pair", {"items": reference("pair")}),
    "a new keyword of a property": ("gap", {"deprecated": True}),
    "a limit beside a reference": ("gap", {"maximum": 9}),
    "a limit beside a reference in a choice": (
        "w",
        {"anyOf": [{**reference("pixels"), "maximum": 9}, reference("pair")]},
    ),
    "words of another type": ("display", {"type": "integer"}),
    "a reference beside words": ("display", reference("pixels")),
    "a new role": ("gap", {"x-roles": ["container", "page"]}),
    "a value without a definition": ("gap", reference("ems")),
    "a fallback without a definition": ("gap", {"x-fallback": "space"}),
    "a new mode without nodes": ("display", {"enum": ["flex", "flow"]}),
    "a property of an unknown mode": ("gap", {"x-modes": ["flex", "flow"]}),
    "a property a node leaves out": ("flex_child", {"properties": {}}),
    "a property only children require": ("flex_child", {"required": ["w"]}),
    "a rule between properties": (
        "flex_container",
        {"dependentRequired": {"gap": ["w"]}},
    ),
    "a node that allows anything": ("flex_child", {"additionalProperties": True}),
}
CHANGES: dict[str, Change] = {
    name: lambda schema, target=target, keys=keys: (
        schema["$defs"][target] if target else schema
    ).update(keys)
    for name, (target, keys) in UNSUPPORTED.items()
}
# The entry of a property in one node, which may only differ in the values it accepts.
CHANGES |= {
    "a default that depends on the mode": lambda schema: schema["$defs"][
        "flex_container"
    ]["properties"].update({"gap": {**schema["$defs"]["gap"], "default": 4}}),
    "a value only a nested container accepts": lambda schema: schema["$defs"][
        "flex_container_in_flex"
    ]["properties"].update({"gap": {**schema["$defs"]["gap"], **reference("pair")}}),
}
# A definition without a keyword that every one of its kind has.
CHANGES |= {
    f"{target or 'the root'} without {key}": lambda schema, target=target, key=key: (
        schema["$defs"][target] if target else schema
    ).pop(key)
    for target, key in (
        (None, "x-version"),
        (None, "$defs"),
        (None, "anyOf"),
        ("pixels", "type"),
        ("pixels", "description"),
        ("pixels", "maximum"),
        ("gap", "x-kind"),
        ("gap", "description"),
        ("gap", "$ref"),
        ("display", "type"),
        ("display", "enum"),
        ("flex_child", "properties"),
        ("flex_child", "type"),
    )
}


@pytest.mark.parametrize("arguments", [[], ["--check"]])
@pytest.mark.parametrize("change", CHANGES.values(), ids=CHANGES)
def test_an_unsupported_schema_is_refused_and_changes_nothing(
    schema: dict[str, Any],
    capsys: pytest.CaptureFixture[str],
    change: Change,
    arguments: list[str],
) -> None:
    main([])
    before = layout_schema.METADATA.read_text(encoding="utf-8")
    change(schema)

    assert main(arguments) == 1
    assert "Unsupported layout schema" in capsys.readouterr().err
    assert layout_schema.METADATA.read_text(encoding="utf-8") == before


def test_values_that_depend_on_the_mode_are_carried_over(
    schema: dict[str, Any],
) -> None:
    gap = {**schema["$defs"]["gap"], **reference("pair")}
    for name in ("flex_container", "flex_container_in_flex"):
        schema["$defs"][name]["properties"]["gap"] = gap

    assert main([]) == 0
    metadata = json.loads(layout_schema.METADATA.read_text(encoding="utf-8"))
    types = layout_schema.TYPES.read_text(encoding="utf-8")

    assert metadata["properties"]["gap"]["valuesByMode"] == {"flex": ["pair"]}
    assert "  gap?: [number, number];\n" in types


def test_a_library_without_a_schema_is_named(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def refuse(name: str) -> None:
        raise ModuleNotFoundError(name)

    monkeypatch.setattr(layout_schema.importlib, "import_module", refuse)

    assert main(["--check"]) == 1
    assert "odl-layout has no layout schema" in capsys.readouterr().err
