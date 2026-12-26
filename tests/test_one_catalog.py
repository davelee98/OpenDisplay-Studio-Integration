"""Reloads of the widgets wait for each other, and every open panel hears of them."""

from __future__ import annotations

import asyncio
import re
import sys
import threading
from dataclasses import dataclass, field
from pathlib import Path
from types import ModuleType
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.exceptions import HomeAssistantError

from custom_components.opendisplay_studio import widget_reload
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.widget_reload import (
    async_register_reload_service,
    async_reload_widgets,
    installed_widgets_path,
)
from custom_components.opendisplay_studio.widgets import WidgetRegistry
from custom_components.opendisplay_studio.widgets.manifest import (
    MANIFEST_SCHEMA,
    ManifestError,
    package_path,
    parse_manifest,
)
from scripts.widget_schema import LEAF_RULES

from .test_items import dashboard
from .test_widgets import HELLO_MANIFEST, HELLO_RENDERER, package, widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine, Iterator

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Client = Any


@dataclass
class Load:
    """One run of the loader, which has read the files and waits for its end."""

    begun: threading.Event = field(default_factory=threading.Event)
    end: threading.Event = field(default_factory=threading.Event)
    error: Exception | None = None


class Loads:
    """The runs of the loader in their order. A test ends each of them."""

    def __init__(self) -> None:
        self.all = [Load() for _ in range(5)]
        self.count = 0
        self._load = WidgetRegistry.from_directories

    def __call__(self, *arguments: Any) -> WidgetRegistry:
        load = self.all[self.count]
        self.count += 1
        registry = self._load(*arguments)
        load.begun.set()
        assert load.end.wait(10)
        if load.error:
            raise load.error
        return registry

    async def begun(self, index: int) -> None:
        assert await asyncio.to_thread(self.all[index].begun.wait, 10)

    def end(self, index: int, error: Exception | None = None) -> None:
        self.all[index].error = error
        self.all[index].end.set()


@pytest.fixture
def loads(monkeypatch: pytest.MonkeyPatch) -> Iterator[Loads]:
    found = Loads()
    monkeypatch.setattr(WidgetRegistry, "from_directories", found)
    yield found
    for load in found.all:
        load.end.set()


async def install(hass: HomeAssistant, widget_id: str) -> None:
    await hass.async_add_executor_job(
        package,
        installed_widgets_path(hass),
        widget_id,
        HELLO_MANIFEST.format(widget_id=widget_id),
        HELLO_RENDERER.format(greeting="Hi"),
    )


def ask(hass: HomeAssistant) -> asyncio.Task[WidgetRegistry]:
    return asyncio.create_task(async_reload_widgets(hass))


async def settle() -> None:
    """Let a second run begin, if there is one that does not wait."""
    await asyncio.sleep(0.05)


