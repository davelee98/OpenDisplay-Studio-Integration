"""Studio keeps the replaced versions of a dashboard, and can go back to one."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.core import CoreState
from homeassistant.helpers.storage import Store
from homeassistant.util.file import WriteError

from custom_components.opendisplay_studio import versions
from custom_components.opendisplay_studio.const import DOMAIN, STORAGE_KEY
from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.versions import VersionStore, storage_key
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_broken_dashboards import (
    hello_dashboard,
    install_hello,
    library,
    restart,
    store_records,
    stored,
    stored_records,
)
from .test_items import dashboard as dashboard_with
from .test_items import text
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

OPENED = "2026-01-02T00:00:00+00:00"
KEY = storage_key("kitchen")
STORED_FORM: dict[str, Any] = json.loads(
    (Path(__file__).parent / "fixtures" / "stored_versions.json").read_text("utf-8")
)
# The tests of Home Assistant replace these three, so that nothing reaches the disk.
DISK_METHODS = {
    name: getattr(Store, name)
    for name in ("_async_load", "_async_write_data", "async_remove")
}


async def save(call: Call, opened: dict[str, Any], **changes: Any) -> dict[str, Any]:
    """Save a dashboard with some changes and return it as it is stored now."""
    response = await call(
        "update_dashboard",
        dashboard_id=opened["id"],
        dashboard={**opened, **changes},
    )
    dashboard: dict[str, Any] = response["result"]["dashboard"]
    return dashboard


async def listed(call: Call, dashboard_id: str = "kitchen") -> list[dict[str, str]]:
    response = await call("list_versions", dashboard_id=dashboard_id)
    entries: list[dict[str, str]] = response["result"]["versions"]
    return entries


async def listed_names(call: Call, dashboard_id: str = "kitchen") -> list[str]:
    return [entry["name"] for entry in await listed(call, dashboard_id)]


async def go_back(call: Call, opened: dict[str, Any], version: str) -> dict[str, Any]:
    return await call(
        "restore_version",
        dashboard_id=opened["id"],
        version=version,
        updated_at=opened["updatedAt"],
    )


@pytest.fixture
async def kitchen(
    hass: HomeAssistant, storage: dict[str, Any], call: Call
) -> dict[str, Any]:
    """The dashboard Kitchen as the editor opened it, stored in the present form."""
    record = validate_dashboard(stored("kitchen", [text()]), DEFAULT_REGISTRY)
    store_records(storage, record)
    await restart(hass)
    opened: dict[str, Any] = (await call("bootstrap"))["result"]["dashboards"][0]
    return opened


async def test_a_save_keeps_the_version_it_replaces(
    call: Call, kitchen: dict[str, Any]
) -> None:
    assert await listed(call) == []

    second = await save(call, kitchen, name="Second")
    await save(call, second, name="Third", status="draft")

    assert await listed(call) == [
        {
            "updatedAt": second["updatedAt"],
            "name": "Second",
            "status": "ready",
            "error": "",
        },
        {"updatedAt": OPENED, "name": "Kitchen", "status": "ready", "error": ""},
    ]


async def test_a_save_without_a_change_makes_no_version(
    call: Call, kitchen: dict[str, Any]
) -> None:
    opened = kitchen
    for _ in range(3):
        opened = await save(call, opened)

    assert await listed(call) == []


async def test_a_record_in_an_older_form_is_kept_once_by_a_save_without_a_change(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    # Valid, but without settings that Studio has added since.
    original = stored("kitchen", [text()])
    store_records(storage, deepcopy(original))
    await restart(hass)
    opened = (await call("bootstrap"))["result"]["dashboards"][0]

    for _ in range(3):
        opened = await save(call, opened)

    assert storage[KEY]["data"]["versions"] == [original]


async def test_a_change_after_a_save_without_one_keeps_the_content(
    call: Call, kitchen: dict[str, Any]
) -> None:
    again = await save(call, kitchen)
    await save(call, again, name="Changed")

    assert await listed_names(call) == ["Kitchen"]


async def test_the_last_ten_versions_are_kept(
    call: Call, kitchen: dict[str, Any]
) -> None:
    opened = kitchen
    for number in range(1, 13):
        opened = await save(call, opened, name=f"Save {number}")

    names = [f"Save {number}" for number in range(11, 1, -1)]
    assert await listed_names(call) == names


async def test_fewer_versions_of_a_very_large_dashboard_are_kept(
    call: Call, kitchen: dict[str, Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    size = len(json.dumps(kitchen, separators=(",", ":")))
    monkeypatch.setattr(versions, "MAX_BYTES", round(size * 2.5))
    opened = kitchen
    for number in range(5):
        opened = await save(call, opened, name=f"Save {number}")
    assert await listed_names(call) == ["Save 3", "Save 2"]

    monkeypatch.setattr(versions, "MAX_BYTES", 1)
    await save(call, opened, name="Last")
    assert await listed_names(call) == ["Save 4"]


async def test_what_somebody_overwrote_is_kept(
    call: Call, kitchen: dict[str, Any]
) -> None:
    theirs = await save(call, kitchen, name="Theirs")
    await save(call, kitchen, name="Mine", updatedAt=theirs["updatedAt"])

    assert await listed_names(call) == ["Theirs", "Kitchen"]


async def test_a_refused_save_keeps_nothing(
    call: Call, kitchen: dict[str, Any]
) -> None:
    for changes in ({"name": ""}, {"updatedAt": "yesterday", "name": "Mine"}):
        response = await call(
            "update_dashboard",
            dashboard_id="kitchen",
            dashboard={**kitchen, **changes},
        )
        assert not response["success"]

    assert await listed(call) == []


async def test_going_back_is_a_save_that_loses_nothing(
    call: Call, storage: dict[str, Any], kitchen: dict[str, Any]
) -> None:
    second = await save(call, kitchen, name="Second", items=[], status="draft")

    response = await go_back(call, second, OPENED)

    restored = response["result"]["dashboard"]
    assert restored == {**kitchen, "updatedAt": restored["updatedAt"]}
    assert restored["updatedAt"] > second["updatedAt"]
    assert stored_records(storage) == [restored]
    assert await listed_names(call) == ["Second", "Kitchen"]

    forward = await go_back(call, restored, second["updatedAt"])
    assert forward["result"]["dashboard"]["name"] == "Second"
    assert await listed_names(call) == ["Kitchen", "Second", "Kitchen"]


async def test_going_back_brings_back_how_the_picture_is_sent(
    call: Call, kitchen: dict[str, Any]
) -> None:
    settings = {"ditherMode": "atkinson", "refreshMode": "fast"}
    second = await save(call, kitchen, display={**kitchen["display"], **settings})
    third = await save(call, second, display=kitchen["display"])

    response = await go_back(call, third, second["updatedAt"])

    assert settings.keys().isdisjoint(third["display"])
    assert response["result"]["dashboard"]["display"] == {
        **kitchen["display"],
        **settings,
    }


async def test_going_back_does_not_replace_a_version_the_user_did_not_see(
    call: Call, kitchen: dict[str, Any]
) -> None:
    second = await save(call, kitchen, name="Second")
    await save(call, second, name="Theirs")

    refused = await go_back(call, second, OPENED)

    assert refused["error"]["code"] == "dashboard_changed"
    assert (await library(call))[0] == ["Theirs"]
    assert await listed_names(call) == ["Second", "Kitchen"]


async def test_unknown_dashboards_and_versions_have_stable_codes(
    call: Call, kitchen: dict[str, Any]
) -> None:
    refused = await go_back(call, kitchen, "never")
    assert refused["error"]["code"] == "version_not_found"
    refused = await call("preview_version", dashboard_id="kitchen", version="never")
    assert refused["error"]["code"] == "version_not_found"

    refused = await go_back(call, {**kitchen, "id": "cellar"}, OPENED)
    assert refused["error"]["code"] == "not_found"
    refused = await call("preview_version", dashboard_id="cellar", version=OPENED)
    assert refused["error"]["code"] == "not_found"
    refused = await call("list_versions", dashboard_id="cellar")
    assert refused["error"]["code"] == "not_found"


GONE_OPTION = "Hello.widget.options.greeting is not an option of hello"


async def test_the_stored_form_is_read(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    """A version of a later form, or one whose Inklet changed, only says so."""
    store_records(storage, stored("kitchen", [text()]))
    storage[KEY] = STORED_FORM
    await install_hello(hass, with_option=False)
    await restart(hass)

    entries = await listed(call)
    opened = (await call("bootstrap"))["result"]["dashboards"][0]
    refused = await go_back(call, opened, entries[1]["updatedAt"])
    oldest = await go_back(call, opened, entries[3]["updatedAt"])

    assert [(entry["name"], entry["error"]) for entry in entries] == [
        ("Newest", ""),
        ("Gone option", GONE_OPTION),
        ("Later form", "schemaVersion must be 1"),
        ("Oldest", ""),
    ]
    assert refused["error"]["code"] == "invalid_dashboard"
    assert refused["error"]["message"] == GONE_OPTION
    assert oldest["result"]["dashboard"]["mode"] == "advanced"
    written = storage[KEY]
    for key in ("version", "minor_version", "key"):
        assert written[key] == STORED_FORM[key]
    # What cannot be used today is not changed, and may be usable again one day.
    assert written["data"]["versions"][1:] == STORED_FORM["data"]["versions"]


async def test_a_broken_dashboard_can_go_back_and_its_record_is_kept(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    broken = {**hello_dashboard("kitchen"), "extra": "as it is stored"}
    store_records(storage, broken)
    storage[KEY] = STORED_FORM
    await install_hello(hass, with_option=False)
    await restart(hass)
    newest, gone, *_ = await listed(call)
    refused = await call(
        "preview_version", dashboard_id="kitchen", version=gone["updatedAt"]
    )
    assert refused["error"]["code"] == "invalid_dashboard"

    response = await go_back(call, broken, newest["updatedAt"])

    assert response["success"]
    assert await library(call) == (["Newest"], [])
    assert storage[KEY]["data"]["versions"][0] == broken


async def test_a_version_is_drawn_as_designed(
    hass: HomeAssistant, call: Call, kitchen: dict[str, Any]
) -> None:
    kitchen["display"]["rotation"] = 90
    second = await save(call, kitchen)
    await save(call, second, items=[])

    drawn = await call(
        "preview_version", dashboard_id="kitchen", version=second["updatedAt"]
    )

    token = drawn["result"]["imageUrl"].rsplit("/", 1)[1].removesuffix(".png")
    png = hass.data[DOMAIN].cache.get(token)
    width, height = (int.from_bytes(png[at : at + 4]) for at in (16, 20))
    display = kitchen["display"]
    assert (width, height) == (display["width"], display["height"])


async def test_deleting_a_dashboard_deletes_its_versions(
    call: Call, storage: dict[str, Any], kitchen: dict[str, Any]
) -> None:
    created = await call("create_dashboard", dashboard=dashboard_with([]))
    other = created["result"]["dashboard"]
    await save(call, other, name="Other")
    await save(call, kitchen, name="Second")
    assert KEY in storage

    assert (await call("delete_dashboard", dashboard_id="kitchen"))["success"]

    assert KEY not in storage
    assert await listed_names(call, other["id"]) == ["Tree"]


async def test_an_export_holds_no_versions(call: Call, kitchen: dict[str, Any]) -> None:
    second = await save(call, kitchen, name="Second")

    assert "Kitchen" not in json.dumps(export_file(second))


async def test_a_save_that_was_interrupted_shows_no_version_twice(
    hass: HomeAssistant, call: Call, storage: dict[str, Any], kitchen: dict[str, Any]
) -> None:
    """The replaced version is kept first, so it can be in both stores."""
    before = stored_records(storage)
    await save(call, kitchen, name="Second")
    store_records(storage, *before)
    await restart(hass)

    assert (await library(call))[0] == ["Kitchen"]
    assert await listed(call) == []
    await save(call, kitchen, name="Third")
    assert await listed_names(call) == ["Kitchen"]


async def test_nothing_is_read_before_somebody_asks(
    hass: HomeAssistant,
    storage: dict[str, Any],
    call: Call,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    read: list[str] = []
    load = Store.async_load

    async def watched(store: Store[Any]) -> Any:
        read.append(store.key)
        return await load(store)

    monkeypatch.setattr(Store, "async_load", watched)
    store_records(storage, stored("kitchen", [text()]), stored("hall", [text()]))
    storage[KEY] = STORED_FORM

    await restart(hass)
    await call("bootstrap")
    assert KEY not in read

    await listed(call)
    assert KEY in read
    assert storage_key("hall") not in read


def fail_for_store(
    monkeypatch: pytest.MonkeyPatch,
    method: str,
    error: Exception,
    *,
    prefix: str = f"{DOMAIN}.versions.",
) -> None:
    """Let one step of the store fail, for the selected files."""
    working = getattr(Store, method)

    async def failing(store: Store[Any], *arguments: Any) -> Any:
        if store.key.startswith(prefix):
            raise error
        return await working(store, *arguments)

    monkeypatch.setattr(Store, method, failing)


@pytest.mark.parametrize(
    "failure",
    [
        ("async_load", OSError("No space left on device")),
        # The store only logs this one, so nothing is raised for Studio.
        ("_async_write_data", WriteError("No space left on device")),
    ],
)
async def test_a_save_works_while_the_versions_cannot_be_stored(
    call: Call,
    kitchen: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    failure: tuple[str, Exception],
) -> None:
    with monkeypatch.context() as patched:
        fail_for_store(patched, *failure)
        await save(call, kitchen, name="Second")

    assert (await library(call))[0] == ["Second"]
    assert "No space left on device" in caplog.text
    assert "The replaced version of dashboard kitchen is not kept" in caplog.text


async def test_the_problem_report_does_not_know_the_versions(
    hass: HomeAssistant, call: Call, kitchen: dict[str, Any]
) -> None:
    from custom_components.opendisplay_studio.diagnostics import (  # noqa: PLC0415
        async_get_config_entry_diagnostics,
    )

    secret = {**text(), "name": "Secret of an earlier version"}
    second = await save(call, kitchen, items=[secret], name="Secret name")
    await save(call, second, items=[], name="Kitchen")
    assert await listed_names(call) == ["Secret name", "Kitchen"]

    report = await async_get_config_entry_diagnostics(hass, None)  # type: ignore[arg-type]

    assert "Secret" not in json.dumps(report)


async def update(
    call: Call, opened: dict[str, Any], *, overwrite: bool = False, **changes: Any
) -> dict[str, Any]:
    """Save a dashboard with some changes and return the whole answer."""
    return await call(
        "update_dashboard",
        dashboard_id=opened["id"],
        dashboard={**opened, **changes},
        overwrite=overwrite,
    )


def write(file: Path, content: object) -> None:
    file.write_text(json.dumps(content), "utf-8")


def damage(file: Path) -> None:
    """Leave the first half of the file, as a full disk may do."""
    content = file.read_bytes()
    file.write_bytes(content[: len(content) // 2])


def read(file: Path) -> Any:
    """Return what a file holds, or None without one."""
    return json.loads(file.read_text("utf-8")) if file.exists() else None


class TestFiles:
    """What happens to the files themselves."""

    @pytest.fixture
    async def opened(
        self,
        hass: HomeAssistant,
        call: Call,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> AsyncIterator[dict[str, Any]]:
        hass.config.config_dir = str(tmp_path)
        with monkeypatch.context() as patched:
            for name, method in DISK_METHODS.items():
                patched.setattr(Store, name, method)
            created = await call("create_dashboard", dashboard=dashboard_with([text()]))
            yield created["result"]["dashboard"]

    @pytest.fixture
    def file(self, tmp_path: Path, opened: dict[str, Any]) -> Path:
        return tmp_path / ".storage" / storage_key(opened["id"])

    async def test_a_version_file_comes_and_goes(
        self, call: Call, opened: dict[str, Any], file: Path
    ) -> None:
        assert read(file) is None
        await save(call, opened, name="Second")
        assert read(file) is not None

        await call("delete_dashboard", dashboard_id=opened["id"])
        assert read(file) is None

    async def test_a_damaged_file_does_not_stop_a_save(
        self, call: Call, opened: dict[str, Any], file: Path
    ) -> None:
        second = await save(call, opened, name="Second")
        damage(file)

        await save(call, second, name="Third")

        assert await listed_names(call, opened["id"]) == ["Second"]
        assert "Third" in (await library(call))[0]

    async def test_a_file_of_a_later_studio_is_left_alone(
        self, call: Call, opened: dict[str, Any], file: Path
    ) -> None:
        second = await save(call, opened, name="Second")
        later = {**read(file), "version": 2}
        write(file, later)

        await save(call, second, name="Third")

        assert "Third" in (await library(call))[0]
        assert read(file) == later
        response = await call("list_versions", dashboard_id=opened["id"])
        assert response["error"]["code"] == "versions_unreadable"

    async def test_keeping_says_whether_the_version_is_on_the_disk(
        self,
        hass: HomeAssistant,
        opened: dict[str, Any],
        file: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        store = VersionStore(hass)
        second = {**opened, "name": "Second"}
        assert await store.async_keep(opened["id"], opened)
        # Kept before, by a save that was interrupted.
        assert await store.async_keep(opened["id"], opened)

        with monkeypatch.context() as patched:
            fail_for_store(patched, "_async_write_data", WriteError("full"))
            assert not await store.async_keep(opened["id"], second)
        assert read(file)["data"]["versions"] == [opened]

        assert await store.async_keep(opened["id"], second)
        assert read(file)["data"]["versions"] == [second, opened]
        write(file, {**read(file), "version": 2})
        assert not await store.async_keep(opened["id"], {**opened, "name": "Third"})

    @pytest.mark.parametrize(
        "way", ["save", "both full", "overwrite", "restore", "create", "delete"]
    )
    async def test_an_unwritten_dashboard_is_not_reported_as_saved(
        self,
        call: Call,
        opened: dict[str, Any],
        file: Path,
        monkeypatch: pytest.MonkeyPatch,
        way: str,
    ) -> None:
        current = await save(call, opened, name="Second")
        before = read(file.with_name(STORAGE_KEY))

        async def change() -> dict[str, Any]:
            if way == "restore":
                return await go_back(call, current, opened["updatedAt"])
            if way == "create":
                return await call("create_dashboard", dashboard=opened)
            if way == "delete":
                return await call("delete_dashboard", dashboard_id=current["id"])
            return await update(
                call, current, overwrite=way == "overwrite", name="Third"
            )

        with monkeypatch.context() as patched:
            prefix = DOMAIN if way == "both full" else STORAGE_KEY
            fail_for_store(
                patched, "_async_write_data", WriteError("full"), prefix=prefix
            )
            response = await change()

        assert response["error"]["code"] == "save_unconfirmed"
        assert read(file.with_name(STORAGE_KEY)) == before
        assert (await library(call))[0] == ["Second"]
        assert await listed_names(call, current["id"]) == ["Tree"]
        assert (await change())["success"]

    @pytest.fixture(params=["count", "bytes"])
    async def full_history(
        self,
        request: pytest.FixtureRequest,
        call: Call,
        opened: dict[str, Any],
        file: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> tuple[dict[str, Any], Path, int]:
        """Fill the history, then leave a dashboard that will displace one or all."""
        limit = request.param
        count = versions.MAX_VERSIONS
        latest = opened
        if limit == "bytes":
            count = 3
            monkeypatch.setattr(versions, "MAX_BYTES", 3000)
        for index in range(count - 1):
            latest = await save(call, latest, name=f"Earlier {index}")
        items = [text(value="x" * 3500)] if limit == "bytes" else [text()]
        latest = await save(call, latest, name="Current", items=items)
        return latest, file, count

    @pytest.mark.parametrize("prune_fails", [False, True])
    async def test_retry_oldest_after_restart_with_full_history(
        self,
        hass: HomeAssistant,
        call: Call,
        full_history: tuple[dict[str, Any], Path, int],
        monkeypatch: pytest.MonkeyPatch,
        *,
        prune_fails: bool,
    ) -> None:
        latest, file, count = full_history
        dashboard_id = latest["id"]
        before = await listed(call, dashboard_id)
        assert len(before) == count
        oldest = before[-1]["updatedAt"]

        with monkeypatch.context() as patched:
            fail_for_store(
                patched, "_async_write_data", WriteError("full"), prefix=STORAGE_KEY
            )
            for _ in range(2):
                failed = await go_back(call, latest, oldest)
                assert failed["error"]["code"] == "save_unconfirmed"
                assert await listed(call, dashboard_id) == before
                assert len(read(file)["data"]["versions"]) <= count + 1

        await restart(hass)
        assert await listed(call, dashboard_id) == before
        with monkeypatch.context() as patched:
            if prune_fails:
                fail_for_store(patched, "async_save", OSError("read only"))
            restored = await go_back(call, latest, oldest)
        assert restored["result"]["dashboard"]["name"] == "Tree"
        expected = ["Current"]
        if count == versions.MAX_VERSIONS:
            expected.extend(entry["name"] for entry in before[:-1])
        await restart(hass)
        assert await listed_names(call, dashboard_id) == expected
        if not prune_fails:
            assert len(read(file)["data"]["versions"]) == len(expected)

    @pytest.mark.parametrize("cleanup", ["works", "write fails", "read fails"])
    async def test_unchanged_save_after_interrupted_restore_keeps_full_history(
        self,
        hass: HomeAssistant,
        call: Call,
        full_history: tuple[dict[str, Any], Path, int],
        monkeypatch: pytest.MonkeyPatch,
        cleanup: str,
    ) -> None:
        latest, _, _ = full_history
        dashboard_id = latest["id"]
        before = await listed(call, dashboard_id)
        oldest = before[-1]["updatedAt"]
        with monkeypatch.context() as patched:
            fail_for_store(
                patched, "_async_write_data", WriteError("full"), prefix=STORAGE_KEY
            )
            failed = await go_back(call, latest, oldest)
            assert failed["error"]["code"] == "save_unconfirmed"

        await restart(hass)
        with monkeypatch.context() as patched:
            if cleanup == "write fails":
                fail_for_store(patched, "_async_write_data", WriteError("full"))
            if cleanup == "read fails":
                fail_for_store(patched, "async_load", OSError("unavailable"))
            same = await save(call, latest)
        if cleanup == "works":
            assert same["updatedAt"] > latest["updatedAt"]
        else:
            assert same == latest
        await restart(hass)
        assert await listed(call, dashboard_id) == before
        restored = await go_back(call, same, oldest)
        assert restored["result"]["dashboard"]["name"] == "Tree"
        assert (await listed(call, dashboard_id))[0]["updatedAt"] == same["updatedAt"]

    async def test_unchanged_save_keeps_a_real_version_with_identical_content(
        self, call: Call, opened: dict[str, Any], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        changed = await save(call, opened, name="Second")
        with monkeypatch.context() as patched:
            fail_for_store(patched, "_async_write_data", WriteError("full"))
            back = await save(call, changed, name=opened["name"])
        same = await save(call, back)
        assert same["updatedAt"] > back["updatedAt"]
        assert [entry["updatedAt"] for entry in await listed(call, opened["id"])] == [
            opened["updatedAt"]
        ]

    async def test_a_failed_readback_does_not_publish_the_edit(
        self, call: Call, opened: dict[str, Any], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        with monkeypatch.context() as patched:
            fail_for_store(
                patched, "async_load", OSError("unreadable"), prefix=STORAGE_KEY
            )
            response = await update(call, opened, name="Second")

        assert response["error"]["code"] == "save_unconfirmed"
        assert (await library(call))[0] == ["Tree"]
        assert (await update(call, opened, name="Second"))["success"]

    async def test_an_ordinary_save_says_that_it_lost_the_version(
        self,
        call: Call,
        opened: dict[str, Any],
        file: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        with monkeypatch.context() as patched:
            fail_for_store(patched, "_async_write_data", WriteError("full"))
            lost = await update(call, opened, name="Second")
            same = await update(call, lost["result"]["dashboard"])

        assert lost["result"]["versionLost"] is True
        assert same["result"]["versionLost"] is False
        assert read(file) is None
        dashboards = read(file.with_name(STORAGE_KEY))["data"]["dashboards"]
        assert [record["name"] for record in dashboards] == ["Second"]

        kept = await update(call, same["result"]["dashboard"], name="Third")
        assert kept["result"]["versionLost"] is False
        assert await listed_names(call, opened["id"]) == ["Second"]

    @pytest.mark.parametrize("way", ["overwrite", "going back"])
    async def test_what_would_lose_the_version_stops_and_changes_nothing(
        self,
        call: Call,
        opened: dict[str, Any],
        file: Path,
        monkeypatch: pytest.MonkeyPatch,
        way: str,
    ) -> None:
        theirs = await save(call, opened, name="Theirs")

        async def replace() -> dict[str, Any]:
            if way == "going back":
                return await go_back(call, theirs, opened["updatedAt"])
            return await update(call, theirs, overwrite=True, name="Mine")

        dashboards = file.with_name(STORAGE_KEY)
        before = (read(dashboards), read(file))

        with monkeypatch.context() as patched:
            fail_for_store(patched, "_async_write_data", WriteError("full"))
            refused = await replace()

        assert refused["error"]["code"] == "version_not_kept"
        assert (read(dashboards), read(file)) == before
        assert "Theirs" in (await library(call))[0]
        assert await listed_names(call, opened["id"]) == ["Tree"]

        assert (await replace())["success"]
        assert await listed_names(call, opened["id"]) == ["Theirs", "Tree"]

    async def test_an_overwrite_without_a_change_has_no_version_to_lose(
        self, call: Call, opened: dict[str, Any], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        with monkeypatch.context() as patched:
            fail_for_store(patched, "_async_write_data", WriteError("full"))
            assert (await update(call, opened, overwrite=True))["success"]

    async def test_a_save_at_shutdown_is_not_confirmed_from_pending_data(
        self, hass: HomeAssistant, call: Call, opened: dict[str, Any], file: Path
    ) -> None:
        hass.set_state(CoreState.stopping)
        response = await update(call, opened, name="Second")
        hass.bus.async_fire_internal(EVENT_HOMEASSISTANT_FINAL_WRITE)
        await hass.async_block_till_done()

        assert response["error"]["code"] == "save_unconfirmed"
        assert read(file.with_name(STORAGE_KEY))["data"]["dashboards"] == [opened]

    async def test_a_version_that_is_written_at_shutdown_counts_as_kept(
        self, hass: HomeAssistant, opened: dict[str, Any], file: Path
    ) -> None:
        hass.set_state(CoreState.stopping)

        assert await VersionStore(hass).async_keep(opened["id"], opened)

        assert read(file) is None
        hass.bus.async_fire_internal(EVENT_HOMEASSISTANT_FINAL_WRITE)
        await hass.async_block_till_done()
        assert read(file)["data"]["versions"] == [opened]

    @pytest.mark.parametrize("data", [[], {}, {"versions": 5}, {"versions": [1, None]}])
    async def test_data_of_another_shape_holds_no_versions(
        self, call: Call, opened: dict[str, Any], file: Path, data: object
    ) -> None:
        write(file, {"version": 1, "key": file.name, "data": data})

        assert await listed(call, opened["id"]) == []
        await save(call, opened, name="Second")
        assert await listed_names(call, opened["id"]) == ["Tree"]


@pytest.mark.parametrize("strange", ["../../secrets", "a/b", "", "é", "x" * 300, "a.b"])
def test_an_id_never_leads_out_of_the_storage_folder(strange: str) -> None:
    name = storage_key(strange).removeprefix(f"{DOMAIN}.versions.")

    assert name.isalnum()
    assert len(name) == 64


def test_the_file_is_named_after_the_id_of_the_dashboard() -> None:
    assert storage_key("0b0e-a1") == f"{DOMAIN}.versions.0b0e-a1"


async def test_a_version_keeps_the_source_prompt_instead_of_example_data(
    hass: HomeAssistant, call: Call, kitchen: dict[str, Any]
) -> None:
    saved = await save(call, kitchen, items=[widget_item("agenda")])
    await save(call, saved, items=[])
    expected = await async_render_dashboard(hass, saved, for_device=False)
    drawn = await call(
        "preview_version", dashboard_id="kitchen", version=saved["updatedAt"]
    )
    token = drawn["result"]["imageUrl"].rsplit("/", 1)[1].removesuffix(".png")
    assert hass.data[DOMAIN].cache.get(token) == expected.picture.png
