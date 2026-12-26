"""An uploaded package is installed, replaced and removed, always as a whole."""

from __future__ import annotations

import asyncio
import errno
import os
import shutil
import stat
import sys
import threading
from contextlib import asynccontextmanager, suppress
from copy import deepcopy
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any, ClassVar
from zipfile import ZipFile, ZipInfo

import pytest

from custom_components.opendisplay_studio import package_installation, widget_reload
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import STORAGE_KEY
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.group_templates import (
    TEMPLATES_KEY,
    GroupTemplates,
)
from custom_components.opendisplay_studio.package_folders import PackageFolders
from custom_components.opendisplay_studio.package_upload import PackageError
from custom_components.opendisplay_studio.widget_reload import (
    async_reload_widgets,
    installed_widgets_path,
)

from .test_basic_layout import basic
from .test_group_templates import exported, record
from .test_group_templates import store as store_templates
from .test_items import container, dashboard
from .test_review_package import as_text, content_of, link, widget
from .uploaded_packages import (
    MANIFEST,
    WIDGET_ID,
    code_that_leaves,
    package_files,
    write_package,
    zipped,
)

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine, Iterator, Mapping
    from types import ModuleType

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Files = dict[str, str | bytes]
    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

pytestmark = pytest.mark.usefixtures("storage")

FOLDER = "washing_machine"
PLAIN = MANIFEST.replace("provider: provider.py\n", "")
WITH_OPTION = (
    PLAIN
    + """\
options:
  - section: General
    fields:
      - {key: greeting, label: Greeting, selector: {text: {}}, default: Hi}
"""
)
DRAWS = """\
from opendisplay_studio.sdk import rectangle

RENDERER = lambda context: [rectangle(context.box, fill="black")]
"""

PROVIDES = """\
from opendisplay_studio.data_providers import DataProvider


class Status(DataProvider):
    name = "status"

    async def async_fetch(self, *arguments):
        return None


PROVIDER = Status()
"""


def usable(manifest: str = PLAIN, renderer: str = DRAWS, **more: str) -> Files:
    """Return the files of a package that loads. `more` are its other modules."""
    code = {f"{name}.py": content for name, content in more.items()}
    return {
        "widget.yml": manifest,
        "renderer.py": renderer,
        "translations/en.json": "{}",
        **code,
    }


def version(number: str, manifest: str = PLAIN) -> str:
    return manifest.replace("1.2.0", number)


# Code that hangs ends by itself after this time, with an error. No test needs that as
# long as Studio gives up. Without it a test of a missing limit would never end.
SAFETY_SECONDS = 20


class Pause:
    """Lets the code of a package wait until the test ends it."""

    def __init__(self, folder: Path) -> None:
        self._begun = folder / "begun"
        self._end = folder / "end"

    def code(self, loop: str = "time.sleep(0.005)") -> str:
        """Return Python that says that it runs, and goes on until `end`."""
        return (
            "import time\nfrom pathlib import Path\n"
            f"Path({str(self._begun)!r}).touch()\n"
            f"safety_end = time.monotonic() + {SAFETY_SECONDS}\n"
            f"while not Path({str(self._end)!r}).exists():\n    {loop}\n"
            "    if time.monotonic() > safety_end:\n"
            "        raise RuntimeError('Nobody gave up this code of a test')\n"
        )

    async def begins(self) -> None:
        await until(self.has_begun)

    def has_begun(self) -> bool:
        return self._begun.exists()

    def began_again(self) -> bool:
        """Say whether the code began since the last time that this was true."""
        try:
            self._begun.unlink()
        except FileNotFoundError:
            return False
        return True

    def end(self) -> None:
        self._end.touch()


def give_up_once(
    began: Callable[[], bool], module: ModuleType, monkeypatch: pytest.MonkeyPatch
) -> None:
    """
    Let the time that `module` gives to packages be over as soon as one of them began.

    With a short time instead, a busy computer may not have come to that package yet.
    """

    @asynccontextmanager
    async def timeout(seconds: float) -> AsyncIterator[None]:
        async with asyncio.timeout(seconds) as limit:
            assert limit.when() is not None, "there is no limit"

            async def end_it() -> None:
                while not began():  # noqa: ASYNC110 - nobody tells of it
                    await asyncio.sleep(0.005)
                limit.reschedule(asyncio.get_running_loop().time())

            ending = asyncio.create_task(end_it())
            try:
                yield
            finally:
                ending.cancel()

    # Only this module gets the other `timeout`.
    changed = SimpleNamespace(**{**vars(asyncio), "timeout": timeout})
    monkeypatch.setattr(module, "asyncio", changed)


async def until(is_true: Callable[[], bool]) -> None:
    """Let the event loop go on until something is true, which it is soon or never."""
    async with asyncio.timeout(10):
        while not is_true():  # noqa: ASYNC110 - nobody tells of it
            await asyncio.sleep(0.005)


class Installer:
    """Reviews and installs packages as the panel does it."""

    def __init__(self, hass: HomeAssistant, call: Call) -> None:
        self.hass = hass
        self.call = call
        self.configuration = Path(hass.config.config_dir)
        self.root = installed_widgets_path(hass)
        self.place = self.root / FOLDER
        self.waiting = self.configuration / DOMAIN / "installing"

    async def confirm(self, files: Mapping[str, str | bytes]) -> dict[str, Any]:
        """Return what the panel sends after the review of these files."""
        return await self.confirm_zip(zipped(files))

    async def confirm_zip(self, data: bytes) -> dict[str, Any]:
        review = await self.call("review_widget_package", data=as_text(data))
        replaces = review["result"]["replaces"]
        return {
            "data": as_text(data),
            "digest": review["result"]["digest"],
            "replaces": replaces and replaces["fingerprint"],
        }

    async def send(self, confirmed: dict[str, Any], **more: Any) -> dict[str, Any]:
        return await self.call("install_widget_package", **confirmed, **more)

    async def install(self, files: Mapping[str, str | bytes], **more: Any) -> Any:
        return await self.send(await self.confirm(files), **more)

    async def remove(self, folder: str = FOLDER, **more: Any) -> Any:
        return await self.call("remove_widget_package", folder=folder, **more)

    async def copy_by_hand(self, files: Mapping[str, str | bytes]) -> None:
        write_package(self.place, files)
        await async_reload_widgets(self.hass)

    def installed(self) -> dict[str, bytes]:
        """Return the installed files by their path."""
        return {
            path.relative_to(self.place).as_posix(): path.read_bytes()
            for path in self.place.rglob("*")
            if path.is_file()
        }

    def is_tidy(self) -> bool:
        """Return whether nothing of an installation is left, on the disk or loaded."""
        left = [
            name
            for name, module in tuple(sys.modules.items())
            if str(self.waiting) in str(getattr(module, "__file__", None))
        ]
        return not left and not self.waiting.exists(follow_symlinks=False)

    async def picture(self) -> bytes:
        """Return a dashboard with the Inklet as a display shows it."""
        rendered = await async_render_dashboard(
            self.hass,
            self.hass.data[DOMAIN].dashboards.list()[0],
            for_device=True,
        )
        return rendered.picture.png


@pytest.fixture
def installer(hass: HomeAssistant, storage: Any, call: Call) -> Installer:
    return Installer(hass, call)


@pytest.fixture
def pause(tmp_path: Path) -> Iterator[Pause]:
    """Leave no thread behind, whatever the test did."""
    pause = Pause(tmp_path)
    yield pause
    pause.end()


def code(response: dict[str, Any]) -> str:
    assert not response["success"], response
    return str(response["error"]["code"])


def as_bytes(files: Files) -> dict[str, bytes]:
    return {
        path: content.encode() if isinstance(content, str) else content
        for path, content in files.items()
    }


