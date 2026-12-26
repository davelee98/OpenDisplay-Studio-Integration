"""A field of a pick can hold an entity of its own, with data like the pick itself."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.dashboard_import import Choices
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)
from scripts.widget_devkit.check import check_widget, load_packages

from .test_entity_choices import as_new, with_slots
from .test_items import dashboard
from .test_widgets import package, texts, widget_item

if TYPE_CHECKING:
    from pathlib import Path

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio.compiler import CompiledDashboard

READ_ROOM = "read_room"
START = datetime(2026, 5, 4, 10, 0, tzinfo=UTC)

MANIFEST = """
api: 1
id: rooms
name: Rooms
version: 1.0.0
description: Shows rooms.
icon: mdi:home
provider: provider.py
layout:
  defaultSize: { width: 200, height: 100 }
  minSize: { width: 100, height: 50 }
sources:
  - key: rooms
    label: Rooms
    required: true
    selector: { entity: { multiple: true } }
    data: "rooms:room"
    perSource:
      - key: label
        label: Label
        selector: { text: {} }
      - key: power
        label: Power
        selector: { entity: { filter: { domain: sensor } } }
        data: "rooms:room"
      - key: door
        label: Door
        selector: { entity: {} }
"""

PROVIDER = """
from opendisplay_studio.data_providers import DataProvider


class Room(DataProvider):
    name = "room"

    async def async_fetch(self, hass, source_id, params, language):
        return await hass.data["read_room"](source_id)

    def next_change(self, source_id, value):
        return value.get("until")


PROVIDER = Room()
"""

# Writes `<state>/<state of the power>` for each room, and whether something is old.
RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    drawn = []
    for room, fields in zip(context.data["rooms"], context.field_data["rooms"]):
        power = fields.get("power")
        drawn.append(f"{room.get('state')}/{power.get('state') if power else '-'}")
        assert "door" not in fields
    old = context.old_data_from("rooms")
    return [
        text(" ".join(drawn), x=context.box.x, y=context.box.y),
        text(f"{old:%H:%M}" if old else "fresh", x=context.box.x, y=context.box.y),
    ]


RENDERER = render
"""

STATES = """
two:
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources: { rooms: [{ id: sensor.a, power: sensor.b }, { id: sensor.c }] }
  data: { rooms: [{ state: "1" }, { state: "3" }] }
  field_data: { rooms: [{ power: { state: "2" } }, {}] }
"""


class Rooms:
    """What the provider of the test package reads, and how often."""

    def __init__(self) -> None:
        """Know no room yet."""
        self.states: dict[str, dict[str, Any]] = {}
        self.asked: list[str] = []

    async def read(self, source_id: str) -> dict[str, Any]:
        self.asked.append(source_id)
        if source_id not in self.states:
            message = f"{source_id} is offline"
            raise HomeAssistantError(message)
        return dict(self.states[source_id])


def write_package(root: Path, manifest: str = MANIFEST, states: str = STATES) -> Path:
    directory = package(root, "rooms", manifest, RENDERER)
    (directory / "provider.py").write_text(PROVIDER, encoding="utf-8")
    (directory / "states.yml").write_text(states, encoding="utf-8")
    return directory


@pytest.fixture
def registry(tmp_path: Path) -> WidgetRegistry:
    write_package(tmp_path)
    found = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert found.errors == []
    return found


@pytest.fixture
def rooms(hass: HomeAssistant) -> Rooms:
    found = Rooms()
    found.states = {f"sensor.{name}": {"state": name} for name in "abc"}
    hass.data[READ_ROOM] = found.read
    return found


async def compiled(
    hass: HomeAssistant,
    registry: WidgetRegistry,
    *picks: dict[str, Any],
    examples: bool = False,
) -> CompiledDashboard:
    item = widget_item("rooms", sources={"rooms": list(picks)})
    value = validate_dashboard(dashboard([item]), registry)
    return await async_compile_dashboard(hass, value, registry, examples=examples)


async def test_the_renderer_gets_the_data_of_the_fields(
    hass: HomeAssistant, registry: WidgetRegistry, rooms: Rooms
) -> None:
    result = await compiled(
        hass,
        registry,
        {"id": "sensor.a", "power": "sensor.b", "door": "sensor.gone"},
        {"id": "sensor.c"},
        {"id": "sensor.b", "power": ""},
    )

    assert texts(result) == ["a/b c/- b/-", "fresh"]
    assert result.warnings == []
    del rooms


async def test_the_attribute_of_a_pick_is_not_for_its_fields(
    hass: HomeAssistant, tmp_path: Path
) -> None:
    manifest = MANIFEST.replace('"rooms:room"', "entity_state").replace(
        "      - key: label\n        label: Label\n        selector: { text: {} }\n",
        "      - key: shown\n        label: S\n        selector: { attribute: {} }\n",
    )
    manifest += 'data: { entity_state: { attribute: "@pick.shown" } }\n'
    write_package(tmp_path, manifest)
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    hass.states.async_set("sensor.a", "1", {"level": "7"})
    hass.states.async_set("sensor.b", "2", {"level": "8"})

    pick = {"id": "sensor.a", "shown": "level", "power": "sensor.b"}
    result = await compiled(hass, registry, pick)

    assert texts(result) == ["7/2", "fresh"]


async def test_an_entity_in_several_places_is_read_once(
    hass: HomeAssistant, registry: WidgetRegistry, rooms: Rooms
) -> None:
    await compiled(
        hass,
        registry,
        {"id": "sensor.a", "power": "sensor.b"},
        {"id": "sensor.b", "power": "sensor.b"},
    )

    assert sorted(rooms.asked) == ["sensor.a", "sensor.b"]


