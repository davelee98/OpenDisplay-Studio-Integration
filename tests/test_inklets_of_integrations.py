"""Other integrations bring Inklets, and none of them can harm Studio or another one."""

from __future__ import annotations

import asyncio
import logging
import math
import threading
from collections import Counter
from contextlib import suppress
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import (
    ConfigEntryDisabler,
    ConfigEntryState,
    OperationNotAllowed,
)
from homeassistant.const import EVENT_COMPONENT_LOADED
from homeassistant.core import callback
from homeassistant.loader import Integration
from homeassistant.setup import ATTR_COMPONENT, async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

import custom_components.opendisplay_studio as studio_module
from custom_components.opendisplay_studio import package_installation, widget_platforms
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import STORAGE_KEY
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.widget_reload import (
    WidgetReloads,
    async_reload_widgets,
    installed_widgets_path,
)
from custom_components.opendisplay_studio.widgets import WidgetRegistry

from .other_integrations import HOOK, HOOK_FILE, SETUP, OtherIntegrations
from .test_install_package import (
    DRAWS,
    FOLDER,
    PLAIN,
    PROVIDES,
    SAFETY_SECONDS,
    WITH_OPTION,
    Installer,
    Pause,
    give_up_once,
    store_template,
    until,
    usable,
    version,
)
from .test_items import dashboard
from .test_review_package import as_text, widget
from .uploaded_packages import WIDGET_ID, write_package, zipped

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine, Iterable, Iterator
    from pathlib import Path

    from homeassistant.core import Event, HomeAssistant
    from homeassistant.setup import EventComponentLoaded

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Files = dict[str, str | bytes]
    type Client = Any

pytestmark = pytest.mark.usefixtures("enable_custom_integrations")

ACME = "acme_solar"
ZETA = "zeta"
GOOD = {FOLDER: usable()}
BRINGS_ACME = f"Load the widgets of {ACME}"
OTHER_DRAWING = DRAWS.replace("black", "white")
USES_PROVIDER = (
    PLAIN + "sources:\n"
    "  - {key: machine, label: Machine, selector: {entity: {}},"
    " data: 'washing-machine:status'}\n"
)


def another(widget_id: str, manifest: str = PLAIN, **code: str) -> dict[str, Files]:
    """Return a package with another ID, by its folder."""
    content = manifest.replace(f"id: {WIDGET_ID}", f"id: {widget_id}")
    return {widget_id.replace("-", "_"): usable(content, **code)}


