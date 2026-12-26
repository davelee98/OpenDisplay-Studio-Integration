"""Where the texts of a widget are, to say whether they can be read."""

from __future__ import annotations

from itertools import combinations
from typing import Any

from custom_components.opendisplay_studio.fonts import DEFAULT_FONT, STUDIO_FOLDER
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import line_height, text_width

# Every font a user can pick without adding one; the letters of each differ in width.
FONTS = [
    DEFAULT_FONT,
    "rbm.ttf",
    *sorted(path.name for path in STUDIO_FOLDER.glob("*.ttf")),
]

# A letter may reach this far over the edge or into a neighbour.
REACH = 3


def text_box(element: dict[str, Any]) -> Box:
    """The place of a text, which may have several lines."""
    size = element["size"]
    lines = element["value"].split("\n")
    width = max(text_width(line, size) for line in lines)
    height = line_height(size) * len(lines)
    across, along = element.get("anchor", "la")
    x = element["x"] - {"l": 0, "m": width // 2, "r": width}[across]
    y = element["y"] - {"a": 0, "m": height // 2}[along]
    return Box(x, y, width, height)


def _placements(elements: list[dict[str, Any]]) -> list[tuple[str, Box]]:
    return [(e["value"], text_box(e)) for e in elements if e["type"] == "text"]


def text_boxes(elements: list[dict[str, Any]]) -> dict[str, Box]:
    """The place of every text, by what it says."""
    return dict(_placements(elements))


def outside(elements: list[dict[str, Any]], size: tuple[int, int]) -> list[str]:
    """The texts that are partly outside a frame of `size`."""
    return [
        value
        for value, box in _placements(elements)
        if box.x < -REACH
        or box.y < -REACH
        or box.right > size[0] + REACH
        or box.bottom > size[1] + REACH
    ]


def overlapping(elements: list[dict[str, Any]]) -> list[tuple[str, str]]:
    """The pairs of texts of which one covers a part of the other."""
    return [
        (first, second)
        for (first, a), (second, b) in combinations(_placements(elements), 2)
        if min(a.right, b.right) - max(a.x, b.x) > REACH
        and min(a.bottom, b.bottom) - max(a.y, b.y) > REACH
    ]


def texts_on_bars(elements: list[dict[str, Any]]) -> list[str]:
    """The texts that cover a part of a progress bar."""
    bars = [element for element in elements if element["type"] == "progress_bar"]
    return [
        value
        for value, box in _placements(elements)
        if any(
            min(box.right, bar["x_end"]) - max(box.x, bar["x_start"]) > REACH
            and min(box.bottom, bar["y_end"]) - max(box.y, bar["y_start"]) > REACH
            for bar in bars
        )
    ]
