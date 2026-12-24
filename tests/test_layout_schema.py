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


def reference(name: str) -> dict[str, str]:
    return {"$ref": f"#/$defs/{name}"}


def node(properties: list[str], required: list[str], **keywords: str) -> dict[str, Any]:
    return {
        "x-kind": "node",
        **keywords,
        "description": "A node.",
        "type": "object",
        "properties": {name: reference(name) for name in properties},
        "required": required,
        "additionalProperties": False,
    }


def small_schema() -> dict[str, Any]:
    """Return a schema with one mode, so that these tests run without the library."""
    return {
        "x-version": "1.0",
        "$defs": {
            "pixels": {
                "x-kind": "value",
                "x-unit": "px",
                "description": "pixels",
                "type": "number",
                "minimum": 0,
                "maximum": 100,
            },
            "display": {
                "x-kind": "property",
                "x-roles": ["container"],
                "x-modes": ["flex"],
                "description": "How the box arranges its children.",
                "type": "string",
                "enum": ["flex"],
            },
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
                **reference("pixels"),
            },
            "flex_container": node(["display", "gap", "w"], ["display"]),
            "flex_child": node(["w"], []),
            "flex_container_in_flex": node(["display", "gap", "w"], ["display"]),
        },
    }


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


UNSUPPORTED: dict[str, Change] = {
    "a new major version": lambda schema: schema.update({"x-version": "2.0"}),
    "a new kind of definition": lambda schema: schema["$defs"]["gap"].update(
        {"x-kind": "preset"}
    ),
    "a new type of value": lambda schema: schema["$defs"]["pixels"].update(
        {"type": "object"}
    ),
    "a new limit": lambda schema: schema["$defs"]["pixels"].update({"multipleOf": 2}),
    "a new keyword of a property": lambda schema: schema["$defs"]["gap"].update(
        {"deprecated": True}
    ),
    "a new role": lambda schema: schema["$defs"]["gap"]["x-roles"].append("page"),
    "a value without a definition": lambda schema: schema["$defs"]["gap"].update(
        reference("ems")
    ),
    "a new mode without nodes": lambda schema: schema["$defs"]["display"][
        "enum"
    ].append("flow"),
    "a property a node leaves out": lambda schema: schema["$defs"]["flex_child"][
        "properties"
    ].pop("w"),
    "a property only children require": lambda schema: schema["$defs"]["flex_child"][
        "required"
    ].append("w"),
    "a rule between properties": lambda schema: schema["$defs"][
        "flex_container"
    ].update({"dependentRequired": {"gap": ["w"]}}),
    "a node that allows anything": lambda schema: schema["$defs"]["flex_child"].update(
        {"additionalProperties": True}
    ),
    "a default that depends on the mode": lambda schema: schema["$defs"][
        "flex_container"
    ]["properties"].update({"gap": {**schema["$defs"]["gap"], "default": 4}}),
    "a value only a nested container accepts": lambda schema: schema["$defs"][
        "flex_container_in_flex"
    ]["properties"].update({"gap": deepcopy(schema["$defs"]["w"])}),
}


@pytest.mark.parametrize("arguments", [[], ["--check"]])
@pytest.mark.parametrize("change", UNSUPPORTED.values(), ids=UNSUPPORTED)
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


def test_a_library_without_a_schema_is_named(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def refuse(name: str) -> None:
        raise ModuleNotFoundError(name)

    monkeypatch.setattr(layout_schema.importlib, "import_module", refuse)

    assert main(["--check"]) == 1
    assert "odl-layout has no layout schema" in capsys.readouterr().err