@pytest.fixture
def others(
    hass: HomeAssistant, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Iterator[OtherIntegrations]:
    hass.config.config_dir = str(tmp_path)
    integrations = OtherIntegrations(hass, tmp_path, monkeypatch)
    yield integrations
    integrations.forget()


@pytest.fixture
def pause(tmp_path: Path) -> Iterator[Pause]:
    created = Pause(tmp_path)
    yield created
    created.end()


def give_up_those_that_hang(
    began: Callable[[], bool], monkeypatch: pytest.MonkeyPatch, count: int = 1
) -> None:
    """
    Let the time be over for `count` steps that hang, once no other one is under way.

    With a short time instead, a good package may not be ready on a busy computer.
    """
    wait = widget_platforms._async_in_time
    under_way: set[asyncio.Future[Any]] = set()
    given_up: list[asyncio.Future[Any]] = []

    async def in_time(future: asyncio.Future[Any], end: float) -> Any:
        under_way.add(future)
        future.add_done_callback(under_way.discard)
        while not future.done() and asyncio.get_running_loop().time() < end:
            if began() and len(given_up) + len(under_way) <= count:
                assert math.isfinite(end), "there is no limit"
                under_way.discard(future)
                given_up.append(future)
                end = 0
            else:
                await asyncio.wait({future}, timeout=0.005)
        return await wait(future, end)

    monkeypatch.setattr(widget_platforms, "_async_in_time", in_time)


@pytest.fixture
def loads(monkeypatch: pytest.MonkeyPatch) -> list[None]:
    """One entry for each time that all packages are loaded."""
    found: list[None] = []
    load = WidgetRegistry.from_directories

    def count(*arguments: Any) -> WidgetRegistry:
        found.append(None)
        return load(*arguments)

    monkeypatch.setattr(WidgetRegistry, "from_directories", count)
    return found


def origins(studio: OpenDisplayStudioData) -> dict[str, str]:
    """Return who brings each Inklet that Studio does not ship."""
    return {
        entry["id"]: entry["origin"]
        for entry in studio.widgets.definitions()
        if not entry["builtin"]
    }


def errors(studio: OpenDisplayStudioData) -> list[dict[str, str]]:
    return [error.as_dict() for error in studio.widgets.errors]


def warnings(caplog: pytest.LogCaptureFixture) -> list[str]:
    """Return what Studio wrote into the log as a problem."""
    return [
        record.getMessage()
        for record in caplog.records
        if record.name.startswith("custom_components.opendisplay_studio")
        and record.levelno >= logging.WARNING
    ]


def counted(folder: Path, code: str = DRAWS) -> str:
    """Return code that notes each time that it is loaded."""
    count = str(folder / "count")
    return f"with open({count!r}, 'a') as file:\n    file.write('x')\n{code}"


def hanging_migration(pause: Pause) -> str:
    """Return a `migrations.py` that waits as soon as it converts something."""
    loop = pause.code().replace("\n", "\n    ").rstrip(" ")
    convert = f"def convert(config):\n    {loop}    return config\n"
    return convert + "MIGRATIONS = {'2.0.0': convert}\n"


def times_loaded(folder: Path) -> int:
    return len((folder / "count").read_text())


async def reload_until(
    studio: OpenDisplayStudioData, hass: HomeAssistant, expected: dict[str, str]
) -> None:
    """Ask for a reload until a thread that was let go has ended."""
    async with asyncio.timeout(20):
        while origins(studio) != expected:
            await async_reload_widgets(hass)


async def add_dashboard(
    studio: OpenDisplayStudioData, **options: Any
) -> dict[str, Any]:
    item = widget()
    item["widget"]["options"] = options
    created: dict[str, Any] = await studio.dashboards.async_create(
        {**dashboard([item]), "name": "Hall"}
    )
    return created


async def picture(hass: HomeAssistant) -> bytes:
    """Return the first dashboard as a display shows it."""
    rendered = await async_render_dashboard(
        hass, hass.data[DOMAIN].dashboards.list()[0], for_device=True
    )
    return rendered.picture.png


async def copy_by_hand(hass: HomeAssistant, packages: dict[str, Files]) -> None:
    for folder, files in packages.items():
        write_package(installed_widgets_path(hass) / folder, files)


class TestArriving:
    async def test_after_studio(self, others: OtherIntegrations) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        assert origins(studio) == {}

        await others.set_up(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}
        assert studio.widgets.errors == []

    async def test_before_studio(self, others: OtherIntegrations) -> None:
        others.add(ACME, GOOD)
        await others.set_up(ACME)

        studio = await others.set_up_studio()

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_the_function_may_be_async(self, others: OtherIntegrations) -> None:
        """Its name begins like that of many functions of Home Assistant that are."""
        others.add(ACME, GOOD, HOOK.replace("def async_get", "async def async_get"))
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_it_draws_like_the_same_folder_of_the_user(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        await add_dashboard(studio)
        missing = await picture(hass)
        entry = await others.set_up(ACME)
        from_integration = await picture(hass)
        assert from_integration != missing

        await hass.config_entries.async_remove(entry.entry_id)
        await copy_by_hand(hass, GOOD)
        await async_reload_widgets(hass)

        assert origins(studio) == {WIDGET_ID: "user"}
        assert await picture(hass) == from_integration

    async def test_the_panel_gets_the_same_entry_but_for_the_origin(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        await copy_by_hand(hass, GOOD)
        studio = await others.set_up_studio()
        [by_hand] = [
            entry for entry in studio.widgets.definitions() if entry["origin"] == "user"
        ]
        others.add(ACME, another("other"))
        await others.set_up(ACME)

        from_acme = next(
            entry for entry in studio.widgets.definitions() if entry["id"] == "other"
        )

        assert "originName" not in by_hand
        assert from_acme.pop("originName") == "Acme Solar"
        assert from_acme == {**by_hand, "id": "other", "origin": ACME}

    @pytest.mark.parametrize(
        ("name", "shown"), [("Acme\u202e \n Solar", "Acme Solar"), ("\u200b", ACME)]
    )
    async def test_the_name_of_an_integration_cannot_mislead(
        self, others: OtherIntegrations, call: Call, name: str, shown: str
    ) -> None:
        others.add(ACME, {**GOOD, "bad": usable("api: 2\n")}, name=name)
        await others.set_up(ACME)

        result = (await call("list_widgets"))["result"]
        review = await call("review_widget_package", data=as_text(zipped(usable())))

        [bad] = result["widgetErrors"]
        assert bad["originName"] == shown
        assert bad["message"].startswith(f"From {shown}: ")
        [good] = [entry for entry in result["widgets"] if entry["origin"] == ACME]
        assert good["originName"] == shown
        details = review["error"]["translation_placeholders"]
        assert details == {"integration": shown}

    @pytest.mark.parametrize("name", [None, 7, ["Acme"], {}])
    async def test_a_name_that_is_no_text_is_no_reason_to_leave_it_out(
        self, others: OtherIntegrations, name: Any
    ) -> None:
        others.add(ACME, GOOD, name=name)
        await others.set_up(ACME)

        studio = await others.set_up_studio()

        [entry] = [e for e in studio.widgets.definitions() if e["origin"] == ACME]
        assert entry["originName"] == ACME

    async def test_one_that_cannot_be_looked_at_harms_nobody(
        self,
        others: OtherIntegrations,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        look = Integration.platforms_exists

        def fail(integration: Integration, names: Iterable[str]) -> list[str]:
            if DOMAIN in names and integration.domain in {ACME, "later"}:
                raise RuntimeError("nobody expects this")
            return look(integration, names)

        monkeypatch.setattr(Integration, "platforms_exists", fail)
        others.add(ACME, GOOD)
        others.add(ZETA, another("other"))
        others.add("later", another("later"))
        for domain in (ACME, ZETA):
            await others.set_up(domain)

        studio = await others.set_up_studio()
        await others.set_up("later")

        assert origins(studio) == {"other": ZETA}
        for domain in (ACME, "later"):
            assert f"Could not look for the widgets of {domain}" in caplog.text

    async def test_a_setup_that_fails_leaves_no_listener(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        def fail(*_: Any) -> None:
            raise RuntimeError("nobody expects this")

        others.add(ACME, GOOD)
        await others.set_up(ACME)
        monkeypatch.setattr(widget_platforms.WidgetPlatforms, "_find", fail)
        before = hass.bus.async_listeners().get(EVENT_COMPONENT_LOADED, 0)

        assert not await async_setup_component(hass, DOMAIN, {})

        assert hass.bus.async_listeners().get(EVENT_COMPONENT_LOADED, 0) == before

    async def test_what_studio_ships_says_so(self, others: OtherIntegrations) -> None:
        studio = await others.set_up_studio()

        shipped = studio.widgets.definitions()

        assert {entry["origin"] for entry in shipped} == {"builtin"}

    async def test_a_home_without_such_an_integration_loads_once(
        self, others: OtherIntegrations, loads: list[None]
    ) -> None:
        others.add(ACME, {}, hook=None)
        await others.set_up(ACME)
        await others.set_up_studio()
        others.add(ZETA, {}, hook=None)
        await others.set_up(ZETA)

        assert len(loads) == 1

    async def test_two_that_come_while_one_runs_share_the_next(
        self,
        others: OtherIntegrations,
        loads: list[None],
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        others.add(ACME, GOOD)
        others.add(ZETA, another("other"))
        studio = await others.set_up_studio()
        asked: list[None] = []
        reload = WidgetReloads.async_reload

        async def count(*arguments: Any) -> WidgetRegistry:
            asked.append(None)
            return await reload(*arguments)

        monkeypatch.setattr(WidgetReloads, "async_reload", count)

        async with studio.widget_reloads.lock:
            for domain in (ACME, ZETA):
                assert await async_setup_component(others.hass, domain, {})
            await until(lambda: len(asked) == 2)
            assert len(loads) == 1
        await others.hass.async_block_till_done()

        assert origins(studio) == {WIDGET_ID: ACME, "other": ZETA}
        assert len(loads) == 2

    async def test_a_provider_can_use_its_integration(
        self, others: OtherIntegrations
    ) -> None:
        code = f"from custom_components.{ACME} import async_setup\n" + PROVIDES
        manifest = PLAIN + "provider: provider.py\n"
        others.add(ACME, {FOLDER: usable(manifest, provider=code)})
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}
        assert f"{WIDGET_ID}:status" in studio.widgets.providers

    async def test_a_package_for_a_newer_studio_is_skipped(
        self, others: OtherIntegrations
    ) -> None:
        others.add(ACME, {FOLDER: usable(PLAIN + "minStudioVersion: 99.0.0\n")})
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        [error] = errors(studio)
        assert "needs OpenDisplay Studio 99.0.0" in error["message"]

    async def test_every_panel_hears_of_it(
        self,
        others: OtherIntegrations,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
    ) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        client = await hass_ws_client()
        await client.send_json_auto_id({"type": f"{DOMAIN}/subscribe_widgets"})
        assert (await client.receive_json())["success"]
        before = (await client.receive_json())["event"]["widgetsRevision"]

        await others.set_up(ACME)

        async with asyncio.timeout(5):
            after = (await client.receive_json())["event"]["widgetsRevision"]
        assert after != before
        assert after == studio.widgets.revision


CANCELS = (
    "import asyncio\n"
    "def async_get_widget_folder(hass):\n    raise asyncio.CancelledError\n"
)
NOT_A_FOLDER = "async_get_widget_folder has to return the Path of a folder"
BROKEN_HOOKS = {
    "raises": (
        "def async_get_widget_folder(hass):\n    raise RuntimeError('no roof')\n",
        "no roof",
    ),
    "raises later": (
        "async def async_get_widget_folder(hass):\n    raise RuntimeError('no roof')\n",
        "no roof",
    ),
    "exits": ("def async_get_widget_folder(hass):\n    raise SystemExit(3)\n", "3"),
    "exits later": (
        "async def async_get_widget_folder(hass):\n    raise SystemExit(3)\n",
        "3",
    ),
    "nothing": ("def async_get_widget_folder(hass):\n    pass\n", NOT_A_FOLDER),
    "text": (
        "def async_get_widget_folder(hass):\n    return __file__\n",
        NOT_A_FOLDER,
    ),
    "file": (
        HOOK.replace('.parent / "inklets"', ""),
        "There is no folder",
    ),
    "missing": (HOOK.replace('"inklets"', '"elsewhere"'), "There is no folder"),
    "empty": (
        HOOK.replace(' / "inklets"', ""),
        "no folder with a widget.yml",
    ),
    "no function": ("ANSWER = 42\n", "has no function async_get_widget_folder"),
    "import": ("import acme_library_that_is_not_there\n", "acme_library"),
    "syntax": ("def async_get_widget_folder(hass:\n", "opendisplay_studio.py"),
    "import exits": ("raise SystemExit(3)\n", "3"),
    "import is cancelled": (
        "import asyncio\nraise asyncio.CancelledError\n",
        "It was cancelled",
    ),
    "is cancelled": (
        CANCELS,
        "It was cancelled",
    ),
    "is cancelled later": (
        CANCELS.replace("def async_get", "async def async_get"),
        "It was cancelled",
    ),
    "returns a cancellation": (
        CANCELS.replace(
            "raise asyncio.CancelledError", "return asyncio.CancelledError()"
        ),
        "It was cancelled",
    ),
}


NEEDS_ENTRY = HOOK.replace(
    "    return",
    "    entries = hass.config_entries.async_loaded_entries('acme_solar')\n"
    "    is_ready = bool(entries)\n"
    "    if not is_ready:\n        raise KeyError('not ready')\n    return",
)
NEEDS_RESTART = {
    "no function",
    "import",
    "syntax",
    "import exits",
    "import is cancelled",
}


class TestBroken:
    @pytest.mark.parametrize("kind", BROKEN_HOOKS)
    async def test_a_wrong_hook_is_told_once_and_harms_nobody(
        self, others: OtherIntegrations, caplog: pytest.LogCaptureFixture, kind: str
    ) -> None:
        hook, reason = BROKEN_HOOKS[kind]
        others.add(ACME, {}, hook)
        others.add(ZETA, GOOD, name="Zeta")
        await others.set_up(ACME)
        studio = await others.set_up_studio()

        # Another reload than the one that found the mistake.
        await others.set_up(ZETA)

        [error] = errors(studio)
        assert error["folder"] == ACME
        assert error["origin"] == ACME
        assert error["originName"] == "Acme Solar"
        assert error["message"].startswith("From Acme Solar: ")
        assert reason in error["message"]
        assert origins(studio) == {WIDGET_ID: ZETA}
        [told] = warnings(caplog)
        assert "From Acme Solar: " in told

        # Whoever asks for a reload gets one, also when it fails again.
        await async_reload_widgets(others.hass)
        needs_restart = "Restart Home Assistant after repairing it" in error["message"]
        assert needs_restart == (kind in NEEDS_RESTART)
        assert origins(studio) == {WIDGET_ID: ZETA}
        assert errors(studio) == [error]

    async def test_a_function_that_hangs_is_given_up(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        give_up_those_that_hang(lambda: "asked" in hass.data, monkeypatch)
        hook = (
            "import asyncio\n"
            "async def async_get_widget_folder(hass):\n"
            "    hass.data['asked'] = hass.data.get('asked', 0) + 1\n"
            f"    await asyncio.wait_for(asyncio.Event().wait(), {SAFETY_SECONDS})\n"
        )
        others.add(ACME, GOOD, hook)
        others.add(ZETA, another("other"), name="Zeta")
        studio = await others.set_up_studio()

        await others.set_up(ACME)
        await others.set_up(ZETA)

        [error] = errors(studio)
        assert "did not finish within 30 seconds" in error["message"]
        assert origins(studio) == {"other": ZETA}
        await async_reload_widgets(hass)
        assert hass.data["asked"] == 1

    @pytest.mark.parametrize("module", ["renderer", "provider", "migrations"])
    async def test_a_package_that_hangs_harms_no_other(
        self,
        others: OtherIntegrations,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
        module: str,
    ) -> None:
        give_up_those_that_hang(pause.has_begun, monkeypatch)
        hass = others.hass
        code = {
            "renderer": DRAWS,
            "provider": PROVIDES,
            "migrations": "MIGRATIONS = {}\n",
        }
        code[module] = pause.code() + code[module]
        manifest = PLAIN + "provider: provider.py\n"
        others.add(ACME, {FOLDER: usable(manifest, **code), **another("zebra")})
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        assert origins(studio) == {"zebra": ACME}
        [error] = errors(studio)
        assert error["folder"] == FOLDER
        assert "did not finish within 30 seconds" in error["message"]
        # A reload does not wait for it again.
        async with asyncio.timeout(20):
            await async_reload_widgets(hass)
        assert [error["folder"] for error in errors(studio)] == [FOLDER]

        # It was only slow, so a reload after its end can use it.
        pause.end()
        await reload_until(studio, hass, {WIDGET_ID: ACME, "zebra": ACME})

    async def test_a_migration_that_hangs_does_not_stop_home_assistant(
        self,
        others: OtherIntegrations,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Without this it would hang in the event loop, at every start."""
        give_up_those_that_hang(pause.has_begun, monkeypatch)
        package = usable(version("2.0.0"), migrations=hanging_migration(pause))
        others.add(ACME, {FOLDER: package, **another("zebra")})
        studio = await others.set_up_studio()
        await add_dashboard(studio)

        await others.set_up(ACME)

        [error] = errors(studio)
        assert "did not finish within 30 seconds" in error["message"]
        assert origins(studio) == {"zebra": ACME}
        assert studio.dashboards.broken() == []

    async def test_nobody_waits_for_one_that_is_slow(
        self, hass: HomeAssistant, others: OtherIntegrations, pause: Pause
    ) -> None:
        others.add(ACME, {FOLDER: usable(renderer=pause.code() + DRAWS)})
        others.add(ZETA, another("other"), name="Zeta")
        studio = await others.set_up_studio()
        assert await async_setup_component(hass, ACME, {})
        await pause.begins()
        assert await async_setup_component(hass, ZETA, {})

        await until(lambda: origins(studio) == {"other": ZETA})
        async with asyncio.timeout(5):
            await async_reload_widgets(hass)
        pause.end()
        await hass.async_block_till_done()

        assert origins(studio) == {WIDGET_ID: ACME, "other": ZETA}

    async def test_a_file_that_hangs_harms_no_other_integration(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        give_up_those_that_hang(pause.has_begun, monkeypatch)
        others.add(ACME, GOOD, pause.code() + HOOK)
        others.add(ZETA, another("other"), name="Zeta")
        for domain in (ACME, ZETA):
            await others.set_up(domain)

        studio = await others.set_up_studio()

        assert origins(studio) == {"other": ZETA}
        assert "did not finish within" in errors(studio)[0]["message"]

        pause.end()
        await reload_until(studio, hass, {WIDGET_ID: ACME, "other": ZETA})

    async def test_a_package_that_exits_is_named_beside_a_good_one(
        self, others: OtherIntegrations
    ) -> None:
        broken = another("broken", renderer="raise SystemExit(3)\n")
        others.add(ACME, {**broken, **GOOD})
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}
        [error] = errors(studio)
        assert (error["folder"], error["origin"]) == ("broken", ACME)
        assert error["message"].startswith("From Acme Solar: SystemExit")

    async def test_each_package_that_hangs_is_named(
        self,
        others: OtherIntegrations,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        names = [f"hangs-{number}" for number in range(6)]
        give_up_those_that_hang(pause.has_begun, monkeypatch, count=len(names))
        hanging = pause.code() + DRAWS
        packages = {
            folder: files
            for name in names
            for folder, files in another(name, renderer=hanging).items()
        }
        others.add(ACME, {**packages, **GOOD})
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        found = errors(studio)
        assert [error["folder"] for error in found] == sorted(packages)
        assert all("did not finish within" in error["message"] for error in found)
        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_the_packages_are_loaded_beside_each_other(
        self, others: OtherIntegrations, tmp_path: Path
    ) -> None:
        """So those that hang do not add up. Here each waits for all others."""
        meeting = tmp_path / "meeting"
        meeting.mkdir()
        waits = (
            "import time\nfrom pathlib import Path\n"
            f"meeting = Path({str(meeting)!r})\n"
            "(meeting / __file__.replace('/', '-')).touch()\n"
            "end = time.monotonic() + 15\n"
            "while len(list(meeting.iterdir())) < 6:\n"
            "    assert time.monotonic() < end, 'nobody else came'\n"
            "    time.sleep(0.005)\n"
        )
        packages = {
            folder: files
            for number in range(6)
            for folder, files in another(
                f"meets-{number}", renderer=waits + DRAWS
            ).items()
        }
        others.add(ACME, packages)
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        assert errors(studio) == []
        assert len(origins(studio)) == 6

    async def test_good_work_that_is_not_done_yet_gets_its_time(self) -> None:
        """The tests of those that hang wait for good work before Studio does."""
        loop = asyncio.get_running_loop()
        work = loop.create_future()
        waiting = asyncio.create_task(
            widget_platforms._async_in_time(work, loop.time() + SAFETY_SECONDS)
        )
        for _ in range(10):
            await asyncio.sleep(0)
        assert not waiting.done()

        work.set_result("ready")

        assert await waiting == "ready"

    async def test_the_steps_and_the_integrations_do_not_add_up(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """The steps of an integration share one end, and all run at once."""
        ends: list[float] = []
        wait = widget_platforms._async_in_time

        async def end_the_third_step(future: asyncio.Future[Any], end: float) -> Any:
            """Let the time of an integration be over as soon as its package hangs."""
            ends.append(end)
            if ends.count(end) == 3:
                await pause.begins()
                end = 0
            return await wait(future, end)

        monkeypatch.setattr(widget_platforms, "_async_in_time", end_the_third_step)
        hanging = {FOLDER: usable(renderer=pause.code() + DRAWS)}
        domains = ["first", "second", "third"]
        for domain in domains:
            others.add(domain, hanging)
            await others.set_up(domain)

        assert await async_setup_component(hass, DOMAIN, {})
        # All of them have begun before the first one can be done.
        assert len(set(ends)) == 3
        await hass.async_block_till_done()

        # The import of the file, the look into the folder and the package.
        assert sorted(Counter(ends).values()) == [3, 3, 3]
        found = errors(hass.data[DOMAIN])
        assert [error["origin"] for error in found] == domains
        assert all("did not finish within" in error["message"] for error in found)

    async def test_one_that_never_began_is_tried_again(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """While Home Assistant is busy, there may be no thread for it."""
        others.add(ACME, GOOD)
        free = threading.Event()
        busy: list[asyncio.Future[bool]] = []
        give_up_those_that_hang(lambda: bool(busy), monkeypatch)

        @callback
        def occupy_all_threads(event: Event[EventComponentLoaded]) -> None:
            """Do this right before Studio hears of the integration."""
            if event.data[ATTR_COMPONENT] != ACME:
                return
            most: int = vars(vars(hass.loop)["_default_executor"])["_max_workers"]
            busy.extend(
                hass.loop.run_in_executor(None, free.wait, SAFETY_SECONDS)
                for _ in range(most)
            )

        hass.bus.async_listen(EVENT_COMPONENT_LOADED, occupy_all_threads)
        studio = await others.set_up_studio()
        try:
            assert await async_setup_component(hass, ACME, {})
            # The import was given up. The reload after it waits for a thread too.
            await until(studio.widget_reloads.lock.locked)
        finally:
            free.set()
        await asyncio.gather(*busy)
        await hass.async_block_till_done()
        assert origins(studio) == {}

        await async_reload_widgets(hass)

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_an_entry_that_is_ready_later_brings_them(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        """Its function can need what only a loaded entry has."""
        others.add(ACME, GOOD, NEEDS_ENTRY)
        studio = await others.set_up_studio()
        entry = await others.set_up(ACME, fails=True)
        assert entry.state is ConfigEntryState.SETUP_ERROR
        assert "not ready" in errors(studio)[0]["message"]

        hass.config_entries.async_update_entry(entry, data={})
        await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()

        assert origins(studio) == {WIDGET_ID: ACME}
        assert errors(studio) == []

    async def test_an_entry_that_is_ready_while_it_is_asked_brings_them(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        hook = NEEDS_ENTRY.replace("def async_get", "async def async_get").replace(
            "    if not is_ready:\n",
            "    if 'answer' in hass.data:\n        await hass.data.pop('answer')\n"
            "    if not is_ready:\n",
        )
        hass.data["answer"] = answer = hass.loop.create_future()
        others.add(ACME, GOOD, hook)
        studio = await others.set_up_studio()
        entry = MockConfigEntry(domain=ACME, data={"fails": True})
        entry.add_to_hass(hass)
        await hass.config_entries.async_setup(entry.entry_id)
        await until(lambda: "answer" not in hass.data)

        hass.config_entries.async_update_entry(entry, data={})
        await hass.config_entries.async_reload(entry.entry_id)
        answer.set_result(None)
        await hass.async_block_till_done()

        assert origins(studio) == {WIDGET_ID: ACME}

    @pytest.mark.parametrize(
        ("changes_entry", "asked"),
        [
            # A change of a loaded entry does not make it ready once more.
            ("hass.config_entries.async_update_entry(entry, title=str(asked))", 2),
            (
                (
                    "hass.async_create_task("
                    "hass.config_entries.async_reload(entry.entry_id))"
                ),
                4,
            ),
        ],
    )
    async def test_a_function_that_changes_its_entry_is_not_asked_for_ever(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        loads: list[None],
        changes_entry: str,
        asked: int,
    ) -> None:
        hook = (
            "def async_get_widget_folder(hass):\n"
            "    asked = hass.data['asked'] = hass.data.get('asked', 0) + 1\n"
            f"    for entry in hass.config_entries.async_entries({ACME!r}):\n"
            f"        if asked < 50:\n            {changes_entry}\n"
            "    raise RuntimeError('never')\n"
        )
        others.add(ACME, GOOD, hook)
        studio = await others.set_up_studio()

        await others.set_up(ACME)

        assert "never" in errors(studio)[0]["message"]
        assert hass.data["asked"] == asked
        # That of the start, and one for the problem.
        assert len(loads) == 2

    async def test_only_who_asks_for_a_reload_tries_again_what_failed(
        self, hass: HomeAssistant, others: OtherIntegrations, tmp_path: Path
    ) -> None:
        broken = counted(tmp_path, "RENDERER = nothing\n")
        others.add(ACME, {FOLDER: usable(renderer=broken)})
        others.add(ZETA, another("other"), name="Zeta")
        studio = await others.set_up_studio()
        await others.set_up(ACME)

        entry = await others.set_up(ZETA)
        await hass.config_entries.async_remove(entry.entry_id)
        await hass.async_block_till_done()
        async with studio.widget_reloads.lock:
            # What an installation and a removal do.
            await studio.widget_reloads.async_load_locked(hass)
        assert times_loaded(tmp_path) == 1

        await async_reload_widgets(hass)
        assert times_loaded(tmp_path) == 2

    async def test_nobody_waits_for_what_is_tried_again(
        self, hass: HomeAssistant, others: OtherIntegrations, pause: Pause
    ) -> None:
        folder = others.add(ACME, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        others.add(ZETA, another("other"), name="Zeta")
        studio = await others.set_up_studio()
        await others.set_up(ACME)
        write_package(folder / FOLDER, usable(renderer=pause.code() + DRAWS))
        reload = asyncio.create_task(async_reload_widgets(hass))
        await pause.begins()

        assert not studio.widget_reloads.lock.locked()
        assert await async_setup_component(hass, ZETA, {})
        await until(lambda: origins(studio) == {"other": ZETA})

        pause.end()
        await reload
        assert origins(studio) == {WIDGET_ID: ACME, "other": ZETA}

    async def test_a_cancellation_of_studio_is_none_of_the_integration(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        """Home Assistant cancels what still runs when it stops."""
        waits = (
            "async def async_get_widget_folder(hass):\n"
            "    hass.data['asked'] = True\n    await hass.data['answer']\n"
        )
        hass.data["answer"] = hass.loop.create_future()
        others.add(ACME, GOOD, waits)
        studio = await others.set_up_studio()
        assert await async_setup_component(hass, ACME, {})
        await until(lambda: "asked" in hass.data)
        [task] = [
            task for task in asyncio.all_tasks() if task.get_name() == BRINGS_ACME
        ]

        task.cancel()
        await asyncio.wait({task})

        assert task.cancelled()
        assert studio.widgets.errors == []

    async def test_a_broken_package_of_the_user_is_told_once(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        await copy_by_hand(hass, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        await others.set_up_studio()
        for domain in (ACME, ZETA):
            others.add(domain, another(domain.replace("_", "-")))
            await others.set_up(domain)
        assert len(warnings(caplog)) == 1

        # Another mistake is new.
        await copy_by_hand(hass, {FOLDER: usable(renderer="RENDERER = 1\n")})
        await async_reload_widgets(hass)
        assert len(warnings(caplog)) == 2

    async def test_what_failed_is_tried_again_at_a_reload(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        folder = others.add(ACME, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        studio = await others.set_up_studio()
        await others.set_up(ACME)
        assert origins(studio) == {}

        write_package(folder / FOLDER, usable())
        await async_reload_widgets(hass)

        assert origins(studio) == {WIDGET_ID: ACME}
        assert studio.widgets.errors == []

    async def test_a_function_that_failed_is_asked_again_at_a_reload(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        needs_data = HOOK.replace("    return", "    hass.data['x']\n    return")
        others.add(ACME, GOOD, needs_data)
        studio = await others.set_up_studio()
        await others.set_up(ACME)
        assert "x" in errors(studio)[0]["message"]

        hass.data["x"] = True
        await async_reload_widgets(hass)

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_the_problem_report_does_not_name_it(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        broken = another("acme-roof", renderer="raise ValueError('acme')\n")
        others.add(ACME, {**broken, **another("acme-today")})
        others.add("acme_wind", {}, HOOK)
        studio = await others.set_up_studio()
        await others.set_up(ACME)
        await others.set_up("acme_wind")
        assert len(studio.widgets.errors) == 2

        entry = await others.set_up(DOMAIN)
        report = await async_get_config_entry_diagnostics(hass, entry)

        assert "acme" not in str(report).casefold()
        assert "'builtIn': False" in str(report)

    async def test_a_failed_setup_of_studio_leaves_no_listener(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        async def fail(_hass: HomeAssistant) -> None:
            raise RuntimeError("no panel")

        monkeypatch.setattr(studio_module, "async_register_panel", fail)
        others.add(ACME, GOOD, "raise RuntimeError('was asked')\n" + HOOK)
        before = hass.bus.async_listeners().get(EVENT_COMPONENT_LOADED, 0)

        assert not await async_setup_component(hass, DOMAIN, {})

        assert hass.bus.async_listeners().get(EVENT_COMPONENT_LOADED, 0) == before


class TestTheSameId:
    async def test_one_of_studio_wins(self, others: OtherIntegrations) -> None:
        others.add(ACME, another("weather"))
        await others.set_up(ACME)

        studio = await others.set_up_studio()

        assert studio.widgets.package("weather").builtin
        [error] = errors(studio)
        assert error["message"] == (
            "From Acme Solar: id weather is already used by an Inklet of "
            "OpenDisplay Studio"
        )

    @pytest.mark.parametrize("integration_first", [True, False])
    async def test_one_of_the_user_wins(
        self, hass: HomeAssistant, others: OtherIntegrations, *, integration_first: bool
    ) -> None:
        others.add(ACME, {FOLDER: usable(version("9.0.0"))})
        if not integration_first:
            await copy_by_hand(hass, GOOD)
        studio = await others.set_up_studio()
        await others.set_up(ACME)
        if integration_first:
            assert origins(studio) == {WIDGET_ID: ACME}
            await copy_by_hand(hass, GOOD)
            await async_reload_widgets(hass)

        assert origins(studio) == {WIDGET_ID: "user"}
        assert studio.widgets.definition(WIDGET_ID)["version"] == "1.2.0"
        [error] = errors(studio)
        assert error["origin"] == ACME
        assert error["message"].endswith(
            "is already used by a package in the folder of the widgets"
        )

    @pytest.mark.parametrize("order", [(ACME, ZETA), (ZETA, ACME)])
    async def test_of_two_integrations_the_alphabet_decides(
        self, others: OtherIntegrations, order: tuple[str, str]
    ) -> None:
        others.add(ACME, GOOD)
        others.add(ZETA, GOOD, name="Zeta")
        studio = await others.set_up_studio()

        for domain in order:
            await others.set_up(domain)

        assert origins(studio) == {WIDGET_ID: ACME}
        [error] = errors(studio)
        assert error["message"] == (
            f"From Zeta: id {WIDGET_ID} is already used by Acme Solar"
        )

    async def test_when_the_winner_goes_the_other_one_comes(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        others.add(ACME, GOOD)
        others.add(ZETA, GOOD, name="Zeta")
        studio = await others.set_up_studio()
        await others.set_up(ZETA)
        winner = await others.set_up(ACME)
        assert origins(studio) == {WIDGET_ID: ACME}

        await hass.config_entries.async_remove(winner.entry_id)
        await hass.async_block_till_done()

        assert origins(studio) == {WIDGET_ID: ZETA}
        assert studio.widgets.errors == []

    @pytest.mark.parametrize("order", [(ACME, ZETA), (ZETA, ACME)])
    async def test_a_package_can_use_providers_of_those_before_it(
        self, others: OtherIntegrations, order: tuple[str, str]
    ) -> None:
        offers = usable(PLAIN + "provider: provider.py\n", provider=PROVIDES)
        others.add(ACME, {FOLDER: offers, **another("aaa", USES_PROVIDER)})
        others.add(ZETA, another("aab", USES_PROVIDER), name="Zeta")
        studio = await others.set_up_studio()

        for domain in order:
            await others.set_up(domain)

        # `aaa` loads before the package with the provider, as in any other folder.
        assert origins(studio) == {WIDGET_ID: ACME, "aab": ZETA}
        assert [error["folder"] for error in errors(studio)] == ["aaa"]


class TestEntries:
    async def test_a_reload_or_a_failure_changes_nothing(
        self, hass: HomeAssistant, others: OtherIntegrations, loads: list[None]
    ) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        entry = await others.set_up(ACME)
        count = len(loads)

        assert await hass.config_entries.async_reload(entry.entry_id)
        hass.config_entries.async_update_entry(entry, data={"fails": True})
        await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()
        assert entry.state is ConfigEntryState.SETUP_ERROR

        assert origins(studio) == {WIDGET_ID: ACME}
        assert len(loads) == count

    async def test_one_that_fails_from_the_start_still_brings_them(
        self, others: OtherIntegrations
    ) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()

        entry = await others.set_up(ACME, fails=True)

        assert entry.state is ConfigEntryState.SETUP_ERROR
        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_disabling_takes_them_away_and_enabling_brings_them_back(
        self, hass: HomeAssistant, others: OtherIntegrations, tmp_path: Path
    ) -> None:
        others.add(ACME, {FOLDER: usable(renderer=counted(tmp_path))})
        studio = await others.set_up_studio()
        await add_dashboard(studio)
        missing = await picture(hass)
        entry = await others.set_up(ACME)
        there = await picture(hass)

        await hass.config_entries.async_set_disabled_by(
            entry.entry_id, ConfigEntryDisabler.USER
        )
        await hass.async_block_till_done()
        assert origins(studio) == {}
        assert await picture(hass) == missing
        assert studio.dashboards.broken() == []

        await hass.config_entries.async_set_disabled_by(entry.entry_id, None)
        await hass.async_block_till_done()
        assert origins(studio) == {WIDGET_ID: ACME}
        assert await picture(hass) == there
        assert times_loaded(tmp_path) == 1

    async def test_a_reload_notices_an_entry_that_was_disabled_silently(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        """Home Assistant tells nothing when such an entry could not be unloaded."""
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        entry = await others.set_up(ACME)
        second = await others.set_up(ACME)
        await hass.config_entries.async_remove(second.entry_id)
        entry.mock_state(hass, ConfigEntryState.MIGRATION_ERROR)
        with suppress(OperationNotAllowed):
            await hass.config_entries.async_set_disabled_by(
                entry.entry_id, ConfigEntryDisabler.USER
            )
        await async_reload_widgets(hass)
        assert origins(studio) == {}

        await others.set_up(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_one_entry_of_two_is_enough(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        first, second = [await others.set_up(ACME) for _ in range(2)]

        await hass.config_entries.async_remove(first.entry_id)
        await hass.async_block_till_done()
        assert origins(studio) == {WIDGET_ID: ACME}

        await hass.config_entries.async_remove(second.entry_id)
        await hass.async_block_till_done()
        assert origins(studio) == {}

    async def test_an_entry_that_is_made_again_brings_them_back(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        """Home Assistant tells of the integration only once until the restart."""
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()
        entry = await others.set_up(ACME)
        await hass.config_entries.async_remove(entry.entry_id)
        await hass.async_block_till_done()
        assert origins(studio) == {}

        await others.set_up(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_one_that_is_disabled_at_first_comes_when_it_is_enabled(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        others.add(ACME, GOOD)
        entry = MockConfigEntry(domain=ACME, disabled_by=ConfigEntryDisabler.USER)
        entry.add_to_hass(hass)
        studio = await others.set_up_studio()
        await others.set_up_yaml(ACME)
        assert origins(studio) == {}

        await hass.config_entries.async_set_disabled_by(entry.entry_id, None)
        await hass.async_block_till_done()

        assert origins(studio) == {WIDGET_ID: ACME}

    @pytest.mark.parametrize("fails", [False, True])
    async def test_one_that_is_still_set_up_is_asked_again_after_that(
        self, hass: HomeAssistant, others: OtherIntegrations, *, fails: bool
    ) -> None:
        """Studio can be added while another integration waits for its device."""
        needs_data = HOOK.replace("    return", "    hass.data['x']\n    return")
        folder = others.add(ACME, GOOD, needs_data)
        code = SETUP.replace(
            "    if entry", "    await hass.data['gate']\n    if entry"
        )
        (folder.parent / "__init__.py").write_text(code)
        hass.data["gate"] = hass.loop.create_future()
        setup = asyncio.create_task(others.set_up(ACME, fails=fails))
        await until(lambda: ACME in hass.config.components)
        assert await async_setup_component(hass, DOMAIN, {})
        studio = hass.data[DOMAIN]
        await until(lambda: bool(studio.widgets.errors))

        hass.data["x"] = True
        hass.data["gate"].set_result(None)
        await setup

        assert origins(studio) == {WIDGET_ID: ACME}
        assert studio.widgets.errors == []

    async def test_one_from_yaml_stays(self, others: OtherIntegrations) -> None:
        others.add(ACME, GOOD)
        studio = await others.set_up_studio()

        await others.set_up_yaml(ACME)

        assert origins(studio) == {WIDGET_ID: ACME}

    async def test_the_stored_dashboards_are_never_written(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        hass_storage: dict[str, Any],
    ) -> None:
        others.add(ACME, {FOLDER: usable(version("2.0.0"))})
        studio = await others.set_up_studio()
        await add_dashboard(studio)
        stored = deepcopy(hass_storage[STORAGE_KEY])

        entry = await others.set_up(ACME)
        await hass.config_entries.async_remove(entry.entry_id)
        await hass.async_block_till_done()
        await others.set_up(ACME)

        assert hass_storage[STORAGE_KEY] == stored


class TestLoadedOnce:
    async def test_new_files_count_from_the_restart(
        self, hass: HomeAssistant, others: OtherIntegrations
    ) -> None:
        states = "one:\n  now: 2026-08-02T10:00:00+00:00\n"
        folder = others.add(ACME, {FOLDER: {**usable(), "states.yml": states}})
        studio = await others.set_up_studio()
        await add_dashboard(studio)
        await others.set_up(ACME)
        before = await picture(hass)
        package = studio.widgets.package(WIDGET_ID)

        update = usable(version("2.0.0"), OTHER_DRAWING)
        write_package(folder / FOLDER, {**update, "states.yml": "["})
        write_package(folder / "other", another("other")["other"])
        await async_reload_widgets(hass)

        assert studio.widgets.package(WIDGET_ID) is package
        assert origins(studio) == {WIDGET_ID: ACME}
        assert await picture(hass) == before
        assert "candidates" in vars(package.examples)


@pytest.fixture
async def call(
    others: OtherIntegrations,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
) -> Callable[..., Coroutine[Any, Any, dict[str, Any]]]:
    """The commands of the panel. Studio is set up before the client begins."""
    await others.set_up_studio()
    client = await hass_ws_client()

    async def send(command: str, **fields: Any) -> dict[str, Any]:
        await client.send_json_auto_id({"type": f"{DOMAIN}/{command}", **fields})
        response: dict[str, Any] = await client.receive_json()
        return response

    return send


type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]


async def confirm(call: Call, files: Files) -> dict[str, Any]:
    """Return what the panel sends to install a file that it reviewed."""
    data = as_text(zipped(files))
    review = (await call("review_widget_package", data=data))["result"]
    replaces = review["replaces"]
    return {
        "data": data,
        "digest": review["digest"],
        "replaces": replaces and replaces["fingerprint"],
    }


class TestInstallingBesideAnIntegration:
    async def test_what_an_integration_brings_cannot_be_uploaded(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        confirmed = await confirm(call, usable())
        others.add(ACME, GOOD)
        entry = await others.set_up(ACME)

        review = await call("review_widget_package", data=confirmed["data"])
        installation = await call("install_widget_package", **confirmed)

        for answer in (review, installation):
            assert answer["error"]["code"] == "provided_id"
            assert "comes with Acme Solar" in answer["error"]["message"]
            assert answer["error"]["translation_placeholders"] == {
                "integration": "Acme Solar"
            }
        assert not (installed_widgets_path(hass) / FOLDER).exists()

        # Without the integration there is nothing in the way.
        await hass.config_entries.async_remove(entry.entry_id)
        await hass.async_block_till_done()
        assert (await call("install_widget_package", **confirmed))["success"]

    async def test_one_that_did_not_load_is_protected_too(
        self, others: OtherIntegrations, call: Call
    ) -> None:
        others.add(ACME, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        await others.set_up(ACME)

        review = await call("review_widget_package", data=as_text(zipped(usable())))

        assert review["error"]["code"] == "provided_id"

    async def test_of_two_the_one_that_is_used_is_named(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        call: Call,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """The package of the first one is broken. So the second one takes over."""
        others.add(ACME, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        later = usable(version("2.0.0"), migrations=hanging_migration(pause))
        others.add(ZETA, {FOLDER: later}, name="Zeta")
        for domain in (ACME, ZETA):
            await others.set_up(domain)

        review = await call("review_widget_package", data=as_text(zipped(usable())))
        assert review["error"]["code"] == "provided_id"
        details = review["error"]["translation_placeholders"]
        assert details == {"integration": "Zeta"}

        await copy_by_hand(hass, {FOLDER: usable(WITH_OPTION)})
        await async_reload_widgets(hass)
        await add_dashboard(hass.data[DOMAIN], greeting="Hello")

        with monkeypatch.context() as patch:
            give_up_once(pause.has_begun, package_installation, patch)
            hangs = await call("remove_widget_package", folder=FOLDER)
        assert hangs["error"]["code"] == "load_failed"
        assert "washing_machine of Zeta did not" in hangs["error"]["message"]
        details = hangs["error"]["translation_placeholders"]
        assert details == {"integration": "Zeta"}

        pause.end()
        question = await call("remove_widget_package", folder=FOLDER)
        assert question["error"]["code"] == "package_in_use"
        details = question["error"]["translation_placeholders"]
        assert details["integration"] == "Zeta"
        assert details["takesOver"] is True

    async def test_the_package_that_the_user_has_can_still_be_updated(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        """It is in use, whatever an integration brings later."""
        assert (await call("install_widget_package", **await confirm(call, usable())))[
            "success"
        ]
        others.add(ACME, GOOD)
        await others.set_up(ACME)
        update = await confirm(call, usable(version("1.3.0")))

        assert (await call("install_widget_package", **update))["success"]

        studio = hass.data[DOMAIN]
        assert origins(studio) == {WIDGET_ID: "user"}
        assert studio.widgets.definition(WIDGET_ID)["version"] == "1.3.0"

    async def test_the_one_of_the_integration_takes_over_without_a_question(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        await copy_by_hand(hass, GOOD)
        await async_reload_widgets(hass)
        studio = hass.data[DOMAIN]
        await add_dashboard(studio)
        others.add(ACME, GOOD)
        await others.set_up(ACME)

        removal = await call("remove_widget_package", folder=FOLDER)

        assert removal["success"]
        assert origins(studio) == {WIDGET_ID: ACME}
        assert not (installed_widgets_path(hass) / FOLDER).exists()

    async def test_a_removal_names_what_breaks_with_the_one_that_takes_over(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        call: Call,
        hass_storage: dict[str, Any],
    ) -> None:
        await copy_by_hand(hass, {FOLDER: usable(WITH_OPTION)})
        await async_reload_widgets(hass)
        studio = hass.data[DOMAIN]
        hall = await add_dashboard(studio, greeting="Hello")
        await store_template(Installer(hass, call), hass_storage, greeting="Hello")
        others.add(ACME, GOOD)
        await others.set_up(ACME)

        removal = await call("remove_widget_package", folder=FOLDER)

        assert removal["error"]["code"] == "package_in_use"
        assert removal["error"]["translation_placeholders"] == {
            "usedBy": [{"id": hall["id"], "name": "Hall"}],
            "templates": [{"id": "one", "name": "Laundry"}],
            "widgets": [],
            "integration": "Acme Solar",
            "takesOver": True,
        }
        assert origins(studio) == {WIDGET_ID: "user"}

        forced = await call("remove_widget_package", folder=FOLDER, force=True)
        assert forced["success"]
        assert origins(studio) == {WIDGET_ID: ACME}
        assert [entry["name"] for entry in studio.dashboards.broken()] == ["Hall"]

    async def test_a_migration_that_hangs_at_the_handover_stops_the_removal(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        call: Call,
        pause: Pause,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Else it would hang in the event loop, right after the removal."""
        await copy_by_hand(hass, GOOD)
        await async_reload_widgets(hass)
        studio = hass.data[DOMAIN]
        package = usable(version("2.0.0"), migrations=hanging_migration(pause))
        others.add(ACME, {FOLDER: package})
        entry = await others.set_up(ACME)
        # Nothing had to be converted when the integration came.
        assert [error["origin"] for error in errors(studio)] == [ACME]
        assert "already used" in errors(studio)[0]["message"]
        await add_dashboard(studio)

        for force in (False, True):
            with monkeypatch.context() as patch:
                give_up_once(pause.began_again, package_installation, patch)
                removal = await call(
                    "remove_widget_package", folder=FOLDER, force=force
                )
            assert removal["error"]["code"] == "load_failed"
            message = removal["error"]["message"]
            assert message.startswith("washing_machine of Acme Solar did not finish")
            assert "Nothing was removed" in message
            details = removal["error"]["translation_placeholders"]
            assert details == {"integration": "Acme Solar"}
        assert origins(studio) == {WIDGET_ID: "user"}
        assert (installed_widgets_path(hass) / FOLDER).is_dir()
        async with asyncio.timeout(5):
            await async_reload_widgets(hass)

        # The way out that the panel names.
        await hass.config_entries.async_set_disabled_by(
            entry.entry_id, ConfigEntryDisabler.USER
        )
        await hass.async_block_till_done()
        removal = await call("remove_widget_package", folder=FOLDER, force=True)
        assert removal["success"]
        assert origins(studio) == {}

    async def test_a_removal_checks_who_takes_over_at_its_end(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        call: Call,
        pause: Pause,
    ) -> None:
        """The first one goes while it is checked, and the other one lacks an option."""
        await copy_by_hand(hass, {FOLDER: usable(WITH_OPTION)})
        await async_reload_widgets(hass)
        studio = hass.data[DOMAIN]
        slow = usable(
            version("2.0.0", WITH_OPTION), migrations=hanging_migration(pause)
        )
        others.add(ACME, {FOLDER: slow})
        others.add(ZETA, GOOD, name="Zeta")
        entry = await others.set_up(ACME)
        await others.set_up(ZETA)
        await add_dashboard(studio, greeting="Hello")
        removing = asyncio.create_task(call("remove_widget_package", folder=FOLDER))
        await pause.begins()

        await hass.config_entries.async_remove(entry.entry_id)
        pause.end()
        removal = await removing

        assert removal["error"]["code"] == "package_in_use"
        details = removal["error"]["translation_placeholders"]
        assert (details["integration"], details["takesOver"]) == ("Zeta", True)
        assert [found["name"] for found in details["usedBy"]] == ["Hall"]
        assert origins(studio) == {WIDGET_ID: "user"}

    async def test_a_removal_gives_up_when_the_integrations_never_rest(
        self,
        hass: HomeAssistant,
        others: OtherIntegrations,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        await copy_by_hand(hass, GOOD)
        await async_reload_widgets(hass)
        others.add(ACME, another("other"))
        await others.set_up(ACME)
        monkeypatch.setattr(WidgetRegistry, "has_provided", lambda *_: False)

        removal = await call("remove_widget_package", folder=FOLDER)

        assert removal["error"]["code"] == "load_failed"
        assert "Nothing was removed" in removal["error"]["message"]
        assert (installed_widgets_path(hass) / FOLDER).is_dir()

    async def test_a_removal_tells_of_one_that_did_not_load(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        """It takes no place, but the package cannot be added again."""
        await copy_by_hand(hass, GOOD)
        studio = await others.set_up_studio()
        await add_dashboard(studio)
        others.add(ACME, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        await others.set_up(ACME)

        removal = await call("remove_widget_package", folder=FOLDER)

        assert removal["error"]["code"] == "package_in_use"
        details = removal["error"]["translation_placeholders"]
        assert details["integration"] == "Acme Solar"
        assert details["takesOver"] is False
        assert [entry["name"] for entry in details["usedBy"]] == ["Hall"]

    async def test_a_removal_asks_when_the_other_one_lacks_the_provider(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        offers = usable(PLAIN + "provider: provider.py\n", provider=PROVIDES)
        await copy_by_hand(hass, {FOLDER: offers})
        await async_reload_widgets(hass)
        await add_dashboard(hass.data[DOMAIN])
        others.add(ACME, {**GOOD, **another("zebra", USES_PROVIDER)})
        await others.set_up(ACME)
        assert origins(hass.data[DOMAIN]) == {WIDGET_ID: "user", "zebra": ACME}

        removal = await call("remove_widget_package", folder=FOLDER)

        assert removal["error"]["code"] == "package_in_use"
        details = removal["error"]["translation_placeholders"]
        assert [entry["id"] for entry in details["widgets"]] == ["zebra"]
        # The dashboard keeps its Inklet, which the integration brings too.
        assert details["usedBy"] == []

    async def test_an_update_names_what_an_integration_would_lose(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        offers = usable(PLAIN + "provider: provider.py\n", provider=PROVIDES)
        await copy_by_hand(hass, {FOLDER: offers})
        await async_reload_widgets(hass)
        others.add(ACME, another("zebra", USES_PROVIDER))
        await others.set_up(ACME)
        update = await confirm(call, usable(version("1.3.0")))

        answer = await call("install_widget_package", **update)
        assert answer["error"]["code"] == "dashboards_would_break"
        details = answer["error"]["translation_placeholders"]
        assert [entry["id"] for entry in details["widgets"]] == ["zebra"]

        accepted = await call("install_widget_package", **update, accept_broken=True)
        assert accepted["success"]
        assert origins(hass.data[DOMAIN]) == {WIDGET_ID: "user"}
        assert [error["origin"] for error in errors(hass.data[DOMAIN])] == [ACME]

    async def test_an_upload_cannot_use_the_provider_of_an_integration(
        self, others: OtherIntegrations, call: Call
    ) -> None:
        """Integrations load after it, so it would not load after the installation."""
        offers = usable(PLAIN + "provider: provider.py\n", provider=PROVIDES)
        others.add(ACME, {FOLDER: offers})
        await others.set_up(ACME)
        [files] = another("zebra", USES_PROVIDER).values()

        answer = await call("install_widget_package", **await confirm(call, files))

        assert answer["error"]["code"] == "load_failed"
        assert "unknown data provider" in answer["error"]["message"]

    async def test_an_upload_repairs_the_package_of_the_user(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        """Until then the integration takes its place."""
        await copy_by_hand(hass, {FOLDER: usable(renderer="RENDERER = nothing\n")})
        await async_reload_widgets(hass)
        others.add(ACME, {FOLDER: usable(version("9.0.0"))})
        await others.set_up(ACME)
        studio = hass.data[DOMAIN]
        assert origins(studio) == {WIDGET_ID: ACME}

        repaired = await call("install_widget_package", **await confirm(call, usable()))

        assert repaired["success"]
        assert origins(studio) == {WIDGET_ID: "user"}

    async def test_one_of_the_user_that_does_not_load_in_its_place_is_told(
        self, hass: HomeAssistant, others: OtherIntegrations, call: Call
    ) -> None:
        """Although there is an Inklet with its ID, from the integration."""
        await copy_by_hand(hass, GOOD)
        await async_reload_widgets(hass)
        others.add(ACME, GOOD)
        await others.set_up(ACME)
        only_on_trial = (
            "if 'installing' not in __file__:\n    raise ValueError('not here')\n"
        )
        update = usable(version("1.3.0"), only_on_trial + DRAWS)

        answer = await call("install_widget_package", **await confirm(call, update))

        assert answer["error"]["code"] == "not_reloaded"
        assert "not here" in answer["error"]["message"]
        assert origins(hass.data[DOMAIN]) == {WIDGET_ID: ACME}


def test_the_hook_file_has_the_name_of_studio() -> None:
    """Home Assistant finds it by this name, and authors have written it down."""
    assert f"{DOMAIN}.py" == HOOK_FILE
