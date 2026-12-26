"""The command that reports on an uploaded package and changes nothing."""

from __future__ import annotations

import asyncio
import os
import shutil
import threading
import time
from base64 import b64encode
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio import installed_packages
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.installed_packages import read_installed
from custom_components.opendisplay_studio.widget_reload import (
    async_reload_widgets,
    installed_widgets_path,
)

from .test_items import container, dashboard, text
from .uploaded_packages import (
    MANIFEST,
    WIDGET_ID,
    package_files,
    write_package,
    zipped,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Review = Callable[[bytes], Coroutine[Any, Any, dict[str, Any]]]

pytestmark = pytest.mark.usefixtures("storage")


def as_text(data: bytes) -> str:
    return b64encode(data).decode("ascii")


def content_of(folder: Path) -> dict[str, bytes | None]:
    return {
        str(path): path.read_bytes() if path.is_file() else None
        for path in folder.rglob("*")
    }


@pytest.fixture
def review(call: Any) -> Review:
    async def send(data: bytes) -> dict[str, Any]:
        response: dict[str, Any] = await call(
            "review_widget_package", data=as_text(data)
        )
        return response

    return send


@pytest.fixture
def installed(hass: HomeAssistant, storage: Any) -> Path:
    """The folder where the package is, or would be."""
    return installed_widgets_path(hass) / "washing_machine"


def link(place: Path, target: Path) -> None:
    place.parent.mkdir(parents=True, exist_ok=True)
    place.symlink_to(target, target_is_directory=True)


def widget(item_id: str = "w", widget_type: str = WIDGET_ID) -> dict[str, Any]:
    return {
        "id": item_id,
        "kind": "widget",
        "frame": {"x": 0, "y": 0, "width": 200, "height": 100},
        "widget": {
            "type": widget_type,
            "version": "1.0.0",
            "sources": {},
            "options": {},
        },
    }


async def test_a_new_package_is_reported(review: Review) -> None:
    result = (await review(zipped(package_files())))["result"]

    assert result.pop("preview").startswith("data:image/png;base64,")
    assert len(result.pop("digest")) == 64
    assert result == {
        "id": "washing-machine",
        "name": "Washing machine",
        "version": "1.2.0",
        "author": "Jane Doe",
        "description": "Shows what the machine does",
        "replaces": None,
    }


async def test_a_package_without_an_author_or_a_readable_name(review: Review) -> None:
    manifest = MANIFEST.replace("author: Jane Doe\n", "").replace(
        "name: Washing machine", 'name: "\\u202E\\u3164"'
    )

    result = (await review(zipped(package_files(manifest=manifest))))["result"]

    assert result["author"] == ""
    assert result["name"] == "washing-machine"


async def test_long_and_misleading_texts_are_shortened(review: Review) -> None:
    manifest = (
        MANIFEST.replace("Washing machine", '"\\u202E' + "n" * 200 + '"')
        .replace("Jane Doe", '"\\uD83D' + "a" * 200 + '"')
        .replace("Shows what the machine does", "d" * 400)
    )

    result = (await review(zipped(package_files(manifest=manifest))))["result"]

    assert result["name"] == "n" * 99 + "…"
    assert result["author"] == "a" * 99 + "…"
    assert result["description"] == "d" * 299 + "…"


@pytest.mark.parametrize(
    ("version", "change"),
    [
        ("1.1.0", "newer"),
        ("1.2.0-beta", "newer"),
        ("1.3.0", "older"),
        ("1.2.0", "same"),
    ],
)
async def test_an_installed_package_is_compared(
    review: Review, installed: Path, version: str, change: str
) -> None:
    manifest = MANIFEST.replace("1.2.0", version).replace("Jane Doe", "John")
    write_package(installed, package_files(manifest=manifest))

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert len(replaces.pop("fingerprint")) == 64
    assert replaces == {
        "version": version,
        "author": "John",
        "change": change,
        "isCheckout": False,
        "usedBy": [],
    }


async def test_the_same_files_are_identical(review: Review, installed: Path) -> None:
    write_package(installed, package_files())
    # Both are left out of an upload too.
    write_package(installed, {"__pycache__/a.pyc": "x", ".git/config": "x"})

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert replaces["change"] == "identical"


@pytest.mark.parametrize("repository", [".git/config", ".git"])
async def test_a_checkout_is_told_unless_it_is_only_linked(
    review: Review, installed: Path, tmp_path: Path, repository: str
) -> None:
    checkout = tmp_path / "checkout"
    for place in (installed, checkout):
        write_package(place, {**package_files(), repository: "x"})
    itself = (await review(zipped(package_files())))["result"]["replaces"]
    shutil.rmtree(installed)
    link(installed, checkout)
    linked = (await review(zipped(package_files())))["result"]["replaces"]

    assert (itself["isCheckout"], linked["isCheckout"]) == (True, False)


async def test_the_fingerprint_follows_the_installed_files(
    review: Review, installed: Path
) -> None:
    upload = zipped(package_files())
    write_package(installed, {**package_files(), "notes.txt": "one"})
    before = (await review(upload))["result"]["replaces"]
    write_package(installed, {"notes.txt": "two"})
    after = (await review(upload))["result"]["replaces"]

    assert before["change"] == after["change"] == "same"
    assert before["fingerprint"] != after["fingerprint"]


@pytest.mark.parametrize(
    ("manifest", "version"),
    [
        (MANIFEST.replace("1.2.0", "1.0.0") + "unknown: 1\n", "1.0.0"),
        ("version: 1.0.0\nminStudioVersion: 99.0.0\n", "1.0.0"),
        ("version: one\n", None),
        ("a: [", None),
        ("a: &a 1\nb: *a\nversion: 1.0.0\n", None),
        ("- a list", None),
        (b"\xff\xff", None),
        ("#" * 70_000, None),
    ],
)
async def test_a_package_that_did_not_load_can_be_updated(
    review: Review, installed: Path, manifest: str | bytes, version: str | None
) -> None:
    write_package(installed, {"widget.yml": manifest, "renderer.py": "("})

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert replaces["version"] == version
    assert replaces["change"] == ("unknown" if version is None else "newer")


async def test_a_folder_without_a_manifest_would_be_replaced_too(
    review: Review, installed: Path
) -> None:
    write_package(installed, {"notes.txt": "mine"})

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert (replaces["version"], replaces["author"]) == (None, "")


async def test_a_linked_checkout_is_read_through_its_link(
    review: Review, installed: Path, tmp_path: Path
) -> None:
    checkout = tmp_path / "checkout"
    write_package(checkout, package_files())
    link(installed, checkout)

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert replaces["change"] == "identical"


async def test_a_link_without_a_target_is_still_there(
    review: Review, installed: Path, tmp_path: Path
) -> None:
    link(installed, tmp_path / "gone")

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert replaces["change"] == "unknown"


async def test_links_and_unreadable_files_in_the_installed_package_do_no_harm(
    review: Review, installed: Path
) -> None:
    write_package(installed, package_files())
    link(installed / "around", installed)
    link(installed / "gone", installed / "nothing")

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert replaces["change"] == "same"


def fingerprint(place: Path) -> str:
    found = read_installed(place)
    assert found is not None
    return found.fingerprint


def test_an_unreadable_file_is_not_the_name_of_another(tmp_path: Path) -> None:
    """Records without a fixed length would make these two folders the same."""
    one, two = tmp_path / "one", tmp_path / "two"
    write_package(one, {"a": "b"})
    link(two / "a", tmp_path / "gone")
    link(two / "b", tmp_path / "gone")

    assert fingerprint(one) != fingerprint(two)


def test_whatever_is_in_the_place_has_a_fingerprint_of_its_own(tmp_path: Path) -> None:
    (tmp_path / "empty").mkdir()
    (tmp_path / "file").write_text("one")
    (tmp_path / "other file").write_text("two")
    link(tmp_path / "link", tmp_path / "gone")
    link(tmp_path / "other link", tmp_path / "gone too")
    write_package(tmp_path / "package", {"a": ""})
    places = ["empty", "file", "other file", "link", "other link", "package"]

    assert len({fingerprint(tmp_path / place) for place in places}) == len(places)


def test_a_folder_that_cannot_be_read_is_not_absent(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    write_package(tmp_path, {"widget.yml": MANIFEST})
    without = fingerprint(tmp_path)
    write_package(tmp_path, {"code/draw.py": ""})
    readable = fingerprint(tmp_path)
    scan = os.scandir

    def refuse_code(path: Any) -> Any:
        if Path(path).name == "code":
            raise PermissionError(13, "Permission denied", str(path))
        return scan(path)

    # An administrator could read it whatever its rights are.
    monkeypatch.setattr(os, "scandir", refuse_code)

    assert len({without, readable, fingerprint(tmp_path)}) == 3


def test_a_link_counts_with_its_target_and_is_not_followed(tmp_path: Path) -> None:
    package = tmp_path / "package"
    write_package(package, package_files())
    write_package(tmp_path / "one", {"a": "1"})
    write_package(tmp_path / "two", {"a": "1"})
    link(package / "assets", tmp_path / "one")
    before = fingerprint(package)
    write_package(tmp_path / "one", {"a": "changed"})
    unfollowed = fingerprint(package)
    (package / "assets").unlink()
    link(package / "assets", tmp_path / "two")

    assert unfollowed == before
    assert fingerprint(package) != before


async def test_the_dashboards_that_use_the_package_are_named(
    review: Review, installed: Path, studio: OpenDisplayStudioData, hass: HomeAssistant
) -> None:
    write_package(
        installed,
        {
            **package_files(),
            "provider.py": "",
            "widget.yml": MANIFEST.replace("provider: provider.py\n", ""),
        },
    )
    await async_reload_widgets(hass)
    assert WIDGET_ID in studio.widgets.widget_types
    for name, items in {
        "Kitchen": [widget()],
        "Hall": [container("c", [widget()])],
        "Attic": [text()],
    }.items():
        await studio.dashboards.async_create({**dashboard(items), "name": name})

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert [entry["name"] for entry in replaces["usedBy"]] == ["Hall", "Kitchen"]
    assert all(entry["id"] for entry in replaces["usedBy"])


async def test_a_broken_dashboard_counts_when_it_has_the_inklet(
    review: Review, installed: Path, studio: OpenDisplayStudioData, storage: Any
) -> None:
    write_package(installed, package_files())
    storage["opendisplay_studio.dashboards"] = {
        "version": 1,
        "data": {
            "dashboards": [
                {"id": "a", "name": "Uses it", "items": [{**widget(), "frame": "?"}]},
                {"id": "b", "name": WIDGET_ID, "items": "?"},
            ]
        },
    }
    await studio.dashboards.async_load()
    assert len(studio.dashboards.broken()) == 2

    replaces = (await review(zipped(package_files())))["result"]["replaces"]

    assert replaces["usedBy"] == [{"id": "a", "name": "Uses it"}]


async def test_the_id_of_a_built_in_is_reserved(review: Review) -> None:
    manifest = MANIFEST.replace("id: washing-machine", "id: school-timetable")

    response = await review(zipped(package_files(manifest=manifest)))

    assert response["error"]["code"] == "reserved_id"


async def test_the_folder_of_shared_words_reserves_no_id(review: Review) -> None:
    manifest = MANIFEST.replace("id: washing-machine", "id: translations")

    assert (await review(zipped(package_files(manifest=manifest))))["success"]


async def test_a_refused_package_says_why(review: Review) -> None:
    response = await review(b"no ZIP file")

    assert response["error"]["code"] == "invalid_package"
    assert response["error"]["message"]


@pytest.mark.parametrize("data", ["%%%", "ü", "abc"])
async def test_text_that_is_not_base64_is_refused(call: Any, data: str) -> None:
    response = await call("review_widget_package", data=data)

    assert response["error"]["code"] == "invalid_package"


async def test_only_an_administrator_can_review(
    studio: OpenDisplayStudioData, hass_ws_client: Any, hass_read_only_access_token: str
) -> None:
    client = await hass_ws_client(access_token=hass_read_only_access_token)
    await client.send_json_auto_id(
        {"type": f"{DOMAIN}/review_widget_package", "data": ""}
    )

    assert (await client.receive_json())["error"]["code"] == "unauthorized"


@pytest.mark.parametrize("present", [False, True])
@pytest.mark.parametrize(
    "change",
    [
        "",
        "minStudioVersion: 99.0.0\n",
        "unknown: 1\n",
        "renderer: ../renderer.py\n",
    ],
)
async def test_a_review_runs_nothing_and_changes_nothing(
    review: Review,
    installed: Path,
    studio: OpenDisplayStudioData,
    change: str,
    present: bool,  # noqa: FBT001
) -> None:
    configuration = installed.parents[2]
    trace = configuration / "trace"
    if present:
        write_package(installed, package_files(trace, MANIFEST + "# mine\n"))
    before, registry = content_of(configuration), studio.widgets

    response = await review(zipped(package_files(trace, MANIFEST + change)))

    assert response["success"] is not bool(change)
    assert not trace.exists()
    assert content_of(configuration) == before
    assert studio.widgets is registry


async def test_reviews_run_one_after_the_other_and_beside_the_event_loop(
    hass_ws_client: Any, studio: OpenDisplayStudioData, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Each one may take some 70 MB, however many are asked for at once."""
    running, most, threads = 0, 0, set()
    read = installed_packages.read_upload

    def slow_read(data: bytes) -> Any:
        nonlocal running, most
        running += 1
        most = max(most, running)
        threads.add(threading.get_ident())
        time.sleep(0.02)
        running -= 1
        return read(data)

    monkeypatch.setattr(installed_packages, "read_upload", slow_read)
    clients = [await hass_ws_client() for _ in range(4)]

    async def ask(client: Any) -> dict[str, Any]:
        await client.send_json_auto_id(
            {
                "type": f"{DOMAIN}/review_widget_package",
                "data": as_text(zipped(package_files())),
            }
        )
        answer: dict[str, Any] = await client.receive_json()
        return answer

    answers = await asyncio.gather(*map(ask, clients))

    assert all(answer["success"] for answer in answers)
    assert most == 1
    assert threading.get_ident() not in threads
