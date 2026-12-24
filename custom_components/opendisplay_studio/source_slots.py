"""
The named slots of a dashboard file: sources its maker leaves for the user to fill.

A file that is meant for others, such as a starter, has no entities of its own. Beside
the dashboard it lists its slots, each with a label and the sources of Inklets it fills:

    "slots": [{
      "id": "weather",
      "label": "Weather",
      "fills": [{"item": "today", "source": "forecast"}]
    }]

`item` is the id of a widget and `source` a key of its manifest. These sources are empty
in the file. The import asks once for each slot and stores only the sources, so a slot
never becomes a part of a dashboard, and an export writes none.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from .home_entities import entity_config
from .items import every_item
from .validation import fail, string
from .widgets import WidgetRegistry

MAX_SLOTS: Final = 50
MAX_ID_LENGTH: Final = 64
MAX_LABEL_LENGTH: Final = 100


@dataclass(frozen=True, slots=True)
class SourceUse:
    """A source of one Inklet a slot fills."""

    item_id: str
    item_name: str
    source_key: str
    config: dict[str, Any]
    # The most entities the source takes.
    limit: int


@dataclass(frozen=True, slots=True)
class SourceSlot:
    """One question for the user, whose answer fills all its uses."""

    slot_id: str
    label: str
    uses: list[SourceUse]

    @property
    def limit(self) -> int:
        """The most entities that every source of the slot takes."""
        return min(use.limit for use in self.uses)


def _entries(value: object, name: str, keys: set[str]) -> list[dict[str, Any]]:
    """Return a list of objects with exactly these keys."""
    if not isinstance(value, list):
        fail(f"{name} must be a list")
    for index, entry in enumerate(value):
        if not isinstance(entry, dict) or set(entry) != keys:
            fail(
                f"{name}[{index}] must have {', '.join(sorted(keys))} and nothing else"
            )
    return value


class _SlotReader:
    def __init__(self, items: list[dict[str, Any]], registry: WidgetRegistry) -> None:
        self._widgets = {
            item["id"]: item for item in every_item(items) if item["kind"] == "widget"
        }
        self._registry = registry
        self._ids: set[str] = set()
        self._filled: set[tuple[str, str]] = set()

    def read(self, raw: dict[str, Any], name: str) -> SourceSlot:
        slot_id = string(raw["id"], f"{name}.id", MAX_ID_LENGTH)
        if slot_id in self._ids:
            fail(f"{name}.id is used twice")
        self._ids.add(slot_id)
        label = string(raw["label"], f"{name}.label", MAX_LABEL_LENGTH)
        fills = _entries(raw["fills"], f"{name}.fills", {"item", "source"})
        if not fills:
            fail(f"{name}.fills must name a source")
        uses = [
            self._use(fill, f"{name}.fills[{index}]")
            for index, fill in enumerate(fills)
        ]
        return SourceSlot(slot_id, label, [use for use in uses if use is not None])

    def _use(self, fill: dict[str, Any], name: str) -> SourceUse | None:
        """Return a source to fill; none for an Inklet that is not installed."""
        item_id = string(fill["item"], f"{name}.item", MAX_ID_LENGTH)
        key = string(fill["source"], f"{name}.source", MAX_ID_LENGTH)
        if item_id not in self._widgets:
            fail(f"{name}.item is not a widget of the file")
        if (item_id, key) in self._filled:
            fail(f"{name} is filled twice")
        self._filled.add((item_id, key))
        item = self._widgets[item_id]
        widget = item["widget"]
        if widget["sources"].get(key):
            fail(f"{name}.source has something in it already")
        if widget["type"] not in self._registry.widget_types:
            return None
        sources = self._registry.definition(widget["type"])["sources"]
        source = next((source for source in sources if source["key"] == key), None)
        config = entity_config(source["selector"]) if source else None
        if source is None or config is None:
            fail(f"{name}.source is not a source for entities of {widget['type']}")
        # As in the inspector, the key alone says that a source takes several.
        limit = source["max"] if "multiple" in config else 1
        return SourceUse(item_id, item["name"], key, config, limit)


def read_slots(
    raw: object, items: list[dict[str, Any]], registry: WidgetRegistry
) -> list[SourceSlot]:
    """
    Validate the slots of a file against its validated elements.

    A slot is left out when none of its Inklets is installed: without a manifest nobody
    knows what fits.
    """
    entries = _entries(raw, "slots", {"id", "label", "fills"})
    if len(entries) > MAX_SLOTS:
        fail(f"slots must contain at most {MAX_SLOTS} slots")
    reader = _SlotReader(items, registry)
    slots = [
        reader.read(entry, f"slots[{index}]") for index, entry in enumerate(entries)
    ]
    return [slot for slot in slots if slot.uses]
