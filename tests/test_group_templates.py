"""The groups that the user saved as templates."""

from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.helpers.storage import Store
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components import opendisplay_studio
from custom_components.opendisplay_studio import group_templates, widgets
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import DashboardStore
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.group_templates import (
    TEMPLATES_KEY,
    GroupTemplates,
)
from custom_components.opendisplay_studio.stored_file import SaveUnconfirmedError
from custom_components.opendisplay_studio.widget_reload import async_reload_widgets

from .test_broken_dashboards import install_hello
from .test_group_files import LARGE, PHOTO, card, exported, image
from .test_items import container, dashboard, text
from .test_versions import DISK_METHODS
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Client = Any
    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Item = dict[str, Any]

ENTITY = "sensor.garden"


def block(*children: Item) -> Item:
    return container("g", list(children) or [text()], name="Block", grouped=True)


def record(template_id: str = "one", **fields: Any) -> dict[str, Any]:
    """Return a template as the storage holds it."""
    return {
        "id": template_id,
        "name": template_id.title(),
        "createdAt": "2026-01-01T00:00:00+00:00",
        "updatedAt": "2026-01-01T00:00:00+00:00",
        "file": exported(block()),
        **fields,
    }


def store(
    storage: dict[str, Any], *records: Any, version: int = 1, **more: Any
) -> None:
    storage[TEMPLATES_KEY] = {
        "version": version,
        "minor_version": 1,
        "key": TEMPLATES_KEY,
        "data": {"templates": list(records), **more},
    }


def records(storage: dict[str, Any]) -> list[Any]:
    found: list[Any] = storage[TEMPLATES_KEY]["data"]["templates"]
    return found


async def restart(studio: OpenDisplayStudioData, hass: HomeAssistant) -> GroupTemplates:
    """Read the file again, as a restart does."""
    studio.group_templates = GroupTemplates(hass, studio.widgets)
    await studio.group_templates.async_load()
    return studio.group_templates


async def save(call: Call, name: str = "Weather", **fields: Any) -> dict[str, Any]:
    return await call(
        "save_group_template", name=name, **{"file": exported(block()), **fields}
    )


async def saved_id(call: Call, name: str = "Weather", **fields: Any) -> str:
    response = await save(call, name, **fields)
    assert response["success"], response
    template_id: str = response["result"]["template"]["id"]
    return template_id


def code(response: dict[str, Any]) -> str:
    assert response["success"] is False
    return str(response["error"]["code"])


def names(templates: GroupTemplates) -> list[str]:
    return [entry["name"] for entry in templates.list()]


