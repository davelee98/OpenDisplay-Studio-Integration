"""The command that converts the widgets of an open editor after a reload."""

from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.items import MAX_ITEMS
from custom_components.opendisplay_studio.widget_reload import async_reload_widgets

from .test_items import container
from .test_items import dashboard as dashboard_with
from .test_widget_migrations import failing, install, notice, widget_of

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

CONVERTED = {
    "type": "notice",
    "version": "2.0.0",
    "sources": {"subject": [{"id": "sensor.door"}]},
    "options": {"headline": "Door open"},
}


def old_widget(**options: Any) -> dict[str, Any]:
    """Return what version 1.0.0 stored in an item."""
    widget: dict[str, Any] = notice("1.0.0", **options)["widget"]
    return widget


async def reload_as(hass: HomeAssistant, version: str, *migrations: str) -> None:
    await install(hass, version, *migrations)
    await async_reload_widgets(hass)


async def answers(call: Call, *widgets: dict[str, Any]) -> list[dict[str, Any]]:
    response = await call("migrate_widgets", widgets=list(widgets))
    result: list[dict[str, Any]] = response["result"]["widgets"]
    return result


async def test_a_widget_gets_the_form_of_the_installed_version(
    hass: HomeAssistant, call: Call
) -> None:
    await reload_as(hass, "2.0.0")

    assert await answers(call, old_widget()) == [{"widget": CONVERTED}]


@pytest.mark.parametrize("fallback_size", [None, {"width": 90, "height": 60}])
async def test_it_is_what_a_dashboard_with_that_widget_gets(
    hass: HomeAssistant, call: Call, fallback_size: dict[str, int] | None
) -> None:
    await reload_as(hass, "3.0.0")
    item = notice()
    if fallback_size:
        item["widget"]["fallbackSize"] = fallback_size
    dashboard = dashboard_with([container("box", [item])])
    checked = validate_dashboard(dashboard, hass.data[DOMAIN].widgets)

    [answer] = await answers(call, item["widget"])

    assert answer["widget"] == widget_of(checked)


async def test_a_converted_widget_stays_as_it_is(
    hass: HomeAssistant, call: Call
) -> None:
    await reload_as(hass, "2.0.0")

    assert await answers(call, CONVERTED) == [{"widget": CONVERTED}]


@pytest.mark.parametrize(
    "bad",
    [
        old_widget(color="red"),
        {**old_widget(), "options": 5},
        {**old_widget(), "fallbackSize": {"width": "wide"}},
        {"type": 5},
        {},
    ],
    ids=["unknown option", "no options", "size", "no name", "empty"],
)
async def test_a_bad_widget_comes_back_unchanged_between_good_ones(
    hass: HomeAssistant, call: Call, bad: dict[str, Any]
) -> None:
    await reload_as(hass, "2.0.0")

    first, refused, last = await answers(call, old_widget(), bad, old_widget())

    assert first == last == {"widget": CONVERTED}
    assert refused["widget"] == bad
    assert refused["error"]


async def test_a_failed_migration_says_why(hass: HomeAssistant, call: Call) -> None:
    await reload_as(hass, "2.0.0", failing("raise KeyboardInterrupt('stop')"))

    [answer] = await answers(call, old_widget())

    assert answer["widget"] == old_widget()
    assert "notice was not converted from 1.0.0 to 2.0.0" in answer["error"]
    assert "stop" in answer["error"]


async def test_a_widget_that_is_not_installed_keeps_everything(call: Call) -> None:
    assert await answers(call, old_widget()) == [{"widget": old_widget()}]


async def test_nothing_is_stored(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    await reload_as(hass, "2.0.0")
    before = json.dumps(storage)

    await answers(call, old_widget())

    assert json.dumps(storage) == before


async def test_there_can_be_as_many_as_in_a_dashboard(call: Call) -> None:
    widget = old_widget()

    assert len(await answers(call, *[widget] * MAX_ITEMS)) == MAX_ITEMS
    refused = await call("migrate_widgets", widgets=[widget] * (MAX_ITEMS + 1))
    assert refused["error"]["code"] == "invalid_format"


@pytest.mark.usefixtures("studio")
async def test_only_an_administrator_may_ask(
    hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    hass: HomeAssistant,
    hass_read_only_access_token: str,
) -> None:
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id(
        {"type": "opendisplay_studio/migrate_widgets", "widgets": [old_widget()]}
    )

    assert (await client.receive_json())["error"]["code"] == "unauthorized"
