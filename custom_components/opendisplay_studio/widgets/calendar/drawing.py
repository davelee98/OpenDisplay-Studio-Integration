"""The parts of a grid of days that the weeks and the hours view draw alike."""

from __future__ import annotations

from typing import Any, Final

from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import Look, line_height

SHADE_GAP: Final = 5
DASH: Final = 2

type Element = dict[str, Any]


def text_at(
    look: Look,
    value: str,
    point: tuple[int, int],
    size: int,
    **fields: Any,
) -> Element:
    """Return a text element placed by its top and by its left, middle or right."""
    x, y = point
    return {
        **look.text(value, size=size, x=x, y=y, anchor="la"),
        **fields,
    }


def edges(start: int, length: int, count: int) -> list[int]:
    """Return where `count` equal parts of a length start, and where the last ends."""
    return [start + round(index * length / count) for index in range(count + 1)]


def dots(look: Look, cell: Box) -> Element:
    """Return the dots that shade a weekend."""
    return {
        "type": "rectangle_pattern",
        "x_start": cell.x + 1,
        "y_start": cell.y + 1,
        "x_size": 1,
        "y_size": 1,
        "x_offset": SHADE_GAP,
        "y_offset": SHADE_GAP,
        "x_repeat": (cell.width - 3) // (SHADE_GAP + 1),
        "y_repeat": (cell.height - 3) // (SHADE_GAP + 1),
        "fill": look.ink,
        "outline": look.ink,
        "width": 0,
    }


def grid_lines(look: Look, columns: list[int], rows: list[int]) -> list[Element]:
    """Return the dashed lines between the columns and at the edges of the rows."""
    left, right = columns[0], columns[-1]
    top, bottom = rows[0], rows[-1]
    dash = {"fill": look.ink, "width": 1, "dashed": True}
    dash |= {"dash_length": DASH, "space_length": DASH}
    verticals = [
        {"type": "line", "x_start": x, "y_start": top, "x_end": x, "y_end": bottom}
        for x in columns[1:-1]
    ]
    horizontals = [
        {"type": "line", "x_start": left, "y_start": y, "x_end": right, "y_end": y}
        for y in rows
    ]
    return [{**line, **dash} for line in [*verticals, *horizontals]]


def day_heading_at(
    look: Look, label: str, cell: Box, size: int, *, marked: bool
) -> list[Element]:
    """Return the heading of a column of a day; inverted when it is `marked`."""
    elements: list[Element] = []
    if marked:
        elements.append(
            {
                "type": "rectangle",
                "x_start": cell.x,
                "y_start": cell.y,
                "x_end": cell.right - 1,
                "y_end": cell.bottom,
                "fill": look.ink,
                "outline": look.ink,
                "width": 0,
            }
        )
    point = (
        (cell.x + cell.right) // 2,
        cell.y + (cell.height - line_height(size)) // 2,
    )
    color = look.paper if marked else look.ink
    elements.append(text_at(look, label, point, size, color=color, anchor="ma"))
    return elements