class TestSaving:
    async def test_a_template_survives_a_restart_and_can_be_inserted(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
    ) -> None:
        file = exported(block(card(), text()))

        template = (await save(call, " Weather ", file=file))["result"]["template"]

        assert template == {
            "id": template["id"],
            "name": "Weather",
            "width": file["group"]["width"],
            "height": file["group"]["height"],
        }
        templates = await restart(studio, hass)
        assert templates.list() == [template]
        found = await call("get_group_template", template_id=template["id"])
        kept = found["result"]["file"]
        assert kept["group"] == {**file["group"], "name": "Weather"}
        assert kept["display"] == LARGE
        plan = (await call("prepare_group", file=kept, display=LARGE))["result"]
        assert plan["group"] == kept["group"]
        assert plan["adjusted"] is False

    async def test_a_name_that_exists_is_refused(self, call: Call) -> None:
        first = await saved_id(call, "Weather")
        second = await saved_id(call, "Garden")

        assert code(await save(call, " wEATHER")) == "name_exists"
        response = await call(
            "rename_group_template", template_id=second, name="Weather"
        )
        assert code(response) == "name_exists"
        # Its own name in other letters is no other one.
        response = await call(
            "rename_group_template", template_id=first, name="WEATHER"
        )
        assert response["result"]["template"]["name"] == "WEATHER"

    @pytest.mark.parametrize("name", ["", "  ", "x" * 101])
    async def test_a_name_that_cannot_be(self, call: Call, name: str) -> None:
        assert code(await save(call, name)) == "invalid_name"

    async def test_only_so_many(
        self,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
        hass_storage: dict[str, Any],
    ) -> None:
        assert group_templates.MAX_TEMPLATES == 100
        monkeypatch.setattr(group_templates, "MAX_TEMPLATES", 2)
        store(hass_storage)
        await save(call, "One")
        await save(call, "Two")

        assert code(await save(call, "Three")) == "too_many_templates"
        assert len(records(hass_storage)) == 2

    async def test_a_group_that_is_too_large(
        self, call: Call, hass_storage: dict[str, Any]
    ) -> None:
        texts = [text(f"t{index}") for index in range(200)]
        for item in texts:
            item["primitive"]["value"] = "x" * 4000

        response = await save(call, file=exported(block(*texts)))

        assert code(response) == "template_too_large"
        assert TEMPLATES_KEY not in hass_storage

    @pytest.mark.parametrize(
        ("file", "expected"),
        [
            ({"format": "opendisplay-studio-dashboard"}, "file_is_dashboard"),
            ({"hello": "world"}, "not_a_group_file"),
            (None, "not_a_group_file"),
            ({**exported(block()), "version": 2}, "file_too_new"),
            ({**exported(block()), "display": {}}, "invalid_group"),
            (
                {**exported(block()), "group": {**block(), "region": "a"}},
                "invalid_group",
            ),
        ],
    )
    async def test_a_file_that_is_no_use(
        self, call: Call, file: object, expected: str
    ) -> None:
        assert code(await save(call, file=file)) == expected

    async def test_what_was_chosen_in_the_review_is_in_the_template(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        hass.states.async_set("sensor.balcony", "21")
        file = exported(block(card(), image()))
        plan = (await call("prepare_group", file=file, display=LARGE))["result"]
        [address] = plan["report"]["webAddresses"]
        [entity] = plan["entities"]["entities"]
        choices = {
            "leaveOut": [address["id"]],
            "entities": {entity["id"]: "sensor.balcony"},
        }

        template_id = await saved_id(call, file=file, choices=choices)

        found = await call("get_group_template", template_id=template_id)
        kept = json.dumps(found["result"]["file"])
        assert "sensor.balcony" in kept
        assert ENTITY not in kept
        assert PHOTO not in kept
        # The template has the size it was made for, whatever display is open.
        assert found["result"]["file"]["display"] == LARGE

    async def test_a_save_that_did_not_reach_the_disk_changes_nothing(
        self, studio: OpenDisplayStudioData, call: Call
    ) -> None:
        with patch.object(
            group_templates, "async_save_confirmed", side_effect=SaveUnconfirmedError
        ):
            assert code(await save(call)) == "save_unconfirmed"
        assert studio.group_templates.list() == []

    async def test_a_disk_that_takes_nothing_changes_nothing(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
        tmp_path: Path,
    ) -> None:
        hass.config.config_dir = str(tmp_path)
        file = tmp_path / ".storage" / TEMPLATES_KEY
        with monkeypatch.context() as patched:
            for name, method in DISK_METHODS.items():
                patched.setattr(Store, name, method)
            template_id = await saved_id(call)
            # Nobody can put a file where a folder is, not even an administrator.
            kept = file.rename(file.with_name("kept"))
            file.mkdir()
            (file / "something").touch()

            assert code(await save(call, "Hall")) == "save_unconfirmed"
            deleted = await call("delete_group_template", template_id=template_id)
            assert code(deleted) == "save_unconfirmed"
            assert names(studio.group_templates) == ["Weather"]

            (file / "something").unlink()
            file.rmdir()
            kept.rename(file)
            assert names(await restart(studio, hass)) == ["Weather"]
            await saved_id(call, "Hall")
            assert names(await restart(studio, hass)) == ["Hall", "Weather"]


class TestChanging:
    async def test_rename_and_delete(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
    ) -> None:
        template_id = await saved_id(call)

        await call("rename_group_template", template_id=template_id, name="Hall")
        found = await call("get_group_template", template_id=template_id)
        assert found["result"]["file"]["group"]["name"] == "Hall"
        assert names(await restart(studio, hass)) == ["Hall"]

        await call("delete_group_template", template_id=template_id)
        assert names(await restart(studio, hass)) == []

    @pytest.mark.parametrize(
        ("command", "fields"),
        [
            ("rename_group_template", {"name": "Hall"}),
            ("delete_group_template", {}),
            ("get_group_template", {}),
        ],
    )
    async def test_one_that_is_gone(
        self, call: Call, command: str, fields: dict[str, str]
    ) -> None:
        response = await call(command, template_id="gone", **fields)
        assert code(response) == "not_found"

    async def test_a_dashboard_keeps_what_was_inserted(
        self, studio: OpenDisplayStudioData, call: Call
    ) -> None:
        template_id = await saved_id(call)
        found = await call("get_group_template", template_id=template_id)
        made = dashboard([found["result"]["file"]["group"]])
        before = await studio.dashboards.async_create(made)

        await call("rename_group_template", template_id=template_id, name="Hall")
        await call("delete_group_template", template_id=template_id)

        assert studio.dashboards.get(before["id"]) == before

    async def test_a_rename_keeps_what_a_newer_version_added(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        hass_storage: dict[str, Any],
    ) -> None:
        store(hass_storage, record(color="red"), record("two"), later={"a": 1})
        await restart(studio, hass)

        await call("rename_group_template", template_id="one", name="Hall")

        assert hass_storage[TEMPLATES_KEY]["data"]["later"] == {"a": 1}
        renamed, other = records(hass_storage)
        assert renamed["color"] == "red"
        assert renamed["name"] == "Hall"
        assert renamed["updatedAt"] > renamed["createdAt"]
        assert other == record("two", file=other["file"])


class TestDamaged:
    @pytest.mark.parametrize(
        "damaged",
        [
            record("bad", file=None),
            record("bad", file={**exported(block()), "version": 2}),
            record("bad", file={**exported(block()), "group": {"kind": "container"}}),
            record("bad", name=7),
            {"id": "bad"},
            "text",
            None,
        ],
    )
    async def test_an_entry_that_cannot_be_used_is_kept(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        hass_storage: dict[str, Any],
        damaged: Any,
    ) -> None:
        store(hass_storage, damaged, record())
        templates = await restart(studio, hass)

        broken = [entry for entry in templates.list() if "error" in entry]
        assert len(broken) == 1
        assert broken[0]["error"]
        await save(call)

        assert records(hass_storage)[0] == damaged
        assert len(records(hass_storage)) == 3
        response = await call(
            "rename_group_template", template_id=broken[0]["id"], name="Hall"
        )
        assert code(response) == "template_broken"
        found = await call("get_group_template", template_id=broken[0]["id"])
        assert found["result"] == {"record": damaged}
        await call("delete_group_template", template_id=broken[0]["id"])
        assert len(records(hass_storage)) == 2

    async def test_two_with_the_same_id(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
    ) -> None:
        store(hass_storage, record(), record(name="Other"))
        listed = (await restart(studio, hass)).list()
        assert len({entry["id"] for entry in listed}) == 2
        assert [entry["name"] for entry in listed if "error" in entry] == ["Other"]

    @pytest.mark.parametrize("data", [{}, {"templates": {}}, "newer"])
    async def test_a_file_that_cannot_be_read_is_not_written_over(
        self,
        hass: HomeAssistant,
        call: Call,
        hass_storage: dict[str, Any],
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
        *,
        data: Any,
    ) -> None:
        store(hass_storage, record(), version=2 if data == "newer" else 1)
        if data != "newer":
            hass_storage[TEMPLATES_KEY]["data"] = data
        before = json.dumps(hass_storage[TEMPLATES_KEY])

        templates = await restart(hass.data[DOMAIN], hass)

        assert not templates.is_readable
        assert code(await save(call)) == "templates_unreadable"
        assert json.dumps(hass_storage[TEMPLATES_KEY]) == before
        _, news = await listen(await hass_ws_client())
        assert news == {"templates": [], "error": "templates_unreadable"}

    async def test_an_inklet_that_is_gone_or_new(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
        tmp_path: Any,
    ) -> None:
        """A removed one keeps its place, and an option that is gone breaks it."""
        monkeypatch.setattr(widgets, "BUILTIN_WIDGET_DIRECTORY", tmp_path)
        await install_hello(hass, with_option=True)
        await async_reload_widgets(hass)
        hello = widget_item("hello", options={"greeting": "Welcome"})
        template_id = await saved_id(call, file=exported_here(studio, block(hello)))

        await install_hello(hass, with_option=False)
        await async_reload_widgets(hass)
        [entry] = studio.group_templates.list()
        assert "greeting" in entry["error"]
        await install_hello(hass, with_option=True)
        await async_reload_widgets(hass)

        assert "error" not in studio.group_templates.list()[0]
        studio.widgets = widgets.DEFAULT_REGISTRY
        studio.group_templates.revalidate(studio.widgets)
        assert "error" not in studio.group_templates.list()[0]
        found = await call("get_group_template", template_id=template_id)
        file = found["result"]["file"]
        plan = (await call("prepare_group", file=file, display=LARGE))["result"]
        assert plan["report"]["missingWidgets"] == ["hello"]


def exported_here(studio: OpenDisplayStudioData, group: Item) -> dict[str, Any]:
    value = dashboard([group])
    value["display"] |= LARGE
    return opendisplay_studio.dashboard_files.export_group_file(
        opendisplay_studio.dashboards.validate_dashboard(value, studio.widgets)
    )


async def listen(client: Client) -> tuple[Client, dict[str, Any]]:
    await client.send_json_auto_id(
        {"type": "opendisplay_studio/subscribe_group_templates"}
    )
    assert (await client.receive_json())["success"]
    news: dict[str, Any] = (await client.receive_json())["event"]
    return client, news


class TestPanels:
    async def test_every_open_panel_hears_of_a_change(
        self,
        call: Call,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
    ) -> None:
        panels = []
        for _ in range(2):
            client, news = await listen(await hass_ws_client())
            assert news == {"templates": []}
            panels.append(client)

        template_id = await saved_id(call)
        await call("rename_group_template", template_id=template_id, name="Hall")
        await call("delete_group_template", template_id=template_id)

        for client in panels:
            told = [(await client.receive_json())["event"] for _ in range(3)]
            assert [
                [entry["name"] for entry in news["templates"]] for news in told
            ] == [["Weather"], ["Hall"], []]

    async def test_a_panel_that_left_is_not_told(
        self,
        call: Call,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
    ) -> None:
        client, _ = await listen(await hass_ws_client())
        await client.send_json_auto_id(
            {"type": "unsubscribe_events", "subscription": 1}
        )
        assert (await client.receive_json())["success"]
        await save(call)
        await client.send_json_auto_id({"type": "ping"})
        assert (await client.receive_json())["type"] == "pong"

    @pytest.mark.parametrize(
        ("command", "fields"),
        [
            ("subscribe_group_templates", {}),
            ("save_group_template", {"name": "A", "file": {}}),
            ("get_group_template", {"template_id": "one"}),
            ("rename_group_template", {"template_id": "one", "name": "A"}),
            ("delete_group_template", {"template_id": "one"}),
        ],
    )
    @pytest.mark.usefixtures("studio")
    async def test_only_for_administrators(
        self,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
        hass_read_only_access_token: str,
        command: str,
        fields: dict[str, Any],
    ) -> None:
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        message = {"type": f"opendisplay_studio/{command}", **fields}
        await client.send_json_auto_id(message)
        assert code(await client.receive_json()) == "unauthorized"


async def test_the_problem_report_only_counts_them(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    hass_storage: dict[str, Any],
) -> None:
    store(hass_storage, record(name="Secret"), record("bad", file="Secret"))
    await restart(studio, hass)

    entry = MockConfigEntry(domain=DOMAIN)
    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["groupTemplates"] == {"count": 2, "broken": 1, "readable": True}
    assert "Secret" not in json.dumps(report)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_they_are_read_at_the_start(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def no_panel(_hass: HomeAssistant) -> None:
        """The panel needs the frontend."""

    monkeypatch.setattr(opendisplay_studio, "async_register_panel", no_panel)
    store(hass_storage, record())

    assert await async_setup_component(hass, DOMAIN, {})

    assert names(hass.data[DOMAIN].group_templates) == ["One"]
    assert isinstance(hass.data[DOMAIN].dashboards, DashboardStore)
