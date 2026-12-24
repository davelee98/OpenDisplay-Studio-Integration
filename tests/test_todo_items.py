"""The provider that reads to-do lists, with Home Assistant's own to-do component."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.components.todo import TodoItem, TodoItemStatus, TodoListEntity
from homeassistant.components.todo.const import DATA_COMPONENT
from homeassistant.exceptions import HomeAssistantError
from homeassistant.setup import async_setup_component

from custom_components.opendisplay_studio.data_providers import built_in_providers
from custom_components.opendisplay_studio.data_providers.last_data import LastData
from custom_components.opendisplay_studio.data_providers.resolver import DataResolver
from custom_components.opendisplay_studio.item_failures import FailureLog

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

LIST = "todo.home"
PROVIDER = "todo_items"
OPEN = TodoItemStatus.NEEDS_ACTION
DONE = TodoItemStatus.COMPLETED


class ToDoList(TodoListEntity):
    """A list of one test. It cannot be changed by an action."""

    _attr_should_poll = False
    _attr_name = "Home"
    entity_id = LIST

    def __init__(self, items: list[TodoItem] | None) -> None:
        """Hold `items`; without any the list has not been read yet."""
        self._attr_todo_items = items

    def show(self, *, available: bool, items: list[TodoItem] | None) -> None:
        """Change what Home Assistant knows about the list."""
        self._attr_available = available
        self._attr_todo_items = items
        self.async_write_ha_state()


@pytest.fixture(autouse=True)
async def to_do_component(hass: HomeAssistant) -> None:
    await hass.config.async_set_time_zone("Europe/Warsaw")
    assert await async_setup_component(hass, "todo", {})


async def add_list(hass: HomeAssistant, *items: TodoItem) -> ToDoList:
    entity = ToDoList(list(items))
    await hass.data[DATA_COMPONENT].async_add_entities([entity])
    return entity


async def read(hass: HomeAssistant, **params: Any) -> dict[str, Any]:
    provider = built_in_providers()[PROVIDER]
    found: dict[str, Any] = await provider.async_fetch(hass, LIST, params, "en")
    return found


async def due_of(hass: HomeAssistant, due: Any) -> tuple[datetime | None, bool]:
    await add_list(hass, TodoItem(summary="Task", status=OPEN, due=due))
    item = (await read(hass))["items"][0]
    return item["due"], item["due_has_time"]


async def test_the_items_keep_the_order_of_the_list(hass: HomeAssistant) -> None:
    await add_list(
        hass,
        TodoItem(summary="Second letter", status=OPEN),
        TodoItem(summary="A first letter", status=OPEN),
    )

    found = await read(hass)

    assert found == {
        "id": LIST,
        "missing": False,
        "name": "Home",
        "items": [
            {
                "summary": summary,
                "completed": False,
                "due": None,
                "due_has_time": False,
                "source": LIST,
            }
            for summary in ("Second letter", "A first letter")
        ],
    }


async def test_a_description_is_private_and_not_passed_on(hass: HomeAssistant) -> None:
    await add_list(hass, TodoItem(summary="Call", status=OPEN, description="Secret"))

    assert "Secret" not in repr(await read(hass))


async def test_a_date_is_the_local_day(hass: HomeAssistant) -> None:
    due, has_time = await due_of(hass, date(2026, 8, 12))

    assert due is not None
    assert due.isoformat() == "2026-08-12T00:00:00+02:00"
    assert not has_time


@pytest.mark.parametrize(
    ("due", "local"),
    [
        # 23:30 in London is the next day in Warsaw.
        ("2026-08-12T22:30:00+00:00", "2026-08-13T00:30:00+02:00"),
        ("2026-12-12T08:00:00+00:00", "2026-12-12T09:00:00+01:00"),
        ("2026-08-12T08:00:00", "2026-08-12T08:00:00+02:00"),
        ("2026-12-12T00:00:00", "2026-12-12T00:00:00+01:00"),
        # The hour that the end of summer time repeats.
        ("2026-10-25T00:30:00+00:00", "2026-10-25T02:30:00+02:00"),
        ("2026-10-25T01:30:00+00:00", "2026-10-25T02:30:00+01:00"),
    ],
)
async def test_a_time_is_in_the_time_zone_of_home_assistant(
    hass: HomeAssistant, due: str, local: str
) -> None:
    found, has_time = await due_of(hass, datetime.fromisoformat(due))

    assert found is not None
    assert found.isoformat() == local
    assert has_time


@pytest.mark.parametrize(
    "due",
    ["soon", "", "2026-02-30", "2026-02-30T12:00:00", "0001-01-01T00:00:00+14:00"],
)
async def test_an_unreadable_due_date_is_none(hass: HomeAssistant, due: str) -> None:
    assert await due_of(hass, due) == (None, False)


async def test_an_item_without_a_status_is_open(hass: HomeAssistant) -> None:
    await add_list(hass, TodoItem(summary="Task"))

    items = (await read(hass))["items"]

    assert [(item["summary"], item["completed"]) for item in items] == [("Task", False)]


async def test_an_item_without_a_text_is_kept(hass: HomeAssistant) -> None:
    await add_list(hass, TodoItem(uid="1", status=OPEN))

    assert [item["summary"] for item in (await read(hass))["items"]] == [""]


async def test_completed_items_are_left_out_unless_asked_for(
    hass: HomeAssistant,
) -> None:
    await add_list(
        hass, TodoItem(summary="Done", status=DONE), TodoItem(summary="Open")
    )

    usual = (await read(hass))["items"]
    everything = (await read(hass, completed=True))["items"]

    assert [item["summary"] for item in usual] == ["Open"]
    assert [(item["summary"], item["completed"]) for item in everything] == [
        ("Done", True),
        ("Open", False),
    ]


async def test_a_list_that_is_not_read_yet_is_not_an_empty_one(
    hass: HomeAssistant,
) -> None:
    entity = await add_list(hass)
    assert (await read(hass))["items"] == []

    entity.show(available=True, items=None)

    with pytest.raises(HomeAssistantError):
        await read(hass)


async def test_a_list_that_does_not_exist_is_missing(hass: HomeAssistant) -> None:
    assert await read(hass) == {
        "id": LIST,
        "missing": True,
        "name": LIST,
        "items": [],
    }


async def resolve(hass: HomeAssistant, last_data: LastData) -> tuple[Any, list[Any]]:
    """Return what a render gets for the list, and its warnings."""
    resolver = DataResolver(built_in_providers(), last_data, FailureLog())
    key = resolver.request(PROVIDER, LIST, {"completed": False})
    await resolver.async_resolve(hass, "en")
    return resolver.value(key), resolver.warnings


@pytest.mark.parametrize("available", [False, True])
async def test_a_list_that_fails_later_shows_its_last_items(
    hass: HomeAssistant, *, available: bool
) -> None:
    entity = await add_list(hass, TodoItem(summary="Task", status=OPEN))
    last_data = LastData()
    fresh, _ = await resolve(hass, last_data)

    entity.show(available=available, items=None)
    shown, warnings = await resolve(hass, last_data)

    assert shown == fresh
    assert len(warnings) == 1


async def test_a_list_that_is_removed_does_not_show_its_last_items(
    hass: HomeAssistant,
) -> None:
    entity = await add_list(hass, TodoItem(summary="Task", status=OPEN))
    last_data = LastData()
    await resolve(hass, last_data)

    await entity.async_remove()
    shown, _ = await resolve(hass, last_data)

    assert shown["missing"] is True
    assert shown["items"] == []


async def test_a_list_that_never_answered_is_missing(hass: HomeAssistant) -> None:
    entity = await add_list(hass)
    entity.show(available=False, items=None)

    shown, warnings = await resolve(hass, LastData())

    assert shown["missing"] is True
    assert len(warnings) == 1
