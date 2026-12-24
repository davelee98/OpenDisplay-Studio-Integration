"""The problem report helps with a bug, and tells nothing about the user or the home."""

from __future__ import annotations

import json
import platform
from collections.abc import Callable, Iterator
from copy import deepcopy
from importlib.metadata import PackageNotFoundError, version
from itertools import count
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import __version__ as home_assistant_version
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.opendisplay_studio import diagnostics
from custom_components.opendisplay_studio.const import (
    DOMAIN,
    INTEGRATION_VERSION,
    STORAGE_KEY,
)
from custom_components.opendisplay_studio.dashboards import (
    DashboardStore,
    validate_dashboard,
)
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widget_reload import async_load_registry
from custom_components.opendisplay_studio.widgets import (
    DEFAULT_REGISTRY,
    WidgetRegistry,
)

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
    return private_dashboard([*items, agenda, missing, box])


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
            container("c", [text("b", x=3, y=4)]) | {"hidden": True},
            widget_item("battery", frame={"x": 1, "y": 2, "width": 90, "height": 80}),
        ]
    ) | {"id": "hall"}
    await load(hass, storage, dashboard)

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = report["dashboards"]["list"]
    assert outline["mode"] == "advanced"
    assert outline["schemaVersion"] == 1
    assert outline["language"] == "en"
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
    assert (box["children"][0]["x"], box["children"][0]["y"]) == (3, 4)
    assert battery["inklet"] == "battery"
    assert (battery["width"], battery["height"]) == (90, 80)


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
    assert inklet["error"]["kind"] == "ManifestError"


async def test_displays_have_a_number_that_dashboards_refer_to(
    hass: HomeAssistant, entry: ConfigEntry, storage: dict[str, Any]
) -> None:
    add_device(hass, marker(), (800, 480, ColorScheme.BWR), marker())
    add_device(hass, marker(), None)
    add_device(hass, marker(), (400, 300, ColorScheme.MONO))
    broken = hass.config_entries.async_entries("opendisplay")[2]
    broken.runtime_data.device_config.displays.clear()
    offline = hass.config_entries.async_entries("opendisplay")[1]
    device_ids = [
        next(
            device.id
            for device in hass.data["device_registry"].devices.values()
            if display.entry_id in device.config_entries
        )
        for display in (offline, broken)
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


async def test_a_report_can_be_made_when_studio_did_not_start(
    hass: HomeAssistant, entry: ConfigEntry
) -> None:
    add_device(hass, marker(), (800, 480, ColorScheme.BWR))

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["versions"]["studio"] == INTEGRATION_VERSION
    assert report["displays"]["count"] == 1
    for part in ("inklets", "dashboards", "brokenDashboards"):
        assert report[part] == {"state": "not loaded"}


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
