"""
How long elements are in a row or a column that is too full, or that one fills.

The harness of the editor has a stand-in for the layout engine, and its tests compare it
with the frames in the fixture (`dev-automatic-layout.test.ts`). This one checks that
they are still what the engine makes. `python -m tests.test_full_lines` writes them
again.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from custom_components.opendisplay_studio.automatic_layout import arrange

from .test_insertion_places import DISPLAY, REGISTRY, child
from .test_items import container

type Item = dict[str, Any]

FIXTURE = Path(__file__).parent / "fixtures" / "full_lines.json"
WIDTH = 300
HEIGHT = 200


def inklet(item_id: str, **rules: Any) -> Item:
    """Return an Inklet, which can be drawn in any size."""
    return {
        "id": item_id,
        "name": item_id,
        "kind": "widget",
        "widget": {"type": "clock"},
        "frame": {"x": 0, "y": 0, "width": 178, "height": 90},
        "layoutRules": rules,
    }


def inklets(*rules: Item) -> list[Item]:
    return [inklet(f"item-{number}", **one) for number, one in enumerate(rules, 1)]


THREE = ({"w": 200}, {"w": 200}, {"w": 100})
HELD = {"w": 198, "shrink": 0}

# The elements of a row that is 300 pixels wide, by a name. The gap is 10.
ROWS: dict[str, list[Item]] = {
    "with room": inklets({"w": 80}, {"w": 60}),
    "too full": inklets(*THREE),
    "that does not divide evenly": inklets({"w": 133}, {"w": 200}, {"w": 77}),
    "with a size that holds": inklets(HELD, *THREE[1:]),
    "with sizes that all hold": inklets(HELD, HELD, HELD),
    "with a smallest size": inklets({"w": 220, "min_w": 210}, *THREE[1:]),
    "with a percentage": inklets({"w": "80%"}, *THREE[1:]),
    "with shares of the shortage": inklets({"w": 200, "shrink": 2}, *THREE[1:]),
    "that gives way in part": inklets(
        {"w": 200, "shrink": 0.25}, {"w": 250, "shrink": 0.25}
    ),
    "with an element that keeps its size": [
        *inklets(*THREE[:2]),
        child("panel", 90, 40),
    ],
    "with an element that fills the rest": inklets({"w": 80}, {"w": 50, "grow": 1}),
    "too full with one that fills the rest": inklets(*THREE, {"w": 50, "grow": 1}),
}


def turned(item: Item) -> Item:
    """Return an element of a column that asks along it for what it asked in a row."""
    rules = {
        key.replace("w", "h") if key in {"w", "min_w"} else key: value
        for key, value in item.get("layoutRules", {}).items()
    }
    return {**item, "layoutRules": rules}


def line(name: str, inside: list[Item], **rules: Any) -> Item:
    box = container(
        "box",
        inside,
        name="Box",
        layoutRules={"display": "flex", "gap": 10, **rules},
        x=0,
        y=0,
        width=WIDTH,
        height=HEIGHT,
    )
    frames = arrange([box], REGISTRY, DISPLAY).frames
    return {
        "name": name,
        "container": box,
        "frames": {
            item["id"]: [
                frames[item["id"]].x,
                frames[item["id"]].y,
                frames[item["id"]].width,
                frames[item["id"]].height,
            ]
            for item in inside
        },
    }


def lines() -> list[Item]:
    return [
        *(line(f"row {name}", inside) for name, inside in ROWS.items()),
        *(
            line(f"column {name}", list(map(turned, inside)), direction="column")
            for name, inside in ROWS.items()
            if "keeps its size" not in name
        ),
    ]


def test_the_harness_is_tested_with_what_the_layout_engine_makes() -> None:
    assert json.loads(FIXTURE.read_text(encoding="utf-8")) == lines()


def test_a_size_that_holds_grows_by_what_it_is_dragged() -> None:
    width = 178
    for _drag in range(6):
        width += 20
        row = line("", inklets({"w": width, "shrink": 0}, *THREE[1:]))
        assert row["frames"]["item-1"][2] == width


if __name__ == "__main__":
    stored = json.dumps(lines(), separators=(",", ":"))
    FIXTURE.write_text(stored + "\n", encoding="utf-8")
