"""
Where automatic layouts put an element that is added or moved.

The editor shows the place before the element is there. Its tests compare that with
the frames in the fixture (`insertion-slot.test.ts`). This one checks that they are
still what the layout engine makes. `python -m tests.test_insertion_places` writes
them again.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from custom_components.opendisplay_studio.automatic_layout import arrange
from custom_components.opendisplay_studio.odl import DisplayContext
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)

from .test_items import container

type Item = dict[str, Any]

FIXTURE = Path(__file__).parent / "fixtures" / "insertion_places.json"
REGISTRY = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY)
DISPLAY = DisplayContext(800, 480, "bw", "white", "black")

ROW = {"display": "flex", "gap": 10, "padding": [6, 12]}
GRID = {"display": "grid", "columns": 3, "gap": 8, "padding": 10}
MASONRY = {"display": "masonry", "columns": 3, "gap": 6, "padding": 8}


def child(item_id: str, width: int, height: int, **rules: Any) -> Item:
    """Return an absolute container, which is as large as it was drawn."""
    item = container(item_id, [], name=item_id, width=width, height=height)
    return {**item, "layoutRules": rules} if rules else item


def children(*sizes: tuple[int, int]) -> list[Item]:
    return [
        child(f"item-{number}", width, height)
        for number, (width, height) in enumerate(sizes, start=1)
    ]


def hidden(item: Item) -> Item:
    return {**item, "hidden": True}


def is_hidden(item: Item) -> bool:
    return bool(item.get("hidden"))


THREE = children((50, 40), (90, 30), (60, 70))
SEVEN = children(
    (90, 40), (120, 30), (60, 50), (140, 20), (80, 60), (70, 40), (100, 30)
)
CARDS = children((1, 50), (1, 90), (1, 20), (1, 70), (1, 35), (1, 110), (1, 15))

# The rules of a container and what is in it, by a name.
LAYOUTS: dict[str, tuple[Item, list[Item]]] = {
    "row": (ROW, THREE),
    "row at the end": ({**ROW, "justify": "end", "align": "end"}, THREE),
    "row with space between": ({**ROW, "justify": "space-between"}, THREE),
    "row without a gap": ({"display": "flex"}, THREE),
    "row that is too full": (ROW, SEVEN),
    "row with a filled and a hidden element": (
        ROW,
        [THREE[0], hidden(THREE[1]), child("filled", 30, 30, grow=1), THREE[2]],
    ),
    "column": ({**ROW, "direction": "column"}, THREE),
    "wrapped row": ({**ROW, "wrap": True, "align": "start"}, SEVEN),
    "wrapped row with stretched lines": ({**ROW, "wrap": True, "row_gap": 4}, SEVEN),
    "wrapped column": ({**ROW, "wrap": True, "direction": "column"}, SEVEN),
    "grid": (GRID, SEVEN),
    "grid with a full last row": (GRID, SEVEN[:6]),
    "grid of one column": ({**GRID, "columns": 1}, THREE),
    "grid with spans": (
        GRID,
        [
            THREE[0],
            child("wide", 10, 10, span=2),
            child("tall", 10, 10, row_span=2),
            child("wide-2", 10, 10, span=2),
            THREE[1],
            child("full", 10, 10, span=3),
            THREE[2],
        ],
    ),
    "grid with shares": (
        {
            "display": "grid",
            "columns": ["2fr", "1fr"],
            "rows": ["1fr", "2fr", "1fr"],
            "column_gap": 12,
            "padding": [4, 8, 12, 16],
        },
        THREE,
    ),
    "grid with fewer rows than it needs": (
        {"display": "grid", "columns": 2, "rows": 2, "gap": 8},
        children(*[(100, 60)] * 5),
    ),
    "masonry": (MASONRY, CARDS),
    "masonry of two columns": ({**MASONRY, "columns": 2, "row_gap": 14}, CARDS),
    "masonry with an empty column": (MASONRY, CARDS[:2]),
}
# An element that is added, by the sizes and rules it can have.
NEW = {
    "small": child("new", 20, 20),
    "large": child("new", 200, 60),
    "wide": child("new", 40, 30, span=2),
}


def frames(rules: Item, inside: list[Item]) -> dict[str, list[int]]:
    """Return the frames on the display of a container and of everything in it."""
    box = container(
        "box",
        inside,
        name="Box",
        layoutRules=rules,
        x=100,
        y=40,
        width=360,
        height=260,
    )
    arranged = arrange([box], REGISTRY, DISPLAY).frames
    on_display = {
        item_id: [100 + frame.x, 40 + frame.y, frame.width, frame.height]
        for item_id, frame in arranged.items()
    }
    return {"box": [100, 40, 360, 260], **on_display}


def with_item(others: list[Item], item: Item, place: int) -> list[Item]:
    """Put an item after `place` others that are shown."""
    shown = [index for index, other in enumerate(others) if not is_hidden(other)]
    index = shown[place - 1] + 1 if place else 0
    return [*others[:index], item, *others[index:]]


def places(rules: Item, inside: list[Item], item: Item) -> list[list[int]]:
    """Return where an item goes when it is put after more and more of the others."""
    others = [other for other in inside if other["id"] != item["id"]]
    shown = [other for other in others if not is_hidden(other)]
    return [
        frames(rules, with_item(others, item, place))[item["id"]]
        for place in range(len(shown) + 1)
    ]


def layouts() -> list[Item]:
    return [
        {
            "name": name,
            "rules": rules,
            "children": inside,
            "frames": frames(rules, inside),
            "moved": {
                item["id"]: places(rules, inside, item)
                for item in inside
                if not is_hidden(item)
            },
            "added": {
                size: places(rules, inside, item)
                for size, item in NEW.items()
                if size != "wide" or rules["display"] == "grid"
            },
        }
        for name, (rules, inside) in LAYOUTS.items()
    ]


def test_the_editor_is_tested_with_what_the_layout_engine_makes() -> None:
    assert json.loads(FIXTURE.read_text(encoding="utf-8")) == {
        "new": NEW,
        "layouts": layouts(),
    }


if __name__ == "__main__":
    stored = json.dumps({"new": NEW, "layouts": layouts()}, separators=(",", ":"))
    FIXTURE.write_text(stored + "\n", encoding="utf-8")