@pytest.mark.usefixtures("studio")
class TestReloadsAtOnce:
    async def test_the_older_of_two_does_not_win(
        self, hass: HomeAssistant, loads: Loads
    ) -> None:
        first = ask(hass)
        await loads.begun(0)
        await install(hass, "hello")
        second = ask(hass)
        await settle()

        # The second would end before the first if it did not wait.
        loads.end(1)
        await settle()
        loads.end(0)
        old, new = await asyncio.gather(first, second)

        assert "hello" not in old.widget_types
        assert "hello" in new.widget_types
        assert hass.data[DOMAIN].widgets is new

    async def test_those_who_wait_share_one_run(
        self, hass: HomeAssistant, loads: Loads
    ) -> None:
        first = ask(hass)
        await loads.begun(0)
        await install(hass, "hello")
        second = ask(hass)
        await settle()
        await install(hass, "hello2")
        third = ask(hass)
        await settle()
        assert loads.count == 1

        loads.end(0)
        loads.end(1)
        await first
        shared = await second

        assert await third is shared
        assert {"hello", "hello2"} <= shared.widget_types
        assert loads.count == 2

    async def test_who_asks_while_the_files_are_read_gets_another_run(
        self, hass: HomeAssistant, loads: Loads
    ) -> None:
        """Even in the shared run: the files may have changed since it read them."""
        waiting = [ask(hass)]
        await loads.begun(0)
        waiting.append(ask(hass))
        await settle()
        loads.end(0)
        await loads.begun(1)
        await install(hass, "hello")
        last = ask(hass)
        await settle()
        loads.end(1)
        loads.end(2)

        await asyncio.gather(*waiting)
        assert "hello" in (await last).widget_types
        assert hass.data[DOMAIN].widgets is await last
        assert loads.count == 3

    async def test_two_that_begin_together_need_one_run(
        self, hass: HomeAssistant, loads: Loads
    ) -> None:
        loads.end(0)
        loads.end(1)

        first, second = await asyncio.gather(ask(hass), ask(hass))

        assert first is second
        assert loads.count == 1

    async def test_one_that_fails_does_not_stop_the_next(
        self, hass: HomeAssistant, loads: Loads
    ) -> None:
        before = hass.data[DOMAIN].widgets
        first = ask(hass)
        await loads.begun(0)
        waiting = [ask(hass), ask(hass)]
        await settle()

        loads.end(0, OSError("no such disk"))
        with pytest.raises(HomeAssistantError):
            await first
        assert hass.data[DOMAIN].widgets is before
        loads.end(1, OSError("still not there"))
        # Everybody who waited for the same run hears that it failed.
        for reload in waiting:
            with pytest.raises(HomeAssistantError):
                await reload
        loads.end(2)

        assert await ask(hass) is hass.data[DOMAIN].widgets

    async def test_one_that_never_ends_gives_way(
        self,
        hass: HomeAssistant,
        loads: Loads,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """A package can hang while it loads. Repaired, it loads without a restart."""
        monkeypatch.setattr(widget_reload, "LOAD_LIMIT_SECONDS", 0.1)
        hangs = ask(hass)
        await loads.begun(0)
        with pytest.raises(HomeAssistantError):
            await hangs

        monkeypatch.setattr(widget_reload, "LOAD_LIMIT_SECONDS", 10)
        loads.end(1)
        repaired = await ask(hass)
        # What was given up may end after all, and then changes nothing any more.
        loads.end(0)
        await settle()

        assert hass.data[DOMAIN].widgets is repaired

    async def test_nobody_is_sent_to_a_folder_when_none_was_read(
        self,
        hass: HomeAssistant,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """That of all packages would be the wrong one to delete."""
        free = threading.Event()
        monkeypatch.setattr(widget_reload, "LOAD_LIMIT_SECONDS", 0.1)
        monkeypatch.setattr(
            WidgetRegistry, "from_directories", lambda *_: free.wait(10)
        )

        with pytest.raises(HomeAssistantError) as caught:
            await ask(hass)

        free.set()
        assert caught.value.translation_key == "reload_busy"
        assert caught.value.translation_placeholders == {"seconds": "0.1"}
        assert "too busy or its disk too slow" in caplog.text
        assert "elete" not in caplog.text
        assert str(installed_widgets_path(hass)) not in caplog.text

    async def test_a_caller_that_goes_away_stops_nothing_for_the_others(
        self, hass: HomeAssistant, loads: Loads
    ) -> None:
        first = ask(hass)
        await loads.begun(0)
        gone = ask(hass)
        stays = ask(hass)
        await settle()

        for caller in (first, gone):
            caller.cancel()
            with pytest.raises(asyncio.CancelledError):
                await caller
        await settle()
        # The one that nobody waits for goes on, so the next one still has to wait.
        assert loads.count == 1
        loads.end(0)
        loads.end(1)

        assert await stays is hass.data[DOMAIN].widgets


HANGS = """
import sys

sys.modules["hanging_test"].end.wait(10)
"""


@pytest.mark.usefixtures("studio")
class TestAPackageThatHangs:
    @pytest.fixture(autouse=True)
    async def hanging(
        self, hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
    ) -> AsyncIterator[None]:
        """A package between two good ones, whose code does not end."""
        module: Any = ModuleType("hanging_test")
        module.end = threading.Event()
        monkeypatch.setitem(sys.modules, module.__name__, module)
        monkeypatch.setattr(widget_reload, "LOAD_LIMIT_SECONDS", 1)
        for widget_id in ("a", "hangs", "z"):
            await install(hass, widget_id)
        folder = installed_widgets_path(hass) / "hangs"
        (folder / "renderer.py").write_text(HANGS, encoding="utf-8")
        yield
        module.end.set()

    async def test_is_named_in_the_log_and_by_the_action(
        self, hass: HomeAssistant, caplog: pytest.LogCaptureFixture
    ) -> None:
        async_register_reload_service(hass)
        before = hass.data[DOMAIN].widgets

        with pytest.raises(HomeAssistantError) as caught:
            await hass.services.async_call(DOMAIN, "reload_widgets", blocking=True)

        assert caught.value.translation_key == "reload_hangs"
        assert caught.value.translation_placeholders == {
            "folder": "hangs",
            "path": str(installed_widgets_path(hass) / "hangs"),
            "seconds": "1",
        }
        assert hass.data[DOMAIN].widgets is before
        assert (
            "Loading the widget packages was given up after 1 seconds, while it read "
            f"{installed_widgets_path(hass) / 'hangs'}. No widget was changed"
            in caplog.text
        )

    async def test_is_named_to_the_panel(self, call: Call) -> None:
        error = (await call("reload_widgets"))["error"]

        assert error["code"] == "reload_failed"
        assert error["translation_placeholders"]["folder"] == "hangs"


async def test_the_log_says_why_nothing_could_be_loaded(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    loads: Loads,
    caplog: pytest.LogCaptureFixture,
) -> None:
    loads.end(0, PermissionError("not allowed"))

    with pytest.raises(HomeAssistantError):
        await async_reload_widgets(hass)

    assert "No widget was changed" in caplog.text
    assert "not allowed" in caplog.text


async def listen(client: Client) -> str:
    """Listen to the widgets, and return which catalog there is."""
    await client.send_json_auto_id({"type": "opendisplay_studio/subscribe_widgets"})
    assert (await client.receive_json())["success"]
    return await heard(client)


async def heard(client: Client) -> str:
    event = (await client.receive_json())["event"]
    assert set(event) == {"widgetsRevision"}
    revision: str = event["widgetsRevision"]
    return revision


@pytest.mark.usefixtures("studio")
class TestPanels:
    async def test_every_open_panel_hears_of_a_reload_by_the_action(
        self, hass: HomeAssistant, hass_ws_client: Callable[..., Any], call: Call
    ) -> None:
        panels = [await hass_ws_client(), await hass_ws_client()]
        before = {await listen(panel) for panel in panels}
        assert before == {(await call("bootstrap"))["result"]["widgetsRevision"]}
        async_register_reload_service(hass)
        await install(hass, "hello")

        await hass.services.async_call(DOMAIN, "reload_widgets", blocking=True)
        after = {await heard(panel) for panel in panels}

        assert len(after) == 1
        assert after != before
        result = (await call("list_widgets", language="de"))["result"]
        assert {result["widgetsRevision"]} == after
        assert "hello" in {widget["id"] for widget in result["widgets"]}

    async def test_the_list_is_the_answer_of_the_last_reload_and_loads_nothing(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        await install(hass, "hello")
        options = {"unknown": 1}
        stored = dashboard([widget_item("hello", options=options)])
        assert (await call("create_dashboard", dashboard=stored))["success"]
        await hass.async_add_executor_job(
            package,
            installed_widgets_path(hass),
            "bad",
            "api: 2",
            "",
        )
        reloaded = (await call("reload_widgets", language="de"))["result"]
        assert reloaded["widgetErrors"]
        assert reloaded["brokenDashboards"]
        await install(hass, "later")

        assert (await call("list_widgets", language="de"))["result"] == reloaded

    async def test_who_reloads_hears_of_it_before_the_answer(
        self, hass_ws_client: Callable[..., Any]
    ) -> None:
        """The answer names the same catalog, so a panel knows that it has it."""
        client = await hass_ws_client()
        await listen(client)
        await client.send_json_auto_id({"type": "opendisplay_studio/reload_widgets"})

        revision = await heard(client)
        answer = await client.receive_json()

        assert answer["result"]["widgetsRevision"] == revision

    async def test_a_panel_that_left_hears_nothing_more(
        self, hass: HomeAssistant, hass_ws_client: Callable[..., Any]
    ) -> None:
        client = await hass_ws_client()
        await listen(client)
        await client.send_json_auto_id(
            {"type": "unsubscribe_events", "subscription": 1}
        )
        assert (await client.receive_json())["success"]
        await async_reload_widgets(hass)
        await client.send_json_auto_id({"type": "ping"})
        assert (await client.receive_json())["type"] == "pong"

    @pytest.mark.parametrize("command", ["subscribe_widgets", "list_widgets"])
    async def test_only_for_administrators(
        self,
        hass_ws_client: Callable[..., Any],
        hass_read_only_access_token: str,
        command: str,
    ) -> None:
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        await client.send_json_auto_id({"type": f"opendisplay_studio/{command}"})
        assert (await client.receive_json())["error"]["code"] == "unauthorized"

    async def test_a_reload_that_fails_has_a_code_and_tells_nobody(
        self, hass_ws_client: Callable[..., Any], loads: Loads
    ) -> None:
        client = await hass_ws_client()
        await listen(client)
        loads.end(0, OSError("no such disk"))

        await client.send_json_auto_id({"type": "opendisplay_studio/reload_widgets"})

        assert (await client.receive_json())["error"]["code"] == "reload_failed"


INSIDE = [
    "renderer.py",
    "./renderer.py",
    "code/draw.py",
    "./code/draw.py",
    "code//draw.py",
    "..draw.py",
    "draw..py",
    "...",
]
OUTSIDE = [
    "../x.py",
    "../../x.py",
    "code/../../x.py",
    "code/../draw.py",
    "..",
    "code/..",
    "/x.py",
    "//x.py",
    "C:/x.py",
    "C:x.py",
    "code\\draw.py",
    "..\\x.py",
]


class TestFilesOfAPackage:
    """The code of a package stays in its folder."""

    @pytest.mark.parametrize("role", ["renderer", "provider"])
    @pytest.mark.parametrize("path", OUTSIDE)
    def test_a_path_that_leaves_the_folder_is_refused(
        self, role: str, path: str
    ) -> None:
        manifest = {**hello(), role: path}

        with pytest.raises(ManifestError, match=rf"hello/widget\.yml: {role}: ") as err:
            parse_manifest(manifest, "hello")

        assert err.value.field == role

    async def test_nothing_outside_the_folder_runs(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
    ) -> None:
        ran = tmp_path / "ran"
        await install(hass, "good")
        await install(hass, "hello")
        folder = installed_widgets_path(hass)
        code = f"open({str(ran)!r}, 'w').close()\n{HELLO_RENDERER}"
        (folder / "x.py").write_text(code.format(greeting="Hi"), encoding="utf-8")
        with (folder / "hello" / "widget.yml").open("a", encoding="utf-8") as manifest:
            manifest.write("renderer: ../x.py\n")

        await async_reload_widgets(hass)

        assert not ran.exists()
        assert "good" in studio.widgets.widget_types
        assert [error.as_dict() for error in studio.widgets.errors] == [
            {
                "folder": "hello",
                "message": "hello/widget.yml: renderer: must be a path inside the "
                "folder of the package, written with /",
                "origin": "user",
            }
        ]

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize("path", ["code/draw.py", "./code/draw.py", "./draw.py"])
    async def test_a_package_with_its_code_in_a_folder_still_loads(
        self, hass: HomeAssistant, path: str
    ) -> None:
        await install(hass, "hello")
        folder = installed_widgets_path(hass) / "hello"
        (folder / path).parent.mkdir(exist_ok=True)
        (folder / "renderer.py").rename(folder / path)
        with (folder / "widget.yml").open("a", encoding="utf-8") as manifest:
            manifest.write(f"renderer: {path}\n")

        assert "hello" in (await async_reload_widgets(hass)).widget_types

    @pytest.mark.parametrize(
        ("path", "is_inside"),
        [*((path, True) for path in INSIDE), *((path, False) for path in OUTSIDE)],
    )
    def test_an_editor_says_the_same_as_the_loader(
        self, path: str, *, is_inside: bool
    ) -> None:
        rule = LEAF_RULES[package_path]

        assert MANIFEST_SCHEMA.schema["renderer"] is package_path
        assert MANIFEST_SCHEMA.schema["provider"] is package_path
        assert bool(re.search(rule["pattern"], path)) is is_inside
        manifest = {**hello(), "renderer": path}
        if is_inside:
            assert parse_manifest(manifest, "hello")["renderer"] == path


def hello() -> dict[str, Any]:
    layout = {"width": 200, "height": 100}
    return {
        "api": 1,
        "id": "hello",
        "name": "Hello",
        "version": "1.0.0",
        "description": "Says hello.",
        "icon": "mdi:hand-wave",
        "layout": {"defaultSize": layout, "minSize": layout},
    }
