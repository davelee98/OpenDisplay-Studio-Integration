"""Items of a to-do list, with due dates in Home Assistant's time zone."""

from __future__ import annotations

from datetime import date, datetime, time
from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.const import STATE_UNKNOWN
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from . import DataProvider, response_items

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

COMPLETED: Final = "completed"


def _due(value: str) -> tuple[datetime | None, bool]:
    """Return when an item is due, and whether that has a time; None if unreadable."""
    try:
        day = date.fromisoformat(value)
    except ValueError:
        return _due_time(value)
    return datetime.combine(day, time.min, dt_util.get_default_time_zone()), False


def _due_time(value: str) -> tuple[datetime | None, bool]:
    try:
        moment = dt_util.parse_datetime(value)
    except ValueError:
        return None, False
    if moment is None:
        return None, False
    try:
        return dt_util.as_local(moment), True
    except OverflowError:
        # The first or last day of the calendar is outside it in another time zone.
        return None, False


def normalize_item(raw: dict[str, Any], source_id: str) -> dict[str, Any]:
    """
    Return one item in the shape widgets read.

    The description is left out: it can be private, and no widget shows it.
    """
    due, has_time = _due(str(raw.get("due", "")))
    return {
        "summary": str(raw.get("summary", "")),
        "completed": raw.get("status") == COMPLETED,
        "due": due,
        "due_has_time": has_time,
        "source": source_id,
    }


class TodoItemsProvider(DataProvider):
    """The open items of a list in its own order, and all with `completed`."""

    name = "todo_items"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any]:
        del language
        state = hass.states.get(source_id)
        if state is None:
            return self.placeholder(source_id)
        if state.state == STATE_UNKNOWN:
            # Home Assistant answers with no items, which would look like "all done".
            message = f"{source_id} has not been read yet"
            raise HomeAssistantError(message)
        response = await hass.services.async_call(
            "todo",
            "get_items",
            # A filter by status would leave out the items that have none.
            {"entity_id": source_id},
            blocking=True,
            return_response=True,
        )
        items = [
            normalize_item(raw, source_id)
            for raw in response_items(response, source_id, "items")
        ]
        if not params.get("completed", False):
            items = [item for item in items if not item["completed"]]
        return {
            "id": source_id,
            "missing": False,
            "name": state.name,
            "items": items,
        }

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {"id": source_id, "missing": True, "name": source_id, "items": []}