async def add_dashboard(
    studio: OpenDisplayStudioData, name: str = "Hall", **options: Any
) -> dict[str, Any]:
    item = widget()
    item["widget"]["options"] = options
    created: dict[str, Any] = await studio.dashboards.async_create(
        {**dashboard([item]), "name": name}
    )
    return created


async def store_template(
    installer: Installer,
    storage: dict[str, Any],
    widget_type: str = WIDGET_ID,
    **options: Any,
) -> None:
    item = {**widget(widget_type=widget_type), "name": "machine"}
    item["widget"]["options"] = options
    group = {
        "id": "g",
        "kind": "container",
        "name": "group",
        "grouped": True,
        "x": 0,
        "y": 0,
        "width": 300,
        "height": 200,
        "children": [item],
    }
    studio = installer.hass.data[DOMAIN]
    stored = record(name="Laundry", file=exported(group))
    store_templates(storage, stored)
    studio.group_templates = GroupTemplates(installer.hass, studio.widgets)
    await studio.group_templates.async_load()
    assert "error" not in studio.group_templates.list()[0]


class TestInstalling:
    async def test_a_new_package_is_there_without_a_reload_by_hand(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        before = studio.widgets.revision

        answer = (await installer.install(usable()))["result"]

        assert answer["id"] == WIDGET_ID
        assert WIDGET_ID in {entry["id"] for entry in answer["widgets"]}
        assert answer.keys() == {
            "id",
            "widgets",
            "widgetErrors",
            "widgetsRevision",
            "dashboards",
            "brokenDashboards",
        }
        assert answer["widgetsRevision"] == studio.widgets.revision != before
        assert installer.installed() == as_bytes(usable())
        assert installer.is_tidy()

    async def test_it_draws_the_same_picture_as_one_copied_by_hand(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        await add_dashboard(studio)
        placeholder = await installer.picture()
        await installer.install(usable())
        uploaded = await installer.picture()
        shutil.rmtree(installer.place)
        await installer.copy_by_hand(usable())

        assert uploaded == await installer.picture() != placeholder

    @pytest.mark.parametrize("number", ["1.3.0", "1.2.0", "1.0.0"])
    async def test_another_version_takes_the_place_of_all_files(
        self, installer: Installer, studio: OpenDisplayStudioData, number: str
    ) -> None:
        await installer.copy_by_hand({**usable(), "assets/old.txt": "old"})
        files: Files = {**usable(version(number)), "assets/new.txt": "new"}

        response = await installer.install(files)

        assert response["success"]
        assert installer.installed() == as_bytes(files)
        assert studio.widgets.definition(WIDGET_ID)["version"] == number
        assert installer.is_tidy()

    @pytest.mark.parametrize(
        "broken",
        [
            {**usable(), "renderer.py": "("},
            {"widget.yml": "a: ["},
            {"notes.txt": "mine"},
        ],
    )
    async def test_one_that_did_not_load_can_be_replaced(
        self, installer: Installer, studio: OpenDisplayStudioData, broken: Files
    ) -> None:
        await installer.copy_by_hand(broken)

        assert (await installer.install(usable()))["success"]
        assert studio.widgets.errors == []
        assert installer.installed() == as_bytes(usable())

    @pytest.mark.skipif(sys.platform == "win32", reason="Windows has other rights")
    async def test_the_rights_in_the_file_are_not_taken_over(
        self, installer: Installer
    ) -> None:
        files = {**usable(), "assets/run.sh": "x"}
        output = BytesIO()
        with ZipFile(output, "w") as archive:
            for number, (name, content) in enumerate(files.items()):
                entry = ZipInfo(name)
                mode = 0o6777 if number % 2 else 0
                entry.external_attr = (stat.S_IFREG | mode) << 16
                archive.writestr(entry, content)
        usual = installer.configuration / "usual"
        usual.mkdir()
        (usual / "file").touch()

        await installer.send(await installer.confirm_zip(output.getvalue()))

        assert installer.installed() == as_bytes(files)
        places = [installer.place, *installer.place.rglob("*")]
        for path in places:
            like = usual if path.is_dir() else usual / "file"
            assert path.stat().st_mode == like.stat().st_mode

    async def test_every_open_panel_hears_of_it(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        told = []
        studio.widget_reloads.async_listen(lambda: told.append(studio.widgets.revision))

        await installer.install(usable())
        await installer.remove()

        assert len(told) == 2

    async def test_only_an_administrator_can_install_or_remove(
        self,
        installer: Installer,
        hass_ws_client: Any,
        hass_read_only_access_token: str,
    ) -> None:
        confirmed = await installer.confirm(usable())
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        for command in (
            {"type": f"{DOMAIN}/install_widget_package", **confirmed},
            {"type": f"{DOMAIN}/remove_widget_package", "folder": FOLDER},
        ):
            await client.send_json_auto_id(command)
            assert (await client.receive_json())["error"]["code"] == "unauthorized"
        assert not installer.place.exists()


class TestOnlyWhatWasConfirmed:
    @pytest.fixture
    def traced(self, installer: Installer) -> Files:
        """A package that leaves a trace as soon as any of its code runs."""
        return package_files(installer.configuration / "trace")

    async def assert_refused(
        self, installer: Installer, confirmed: dict[str, Any], reason: str
    ) -> None:
        before = content_of(installer.configuration)
        registry = installer.hass.data[DOMAIN].widgets

        assert code(await installer.send(confirmed, accept_broken=True)) == reason

        assert not (installer.configuration / "trace").exists()
        assert content_of(installer.configuration) == before
        assert installer.hass.data[DOMAIN].widgets is registry

    async def test_not_another_file(self, installer: Installer, traced: Files) -> None:
        confirmed = await installer.confirm(usable())
        confirmed["data"] = as_text(zipped(traced))

        await self.assert_refused(installer, confirmed, "changed_upload")

    async def test_not_in_place_of_something_that_came_meanwhile(
        self, installer: Installer, traced: Files
    ) -> None:
        confirmed = await installer.confirm(traced)
        write_package(installer.place, {"notes.txt": "mine"})

        await self.assert_refused(installer, confirmed, "changed_installed")

    async def test_not_in_place_of_something_that_changed(
        self, installer: Installer, traced: Files
    ) -> None:
        write_package(installer.place, usable())
        confirmed = await installer.confirm(traced)
        write_package(installer.place, {"notes.txt": "mine"})

        await self.assert_refused(installer, confirmed, "changed_installed")

    async def test_not_when_what_it_replaces_is_gone(
        self, installer: Installer, traced: Files
    ) -> None:
        write_package(installer.place, usable())
        confirmed = await installer.confirm(traced)
        shutil.rmtree(installer.place)

        await self.assert_refused(installer, confirmed, "changed_installed")

    @pytest.mark.parametrize(
        ("change", "reason"),
        [
            (("id: washing-machine", "id: clock"), "reserved_id"),
            (("api: 1", "api: 1\nminStudioVersion: 99.0.0"), "needs_newer_studio"),
            (("api: 1", "api: 1\nrenderer: ../x.py"), "invalid_package"),
        ],
    )
    async def test_not_without_the_whole_review(
        self,
        installer: Installer,
        traced: Files,
        change: tuple[str, str],
        reason: str,
    ) -> None:
        """Whoever leaves out the review is told the same."""
        data = zipped({**traced, "widget.yml": MANIFEST.replace(*change)})
        confirmed = {
            "data": as_text(data),
            "digest": sha256(data).hexdigest(),
            "replaces": None,
        }

        await self.assert_refused(installer, confirmed, reason)

    async def test_not_over_what_changed_during_the_trial(
        self, installer: Installer, pause: Pause
    ) -> None:
        await installer.copy_by_hand(usable())
        slow = usable(version("2.0.0"), pause.code() + DRAWS)
        confirmed = await installer.confirm(slow)
        installing = asyncio.create_task(installer.send(confirmed))
        await pause.begins()
        write_package(installer.place, {"notes.txt": "mine"})
        pause.end()

        assert code(await installing) == "changed_installed"
        assert installer.installed() == as_bytes({**usable(), "notes.txt": "mine"})
        assert installer.is_tidy()


FAILURES = {
    "raise ValueError('no such thing')": "no such thing",
    "import sys\nsys.exit(3)": "SystemExit: 3",
    "raise KeyboardInterrupt": "KeyboardInterrupt",
    "(": "never closed",
}


class TestTheTrial:
    async def assert_untouched(
        self, installer: Installer, files: Files, reason: str
    ) -> None:
        """The package is refused, and the installed one still draws."""
        await add_dashboard(installer.hass.data[DOMAIN])
        await installer.copy_by_hand(usable(version("1.0.0")))
        modules = dict(sys.modules)
        drawn, registry = await installer.picture(), installer.hass.data[DOMAIN].widgets

        response = await installer.install(files, accept_broken=True)

        assert code(response) == "load_failed"
        assert reason in response["error"]["message"]
        assert installer.installed() == as_bytes(usable(version("1.0.0")))
        assert installer.is_tidy()
        assert installer.hass.data[DOMAIN].widgets is registry
        assert {
            name: module
            for name, module in modules.items()
            if FOLDER in name and sys.modules.get(name) is not module
        } == {}
        assert await installer.picture() == drawn

    @pytest.mark.parametrize(("failure", "reason"), FAILURES.items())
    @pytest.mark.parametrize("file", ["renderer", "provider", "migrations"])
    async def test_a_package_that_does_not_load_changes_nothing(
        self, installer: Installer, file: str, failure: str, reason: str
    ) -> None:
        files = usable(MANIFEST, provider="PROVIDER = None", migrations="MIGRATIONS={}")
        if file == "migrations":
            files["widget.yml"] = PLAIN
        files[f"{file}.py"] = failure

        await self.assert_untouched(installer, files, reason)

    @pytest.mark.parametrize(
        ("files", "reason"),
        [
            (usable(renderer="RENDERER = 1"), "must export RENDERER"),
            ({**usable(), "translations/en.json": "{"}, "Expecting property name"),
            (
                usable(PLAIN + "homeData: {rooms: nobody}\n"),
                "unknown data provider nobody",
            ),
        ],
    )
    async def test_what_a_review_cannot_see_is_found(
        self, installer: Installer, files: Files, reason: str
    ) -> None:
        await self.assert_untouched(installer, files, reason)

    @pytest.mark.parametrize("loop", ["pass", "time.sleep(0.005)"])
    async def test_a_package_that_hangs_is_given_up(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        pause: Pause,
        caplog: pytest.LogCaptureFixture,
        *,
        loop: str,
    ) -> None:
        monkeypatch.setattr(package_installation, "TRIAL_LIMIT_SECONDS", 0.3)
        hangs = pause.code(loop) + DRAWS
        files = usable(renderer=hangs, provider="raise ValueError")
        await installer.copy_by_hand(usable(version("1.0.0")))

        response = await installer.install(files)

        assert code(response) == "load_failed"
        goes_on = "goes on until it ends or Home Assistant is restarted"
        assert "within 0.3 seconds" in response["error"]["message"]
        assert goes_on in response["error"]["message"]
        [warning] = [
            entry.getMessage()
            for entry in caplog.records
            if entry.levelname == "WARNING" and "0.3 seconds" in entry.getMessage()
        ]
        assert f"widget package {FOLDER} " in warning
        assert "Nothing was installed" in warning
        assert goes_on in warning
        assert installer.installed() == as_bytes(usable(version("1.0.0")))
        assert not installer.waiting.exists()

        # The lock is free, and the thread that still runs harms nobody.
        monkeypatch.undo()
        assert (await installer.install(usable()))["success"]
        loaded = {name: sys.modules[name] for name in sys.modules if FOLDER in name}
        pause.end()
        await until(installer.is_tidy)
        assert installer.installed() == as_bytes(usable())
        in_place = {
            name: module
            for name, module in loaded.items()
            if str(installer.place) in str(module.__file__)
        }
        assert in_place
        assert all(sys.modules[name] is module for name, module in in_place.items())

    @pytest.mark.parametrize("stored", ["dashboard", "broken dashboard", "template"])
    async def test_a_migration_that_hangs_never_reaches_the_event_loop(  # noqa: PLR0913, PLR0917
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        storage: dict[str, Any],
        monkeypatch: pytest.MonkeyPatch,
        pause: Pause,
        stored: str,
    ) -> None:
        """A reload converts in the event loop, and so does each start."""
        monkeypatch.setattr(package_installation, "TRIAL_LIMIT_SECONDS", 0.3)
        await installer.copy_by_hand(usable(version("1.0.0")))
        if stored == "template":
            await store_template(installer, storage)
        else:
            await add_dashboard(studio)
        if stored == "broken dashboard":
            [kept] = studio.dashboards._records.values()
            kept.stored["items"].append({"id": "?", "kind": "?"})
            studio.dashboards.revalidate(studio.widgets)
            assert len(studio.dashboards.broken()) == 1
        hangs = pause.code().replace("\n", "\n    ").rstrip()
        migrations = (
            f"def convert(config):\n    {hangs}\n    return config\n"
            "MIGRATIONS = {'1.2.0': convert}\n"
        )

        response = await installer.install(usable(migrations=migrations))

        assert code(response) == "load_failed"
        await pause.begins()
        assert installer.installed() == as_bytes(usable(version("1.0.0")))

    async def test_it_takes_no_module_of_the_installed_one_with_the_same_code(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        await installer.copy_by_hand(usable(version("1.0.0")))
        used = studio.widgets.renderer(WIDGET_ID).__module__
        module = sys.modules[used]
        # The renderer is the same, and only what comes after it fails.
        files = {**usable(), "translations/en.json": "{"}

        assert code(await installer.install(files)) == "load_failed"

        assert sys.modules[used] is module

    async def test_the_real_load_takes_nothing_that_the_trial_imported(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        """A package can add its own folder to the path, though it should not."""
        renderer = (
            "import sys\nfrom pathlib import Path\n"
            "sys.path.insert(0, str(Path(__file__).parent))\n"
            "import washing_machine_helper as helper\n"
            "RENDERER = lambda context: []\nRENDERER.home = helper.__file__\n"
        )
        path = list(sys.path)
        try:
            await installer.install(
                usable(renderer=renderer, washing_machine_helper="")
            )
            home = Path(studio.widgets.renderer(WIDGET_ID).home)  # type: ignore[attr-defined]
        finally:
            sys.path[:] = path
            sys.modules.pop("washing_machine_helper", None)

        assert home == installer.place / "washing_machine_helper.py"

    async def test_nothing_stays_loaded_by_the_real_path_of_a_linked_folder(
        self, hass: HomeAssistant, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        real = installer.configuration / "real"
        real.mkdir()
        linked = installer.configuration / "linked"
        link(linked, real)
        hass.config.config_dir = str(linked)
        renderer = (
            "import sys\nfrom pathlib import Path\n"
            "sys.path.insert(0, str(Path(__file__).resolve().parent))\n"
            "import washing_machine_helper as helper\n"
            "RENDERER = lambda context: []\nRENDERER.home = helper.__file__\n"
        )
        path = list(sys.path)
        try:
            await Installer(hass, installer.call).install(
                usable(renderer=renderer, washing_machine_helper="")
            )
            home = Path(studio.widgets.renderer(WIDGET_ID).home)  # type: ignore[attr-defined]
        finally:
            sys.path[:] = path
            sys.modules.pop("washing_machine_helper", None)

        assert await asyncio.to_thread(home.is_file)

    async def test_a_migration_that_fails_in_it_is_no_error_of_the_home(
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        await installer.copy_by_hand(usable(version("1.0.0")))
        await add_dashboard(studio)
        files = usable(migrations="MIGRATIONS = {'1.2.0': lambda config: 1 / 0}")

        assert code(await installer.install(files)) == "dashboards_would_break"
        assert not [entry for entry in caplog.records if entry.levelname == "ERROR"]

        # When it is in use, the log has the reason.
        assert (await installer.install(files, accept_broken=True))["success"]
        assert "Could not convert" in caplog.text

    async def test_it_uses_providers_of_others_as_the_reload_does(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        """A package is loaded after those whose folder comes before its own."""
        for folder in ("aaa", "zzz"):
            manifest = MANIFEST.replace("id: washing-machine", f"id: {folder}")
            write_package(installer.root / folder, usable(manifest, provider=PROVIDES))
        await async_reload_widgets(installer.hass)
        assert studio.widgets.errors == []

        later = usable(PLAIN + "homeData: {status: 'zzz:status'}\n")
        earlier = usable(PLAIN + "homeData: {status: 'aaa:status'}\n")

        assert code(await installer.install(later)) == "load_failed"
        assert (await installer.install(earlier))["success"]
        assert studio.widgets.errors == []


class TestDashboards:
    @pytest.fixture
    async def older(
        self, installer: Installer, studio: OpenDisplayStudioData, storage: Any
    ) -> dict[str, Any]:
        """Two dashboards, of which only the Hall has an option of this version."""
        await installer.copy_by_hand(usable(version("1.1.0")))
        await add_dashboard(studio, "Kitchen")
        await installer.copy_by_hand(usable(WITH_OPTION))
        await add_dashboard(studio, "Hall", greeting="Hello")
        stored: dict[str, Any] = storage[STORAGE_KEY]
        return stored

    async def test_those_that_would_break_are_named_first(
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        storage: Any,
        older: dict[str, Any],
    ) -> None:
        before = deepcopy(older)

        response = await installer.install(usable(version("1.0.0")))

        assert code(response) == "dashboards_would_break"
        assert "Hall" in response["error"]["message"]
        details = response["error"]["translation_placeholders"]
        assert [entry["name"] for entry in details["dashboards"]] == ["Hall"]
        assert details["templates"] == []
        assert installer.installed() == as_bytes(usable(WITH_OPTION))
        assert installer.is_tidy()
        assert studio.dashboards.broken() == []
        assert storage[STORAGE_KEY] == before

    async def test_they_break_when_that_was_accepted_and_come_back(
        self,
        installer: Installer,
        storage: Any,
        older: dict[str, Any],
    ) -> None:
        before = deepcopy(older)

        answer = (
            await installer.install(usable(version("1.0.0")), accept_broken=True)
        )["result"]

        assert [entry["name"] for entry in answer["brokenDashboards"]] == ["Hall"]
        # One that is broken already is no reason to ask again.
        assert (await installer.install(usable(version("1.1.0"))))["success"]
        back = (await installer.install(usable(WITH_OPTION)))["result"]
        assert back["brokenDashboards"] == []
        assert storage[STORAGE_KEY] == before

    async def test_a_new_package_can_break_one_that_waited_for_it(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        await add_dashboard(studio, "Hall", greeting="Hello")

        assert code(await installer.install(usable())) == "dashboards_would_break"

    async def test_older_settings_are_converted_and_not_stored(
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        storage: Any,
        older: dict[str, Any],
    ) -> None:
        before = deepcopy(older)
        migrations = (
            "def convert(config):\n    config['options'].clear()\n    return config\n"
            "MIGRATIONS = {'2.0.0': convert}\n"
        )

        response = await installer.install(
            usable(version("2.0.0"), migrations=migrations)
        )

        assert response["success"]
        assert studio.dashboards.broken() == []
        assert storage[STORAGE_KEY] == before

    async def test_templates_that_would_break_are_named_too(
        self, installer: Installer, storage: dict[str, Any]
    ) -> None:
        await installer.copy_by_hand(usable(WITH_OPTION))
        await store_template(installer, storage, greeting="Hello")
        before = deepcopy(storage[TEMPLATES_KEY])

        response = await installer.install(usable(version("1.0.0")))

        assert code(response) == "dashboards_would_break"
        details = response["error"]["translation_placeholders"]
        assert details == {
            "dashboards": [],
            "templates": [{"id": "one", "name": "Laundry"}],
            "widgets": [],
        }
        assert storage[TEMPLATES_KEY] == before


class TestOthersThatNeedIt:
    """An Inklet can use the provider of another package that is loaded before it."""

    LOST: ClassVar = [
        {"id": "zzz", "name": "Needs it"},
        {"id": "zzzz", "name": "Needs that"},
    ]

    @pytest.fixture
    async def needed(self, installer: Installer, studio: OpenDisplayStudioData) -> None:
        """Two packages of which one needs this one, and the other needs that one."""
        write_package(installer.place, usable(MANIFEST, provider=PROVIDES))
        for widget_id, name, source in (
            ("zzz", "Needs it", "washing-machine:status"),
            ("zzzz", "Needs that", "zzz:status"),
        ):
            manifest = MANIFEST.replace("id: washing-machine", f"id: {widget_id}")
            manifest = manifest.replace("Washing machine", name)
            manifest += f"homeData: {{status: '{source}'}}\n"
            write_package(
                installer.root / widget_id, usable(manifest, provider=PROVIDES)
            )
        await async_reload_widgets(installer.hass)
        assert studio.widgets.errors == []

    async def use(
        self, installer: Installer, storage: dict[str, Any], *, broken: bool = False
    ) -> None:
        """Store a dashboard and a template with the last of them."""
        studio = installer.hass.data[DOMAIN]
        await studio.dashboards.async_create(
            {**dashboard([widget(widget_type="zzzz")]), "name": "Attic"}
        )
        await store_template(installer, storage, widget_type="zzzz")
        if broken:
            for kept in studio.dashboards._records.values():
                kept.stored["items"].append({"id": "?", "kind": "?"})
            studio.dashboards.revalidate(studio.widgets)

    @pytest.mark.usefixtures("needed")
    async def test_they_are_named_also_when_no_dashboard_has_them(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        replaced = await installer.install(usable(version("1.3.0")))
        removed = await installer.remove()

        assert code(replaced) == "dashboards_would_break"
        assert replaced["error"]["translation_placeholders"] == {
            "dashboards": [],
            "templates": [],
            "widgets": self.LOST,
        }
        assert code(removed) == "package_in_use"
        assert removed["error"]["translation_placeholders"] == {
            "usedBy": [],
            "templates": [],
            "widgets": self.LOST,
        }
        assert studio.widgets.errors == []
        # A version that still has the provider takes nothing away.
        newer = usable(version("1.3.0", MANIFEST), provider=PROVIDES)
        assert (await installer.install(newer))["success"]

    @pytest.mark.usefixtures("needed")
    async def test_what_uses_them_is_named_too(
        self, installer: Installer, storage: dict[str, Any]
    ) -> None:
        await self.use(installer, storage)

        replaced = await installer.install(usable(version("1.3.0")))
        removed = await installer.remove()

        for answer, key in ((replaced, "dashboards"), (removed, "usedBy")):
            details = answer["error"]["translation_placeholders"]
            assert [entry["name"] for entry in details[key]] == ["Attic"]
            assert details["templates"] == [{"id": "one", "name": "Laundry"}]
            assert details["widgets"] == self.LOST

    @pytest.mark.usefixtures("needed")
    async def test_a_dashboard_that_is_broken_loses_nothing_by_a_new_version(
        self, installer: Installer, storage: dict[str, Any]
    ) -> None:
        await self.use(installer, storage, broken=True)

        replaced = await installer.install(usable(version("1.3.0")))
        removed = await installer.remove()

        assert replaced["error"]["translation_placeholders"]["dashboards"] == []
        [entry] = removed["error"]["translation_placeholders"]["usedBy"]
        assert entry["name"] == "Attic"

    @pytest.mark.usefixtures("needed")
    async def test_one_yes_is_enough_for_all(
        self, installer: Installer, storage: dict[str, Any]
    ) -> None:
        await self.use(installer, storage)
        before = deepcopy((storage[STORAGE_KEY], storage[TEMPLATES_KEY]))

        assert (await installer.install(usable(), accept_broken=True))["success"]
        assert (await installer.remove(force=True))["success"]
        assert (storage[STORAGE_KEY], storage[TEMPLATES_KEY]) == before


class TestDeepRecords:
    """A broken record can be nested deeper than a copy of it could be."""

    @pytest.fixture
    async def deep(
        self, installer: Installer, studio: OpenDisplayStudioData, storage: Any
    ) -> None:
        await store_template(installer, storage)
        await add_dashboard(studio)
        nested: list[Any] = [widget()]
        for _ in range(600):
            nested = [nested]
        for store in (studio.dashboards, studio.group_templates):
            for kept in store._records.values():
                kept.stored["file" if "file" in kept.stored else "items"] = nested
            store.revalidate(studio.widgets)
        assert len(studio.dashboards.broken()) == 1

    @pytest.mark.usefixtures("deep")
    async def test_packages_can_be_changed_nevertheless(
        self, installer: Installer
    ) -> None:
        assert (await installer.install(usable()))["success"]
        assert (await installer.install(usable(version("1.3.0"))))["success"]
        refused = await installer.remove()
        assert code(refused) == "package_in_use"
        details = refused["error"]["translation_placeholders"]
        assert [entry["name"] for entry in details["usedBy"]] == ["Hall"]
        assert [entry["name"] for entry in details["templates"]] == ["Laundry"]
        assert (await installer.remove(force=True))["success"]


async def test_a_check_leaves_the_records_alone(
    installer: Installer, studio: OpenDisplayStudioData, storage: Any
) -> None:
    """The trial checks them without a copy, also with a migration that edits."""
    await installer.copy_by_hand(usable(WITH_OPTION))
    await add_dashboard(studio, greeting="Hello")
    filling = container("c", [widget("in")], fillsWidth=True, fillsHeight=True)
    in_region = await studio.dashboards.async_create(
        basic([{**widget(), "region": "a"}])
    )
    await studio.dashboards.async_create(dashboard([filling]))
    # What a check works out anew is stored with another value here.
    region_record = studio.dashboards._records[in_region["id"]]
    region_record.stored["items"][0]["frame"]["x"] = 7
    await store_template(installer, storage, greeting="Hello")
    migrations = (
        "def convert(config):\n    config['options'].clear()\n"
        "    config['sources']['x'] = []\n    return config\n"
        "MIGRATIONS = {'2.0.0': convert}\n"
    )
    write_package(
        installer.configuration / FOLDER,
        usable(version("2.0.0"), migrations=migrations),
    )
    stores = (studio.dashboards, studio.group_templates)
    records = [kept.stored for store in stores for kept in store._records.values()]
    before = deepcopy(records)

    catalog = studio.widgets.with_package(installer.configuration / FOLDER)
    found = [store.unusable_with(catalog) for store in stores]

    assert [len(entries) for entries in found] == [3, 1]
    assert records == before


class TestRemoving:
    async def test_a_package_goes_with_all_its_files(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        await installer.install(usable())

        answer = (await installer.remove())["result"]

        assert WIDGET_ID not in {entry["id"] for entry in answer["widgets"]}
        assert answer["widgetsRevision"] == studio.widgets.revision
        assert not installer.place.exists()
        assert installer.is_tidy()

    async def test_one_that_dashboards_use_needs_force_and_leaves_their_items(
        self, installer: Installer, studio: OpenDisplayStudioData, storage: Any
    ) -> None:
        created = await add_dashboard(studio)
        placeholder = await installer.picture()
        await installer.copy_by_hand(usable())
        before = deepcopy(storage[STORAGE_KEY])

        refused = await installer.remove()

        assert code(refused) == "package_in_use"
        assert refused["error"]["translation_placeholders"] == {
            "usedBy": [{"id": created["id"], "name": "Hall"}],
            "templates": [],
            "widgets": [],
        }
        assert installer.installed() == as_bytes(usable())
        answer = (await installer.remove(force=True))["result"]
        [kept] = answer["dashboards"]
        assert kept["items"][0]["widget"]["type"] == WIDGET_ID
        assert answer["brokenDashboards"] == []
        assert storage[STORAGE_KEY] == before
        assert await installer.picture() == placeholder

    async def test_one_that_did_not_load(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        await installer.copy_by_hand({"widget.yml": "a: ["})
        [error] = studio.widgets.errors

        answer = (await installer.remove(error.folder))["result"]

        assert answer["widgetErrors"] == []
        assert not installer.place.exists()

    async def test_a_copy_of_a_built_in_is_not_used_by_its_dashboards(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        item = widget(widget_type="section-title")
        await studio.dashboards.async_create(dashboard([item]))
        write_package(installer.root / "section_title", usable())

        assert (await installer.remove("section_title"))["success"]
        assert "section-title" in studio.widgets.widget_types

    async def test_a_folder_with_a_wrong_name_is_used_by_nobody(
        self, installer: Installer, studio: OpenDisplayStudioData
    ) -> None:
        await installer.copy_by_hand(usable())
        await add_dashboard(studio)
        write_package(installer.root / WIDGET_ID, usable())

        assert (await installer.remove(WIDGET_ID))["success"]
        assert installer.installed() == as_bytes(usable())

    @pytest.mark.parametrize(
        "folder",
        [
            "",
            ".",
            "..",
            "../widgets",
            "../widgets/washing_machine",
            "washing_machine/",
            "./washing_machine",
            "washing_machine/assets",
            "washing-machine",
            "WASHING_MACHINE",
            "clock",
            "notes",
            "notes.txt",
            "\0",
        ],
    )
    async def test_only_what_is_in_the_list(
        self, installer: Installer, folder: str
    ) -> None:
        """Neither a path nor a built-in, and nothing that is no package."""
        write_package(installer.place, {**usable(), "assets/widget.yml": ""})
        write_package(installer.root, {"notes/a.txt": "", "notes.txt": ""})
        before = content_of(installer.configuration)

        assert code(await installer.remove(folder, force=True)) == "not_found"
        assert content_of(installer.configuration) == before

    async def test_without_any_folder_for_packages(self, installer: Installer) -> None:
        assert code(await installer.remove()) == "not_found"

    @pytest.mark.skipif(sys.platform == "win32", reason="Its names have no case")
    async def test_two_names_that_differ_only_in_case(
        self, installer: Installer
    ) -> None:
        other = installer.root / "Washing_Machine"
        write_package(other, {**usable(), "a.txt": "other"})

        assert (await installer.install(usable()))["success"]
        assert (await installer.remove())["success"]
        assert (other / "a.txt").read_text() == "other"
        assert (await installer.remove("Washing_Machine"))["success"]
        assert list(installer.root.iterdir()) == []


@pytest.mark.skipif(sys.platform == "win32", reason="Links need a right there")
class TestLinksAndCheckouts:
    @pytest.fixture
    def checkout(self, installer: Installer) -> Path:
        checkout = installer.configuration / "checkout"
        write_package(checkout, {**usable(), ".git/config": "history"})
        return checkout

    async def test_a_link_is_exchanged_and_its_target_stays(
        self, installer: Installer, checkout: Path
    ) -> None:
        link(installer.place, checkout)
        before = content_of(checkout)

        assert (await installer.install(usable(version("2.0.0"))))["success"]

        assert not installer.place.is_symlink()
        assert installer.installed() == as_bytes(usable(version("2.0.0")))
        assert content_of(checkout) == before
        assert installer.is_tidy()

    async def test_a_link_is_removed_and_its_target_stays(
        self, installer: Installer, checkout: Path
    ) -> None:
        link(installer.place, checkout)
        before = content_of(checkout)

        assert (await installer.remove())["success"]

        assert not installer.place.exists(follow_symlinks=False)
        assert content_of(checkout) == before
        assert installer.is_tidy()

    async def test_a_link_to_nothing_is_replaced_and_removed(
        self, installer: Installer
    ) -> None:
        link(installer.place, installer.configuration / "gone")
        assert (await installer.install(usable()))["success"]
        assert not installer.place.is_symlink()
        shutil.rmtree(installer.place)
        link(installer.place, installer.configuration / "gone")

        assert (await installer.remove())["success"]
        assert not installer.place.is_symlink()

    async def test_links_inside_a_package_go_without_their_targets(
        self, installer: Installer
    ) -> None:
        outside = installer.configuration / "outside"
        write_package(outside, {"photo.txt": "mine"})
        for change in (installer.install, None):
            write_package(installer.place, usable())
            link(installer.place / "folder", outside)
            link(installer.place / "file", outside / "photo.txt")
            link(installer.place / "gone", outside / "nothing")
            response = await (
                change(usable(version("2.0.0"))) if change else installer.remove()
            )
            assert response["success"]
            assert (outside / "photo.txt").read_text() == "mine"
            assert installer.is_tidy()
            shutil.rmtree(installer.place, ignore_errors=True)

    @pytest.mark.parametrize("repository", [".git/config", ".git"])
    async def test_a_checkout_in_the_folder_itself_is_kept(
        self, installer: Installer, repository: str
    ) -> None:
        """Its history is in no fingerprint and nowhere else, so nobody deletes it."""
        write_package(installer.place, {**usable(), repository: "history"})
        before = content_of(installer.configuration)

        for response in (
            await installer.install(usable(version("2.0.0")), accept_broken=True),
            await installer.remove(force=True),
        ):
            assert code(response) == "is_checkout"
            assert "history" in response["error"]["message"]

        assert content_of(installer.configuration) == before

    async def test_a_checkout_that_begins_during_the_trial_is_kept(
        self, installer: Installer, pause: Pause
    ) -> None:
        await installer.copy_by_hand(usable())
        slow = usable(version("2.0.0"), pause.code() + DRAWS)
        confirmed = await installer.confirm(slow)
        installing = asyncio.create_task(installer.send(confirmed))
        await pause.begins()
        write_package(installer.place, {".git/config": "history"})
        pause.end()

        assert code(await installing) == "is_checkout"
        assert (installer.place / ".git/config").exists()


class TestTheDisk:
    """Whatever the disk refuses, the old package is whole and in its place."""

    @pytest.fixture
    async def present(self, installer: Installer) -> dict[str, bytes]:
        await installer.copy_by_hand(usable(version("1.0.0")))
        return installer.installed()

    @pytest.mark.parametrize("number", range(4))
    async def test_it_is_full_at_any_file(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        present: dict[str, bytes],
        number: int,
    ) -> None:
        confirmed = await installer.confirm({**usable(), "preview.png": b"x"})
        keep, flushed = os.fsync, []

        def fsync(file: int) -> None:
            flushed.append(file)
            if len(flushed) == number + 1:
                raise OSError(errno.ENOSPC, "No space left on device")
            keep(file)

        monkeypatch.setattr(os, "fsync", fsync)

        response = await installer.send(confirmed)

        assert code(response) == "write_failed"
        assert "No space left" in response["error"]["message"]
        assert installer.installed() == present
        assert installer.is_tidy()

    @pytest.mark.parametrize("number", [0, 1])
    async def test_a_rename_is_refused(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        present: dict[str, bytes],
        number: int,
    ) -> None:
        """The first moves the old package away, and the second puts in the new one."""
        confirmed = await installer.confirm(usable())
        fail_rename(monkeypatch, number)

        assert code(await installer.send(confirmed)) == "write_failed"

        assert installer.installed() == present
        assert installer.is_tidy()

    async def test_the_old_one_cannot_even_be_put_back_at_once(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        present: dict[str, bytes],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        confirmed = await installer.confirm(usable())
        with monkeypatch.context() as patch:
            fail_rename(patch, 1, 2)
            assert code(await installer.send(confirmed)) == "write_failed"
        assert not installer.place.exists()
        assert "Could not tidy up" in caplog.text

        # Whatever comes next begins with this.
        assert code(await installer.remove("nothing")) == "not_found"

        assert installer.installed() == present
        assert installer.is_tidy()

    async def test_a_removal_is_refused(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        present: dict[str, bytes],
    ) -> None:
        fail_rename(monkeypatch, 0)

        assert code(await installer.remove()) == "write_failed"
        assert installer.installed() == present
        assert installer.is_tidy()

    @pytest.mark.usefixtures("present")
    async def test_an_old_one_that_cannot_be_deleted_never_comes_back(
        self, installer: Installer, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def refuse(path: Any) -> None:
            raise PermissionError(errno.EACCES, "Permission denied", str(path))

        with monkeypatch.context() as patch:
            patch.setattr(shutil, "rmtree", refuse)
            assert (await installer.install(usable()))["success"]
            assert installer.waiting.exists()
            assert (await installer.remove())["success"]
        PackageFolders.of(installer.hass).tidy()

        assert not installer.place.exists()
        assert installer.is_tidy()

    async def test_there_is_a_file_where_the_folder_should_be(
        self, installer: Installer
    ) -> None:
        installer.root.parent.mkdir(parents=True, exist_ok=True)
        installer.root.write_text("mine")

        assert code(await installer.install(usable())) == "write_failed"
        assert installer.root.read_text() == "mine"

    async def test_the_waiting_folder_may_be_a_link(self, installer: Installer) -> None:
        outside = installer.configuration / "outside"
        write_package(outside / "room/old", {"washing_machine/widget.yml": "mine"})
        link(installer.waiting, outside)
        before = content_of(outside)

        assert (await installer.install(usable()))["success"]
        assert content_of(outside) == before
        assert installer.is_tidy()


def fail_rename(monkeypatch: pytest.MonkeyPatch, *numbers: int) -> None:
    """Let some renames of folders fail, counted from 0."""
    rename, count = Path.rename, 0

    def refuse(path: Path, target: Path) -> Path:
        nonlocal count
        count += 1
        if count - 1 in numbers:
            raise OSError(errno.EXDEV, "Invalid cross-device link")
        return rename(path, target)

    monkeypatch.setattr(Path, "rename", refuse)


def accept(_place: Path) -> None:
    """Agree with whatever is installed."""


class PowerLossError(BaseException):
    """Nothing after this happens."""


class TestPowerLoss:
    """The next start finds the old package or the new one, and removes the rest."""

    OLD, NEW = usable(version("1.0.0")), usable()

    @pytest.fixture
    def folders(self, tmp_path: Path) -> PackageFolders:
        return PackageFolders(tmp_path / "widgets", tmp_path / "installing")

    @staticmethod
    def stop_after(monkeypatch: pytest.MonkeyPatch, steps: int) -> None:
        """Let the power go before the next step on the disk, counted from 0."""
        count = 0

        def counted(step: Callable[..., Any]) -> Callable[..., Any]:
            def run(*arguments: Any, **options: Any) -> Any:
                nonlocal count
                if count == steps:
                    raise PowerLossError
                count += 1
                return step(*arguments, **options)

            return run

        monkeypatch.setattr(Path, "rename", counted(Path.rename))
        monkeypatch.setattr(Path, "mkdir", counted(Path.mkdir))
        monkeypatch.setattr(Path, "open", counted(Path.open))
        monkeypatch.setattr(os, "unlink", counted(os.unlink))
        monkeypatch.setattr(os, "rmdir", counted(os.rmdir))

    @staticmethod
    def found(folders: PackageFolders) -> dict[str, bytes]:
        place = folders.installed / FOLDER
        return {
            path.relative_to(place).as_posix(): path.read_bytes()
            for path in place.rglob("*")
            if path.is_file()
        }

    @pytest.mark.parametrize("replaces", [True, False])
    def test_at_every_step_of_an_installation(
        self,
        folders: PackageFolders,
        monkeypatch: pytest.MonkeyPatch,
        *,
        replaces: bool,
    ) -> None:
        old = as_bytes(self.OLD) if replaces else {}
        found = []
        for steps in range(100):
            shutil.rmtree(folders.installed, ignore_errors=True)
            write_package(folders.installed / FOLDER, self.OLD if replaces else {})
            with monkeypatch.context() as patch:
                self.stop_after(patch, steps)
                try:
                    room = folders.room()
                    room.write(FOLDER, as_bytes(self.NEW))
                    room.put_in_place(FOLDER, accept)
                except PowerLossError:
                    ended = False
                else:
                    ended = True
            # The start can lose its power too.
            with monkeypatch.context() as patch:
                self.stop_after(patch, steps % 5)
                with suppress(PowerLossError):
                    folders.tidy()
            folders.tidy()

            found.append(self.found(folders))
            assert not folders.waiting.exists()
            if ended:
                break

        assert ended
        # First the old one at every step, then the new one at every step.
        change = found.index(as_bytes(self.NEW))
        assert found[:change] == [old] * change
        assert found[change:] == [as_bytes(self.NEW)] * (len(found) - change)
        assert change > 5
        assert len(found) - change > 2

    def test_at_every_step_of_a_removal(
        self, folders: PackageFolders, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        found = []
        for steps in range(100):
            write_package(folders.installed / FOLDER, self.OLD)
            with monkeypatch.context() as patch:
                self.stop_after(patch, steps)
                try:
                    folders.room().take_away(FOLDER)
                except PowerLossError:
                    ended = False
                else:
                    ended = True
            folders.tidy()
            found.append(self.found(folders))
            assert not folders.waiting.exists()
            if ended:
                break

        assert ended
        change = found.index({})
        assert found[:change] == [as_bytes(self.OLD)] * change
        assert found[change:] == [{}] * (len(found) - change)
        assert change > 1

    def test_a_package_copied_by_hand_before_the_start_stays(
        self, folders: PackageFolders, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        write_package(folders.installed / FOLDER, self.OLD)
        room = folders.room()
        room.write(FOLDER, as_bytes(self.NEW))
        with monkeypatch.context() as patch:
            self.stop_after(patch, 3)
            with pytest.raises(PowerLossError):
                room.put_in_place(FOLDER, accept)
        assert not (folders.installed / FOLDER).exists()
        write_package(folders.installed / FOLDER, {"widget.yml": "by hand"})

        folders.tidy()

        assert self.found(folders) == {"widget.yml": b"by hand"}

    @pytest.mark.parametrize("left", ["file", "installing/file", "nothing"])
    def test_whatever_else_lies_there(self, folders: PackageFolders, left: str) -> None:
        if left == "file":
            folders.waiting.write_text("x")
        elif left != "nothing":
            write_package(folders.waiting, {"file": "x"})

        folders.tidy()

        assert not folders.waiting.exists()

    def test_a_start_never_fails_because_of_it(
        self,
        folders: PackageFolders,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        write_package(folders.waiting, {"room/new/a/widget.yml": ""})

        def refuse(_path: Path) -> None:
            raise PermissionError(errno.EACCES, "Permission denied")

        monkeypatch.setattr(Path, "iterdir", refuse)

        folders.tidy()

        assert "Could not tidy up" in caplog.text


class TestHomeAssistantStops:
    """It cancels the work, but not a thread that uses the disk."""

    @pytest.mark.parametrize(
        ("step", "replaces"),
        [
            ("write", True),
            ("write", False),
            ("put_in_place", True),
            ("put_in_place", False),
            ("take_away", True),
        ],
    )
    @pytest.mark.parametrize("moment", ["before", "after"])
    async def test_while_the_disk_is_busy(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        step: str,
        moment: str,
        *,
        replaces: bool,
    ) -> None:
        if replaces:
            await installer.copy_by_hand(usable(version("1.0.0")))
        confirmed = await installer.confirm(usable())
        moved, go_on = threading.Event(), threading.Event()
        change = Path.open if step == "write" else Path.rename

        def slow(path: Path, *arguments: Any, **options: Any) -> Any:
            """Wait at the first change of this step."""
            is_first = (
                str(installer.waiting) in f"{path}{arguments}" and not moved.is_set()
            )
            if not is_first:
                return change(path, *arguments, **options)
            result = change(path, *arguments, **options) if moment == "after" else None
            moved.set()
            assert go_on.wait(10)
            return result or change(path, *arguments, **options)

        monkeypatch.setattr(Path, change.__name__, slow)
        if step == "take_away":
            work = package_installation._remove(installer.hass, FOLDER, force=True)
        else:
            work = package_installation._install(
                installer.hass,
                package_installation.ConfirmedUpload(**confirmed, accept_broken=False),
            )
        task: asyncio.Task[Any] = asyncio.create_task(work)
        await until(moved.is_set)
        task.cancel()
        await asyncio.wait([task], timeout=0.2)
        # Whoever comes next begins with this, and has to wait for the thread.
        tidying = asyncio.create_task(
            asyncio.to_thread(PackageFolders.of(installer.hass).tidy)
        )
        _, waiting = await asyncio.wait([tidying], timeout=0.2)
        assert waiting
        go_on.set()
        await tidying

        assert task.cancelled()
        old = as_bytes(usable(version("1.0.0"))) if replaces else {}
        expected = {"write": old, "put_in_place": as_bytes(usable()), "take_away": {}}
        assert installer.installed() == expected[step]
        assert not installer.waiting.exists()

    async def test_during_the_trial(self, installer: Installer, pause: Pause) -> None:
        """The start tidies up, not the thread, which goes on."""
        await installer.copy_by_hand(usable(version("1.0.0")))
        confirmed = await installer.confirm(usable(renderer=pause.code() + DRAWS))
        task = asyncio.create_task(
            package_installation._install(
                installer.hass,
                package_installation.ConfirmedUpload(**confirmed, accept_broken=False),
            )
        )
        await pause.begins()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
        assert installer.waiting.exists()

        PackageFolders.of(installer.hass).tidy()
        pause.end()

        await until(installer.is_tidy)
        assert installer.installed() == as_bytes(usable(version("1.0.0")))


class TestAtOnce:
    async def test_the_second_of_two_installations_is_told(
        self, installer: Installer, hass_ws_client: Any
    ) -> None:
        confirmed = [
            await installer.confirm(usable(version(number)))
            for number in ("1.1.0", "1.2.0")
        ]
        clients = [await hass_ws_client() for _ in confirmed]

        async def install(client: Any, fields: dict[str, Any]) -> dict[str, Any]:
            await client.send_json_auto_id(
                {"type": f"{DOMAIN}/install_widget_package", **fields}
            )
            answer: dict[str, Any] = await client.receive_json()
            return answer

        answers = await asyncio.gather(*map(install, clients, confirmed, strict=True))

        [first, second] = sorted(answers, key=lambda answer: not answer["success"])
        assert first["success"]
        assert code(second) == "changed_installed"
        assert installer.is_tidy()
        assert installer.hass.data[DOMAIN].widgets.errors == []

    async def test_the_next_one_is_tried_with_the_new_catalog(
        self, installer: Installer, hass_ws_client: Any, pause: Pause
    ) -> None:
        """The second needs the provider that comes with the first."""
        first = usable(MANIFEST, pause.code() + DRAWS, provider=PROVIDES)
        manifest = PLAIN.replace("id: washing-machine", "id: zzz")
        second = usable(manifest + "homeData: {status: 'washing-machine:status'}\n")
        confirmed = [await installer.confirm(files) for files in (first, second)]
        client = await hass_ws_client()
        installing = asyncio.create_task(installer.send(confirmed[0]))
        await pause.begins()
        await client.send_json_auto_id(
            {"type": f"{DOMAIN}/install_widget_package", **confirmed[1]}
        )
        await asyncio.sleep(0.05)
        pause.end()

        assert (await installing)["success"]
        answer = await client.receive_json()
        assert answer["success"], answer

    async def test_an_installation_and_a_removal(
        self, installer: Installer, hass_ws_client: Any
    ) -> None:
        """Whichever comes first, a whole package is there or none."""
        await installer.copy_by_hand(usable(version("1.0.0")))
        confirmed = await installer.confirm(usable())
        client = await hass_ws_client()

        async def remove() -> dict[str, Any]:
            await client.send_json_auto_id(
                {"type": f"{DOMAIN}/remove_widget_package", "folder": FOLDER}
            )
            answer: dict[str, Any] = await client.receive_json()
            return answer

        installing, removal = await asyncio.gather(installer.send(confirmed), remove())

        assert removal["success"]
        assert installing["success"] or code(installing) == "changed_installed"
        assert not installer.place.exists()
        assert installer.is_tidy()

    async def test_a_reload_waits_for_the_trial(
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        pause: Pause,
    ) -> None:
        slow = usable(renderer=pause.code() + DRAWS)
        installing = asyncio.create_task(installer.send(await installer.confirm(slow)))
        await pause.begins()
        before = studio.widgets
        reload = asyncio.create_task(async_reload_widgets(installer.hass))
        await asyncio.sleep(0.05)
        assert studio.widgets is before
        pause.end()

        assert WIDGET_ID in (await reload).widget_types
        assert (await installing)["success"]

    @pytest.mark.parametrize("away", ["connection", "caller"])
    async def test_it_goes_on_when_nobody_waits_any_more(
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        hass_ws_client: Any,
        pause: Pause,
        away: str,
    ) -> None:
        slow = usable(renderer=pause.code() + DRAWS)
        confirmed = await installer.confirm(slow)
        if away == "connection":
            client = await hass_ws_client()
            await client.send_json_auto_id(
                {"type": f"{DOMAIN}/install_widget_package", **confirmed}
            )
            await pause.begins()
            await client.close()
        else:
            caller = asyncio.create_task(
                package_installation.async_install_package(
                    installer.hass,
                    package_installation.ConfirmedUpload(
                        **confirmed, accept_broken=False
                    ),
                )
            )
            await pause.begins()
            caller.cancel()
            with pytest.raises(asyncio.CancelledError):
                await caller
        pause.end()

        await until(lambda: WIDGET_ID in studio.widgets.widget_types)
        assert installer.installed() == as_bytes(slow)
        assert installer.is_tidy()

    @pytest.mark.parametrize("is_expected", [True, False])
    async def test_a_refusal_that_nobody_waits_for_is_no_error_in_the_log(
        self,
        installer: Installer,
        monkeypatch: pytest.MonkeyPatch,
        *,
        is_expected: bool,
    ) -> None:
        """A mistake of Studio still is one."""
        logged: list[BaseException] = []
        # Home Assistant writes to the log what gets here.
        installer.hass.loop.set_exception_handler(
            lambda _loop, context: logged.append(context["exception"])
        )
        begun, go_on = asyncio.Event(), asyncio.Event()
        error = PackageError("load_failed", "no") if is_expected else ValueError("no")

        async def refuse(*_arguments: Any, **_options: Any) -> None:
            begun.set()
            await go_on.wait()
            raise error

        monkeypatch.setattr(package_installation, "_async_try", refuse)
        confirmed = await installer.confirm(usable())
        caller = asyncio.create_task(
            package_installation.async_install_package(
                installer.hass,
                package_installation.ConfirmedUpload(**confirmed, accept_broken=False),
            )
        )
        await begun.wait()
        caller.cancel()
        with pytest.raises(asyncio.CancelledError):
            await caller
        go_on.set()
        await installer.hass.async_block_till_done()

        assert logged == ([] if is_expected else [error])
        assert installer.is_tidy()


class TestTheLastReload:
    """The files are in place, whatever comes of loading them."""

    async def test_another_package_hangs(
        self,
        installer: Installer,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
        pause: Pause,
    ) -> None:
        before = studio.widgets
        give_up_once(pause.began_again, widget_reload, monkeypatch)
        hangs = usable(
            MANIFEST.replace("id: washing-machine", "id: aaa"),
            pause.code(),
        )
        write_package(installer.root / "aaa", hangs)

        response = await installer.install(usable())

        assert code(response) == "not_reloaded"
        assert "is installed" in response["error"]["message"]
        assert response["error"]["translation_placeholders"] == {
            "folder": "aaa",
            "path": str(installer.root / "aaa"),
            "seconds": "60",
        }
        assert studio.widgets is before
        assert installer.installed() == as_bytes(usable())
        assert installer.is_tidy()

        removal = await installer.remove()
        assert code(removal) == "not_reloaded"
        assert "is removed" in removal["error"]["message"]
        assert not installer.place.exists()

    async def test_the_package_itself_loads_only_once(
        self, installer: Installer, studio: OpenDisplayStudioData, tmp_path: Path
    ) -> None:
        once = f"from pathlib import Path\nPath({str(tmp_path / 'once')!r}).mkdir()\n"

        response = await installer.install(usable(renderer=once + DRAWS))

        assert code(response) == "not_reloaded"
        details = response["error"]["translation_placeholders"]
        assert details["folder"] == FOLDER
        assert "File exists" in details["reason"]
        assert details["reason"] in response["error"]["message"]
        assert installer.installed() == as_bytes(usable(renderer=once + DRAWS))
        assert [error.folder for error in studio.widgets.errors] == [FOLDER]

    async def test_the_folder_cannot_be_read(
        self, installer: Installer, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        confirmed = await installer.confirm(usable())

        async def refuse(*_: Any) -> None:
            raise OSError(errno.EIO, "Input/output error")

        monkeypatch.setattr(widget_reload, "async_load_registry", refuse)

        response = await installer.send(confirmed)

        assert code(response) == "not_reloaded"
        assert response["error"]["translation_placeholders"] == {}
        assert installer.installed() == as_bytes(usable())


def test_the_trace_is_left_by_code_that_runs(tmp_path: Path) -> None:
    """Without this, the tests above could not fail."""
    exec(code_that_leaves(tmp_path / "trace"))  # noqa: S102

    assert (tmp_path / "trace").exists()
