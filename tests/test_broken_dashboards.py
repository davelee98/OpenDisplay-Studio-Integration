"""A stored dashboard that stops validating is kept as it is, and shown as broken."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.components.media_player import BrowseError
from homeassistant.components.media_source import MediaSourceItem, Unresolvable
from homeassistant.setup import async_setup_component

from custom_components import opendisplay_studio
from custom_components.opendisplay_studio import widgets
from custom_components.opendisplay_studio.const import DOMAIN, STORAGE_KEY
from custom_components.opendisplay_studio.dashboards import DashboardStore
from custom_components.opendisplay_studio.media_source import (
    OpenDisplayStudioMediaSource,
)
from custom_components.opendisplay_studio.widget_reload import (
    async_load_registry,
    async_reload_widgets,
)

from .test_items import container, text
from .test_items import dashboard as dashboard_with
from .test_widgets import HELLO_MANIFEST, HELLO_RENDERER, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

GREETING_OPTION = """
options:
  - section: content
    fields:
      - key: greeting
        label: Greeting
        selector: { text: {} }
        default: Hi
"""
REMOVED_OPTION = "w.widget.options.greeting is not an option of hello"


def stored(dashboard_id: str, items: list[dict[str, Any]]) -> dict[str, Any]:
    """Return a dashboard as the storage of an older version may hold it."""
    return {
        **dashboard_with(items),
        "id": dashboard_id,
        "name": dashboard_id.title(),
        "status": "ready",
        "createdAt": "2026-01-01T00:00:00+00:00",
        "updatedAt": "2026-01-02T00:00:00+00:00",
    }


def nested(levels: int) -> dict[str, Any]:
    """Return an object with this many objects inside each other."""
    value: dict[str, Any] = {}
    for _ in range(levels):
        value = {"in": value}
    return value


def hello_dashboard(dashboard_id: str = "hall") -> dict[str, Any]:
    return stored(dashboard_id, [widget_item("hello", options={"greeting": "Welcome"})])


def store_records(storage: dict[str, Any], *records: Any) -> None:
    storage[STORAGE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORAGE_KEY,
        "data": {"dashboards": list(records)},
    }


def stored_records(storage: dict[str, Any]) -> list[Any]:
    records: list[Any] = storage[STORAGE_KEY]["data"]["dashboards"]
    return records


async def install_hello(
    hass: HomeAssistant, *, with_option: bool, more: str = ""
) -> None:
    def write() -> None:
        manifest = HELLO_MANIFEST.format(widget_id="hello")
        package(
            Path(hass.config.path(DOMAIN, "widgets")),
            "hello",
            manifest + (GREETING_OPTION if with_option else "") + more,
            HELLO_RENDERER.format(greeting="Hi"),
        )

    await hass.async_add_executor_job(write)


async def restart(hass: HomeAssistant) -> None:
    """Read the packages and the stored dashboards again, as a restart does."""
    data = hass.data[DOMAIN]
    data.widgets = await async_load_registry(hass)
    assert data.widgets.errors == []
    data.dashboards = DashboardStore(hass, data.widgets)
    await data.dashboards.async_load()


async def library(call: Call) -> tuple[list[str], list[dict[str, Any]]]:
    """Return the names of the usable dashboards, and the broken ones."""
    result = (await call("bootstrap"))["result"]
    names = [dashboard["name"] for dashboard in result["dashboards"]]
    return names, result["brokenDashboards"]


async def media_names(hass: HomeAssistant) -> list[str]:
    source = OpenDisplayStudioMediaSource(hass)
    root = await source.async_browse_media(MediaSourceItem(hass, DOMAIN, "", None))
    assert root.children is not None
    return [child.title for child in root.children]


async def test_only_saving_adds_a_missing_fallback_to_storage(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    row = container("row", [widget_item("gauge")], layoutRules={"display": "flex"})
    original = stored("hall", [row])
    store_records(storage, deepcopy(original))
    await restart(hass)

    await call("create_dashboard", dashboard=dashboard_with([]))
    assert stored_records(storage)[0] == original
    saved = await call("update_dashboard", dashboard_id="hall", dashboard=original)
    assert saved["success"]
    await restart(hass)
    assert (await library(call))[1] == []
    widget = stored_records(storage)[0]["items"][0]["children"][0]["widget"]
    assert widget["fallbackSize"] == {"width": 240, "height": 160}


async def test_a_removed_option_keeps_the_dashboard_until_the_option_returns(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    original = hello_dashboard()
    before = json.dumps(original)
    store_records(storage, original, stored("kitchen", [text()]))
    await install_hello(hass, with_option=False)
    await restart(hass)

    names, broken = await library(call)
    assert names == ["Kitchen"]
    assert broken == [
        {
            "id": "hall",
            "name": "Hall",
            "updatedAt": "2026-01-02T00:00:00+00:00",
            "error": REMOVED_OPTION,
        }
    ]
    assert await media_names(hass) == ["Kitchen"]

    kitchen = {**stored("kitchen", [text(value="Changed")]), "name": "Kitchen 2"}
    saved = await call("update_dashboard", dashboard_id="kitchen", dashboard=kitchen)
    created = await call("create_dashboard", dashboard=dashboard_with([]))
    assert saved["success"]
    assert created["success"]
    assert json.dumps(stored_records(storage)[0]) == before

    await restart(hass)
    exported = await call("export_broken_dashboard", dashboard_id="hall")
    assert json.dumps(exported["result"]["record"]) == before

    await install_hello(hass, with_option=True)
    await restart(hass)
    names, broken = await library(call)
    assert names == ["Hall", "Kitchen 2", "Tree"]
    assert broken == []
    assert await media_names(hass) == ["Hall", "Kitchen 2"]
    assert json.dumps(stored_records(storage)[0]) == before


async def test_reloading_the_packages_breaks_and_recovers_a_dashboard(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    original = hello_dashboard()
    store_records(storage, original)
    await install_hello(hass, with_option=True)
    await restart(hass)
    assert (await library(call))[1] == []

    await install_hello(hass, with_option=False)
    reloaded = (await call("reload_widgets"))["result"]
    assert reloaded["dashboards"] == []
    assert [entry["error"] for entry in reloaded["brokenDashboards"]] == [
        REMOVED_OPTION
    ]
    await call("create_dashboard", dashboard=dashboard_with([]))
    assert stored_records(storage)[0] == original

    await install_hello(hass, with_option=True)
    reloaded = (await call("reload_widgets"))["result"]
    assert [entry["status"] for entry in reloaded["dashboards"]] == ["ready", "draft"]
    assert reloaded["brokenDashboards"] == []


async def test_an_inklet_for_a_newer_studio_leaves_its_dashboard_alone(
    hass: HomeAssistant,
    call: Call,
    storage: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(widgets, "INTEGRATION_VERSION", "0.4.0")
    await install_hello(hass, with_option=True, more="minStudioVersion: 0.5.0\n")
    store_records(storage, hello_dashboard())
    before = json.dumps(storage[STORAGE_KEY])

    registry = await async_reload_widgets(hass)
    data = hass.data[DOMAIN]
    data.dashboards = DashboardStore(hass, registry)
    await data.dashboards.async_load()

    assert [error.message for error in registry.errors] == [
        "needs OpenDisplay Studio 0.5.0 or newer; this is 0.4.0"
    ]
    assert await library(call) == (["Hall"], [])
    assert json.dumps(storage[STORAGE_KEY]) == before

    monkeypatch.setattr(widgets, "INTEGRATION_VERSION", "0.5.0")
    registry = await async_reload_widgets(hass)

    assert registry.errors == []
    assert "hello" in registry.widget_types
    assert await library(call) == (["Hall"], [])
    assert json.dumps(storage[STORAGE_KEY]) == before


async def test_a_reload_gives_a_dashboard_the_options_a_package_gained(
    hass: HomeAssistant, storage: dict[str, Any]
) -> None:
    store_records(storage, stored("hall", [widget_item("hello")]))
    await install_hello(hass, with_option=False)
    await restart(hass)

    await install_hello(hass, with_option=True)
    await async_reload_widgets(hass)

    dashboard = hass.data[DOMAIN].dashboards.get("hall")
    assert dashboard["items"][0]["widget"]["options"] == {"greeting": "Hi"}


async def test_saving_one_dashboard_leaves_the_records_of_the_others_alone(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    # Valid, but written before the modes and most of the display settings existed.
    old = stored("hall", [text()])
    store_records(storage, deepcopy(old))
    await restart(hass)

    await call("create_dashboard", dashboard=dashboard_with([]))

    assert stored_records(storage)[0] == old


async def test_only_a_valid_edit_replaces_a_broken_dashboard(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    original = hello_dashboard()
    store_records(storage, original)
    await install_hello(hass, with_option=False)
    await restart(hass)

    renamed = {**original, "name": "Renamed"}
    refused = await call("update_dashboard", dashboard_id="hall", dashboard=renamed)
    assert refused["error"]["code"] == "invalid_dashboard"
    assert stored_records(storage) == [original]
    assert [entry["name"] for entry in (await library(call))[1]] == ["Hall"]

    repaired = {**original, "items": [widget_item("hello")]}
    accepted = await call("update_dashboard", dashboard_id="hall", dashboard=repaired)
    assert accepted["result"]["dashboard"]["createdAt"] == original["createdAt"]
    assert await library(call) == (["Hall"], [])


async def test_a_broken_dashboard_is_removed_only_when_it_is_deleted(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    store_records(storage, hello_dashboard(), stored("kitchen", [text()]))
    await install_hello(hass, with_option=False)
    await restart(hass)

    assert (await call("delete_dashboard", dashboard_id="hall"))["success"]

    assert [record["id"] for record in stored_records(storage)] == ["kitchen"]
    assert await library(call) == (["Kitchen"], [])


@pytest.mark.parametrize("command", ["compose_preview", "send_to_device"])
async def test_a_broken_dashboard_is_neither_previewed_nor_sent(
    hass: HomeAssistant, call: Call, storage: dict[str, Any], command: str
) -> None:
    store_records(storage, hello_dashboard())
    await install_hello(hass, with_option=False)
    await restart(hass)

    response = await call(command, dashboard=hello_dashboard())

    assert response["error"] == {
        "code": "invalid_dashboard",
        "message": REMOVED_OPTION,
    }


async def test_the_media_source_says_that_a_dashboard_is_broken(
    hass: HomeAssistant, storage: dict[str, Any]
) -> None:
    store_records(storage, hello_dashboard())
    await install_hello(hass, with_option=False)
    await restart(hass)

    source = OpenDisplayStudioMediaSource(hass)
    with pytest.raises(Unresolvable) as raised:
        await source.async_resolve_media(MediaSourceItem(hass, DOMAIN, "hall", None))

    assert raised.value.translation_key == "dashboard_broken"
    with pytest.raises(BrowseError):
        await source.async_browse_media(MediaSourceItem(hass, DOMAIN, "hall", None))


@pytest.mark.parametrize(
    "record",
    [
        "not a dashboard",
        None,
        {"id": 7, "name": ["a"], "anything": {"else": 1.5}},
        # Valid, except that nothing could refer to it.
        {key: value for key, value in stored("x", []).items() if key != "id"},
        # A value of a type the check of the palette does not expect.
        {**stored("x", []), "display": {"width": 400, "height": 300, "palette": []}},
        stored("kitchen", []),
        # Deeper than a dashboard may be, and still something Home Assistant can store.
        stored("x", [widget_item("not-installed", options=nested(210))]),
    ],
    ids=[
        "text",
        "null",
        "wrong types",
        "no id",
        "odd palette",
        "id in use",
        "too deep",
    ],
)
async def test_a_record_of_any_shape_is_kept_exported_and_deleted(
    hass: HomeAssistant, call: Call, storage: dict[str, Any], record: Any
) -> None:
    store_records(storage, stored("kitchen", [text()]), record)
    await restart(hass)

    names, [broken] = await library(call)
    assert names == ["Kitchen"]
    assert broken["error"]

    await call("create_dashboard", dashboard=dashboard_with([]))
    assert stored_records(storage)[1] == record
    exported = await call("export_broken_dashboard", dashboard_id=broken["id"])
    assert exported["result"] == {"record": record}

    await call("delete_dashboard", dashboard_id=broken["id"])
    assert [entry["name"] for entry in stored_records(storage)] == ["Kitchen", "Tree"]


async def test_a_dashboard_gets_its_id_back_once_a_reload_finds_it_free(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    valid = {**stored("hall", [text()]), "name": "Second"}
    store_records(storage, hello_dashboard(), valid, stored("kitchen", [text()]))
    await install_hello(hass, with_option=False)
    await restart(hass)
    names, broken = await library(call)
    assert names == ["Kitchen"]
    assert [entry["name"] for entry in broken] == ["Hall", "Second"]
    assert broken[0]["id"] == "hall"

    await call("delete_dashboard", dashboard_id="hall")
    reloaded = (await call("reload_widgets"))["result"]

    assert reloaded["brokenDashboards"] == []
    assert [(entry["id"], entry["name"]) for entry in reloaded["dashboards"]] == [
        ("kitchen", "Kitchen"),
        ("hall", "Second"),
    ]
    assert await media_names(hass) == ["Kitchen", "Second"]
    assert [record["name"] for record in stored_records(storage)] == [
        "Second",
        "Kitchen",
    ]


async def test_a_save_keeps_whatever_else_the_storage_holds(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    store_records(storage, stored("kitchen", [text()]))
    storage[STORAGE_KEY]["data"]["later"] = {"schedule": [1, 2]}
    await restart(hass)

    await call("create_dashboard", dashboard=dashboard_with([]))

    assert len(stored_records(storage)) == 2
    assert storage[STORAGE_KEY]["data"]["later"] == {"schedule": [1, 2]}


async def test_dashboards_that_are_not_a_list_are_kept_too(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    content = {"hall": stored("hall", [])}
    store_records(storage)
    storage[STORAGE_KEY]["data"]["dashboards"] = content
    await restart(hass)

    await call("create_dashboard", dashboard=dashboard_with([]))

    assert stored_records(storage)[0] == content


async def test_only_a_broken_dashboard_has_a_record_to_export(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    store_records(storage, stored("kitchen", [text()]))
    await restart(hass)

    for dashboard_id in ("kitchen", "unknown"):
        response = await call("export_broken_dashboard", dashboard_id=dashboard_id)
        assert response["error"]["code"] == "not_found"


async def test_a_font_of_a_broken_dashboard_is_in_use(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    broken = hello_dashboard()
    broken["items"].append(text(font="ppb.ttf"))
    store_records(storage, broken)
    await install_hello(hass, with_option=False)
    await restart(hass)

    fonts = (await call("list_fonts"))["result"]["fonts"]
    [used] = [font for font in fonts if font["name"] == "ppb.ttf"]
    assert used["usedBy"] == [{"id": "hall", "name": "Hall"}]
    refused = await call("delete_font", name="ppb.ttf")
    assert refused["error"]["code"] == "font_in_use"


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_a_failed_setup_leaves_every_dashboard_as_it_was(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store_records(
        hass_storage, stored("hall", [text()]), {**stored("den", []), "status": "draft"}
    )
    before = deepcopy(hass_storage[STORAGE_KEY])

    def missing_dependency(*_args: Any, **_options: Any) -> None:
        raise ImportError("odl_layout")

    with monkeypatch.context() as patch:
        patch.setattr(opendisplay_studio, "OdlRenderService", missing_dependency)
        assert not await async_setup_component(hass, DOMAIN, {})
    assert hass_storage[STORAGE_KEY] == before

    # Home Assistant tries a failed integration again only after a restart.
    assert await opendisplay_studio.async_setup(hass, {})
    await hass.async_block_till_done()
    dashboards = hass.data[DOMAIN].dashboards
    assert dashboards.broken() == []
    assert {entry["name"]: entry["status"] for entry in dashboards.list()} == {
        "Den": "draft",
        "Hall": "ready",
    }
    assert hass_storage[STORAGE_KEY] == before


async def test_a_dependency_that_fails_during_the_check_does_not_mark_dashboards(
    hass: HomeAssistant, storage: dict[str, Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    store_records(storage, stored("hall", [text()]))

    def missing_dependency(*_args: Any) -> None:
        raise ImportError("odl_layout")

    monkeypatch.setattr(
        "custom_components.opendisplay_studio.dashboards.validate_items",
        missing_dependency,
    )
    with pytest.raises(ImportError):
        await restart(hass)

    assert stored_records(storage) == [stored("hall", [text()])]