async def test_a_change_of_the_entity_refreshes_the_picture(
    hass: HomeAssistant, registry: WidgetRegistry, rooms: Rooms
) -> None:
    result = await compiled(hass, registry, {"id": "sensor.a", "power": "sensor.b"})

    assert result.dependencies.entities == {"sensor.a", "sensor.b"}
    del rooms


async def test_a_field_that_cannot_be_read_is_a_warning(
    hass: HomeAssistant, registry: WidgetRegistry, rooms: Rooms
) -> None:
    result = await compiled(hass, registry, {"id": "sensor.a", "power": "sensor.x"})

    assert texts(result)[0] == "a/None"
    [warning] = result.warnings
    assert warning.as_dict()["source"] == "sensor.x"
    del rooms


async def test_old_data_of_a_field_marks_its_pick(
    hass: HomeAssistant,
    registry: WidgetRegistry,
    rooms: Rooms,
    freezer: FrozenDateTimeFactory,
) -> None:
    freezer.move_to(START)
    picks = {"id": "sensor.a", "power": "sensor.b"}
    await compiled(hass, registry, picks)
    del rooms.states["sensor.b"]
    freezer.tick(60)

    result = await compiled(hass, registry, picks)

    assert texts(result) == ["a/b", f"{dt_util.as_local(START):%H:%M}"]


async def test_the_picture_goes_out_of_date_with_a_field(
    hass: HomeAssistant, registry: WidgetRegistry, rooms: Rooms
) -> None:
    until = dt_util.utcnow().replace(microsecond=0) + timedelta(hours=1)
    rooms.states["sensor.b"]["until"] = until

    result = await compiled(hass, registry, {"id": "sensor.a", "power": "sensor.b"})

    assert result.next_change_at == until


async def test_an_import_asks_for_the_entity_of_a_field_once(
    hass: HomeAssistant, registry: WidgetRegistry
) -> None:
    hass.states.async_set("sensor.mine", "1")
    picks = [
        {"id": "sensor.a", "power": "sensor.theirs"},
        {"id": "sensor.theirs", "power": "sensor.theirs"},
    ]
    file = with_slots([widget_item("rooms", sources={"rooms": picks})])
    choices = Choices(entities={"sensor.theirs": "sensor.mine"})

    asked = as_new(file, hass, Choices(), registry)["entities"]["entities"]
    [item] = as_new(file, hass, choices, registry)["items"]

    assert [entity["id"] for entity in asked] == ["sensor.a", "sensor.theirs"]
    assert item["widget"]["sources"]["rooms"] == [
        {"id": "sensor.a", "power": "sensor.mine"},
        {"id": "sensor.mine", "power": "sensor.mine"},
    ]


async def test_the_example_has_the_data_of_the_fields(
    hass: HomeAssistant, registry: WidgetRegistry
) -> None:
    result = await compiled(hass, registry, examples=True)

    assert texts(result)[0] == "1/2 3/-"
    assert result.dependencies.entities == set()


@pytest.mark.parametrize(
    "field_data",
    [
        "",
        "  field_data: { rooms: [{ power: { state: '2' } }] }",
        "  field_data: { rooms: [{}, {}] }",
    ],
)
async def test_an_example_without_the_data_of_a_field_is_not_used(
    hass: HomeAssistant, tmp_path: Path, field_data: str
) -> None:
    states = STATES.partition("  field_data")[0] + field_data
    write_package(tmp_path, states=states)
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

    result = await compiled(hass, registry, examples=True)

    assert result.example_messages == {}
    report = await check_widget(load_packages(tmp_path), "rooms")
    problems = [problem.text for problem in report.problems]
    assert any("field_data" in problem for problem in problems)


async def test_the_check_draws_a_state_with_the_data_of_fields(tmp_path: Path) -> None:
    write_package(tmp_path)

    report = await check_widget(load_packages(tmp_path), "rooms")

    assert not [one for one in report.problems if "field_data" in one.text]


async def test_the_check_asks_the_provider_about_fields(tmp_path: Path) -> None:
    states = STATES.replace('{ state: "2" }', '{ state: "2", until: soon }')
    write_package(tmp_path, states=states)

    report = await check_widget(load_packages(tmp_path), "rooms")

    assert any("provider.py: next_change" in one.text for one in report.problems)


def test_a_field_can_only_name_a_provider_that_exists(tmp_path: Path) -> None:
    head, _, tail = MANIFEST.rpartition('data: "rooms:room"')
    write_package(tmp_path, manifest=f"{head}data: nobody{tail}")

    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

    [error] = registry.errors
    assert error.message == "rooms/widget.yml: sources: unknown data provider nobody"


def test_a_field_with_data_holds_one_entity(tmp_path: Path) -> None:
    several = MANIFEST.replace("{ filter: { domain: sensor } }", "{ multiple: true }")
    write_package(tmp_path, manifest=several)

    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

    [error] = registry.errors
    assert error.message == (
        "rooms/widget.yml: sources[0].perSource[1].selector: "
        "a field with data cannot pick several"
    )


def test_a_list_in_a_field_with_data_is_refused(registry: WidgetRegistry) -> None:
    picks = [{"id": "sensor.a", "power": ["sensor.b"]}]
    value = dashboard([widget_item("rooms", sources={"rooms": picks})])

    with pytest.raises(DashboardValidationError, match=r"rooms\[0\]\.power"):
        validate_dashboard(value, registry)
