"""The problem report helps with a bug, and tells nothing about the user or the home."""

from __future__ import annotations

import json
import platform
import sys
from collections.abc import Callable, Iterator
from copy import deepcopy
from enum import Enum
from importlib.metadata import PackageNotFoundError, version
from itertools import count
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import __version__ as home_assistant_version
from homeassistant.helpers import device_registry as dr
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components import opendisplay_studio
from custom_components.opendisplay_studio import diagnostics, safe_values, widgets
from custom_components.opendisplay_studio.const import (
    DOMAIN,
    INTEGRATION_VERSION,
    STORAGE_KEY,
)
from custom_components.opendisplay_studio.dashboards import (
    DashboardStore,
    validate_dashboard,
)
from custom_components.opendisplay_studio.devices import list_display_devices
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.safe_values import (
    describe_error,
    inklet_version,
    release,
)
from custom_components.opendisplay_studio.schedule_store import SCHEDULES_KEY
from custom_components.opendisplay_studio.widget_reload import async_load_registry
from custom_components.opendisplay_studio.widgets import (
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from scripts import shipped_files

from .test_devices import ColorScheme, add_device
from .test_items import container, text
from .test_items import dashboard as dashboard_with
from .test_widgets import HELLO_MANIFEST, HELLO_RENDERER, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Client = Any

# Every text that must not be in a report has this word in it, in some case.
MARKER = "marker"
# The same for numbers, which a damaged document can hold anywhere.
NUMBER_MARKER = 987_654_000
PRIMITIVE_FIELDS = [
    pytest.param(definition["type"], id=definition["type"])
    for definition in DEFAULT_PRIMITIVES.definitions
]


def marker() -> str:
    """Return the text that stands for something private."""
    return f"{MARKER} home {next(_numbers)}"


_numbers = count(1)

# What the user can write in a field of each shape, and None where Studio accepts only
# values of its own. A new shape fails the tests until someone decides about it here.
PRIVATE_VALUES: dict[str, Callable[[], Any] | None] = {
    "text": marker,
    "string": marker,
    "font": lambda: f"{marker()}.ttf",
    "image": lambda: f"https://{MARKER}.example/{next(_numbers)}.png?key={MARKER}",
    "entity": lambda: f"sensor.{MARKER}_{next(_numbers)}",
    "number": None,
    "coordinate": None,
    "boolean": None,
    "enum": None,
    "flags": None,
    "color": None,
    "icon": None,
    "icons": None,
    "points": None,
    "object": None,
    "objects": None,
}
# Values for the required fields that have no default and hold nothing private.
PLAIN_VALUES: dict[str, Any] = {
    "coordinate": 10,
    "number": 20,
    "icon": "home",
    "icons": ["home"],
    "points": [[1, 2], [30, 40], [5, 60]],
}


def private_fields(fields: list[dict[str, Any]], *, top: bool = True) -> dict[str, Any]:
    """Fill the fields of a primitive: private wherever the user can write something."""
    values: dict[str, Any] = {}
    for field in fields:
        make = PRIVATE_VALUES[field["shape"]]
        if make is not None:
            value = make()
            longest = field.get("maxLength")
            values[field["key"]] = value[:longest] if longest else value
        elif field["shape"] in {"object", "objects"}:
            nested = private_fields(field["nested"], top=False)
            values[field["key"]] = (
                nested if field["shape"] == "object" else [nested, nested]
            )
        elif field.get("required"):
            values[field["key"]] = PLAIN_VALUES[field["shape"]]
    if top:
        # A box needs a size and a line two points.
        values |= {key: 90 for key in ("x_end", "y_end") if key in values}
    return values


def private_primitive(primitive_type: str) -> dict[str, Any]:
    """Return an item with something private in every field that can hold it."""
    definition = DEFAULT_PRIMITIVES.definition(primitive_type)
    return {
        "id": marker(),
        "name": marker(),
        "kind": "primitive",
        "primitive": {"type": primitive_type, **private_fields(definition["fields"])},
        "expressions": {
            key: f"{{{{ states('sensor.{MARKER}_{next(_numbers)}') }}}}"
            for key in ("visible", *(field["key"] for field in definition["fields"]))
        },
    }


def private_widget(widget_type: str, **fields: Any) -> dict[str, Any]:
    return {
        **widget_item(widget_type, item_id=marker()),
        "name": marker(),
        "expressions": {"visible": f"{{{{ is_state('person.{MARKER}', 'home') }}}}"},
        **fields,
    }


def private_dashboard(items: list[dict[str, Any]], **fields: Any) -> dict[str, Any]:
    dashboard = dashboard_with(items)
    dashboard["display"] |= {"profileId": marker(), "deviceId": marker()}
    return {
        **dashboard,
        "id": marker(),
        "name": marker(),
        "createdAt": marker(),
        "updatedAt": marker(),
        **fields,
    }


def advanced_dashboard() -> dict[str, Any]:
    """Return a dashboard with every primitive, an Inklet and a container."""
    items = [
        private_primitive(definition["type"])
        for definition in DEFAULT_PRIMITIVES.definitions
    ]
    agenda = private_widget("agenda")
    agenda["widget"] |= {
        "version": f"1.0.0-{MARKER}",
        "options": {"emptyText": marker(), "font": f"{MARKER}.ttf"},
        "sources": {"calendars": [{"id": f"calendar.{MARKER}", "label": marker()}]},
    }
    missing = private_widget(f"{MARKER}-missing")
    missing["widget"] |= {
        "options": {marker(): marker()},
        "sources": {marker(): [marker()]},
    }
    child = text(marker(), value=marker()) | {"name": marker()}
    box = container(marker(), [child]) | {"name": marker()}
    grouped = text(marker(), value=marker()) | {"name": marker()}
    group = container(marker(), [grouped], grouped=True, savedBackground=None)
    group["name"] = marker()
    return private_dashboard([*items, agenda, missing, box, group])


def basic_dashboard() -> dict[str, Any]:
    """Return a dashboard with two regions, each with an Inklet."""
    regions = [marker(), marker()]
    layout = {
        "columns": 2,
        "rows": 1,
        "gap": 8,
        "regions": [
            {"id": region, "row": 0, "column": n, "rowSpan": 1, "columnSpan": 1}
            for n, region in enumerate(regions)
        ],
    }
    card = private_widget("sensor-card", region=regions[0])
    own = private_widget(f"{MARKER}-hello", region=regions[1])
    return private_dashboard([card, own], mode="basic", layout=layout)


def automatic_dashboard() -> dict[str, Any]:
    """Return a dashboard with layout rules, which is broken until they can be drawn."""
    child = text(marker(), value=marker()) | {
        "layoutRules": {"w": "50%", "grow": 1, marker(): marker()}
    }
    box = container(marker(), [child]) | {
        "layoutRules": {
            "display": "grid",
            "columns": ["1fr", "2.5fr"],
            "gap": 4,
            "padding": [1, marker()],
            "justify": marker(),
        }
    }
    return private_dashboard([box])


def leaves(value: Any, path: tuple[Any, ...] = ()) -> Iterator[tuple[Any, ...]]:
    """Yield the path of every value in a document, objects and lists included."""
    if path:
        yield path
    entries = (
        value.items()
        if isinstance(value, dict)
        else enumerate(value)
        if isinstance(value, list)
        else ()
    )
    for key, entry in entries:
        yield from leaves(entry, (*path, key))


def damaged(document: dict[str, Any]) -> Iterator[dict[str, Any]]:
    """Yield copies with one value replaced by something private, for every value."""
    for path in leaves(document):
        for make in (
            marker,
            lambda: NUMBER_MARKER + next(_numbers),
            lambda: {marker(): marker()},
            lambda: [marker()],
        ):
            copy = deepcopy(document)
            parent = copy
            for key in path[:-1]:
                parent = parent[key]
            parent[path[-1]] = make()
            if isinstance(parent, dict):
                parent[marker()] = marker()
            yield copy


def store_records(storage: dict[str, Any], records: list[Any]) -> None:
    storage[STORAGE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORAGE_KEY,
        "data": {"dashboards": records},
    }


@pytest.fixture
def entry(hass: HomeAssistant) -> ConfigEntry:
    """The entry of Studio, with something private in its title and ids."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title=marker(),
        unique_id=marker(),
        data={marker(): marker()},
    )
    entry.add_to_hass(hass)
    return entry


@pytest.fixture
def storage(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    studio: OpenDisplayStudioData,
    tmp_path: Path,
) -> dict[str, Any]:
    """The storage of Home Assistant, below a folder with the name of a person."""
    hass.config.config_dir = str(tmp_path / MARKER)
    return hass_storage


async def load(
    hass: HomeAssistant, storage: dict[str, Any], *records: Any
) -> dict[str, Any]:
    """Store the records, start Studio with them and return the stored text."""
    store_records(storage, list(records))
    data = hass.data[DOMAIN]
    data.widgets = await async_load_registry(hass)
    data.dashboards = DashboardStore(hass, data.widgets)
    await data.dashboards.async_load()
    return storage


async def install(hass: HomeAssistant, folder: str, manifest: str, code: str) -> None:
    root = Path(hass.config.path(DOMAIN, "widgets"))
    await hass.async_add_executor_job(package, root, folder, manifest, code)


def assert_private(report: dict[str, Any]) -> None:
    """Fail when anything that the tests made up is in the report."""
    output = json.dumps(report)
    position = output.lower().find(MARKER)
    assert position < 0, output[max(0, position - 200) : position + 80]
    assert str(NUMBER_MARKER)[:6] not in output


def test_the_private_dashboards_are_valid_and_full_of_private_data() -> None:
    advanced, basic = advanced_dashboard(), basic_dashboard()

    for dashboard in (advanced, basic):
        validate_dashboard(dashboard, DEFAULT_REGISTRY)

    for item in advanced["items"]:
        assert json.dumps(item).count(MARKER) > 3
    plot = next(
        item["primitive"]
        for item in advanced["items"]
        if item.get("primitive", {}).get("type") == "plot"
    )
    assert MARKER in plot["data"][0]["entity"]


async def test_nothing_private_of_a_dashboard_is_in_the_report(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    await load(
        hass, storage, advanced_dashboard(), basic_dashboard(), automatic_dashboard()
    )

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["dashboards"]["count"] == 2
    assert report["brokenDashboards"]["count"] == 1
    assert_private(report)


@pytest.mark.parametrize("primitive_type", PRIMITIVE_FIELDS)
async def test_a_damaged_primitive_does_not_reveal_anything(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    primitive_type: str,
) -> None:
    item = private_primitive(primitive_type)
    item["primitive"] = DEFAULT_PRIMITIVES.normalize(item["primitive"], 800, 480)

    await assert_damage_stays_private(hass, entry, storage, private_dashboard([item]))


@pytest.mark.parametrize(
    "make", [advanced_dashboard, basic_dashboard, automatic_dashboard]
)
async def test_a_damaged_dashboard_does_not_reveal_anything(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    make: Callable[[], dict[str, Any]],
) -> None:
    dashboard = make()
    # The primitives have a test of their own.
    dashboard["items"] = [
        item for item in dashboard["items"] if item["kind"] != "primitive"
    ]
    await assert_damage_stays_private(hass, entry, storage, dashboard)


async def assert_damage_stays_private(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    dashboard: dict[str, Any],
) -> None:
    copies = list(damaged(dashboard))
    size = diagnostics.MAX_DASHBOARDS
    broken = 0
    for start in range(0, len(copies), size):
        await load(hass, storage, *copies[start : start + size])
        report = await async_get_config_entry_diagnostics(hass, entry)
        listed = report["brokenDashboards"]["list"] + report["dashboards"]["list"]
        assert len(listed) == len(copies[start : start + size])
        assert not any("error" in outline for outline in listed)
        assert_private(report)
        broken += report["brokenDashboards"]["count"]
    assert broken > len(copies) / 4


@pytest.mark.parametrize(
    "record", [None, marker(), 5, [], [marker()], {}, {"items": marker()}]
)
async def test_a_record_that_is_no_dashboard_is_reported_as_broken(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any], record: Any
) -> None:
    await load(hass, storage, record, advanced_dashboard())

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["dashboards"]["count"] == 1
    [outline] = report["brokenDashboards"]["list"]
    assert outline["reason"]["kind"] == "DashboardValidationError"
    assert_private(report)


async def test_the_outline_shows_the_structure_that_was_stored(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    dashboard = dashboard_with(
        [
            text("a", anchor="mm") | {"expressions": {"value": "{{ 1 }}"}},
            container("c", [text("b", x=3, y=4)], fillsWidth=True, fillsHeight=False)
            | {"hidden": True},
            widget_item("battery", frame={"x": 1, "y": 2, "width": 90, "height": 80}),
        ]
    ) | {"id": "hall", "timeFormat": "12"}
    await load(hass, storage, dashboard)

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["dashboards"]["list"]
    assert outline["mode"] == "advanced"
    assert outline["schemaVersion"] == 1
    assert outline["language"] == "en"
    assert outline["timeFormat"] == "12"
    assert (outline["display"]["width"], outline["display"]["height"]) == (800, 480)
    assert outline["display"]["palette"] == "bw"
    assert outline["display"]["rotation"] == 0
    assert outline["itemCount"] == 4
    label, box, battery = outline["items"]
    assert (label["type"], label["x"], label["y"]) == ("text", 10, 20)
    assert label["anchor"] == "mm"
    assert label["font"] == "bundled"
    assert label["templates"] == ["value"]
    assert box["kind"] == "container"
    assert box["hidden"] is True
    assert (box["fillsWidth"], box["fillsHeight"]) == (True, False)
    assert "unknownItemKeys" not in box
    assert (box["children"][0]["x"], box["children"][0]["y"]) == (3, 4)
    assert battery["inklet"] == "battery"
    assert (battery["width"], battery["height"]) == (90, 80)


@pytest.mark.parametrize(
    ("settings", "shown"),
    [
        ({}, {}),
        *(
            (settings, settings)
            for settings in (
                {"ditherMode": "dizzy", "refreshMode": "partial"},
                {"refreshMode": "fast"},
            )
        ),
        (
            {"ditherMode": marker(), "refreshMode": [marker()]},
            {"ditherMode": "unknown", "refreshMode": "unknown"},
        ),
    ],
)
async def test_the_outline_shows_how_the_picture_is_sent(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    settings: dict[str, Any],
    shown: dict[str, str],
) -> None:
    dashboard = advanced_dashboard()
    dashboard["display"] |= settings
    await load(hass, storage, dashboard)

    report = await async_get_config_entry_diagnostics(hass, entry)

    # One with a wrong value is broken.
    [outline] = [*report["dashboards"]["list"], *report["brokenDashboards"]["list"]]
    display = outline["display"]
    assert {
        key: value for key, value in display.items() if key.endswith("Mode")
    } == shown
    assert "unknownKeys" not in display
    assert_private(report)


async def test_the_outline_has_the_column_grid(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    grid = {"columns": 12, "rows": 8, "margin": 8, "gap": 4}
    valid, broken = advanced_dashboard(), advanced_dashboard()
    valid["display"]["columnGrid"] = grid
    broken["display"]["columnGrid"] = {**grid, "gap": marker(), marker(): 4}
    broken["id"] = marker()
    await load(hass, storage, valid, broken)

    report = await async_get_config_entry_diagnostics(hass, entry)

    [shown] = report["dashboards"]["list"]
    assert shown["display"]["columnGrid"] == grid
    [damaged] = report["brokenDashboards"]["list"]
    assert damaged["display"]["columnGrid"] == {
        **grid,
        "gap": "unknown",
        "unknownKeys": 1,
    }
    assert "unknownKeys" not in damaged["display"]
    assert_private(report)


def keys(value: Any) -> Iterator[str]:
    """Yield the keys of every object in a part of the report."""
    for path in leaves(value):
        if isinstance(path[-1], str):
            yield path[-1]


async def test_every_key_of_a_valid_dashboard_is_known(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    await load(hass, storage, advanced_dashboard(), basic_dashboard())

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["dashboards"]["count"] == 2
    unknown = {key for key in keys(report["dashboards"]) if key.startswith("unknown")}
    assert not unknown, (
        "A dashboard has a new key: describe it in dashboard_outline.py when it is "
        "safe, and add it to the known keys there"
    )


async def test_the_outline_of_a_basic_dashboard_has_its_regions(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    await load(hass, storage, basic_dashboard())

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["dashboards"]["list"]
    assert outline["mode"] == "basic"
    assert outline["layout"]["columns"] == 2
    assert outline["layout"]["regions"][1] == {
        "row": 0,
        "column": 1,
        "rowSpan": 1,
        "columnSpan": 1,
    }
    assert [item["region"] for item in outline["items"]] == [1, 2]


async def test_a_problem_report_tells_the_sizes_and_the_region_that_was_split_off(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    names = [marker() for _ in range(4)]
    layout = {
        "columns": 2,
        "rows": 1,
        "gap": 8,
        "columnSizes": [2, 3],
        "regions": [
            {"id": names[n], "row": 0, "column": n, "rowSpan": 1, "columnSpan": 1}
            for n in range(2)
        ],
        "splits": [
            {
                "region": whole,
                "newRegion": new,
                "direction": direction,
                "sizes": [1, 1],
            }
            for whole, new, direction in (
                (names[0], names[2], "rows"),
                (names[2], names[3], "columns"),
            )
        ],
    }
    card = private_widget("sensor-card", region=names[3])
    await load(hass, storage, private_dashboard([card], mode="basic", layout=layout))

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["dashboards"]["list"]
    assert outline["layout"]["columnSizes"] == [2, 3]
    assert outline["layout"]["splits"] == [
        {"region": 1, "direction": "rows", "sizes": [1, 1]},
        {"region": 3, "direction": "columns", "sizes": [1, 1]},
    ]
    assert outline["items"][0]["region"] == 4
    assert not any(name in json.dumps(report) for name in names)


async def test_a_broken_dashboard_shows_the_failed_check_and_its_layout_rules(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    await load(hass, storage, automatic_dashboard())

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["brokenDashboards"]["list"]
    assert outline["reason"]["kind"] == "DashboardValidationError"
    assert any(
        step.startswith("layout_rules.py:") for step in outline["reason"]["raisedAt"]
    )
    [box] = outline["items"]
    assert box["layoutRules"] == {
        "display": "grid",
        "columns": ["1fr", "2.5fr"],
        "gap": 4,
        "padding": "unknown",
        "justify": "unknown",
    }
    assert box["children"][0]["layoutRules"] == {
        "w": "50%",
        "grow": 1,
        "unknownKeys": 1,
    }


async def test_the_numbers_of_layout_rules_are_short(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    child = text("a") | {"layoutRules": {"w": "33.4917012345%", "grow": 1.4917012345}}
    rules = {"display": "grid", "columns": ["2.4917012345fr", "1fr"], "gap": 4}
    dashboard = dashboard_with([container("c", [child]) | {"layoutRules": rules}])
    await load(hass, storage, dashboard | {"id": "a"})

    report = await async_get_config_entry_diagnostics(hass, entry)

    [box] = report["brokenDashboards"]["list"][0]["items"]
    assert box["layoutRules"] == {**rules, "columns": ["2.49fr", "1fr"]}
    assert box["children"][0]["layoutRules"] == {"w": "33.49%", "grow": 1.49}


async def test_a_broken_primitive_names_the_field(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    await load(hass, storage, dashboard_with([text(anchor=marker())]) | {"id": "a"})

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["brokenDashboards"]["list"]
    assert outline["reason"]["field"] == "anchor"
    assert_private(report)


async def test_a_dashboard_without_an_id_of_its_own_says_so(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    await load(hass, storage, dashboard_with([text()]))

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["brokenDashboards"]["list"]
    assert "id is missing" in outline["reason"]


MARKER_ERROR = f"""
class {MARKER.title()}Error(ValueError):
    pass


raise {MARKER.title()}Error("/home/{MARKER}/secret")
"""


async def test_installed_inklets_are_numbered_and_their_errors_are_safe(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    hello = HELLO_MANIFEST.replace("1.0.0", f"1.2.3-{MARKER}.1")
    renderer = HELLO_RENDERER.format(greeting=MARKER)
    for name in ("hello", "raises", "syntax", "undefined"):
        folder = f"{MARKER}_{name}"
        manifest = hello.format(widget_id=folder.replace("_", "-"))
        code = {
            "hello": renderer,
            "raises": MARKER_ERROR,
            "syntax": f"{MARKER} = = 1",
            "undefined": f"{MARKER}_name",
        }[name]
        await install(hass, folder, manifest, code)
    await install(hass, f"{MARKER}_yaml", f"{MARKER}: [", renderer)
    await install(hass, f"{MARKER}_api", f"api: {MARKER}", renderer)
    await load(
        hass,
        storage,
        dashboard_with(
            [
                widget_item(f"{MARKER}-{name}", item_id=name)
                for name in ("hello", "raises", "gone", "hello2")
            ]
        )
        | {"id": MARKER},
    )

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert_private(report)
    inklets = report["inklets"]["list"]
    own = [inklet for inklet in inklets if not inklet["builtIn"]]
    assert [inklet["version"] for inklet in own if inklet["loaded"]] == [
        "1.2.3 with a suffix"
    ]
    failed = {
        inklet["inklet"]: inklet["error"] for inklet in own if not inklet["loaded"]
    }
    assert sorted(error["kind"] for error in failed.values()) == [
        "ManifestError",
        "NameError",
        "ParserError",
        "SyntaxError",
        "ValueError",
    ]
    lines = {error["kind"]: error.get("inInklet") for error in failed.values()}
    assert lines == {
        "ManifestError": None,
        "NameError": {"file": "renderer", "line": 1},
        "ParserError": None,
        "SyntaxError": {"file": "renderer", "line": 1},
        "ValueError": {"file": "renderer", "line": 6},
    }
    for error in failed.values():
        assert any("widgets/__init__.py" in step for step in error["raisedAt"])
    built_in = {inklet["inklet"] for inklet in inklets if inklet["builtIn"]}
    assert built_in == DEFAULT_REGISTRY.widget_types
    [outline] = report["dashboards"]["list"]
    used = [item["inklet"] for item in outline["items"]]
    assert used[0] == next(inklet["inklet"] for inklet in own if inklet["loaded"])
    assert failed[used[1]]["kind"] == "ValueError"
    assert used[2:] == ["missing-1", "missing-2"]


async def test_a_built_in_inklet_that_fails_is_named(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any], tmp_path: Path
) -> None:
    await hass.async_add_executor_job(
        package, tmp_path / "studio", "battery", "id: battery", ""
    )
    hass.data[DOMAIN].widgets = await hass.async_add_executor_job(
        WidgetRegistry.from_directories, tmp_path / "studio"
    )

    report = await async_get_config_entry_diagnostics(hass, entry)

    [inklet] = report["inklets"]["list"]
    assert (inklet["inklet"], inklet["loaded"]) == ("battery", False)
    assert inklet["builtIn"] is True
    assert inklet["error"]["kind"] == "ManifestError"


def test_the_list_of_shipped_files_is_complete() -> None:
    stored = safe_values.SHIPPED_LIST.read_text(encoding="utf-8")

    assert stored == shipped_files.render(), f"Run {shipped_files.COMMAND}"


def test_every_shipped_inklet_is_on_the_list() -> None:
    assert DEFAULT_REGISTRY.widget_types == safe_values.SHIPPED_INKLETS


@pytest.fixture
def own_folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """Let a temporary folder be the one of the integration, with files of a user."""
    root = tmp_path / "studio"
    monkeypatch.setattr(safe_values, "PACKAGE_FOLDER", root)
    monkeypatch.setattr(widgets, "__path__", [*widgets.__path__, str(root / "widgets")])
    before = set(sys.modules)
    yield root
    for name in set(sys.modules) - before:
        if MARKER in name:
            del sys.modules[name]


async def test_an_inklet_that_a_user_put_among_the_built_in_ones_is_numbered(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any], own_folder: Path
) -> None:
    hello = HELLO_MANIFEST.format(widget_id=f"{MARKER}-good")
    raises = f"def {MARKER}_call():\n    raise ValueError\n\n\n{MARKER}_call()"
    codes = {"good": HELLO_RENDERER.format(greeting=MARKER), "raises": raises}
    root = own_folder / "widgets"
    for name, code in codes.items():
        manifest = hello.replace("good", name)
        await hass.async_add_executor_job(
            package, root, f"{MARKER}_{name}", manifest, code
        )
    hass.data[DOMAIN].widgets = await hass.async_add_executor_job(
        WidgetRegistry.from_directories, root
    )

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert_private(report)
    failed, loaded = report["inklets"]["list"]
    assert (failed["loaded"], loaded["loaded"]) == (False, True)
    assert {failed["inklet"], loaded["inklet"]} == {"installed-1", "installed-2"}
    assert not failed["builtIn"]
    assert not loaded["builtIn"]
    assert failed["error"]["kind"] == "ValueError"
    assert failed["error"]["inInklet"] == {"file": "renderer", "line": 2}


@pytest.mark.parametrize(
    "file", [f"{MARKER}.py", f"widgets/{MARKER}/renderer.py", f"sdk/{MARKER}.py"]
)
def test_a_file_that_a_user_added_to_the_integration_is_not_named(
    file: str, own_folder: Path
) -> None:
    error = raise_in(own_folder / file)

    assert error == {"kind": "ValueError", "raisedAt": []}


def raise_in(path: Path) -> dict[str, Any]:
    """Describe an error from a function in a file, which need not exist."""
    code = compile(f"def {MARKER}():\n    raise ValueError\n", str(path), "exec")
    names: dict[str, Any] = {}
    exec(code, names)  # noqa: S102 - the code is written above
    with pytest.raises(ValueError) as caught:  # noqa: PT011 - it has no message
        names[MARKER]()
    return describe_error(caught.value).as_dict()


async def install_and_report(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    manifest: str,
    files: dict[str, str],
) -> dict[str, Any]:
    """Install one Inklet that does not load, and return what the report says of it."""
    folder = f"{MARKER}_own"
    manifest = manifest.format(widget_id=folder.replace("_", "-"))
    code = {"renderer.py": HELLO_RENDERER.format(greeting=MARKER), **files}
    await install(hass, folder, manifest, code.pop("renderer.py"))
    directory = Path(hass.config.path(DOMAIN, "widgets", folder))
    for name, content in code.items():
        await hass.async_add_executor_job((directory / name).write_text, content)
    await load(hass, storage)
    report = await async_get_config_entry_diagnostics(hass, entry)
    assert_private(report)
    inklets = report["inklets"]["list"]
    [error] = [inklet["error"] for inklet in inklets if not inklet["loaded"]]
    assert isinstance(error, dict)
    return error


@pytest.mark.parametrize(
    ("code", "line"),
    [(f"\n\n{MARKER}_name", 3), (f"\n{MARKER} = = 1", 2)],
    ids=["raises", "syntax"],
)
async def test_an_error_in_a_provider_has_its_line(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    code: str,
    line: int,
) -> None:
    name = f"{MARKER}_data.py"
    manifest = f"{HELLO_MANIFEST}provider: {name}\n"

    error = await install_and_report(hass, entry, storage, manifest, {name: code})

    assert error["inInklet"] == {"file": "provider", "line": line}


# Keys that YAML does not read as a text. The date could be a birthday.
YAML_KEYS = ("yes", "1987-06-05", "1987-06-05 04:03:02", "52.5163", "null")


@pytest.mark.parametrize(
    ("change", "field"),
    [
        (("width: 200", f"width: {MARKER}"), "layout.defaultSize.width"),
        (("name: Hello", f"{MARKER}: Hello"), "unknown"),
        (("api: 1", f"api: 1\ndata:\n  {MARKER}:\n    a: '@options.b'"), "data"),
        (("api: 1", f"api: 1\n{NUMBER_MARKER}: 1"), "unknown"),
        (("layout:", f"layout:\n  {NUMBER_MARKER}: 1"), "layout.unknown"),
        (("api: 1", f"api: 1\ndata:\n  {NUMBER_MARKER}: 1"), "data.unknown"),
        (
            ("api: 1", f"api: 1\ndata: {{{{a: {{{{{NUMBER_MARKER}: 1}}}}}}}}"),
            "data.unknown.unknown",
        ),
        (("api: 1", "api: 1\nsources: [1]"), "sources[0]"),
        (
            ("api: 1", f"api: 1\nsources: [{{{{{NUMBER_MARKER}: 1}}}}]"),
            "sources[0].unknown",
        ),
        *((("layout:", f"layout:\n  {key}: 1"), "layout.unknown") for key in YAML_KEYS),
        *((("api: 1", f"api: 1\n{key}: 1"), "unknown") for key in YAML_KEYS),
    ],
)
async def test_a_wrong_manifest_names_only_keys_of_studio(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    change: tuple[str, str],
    field: str,
) -> None:
    manifest = HELLO_MANIFEST.replace(*change)

    error = await install_and_report(hass, entry, storage, manifest, {})

    assert (error["kind"], error["field"]) == ("ManifestError", field)


async def test_an_inklet_for_a_newer_studio_names_only_the_key(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    # Its author chose this text, so the report must not have it.
    manifest = f"{HELLO_MANIFEST}minStudioVersion: 9999.0.0-{MARKER}\n"

    error = await install_and_report(hass, entry, storage, manifest, {})

    assert (error["kind"], error["field"]) == ("ManifestError", "minStudioVersion")
    assert "needs OpenDisplay Studio" not in json.dumps(error)


@pytest.mark.parametrize("field", ["anna.smith", "layout[4915551234567]", 5, ["id"]])
async def test_an_inklet_cannot_choose_the_field_of_its_error(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any], field: object
) -> None:
    code = (
        "from custom_components.opendisplay_studio.widgets.manifest import (\n"
        "    ManifestError,\n)\n\n"
        f"raise ManifestError('x', {field!r})\n"
    )

    error = await install_and_report(
        hass, entry, storage, HELLO_MANIFEST, {"renderer.py": code}
    )

    assert (error["kind"], error["field"]) == ("ManifestError", "unknown")


def test_an_edited_file_of_a_shipped_inklet_shows_only_the_line(
    own_folder: Path,
) -> None:
    path = own_folder / "widgets" / "battery" / "renderer.py"

    assert raise_in(path)["raisedAt"] == ["widgets/battery/renderer.py:2"]


@pytest.mark.parametrize("content", [None, "", "{", "null", "5", '{"a": 1}', "[1]"])
def test_studio_starts_without_a_usable_list_of_its_files(
    content: str | None, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    path = tmp_path / "shipped_files.json"
    if content is not None:
        path.write_text(content, encoding="utf-8")

    assert safe_values.read_shipped_files(path) == frozenset()
    assert "shipped_files.json" in caplog.text


async def test_without_the_list_every_inklet_is_a_number(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(safe_values, "SHIPPED_FILES", frozenset())
    monkeypatch.setattr(diagnostics, "SHIPPED_INKLETS", frozenset())
    await load(hass, storage, advanced_dashboard(), automatic_dashboard())

    report = await async_get_config_entry_diagnostics(hass, entry)

    inklets = report["inklets"]["list"]
    assert len(inklets) == len(DEFAULT_REGISTRY.widget_types)
    assert all(inklet["inklet"].startswith("installed-") for inklet in inklets)
    assert report["brokenDashboards"]["list"][0]["reason"]["raisedAt"] == []
    assert_private(report)


HOSTILE_ERROR = """
class Hostile(type):
    def __getattribute__(cls, name):
        if name == "__module__":
            raise RuntimeError(name)
        return super().__getattribute__(name)


class HostileError(Exception, metaclass=Hostile):
    pass


raise HostileError
"""


async def test_an_error_that_cannot_be_described_does_not_stop_the_loading(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    error = await install_and_report(
        hass, entry, storage, HELLO_MANIFEST, {"renderer.py": HOSTILE_ERROR}
    )

    assert error == {"kind": "Exception", "raisedAt": []}
    assert hass.data[DOMAIN].widgets.widget_types == DEFAULT_REGISTRY.widget_types


@pytest.mark.parametrize(
    ("version_text", "shown"),
    [
        ("1.2.3", "1.2.3"),
        ("1.2.3-beta.1", "1.2.3 with a suffix"),
        ("192.168.1.20", "unknown"),
        ("0555.123.4567", "unknown"),
        ("555.123.4567", "unknown"),
        ("1.0.dev491701234567", "unknown"),
        (MARKER, "unknown"),
        (None, "unknown"),
    ],
)
def test_the_version_of_an_inklet_has_three_short_numbers(
    version_text: object, shown: str
) -> None:
    assert inklet_version(version_text) == shown


async def test_the_version_that_a_dashboard_stores_for_an_inklet_is_short(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    # An installed one gets the installed version.
    item = widget_item("not-installed")
    item["widget"]["version"] = "192.168.1.20"
    await load(hass, storage, dashboard_with([item]) | {"id": "a"})

    report = await async_get_config_entry_diagnostics(hass, entry)

    listed = report["dashboards"]["list"] + report["brokenDashboards"]["list"]
    assert listed[0]["items"][0]["version"] == "unknown"


def test_a_package_may_have_the_version_of_a_development_build() -> None:
    assert release("0.9.1.dev20260901") == "0.9.1.dev20260901"
    assert release("2026.8.0b3") == "2026.8.0b3"


async def test_a_color_scheme_that_studio_does_not_know_is_unknown(
    hass: HomeAssistant, entry: ConfigEntry, studio: OpenDisplayStudioData
) -> None:
    class NewScheme(Enum):
        MARKER = 99

    add_device(hass, marker(), (800, 480, NewScheme.MARKER))

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["displays"]["list"][0]["palette"] == "unknown"
    assert_private(report)
    assert list_display_devices(hass)[0]["palette"] == "bw"


async def test_displays_have_a_number_that_dashboards_refer_to(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    add_device(hass, marker(), (800, 480, ColorScheme.BWR), marker())
    add_device(hass, marker(), None)
    add_device(hass, marker(), (400, 300, ColorScheme.MONO))
    broken = hass.config_entries.async_entries("opendisplay")[2]
    broken.runtime_data.device_config.displays.clear()
    offline = hass.config_entries.async_entries("opendisplay")[1]
    registry = dr.async_get(hass)
    device_ids = [
        device.id
        for display in (offline, broken)
        for device in dr.async_entries_for_config_entry(registry, display.entry_id)
    ]
    dashboards = []
    for number, device_id in enumerate((*device_ids, marker())):
        dashboard = dashboard_with([]) | {"id": str(number), "name": str(number)}
        dashboard["display"] |= {"deviceId": device_id, "profileId": "custom"}
        dashboards.append(dashboard)
    await load(hass, storage, *dashboards)

    report = await async_get_config_entry_diagnostics(hass, entry)

    first, second, third = report["displays"]["list"]
    assert first == {
        "display": 1,
        "loaded": True,
        "width": 800,
        "height": 480,
        "palette": "bwr",
    }
    assert second == {"display": 2, "loaded": False}
    assert third["error"]["kind"] == "IndexError"
    shown = [outline["display"] for outline in report["dashboards"]["list"]]
    assert [display["sentTo"] for display in shown] == [2, 3, "unknown"]
    assert {display["profile"] for display in shown} == {"custom"}
    assert_private(report)


async def test_margins_are_told_as_numbers_when_a_frame_hides_something(
    hass: HomeAssistant, entry: ConfigEntry, studio: OpenDisplayStudioData
) -> None:
    for name in ("one", "two"):
        add_device(hass, f"{marker()} {name}", (800, 480, ColorScheme.BWR))
    device_id = list_display_devices(hass)[0]["id"]
    margins = {"top": 7, "right": 13, "bottom": 21, "left": 2}
    await studio.display_settings.async_set_margins(
        device_id, "Hall", margins, (800, 480), 0
    )

    report = await async_get_config_entry_diagnostics(hass, entry)

    told = [display.get("margins") for display in report["displays"]["list"]]
    assert sorted(told, key=str) == [None, margins]
    assert_private(report)


async def test_the_versions_are_those_that_run(
    hass: HomeAssistant, entry: ConfigEntry, studio: OpenDisplayStudioData
) -> None:
    versions = (await async_get_config_entry_diagnostics(hass, entry))["versions"]

    assert versions["studio"] == INTEGRATION_VERSION
    assert versions["homeAssistant"] == home_assistant_version
    assert versions["python"] == platform.python_version()
    for name in ("odl-renderer", "odl-layout", "Pillow"):
        assert versions[name].startswith(version(name).split("+")[0])
    assert set(versions["textLibraries"]) >= {"raqm", "fribidi"}


async def test_a_missing_package_does_not_hide_the_other_versions(
    hass: HomeAssistant,
    entry: ConfigEntry,
    studio: OpenDisplayStudioData,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def no_layout(name: str) -> str:
        if name == "odl-layout":
            raise PackageNotFoundError(name)
        if name == "Pillow":
            raise OSError(marker())
        return version(name)

    monkeypatch.setattr(diagnostics, "version", no_layout)

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["versions"]["odl-layout"] == "not installed"
    assert report["versions"]["Pillow"]["error"]["kind"] == "OSError"
    assert report["versions"]["odl-renderer"] not in ("not installed", "unknown")
    assert_private(report)


@pytest.mark.parametrize(
    ("attribute", "part"),
    [("widgets", "inklets"), ("dashboards", "dashboards")],
)
async def test_a_part_that_fails_leaves_the_others(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    attribute: str,
    part: str,
) -> None:
    await load(hass, storage, advanced_dashboard(), automatic_dashboard())

    class Broken:
        def __getattr__(self, name: str) -> Any:
            raise RuntimeError(marker())

    setattr(hass.data[DOMAIN], attribute, Broken())

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report[part]["error"]["kind"] == "RuntimeError"
    assert report["versions"]["studio"] == INTEGRATION_VERSION
    assert report["displays"]["count"] == 0
    if attribute == "widgets":
        assert report["dashboards"]["list"][0]["itemCount"] > 10
        assert report["brokenDashboards"]["list"][0]["itemCount"] == 2
    else:
        assert report["inklets"]["count"] == len(DEFAULT_REGISTRY.widget_types)
    assert_private(report)


async def test_many_and_huge_dashboards_keep_the_report_small(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    full = dashboard_with([text(str(number)) for number in range(256)])
    deep: dict[str, Any] = container("deep", [])
    for number in range(90):
        deep = container(str(number), [deep])
    huge = dashboard_with([text(str(number)) for number in range(20_000)])
    huge["display"]["width"] = "9" * 1_000_000
    records = [
        *({**full, "id": f"full-{number}"} for number in range(150)),
        {**huge, "id": "huge"},
        {**dashboard_with([deep]), "id": "deep"},
        *([None] * 300),
    ]
    await load(hass, storage, *records)

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert len(json.dumps(report, indent=2)) < 3_000_000
    assert report["dashboards"]["count"] == 150
    assert report["dashboards"]["leftOut"] == 50
    first, *_, last = report["dashboards"]["list"]
    assert len(first["items"]) == first["itemCount"] == 256
    assert (len(last["items"]), last["itemCount"]) == (0, 256)
    assert report["brokenDashboards"]["count"] == 302
    assert report["brokenDashboards"]["leftOut"] == 202
    assert report["brokenDashboards"]["list"][0]["itemCount"] == 20_000
    assert report["brokenDashboards"]["list"][1]["itemCount"] == 91


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_the_report_can_be_downloaded_from_home_assistant(
    hass: HomeAssistant,
    entry: ConfigEntry,
    hass_storage: dict[str, Any],
    hass_client: Callable[..., Coroutine[Any, Any, Client]],
) -> None:
    store_records(
        hass_storage, [advanced_dashboard(), basic_dashboard(), automatic_dashboard()]
    )
    add_device(hass, marker(), (800, 480, ColorScheme.BWR), marker())
    assert await async_setup_component(hass, DOMAIN, {})
    assert await async_setup_component(hass, "diagnostics", {})
    await hass.async_block_till_done()

    client = await hass_client()
    response = await client.get(f"/api/diagnostics/config_entry/{entry.entry_id}")

    assert response.status == 200
    download = await response.json()
    assert download["data"]["dashboards"]["count"] == 2
    assert download["data"]["brokenDashboards"]["count"] == 1
    assert download["data"]["displays"]["count"] == 1
    # Also what Home Assistant adds must not have the title of the entry in it.
    assert_private(download)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_there_is_no_report_when_studio_did_not_start(
    hass: HomeAssistant,
    entry: ConfigEntry,
    hass_client: Callable[..., Coroutine[Any, Any, Client]],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The README sends the user to the log then, because this download is missing."""

    async def fail(_hass: HomeAssistant) -> None:
        raise OSError

    monkeypatch.setattr(opendisplay_studio, "async_load_registry", fail)
    assert not await async_setup_component(hass, DOMAIN, {})
    assert await async_setup_component(hass, "diagnostics", {})
    await hass.async_block_till_done()

    client = await hass_client()
    response = await client.get(f"/api/diagnostics/config_entry/{entry.entry_id}")

    assert response.status == 404


async def test_device_card_keeps_device_id_private(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    item = widget_item("device-card", sources={"device": [{"id": marker()}]})
    await load(hass, storage, dashboard_with([item]) | {"id": "hall"})
    report = await async_get_config_entry_diagnostics(hass, entry)
    assert report["dashboards"]["count"] == 1
    assert_private(report)


async def test_rules_are_counted_without_what_they_say(
    hass: HomeAssistant,
    entry: ConfigEntry,
    studio: OpenDisplayStudioData,
    hass_storage: dict[str, Any],
) -> None:
    add_device(hass, marker(), (800, 480, ColorScheme.BWR))
    device_id = list_display_devices(hass)[0]["id"]
    triggers = [
        {"trigger": "state", "entity_id": f"light.{marker()}", "to": marker()},
        {"platform": "state", "entity_id": f"light.{marker()}"},
        {"trigger": marker(), "note": marker()},
        {"trigger": {marker(): 1}},
    ]
    rule = {
        "id": marker(),
        "name": marker(),
        "triggers": triggers,
        "show": {"dashboardId": marker()},
    }
    hass_storage[SCHEDULES_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": SCHEDULES_KEY,
        "data": {"displays": {device_id: {"rules": [rule, marker()]}}},
    }
    await studio.schedules.async_load()

    report = await async_get_config_entry_diagnostics(hass, entry)

    [display] = report["displays"]["list"]
    assert display["rules"] == {
        "count": 2,
        "damaged": 1,
        "triggers": {"state": 2, "unknown": 2},
    }
    assert_private(report)
