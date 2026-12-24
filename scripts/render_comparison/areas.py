"""Where each element may leave ink, so a changed pixel can be traced to an element."""

from __future__ import annotations

from math import ceil, hypot
from typing import Any

from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.odl import Box
from scripts.render_comparison.result import Area

# A glyph may touch the pixels just outside the square it is measured by.
INK_OVERHANG = 2


def element_areas(
    elements: list[dict[str, Any]], display: tuple[int, int], rotation: int = 0
) -> list[Area]:
    """Return an area per element in the picture, which is turned by `rotation`."""
    return [
        turned_area(_element_area(element, display), display, rotation)
        for element in elements
    ]


def _element_area(element: dict[str, Any], display: tuple[int, int]) -> Area:
    box = primitive_box(element, display)
    if element.get("rotation"):
        box = _box_at_any_angle(box)
    reach = INK_OVERHANG + element.get("stroke_width", 0)
    return Area(
        element["type"],
        box.x - reach,
        box.y - reach,
        box.right + reach,
        box.bottom + reach,
    )


def _box_at_any_angle(box: Box) -> Box:
    """Return the square that holds `box` however it is turned about its middle."""
    side = ceil(hypot(box.width, box.height))
    return Box(
        box.x + (box.width - side) // 2,
        box.y + (box.height - side) // 2,
        side,
        side,
    )


def turned_area(area: Area, display: tuple[int, int], rotation: int) -> Area:
    """Return `area` after the picture of `display` is turned clockwise."""
    width, height = display
    for _ in range(rotation // 90):
        area = Area(
            area.type,
            height - area.bottom,
            area.left,
            height - area.top,
            area.right,
        )
        width, height = height, width
    return area
