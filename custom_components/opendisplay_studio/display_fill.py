"""
Containers with the full width or height of the display.

A container directly on the display can have the switches `fillsWidth` and
`fillsHeight`. The document keeps its place and size as plain numbers beside them. They
are set here from the display, so a full side follows it by itself. `display-fill.ts`
does the same in the panel, and `tests/fixtures/full_sides.json` checks both.
"""

from __future__ import annotations

from typing import Any, Final

from .basic_layout import working_area

# What each switch sets: where a side starts and how long it is.
FULL_SIDES: Final = {
    "fillsWidth": ("x", "width"),
    "fillsHeight": ("y", "height"),
}


def fill_display(items: object, area: dict[str, int]) -> object:
    """
    Return items that are not checked yet, with full sides as long as the display's.

    `area` is the size and the padding of the display. The validation names what is
    wrong with an item.
    """
    if not isinstance(items, list):
        return items
    full = working_area(area["width"], area["height"], area["padding"])
    frame = {"x": full.x, "y": full.y, "width": full.width, "height": full.height}
    return [_filled(item, frame) for item in items]


def _filled(item: object, frame: dict[str, int]) -> object:
    if not isinstance(item, dict) or item.get("kind") != "container":
        return item
    sides: dict[str, Any] = {
        key: frame[key]
        for switch, keys in FULL_SIDES.items()
        if item.get(switch) is True
        for key in keys
    }
    return {**item, **sides} if sides else item
