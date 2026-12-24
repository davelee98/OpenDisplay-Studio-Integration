"""The Hello world folder works as a standalone VS Code workspace."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
import voluptuous as vol
import yaml

from custom_components.opendisplay_studio.widgets import BUILTIN_WIDGET_DIRECTORY
from custom_components.opendisplay_studio.widgets.manifest import SIZE_SCHEMA
from scripts.widget_devkit.debug import debug
from scripts.widget_devkit.scenario import context_for, load_registry, load_states
from scripts.widget_schema import generate
from tests.test_example_widget import EXAMPLE


def workspace_file(name: str):
    return json.loads((EXAMPLE / ".vscode" / name).read_text(encoding="utf-8"))


def workspace_path(value: str) -> Path:
    return Path(value.replace("${workspaceFolder}", str(EXAMPLE))).resolve()


def test_preview_task_uses_the_selected_interpreter_and_example_root():
    (task,) = workspace_file("tasks.json")["tasks"]
    assert task["command"] == "${command:python.interpreterPath}"
    assert workspace_path(task["options"]["cwd"]) == EXAMPLE.parents[2]
    assert task["args"][:-1] == ["-m", "scripts.widget_devkit", "serve", "--root"]
    assert workspace_path(task["args"][-1]) == EXAMPLE.parent


async def test_debug_launch_draws_only_the_selected_greeting(capsys):
    (launch,) = workspace_file("launch.json")["configurations"]
    assert workspace_path(launch["cwd"]) == EXAMPLE.parents[2]
    assert launch["module"] == "scripts.widget_devkit.debug"

    root, widget_id, state_id = launch["args"]
    await debug(workspace_path(root), widget_id, state_id)
    elements = yaml.safe_load(capsys.readouterr().out)
    assert [item["value"] for item in elements if item["type"] == "text"] == [
        "Hello, world!"
    ]


def test_both_yaml_files_have_local_schemas():
    schemas = workspace_file("settings.json")["yaml.schemas"]
    assert set(schemas.values()) == {"widget.yml", "states.yml"}
    for path, name in schemas.items():
        schema = json.loads((EXAMPLE / path).read_text(encoding="utf-8"))
        assert schema["type"] == "object"
        assert name == Path(path).name.replace(".schema.json", ".yml")


def test_manifest_schema_is_current():
    assert (EXAMPLE / "widget.schema.json").read_text(encoding="utf-8") == generate()


def test_editor_size_limits_match_the_manifest():
    layout = json.loads(generate())["properties"]["layout"]["properties"]
    for size in layout.values():
        for dimension, rule in size["properties"].items():
            assert rule["type"] == "integer"
            for value in (rule["minimum"], rule["maximum"]):
                SIZE_SCHEMA({"width": 1, "height": 1, dimension: value})
            for value in (rule["minimum"] - 1, rule["maximum"] + 1):
                with pytest.raises(vol.Invalid):
                    SIZE_SCHEMA({"width": 1, "height": 1, dimension: value})


@pytest.fixture
def states_schema():
    return json.loads((EXAMPLE / "states.schema.json").read_text(encoding="utf-8"))


def test_state_schema_rejects_an_empty_mapping(states_schema):
    assert states_schema["minProperties"] == 1


def test_state_schema_requires_the_inputs_the_devkit_reads(states_schema):
    state_schema = states_schema["additionalProperties"]
    registry = load_registry(EXAMPLE.parent)
    state = load_states(EXAMPLE)["default"]
    assert state.keys() <= state_schema["properties"].keys()
    for field in state:
        remaining = state.copy()
        del remaining[field]
        if field in state_schema["required"]:
            with pytest.raises(KeyError, match=field):
                context_for(registry, "hello-world", remaining, (240, 100))
        else:
            context_for(registry, "hello-world", remaining, (240, 100))


def test_preview_schema_accepts_the_history_chart_old_data_state(states_schema):
    state = load_states(BUILTIN_WIDGET_DIRECTORY / "history_chart")["old-data"]
    scenario = states_schema["additionalProperties"]
    assert state.keys() <= scenario["properties"].keys()
    assert "old_data" not in scenario["required"]
    readings = scenario["properties"]["old_data"]["additionalProperties"]
    assert readings["type"] == "array"
    assert set(readings["items"]["type"]) == {"string", "null"}
    assert readings["items"]["format"] == "date-time"
