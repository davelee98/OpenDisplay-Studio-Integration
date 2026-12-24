"""Two people save one dashboard: no save replaces a version its author never saw."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import (
    DashboardConflictError,
    DashboardStore,
)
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
    from collections.abc import Callable, Coroutine

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

OPENED = "2026-01-02T00:00:00+00:00"


async def save(call: Call, dashboard: dict[str, Any], **changes: Any) -> dict[str, Any]:
    """Save what somebody has open, with some changes to it."""
    return await call(
        "update_dashboard",
        dashboard_id=dashboard["id"],
        dashboard={**dashboard, **changes},
    )


@pytest.fixture
async def kitchen(
    hass: HomeAssistant, storage: dict[str, Any], call: Call
) -> dict[str, Any]:
    """A stored dashboard as two people have it open."""
    store_records(storage, stored("kitchen", [text()]))
    await restart(hass)
    opened: dict[str, Any] = (await call("bootstrap"))["result"]["dashboards"][0]
    return opened


async def test_a_save_of_an_older_version_saves_nothing(
    call: Call, storage: dict[str, Any], kitchen: dict[str, Any]
) -> None:
    first = await save(call, kitchen, name="Theirs")
    second = await save(call, kitchen, name="Mine")

    assert first["success"]
    assert second["error"]["code"] == "dashboard_changed"
    assert [record["name"] for record in stored_records(storage)] == ["Theirs"]
    assert (await library(call))[0] == ["Theirs"]


async def test_the_answer_to_a_save_can_be_saved_again(
    call: Call, kitchen: dict[str, Any]
) -> None:
    opened = kitchen
    for name in ("One", "Two", "Three"):
        response = await save(call, opened, name=name)
        opened = response["result"]["dashboard"]

    assert (await library(call))[0] == ["Three"]


@pytest.mark.usefixtures("studio")
async def test_only_one_of_two_saves_at_the_same_moment_wins(
    hass: HomeAssistant, kitchen: dict[str, Any]
) -> None:
    dashboards: DashboardStore = hass.data[DOMAIN].dashboards

    results = await asyncio.gather(
        dashboards.async_update("kitchen", {**kitchen, "name": "First"}),
        dashboards.async_update("kitchen", {**kitchen, "name": "Second"}),
        return_exceptions=True,
    )

    assert [type(result) for result in results] == [dict, DashboardConflictError]
    saved = dashboards.get("kitchen")
    assert saved is not None
    assert saved["name"] == "First"


@pytest.mark.parametrize("clock", [timedelta(0), timedelta(days=-1)])
async def test_every_save_changes_the_version_whatever_the_clock_says(
    call: Call,
    kitchen: dict[str, Any],
    freezer: FrozenDateTimeFactory,
    clock: timedelta,
) -> None:
    now = datetime(2026, 5, 1, tzinfo=UTC)
    versions = [kitchen["updatedAt"]]
    opened = kitchen
    for _ in range(3):
        freezer.move_to(now)
        opened = (await save(call, opened))["result"]["dashboard"]
        versions.append(opened["updatedAt"])
        now += clock

    assert versions == sorted(set(versions), key=datetime.fromisoformat)
    refused = await save(call, opened, name="Mine", updatedAt=versions[1])
    assert refused["error"]["code"] == "dashboard_changed"


@pytest.mark.parametrize("version", [None, 5, "", "2026-01-02T00:00:00Z"])
async def test_a_save_that_does_not_name_the_stored_version_is_refused(
    call: Call, storage: dict[str, Any], kitchen: dict[str, Any], version: object
) -> None:
    before = stored_records(storage)

    refused = await save(call, kitchen, name="Mine", updatedAt=version)

    assert refused["error"]["code"] == "dashboard_changed"
    assert stored_records(storage) == before


async def test_a_save_without_a_version_is_refused(
    call: Call, kitchen: dict[str, Any]
) -> None:
    del kitchen["updatedAt"]

    refused = await save(call, kitchen, name="Mine")

    assert refused["error"]["code"] == "dashboard_changed"


@pytest.mark.parametrize(
    "version",
    [None, "yesterday", "2026-01-02T00:00:00", "9999-12-31T23:59:59.999999+00:00"],
)
async def test_a_record_with_an_unusual_version_can_be_saved(
    hass: HomeAssistant, call: Call, storage: dict[str, Any], version: str | None
) -> None:
    record = stored("kitchen", [text()])
    del record["updatedAt"]
    if version is not None:
        record["updatedAt"] = version
    store_records(storage, record)
    await restart(hass)

    saved = await save(call, record, name="Mine")

    updated_at = saved["result"]["dashboard"]["updatedAt"]
    assert updated_at != version
    assert datetime.fromisoformat(updated_at).tzinfo is not None
    refused = await save(call, record, name="Again")
    assert refused["error"]["code"] == "dashboard_changed"


async def test_a_save_of_what_is_stored_is_no_conflict(
    call: Call, storage: dict[str, Any], kitchen: dict[str, Any]
) -> None:
    """The answer to the first save was lost, so the editor sends it once more."""
    saved = (await save(call, kitchen, name="Mine"))["result"]["dashboard"]
    before = stored_records(storage)

    # The backend fills in and cleans up, so the two are not equal as they are sent.
    del kitchen["display"]["padding"]
    again = await save(call, kitchen, name=" Mine ")

    assert again["result"]["dashboard"] == saved
    assert stored_records(storage) == before


async def test_a_deleted_dashboard_is_not_found(
    call: Call, kitchen: dict[str, Any]
) -> None:
    await call("delete_dashboard", dashboard_id="kitchen")

    assert (await save(call, kitchen))["error"]["code"] == "not_found"
    assert await library(call) == ([], [])


async def test_a_conflict_is_told_before_what_is_wrong_with_the_edit(
    call: Call, kitchen: dict[str, Any]
) -> None:
    await save(call, kitchen, name="Theirs")

    refused = await save(call, kitchen, name="")

    assert refused["error"]["code"] == "dashboard_changed"


async def test_a_broken_dashboard_is_only_replaced_by_who_saw_that_version(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    broken = hello_dashboard()
    store_records(storage, broken)
    await install_hello(hass, with_option=False)
    await restart(hass)
    repaired = {**broken, "items": [widget_item("hello")]}

    refused = await save(call, repaired, updatedAt="2026-01-01T00:00:00+00:00")
    assert refused["error"]["code"] == "dashboard_changed"
    assert stored_records(storage) == [broken]

    assert (await save(call, repaired))["success"]


async def test_get_dashboard_returns_the_stored_version(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    store_records(storage, hello_dashboard(), stored("kitchen", [text()]))
    await install_hello(hass, with_option=False)
    await restart(hass)

    names, broken = await library(call)
    usable = await call("get_dashboard", dashboard_id="kitchen")
    unusable = await call("get_dashboard", dashboard_id="hall")
    unknown = await call("get_dashboard", dashboard_id="cellar")

    assert usable["result"]["dashboard"]["name"] == names[0]
    assert usable["result"]["dashboard"]["updatedAt"] == OPENED
    assert unusable["result"] == {"brokenDashboard": broken[0]}
    assert unknown["error"]["code"] == "not_found"


async def test_a_new_dashboard_does_not_need_a_version(
    hass: HomeAssistant, studio: Any
) -> None:
    dashboards = DashboardStore(hass, DEFAULT_REGISTRY)

    created = await dashboards.async_create({**dashboard_with([]), "updatedAt": OPENED})

    assert created["updatedAt"] != OPENED
