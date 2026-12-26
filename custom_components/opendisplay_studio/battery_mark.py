"""The small mark in the corner of a picture for a display whose battery is low."""

from __future__ import annotations

from typing import Any, Final

# The mark is drawn in units: one pixel on small displays, and more on large ones.
PIXELS_PER_UNIT: Final = 200
PLATE_WIDTH: Final = 20
PLATE_HEIGHT: Final = 12


def battery_mark(width: int, height: int, accent: str) -> list[dict[str, Any]]:
    """
    Return the elements of the mark, for the top right corner of an upright dashboard.

    The white plate and the black outline can be seen on every background and in every
    palette. Only the little that is left in the battery has the accent color.
    """
    unit = max(1, round(min(width, height) / PIXELS_PER_UNIT))
    left = width - PLATE_WIDTH * unit

    def filled(x: int, y: int, columns: int, rows: int, color: str) -> dict[str, Any]:
        """Return a rectangle at a place on the plate. All of this is in units."""
        return {
            "type": "rectangle",
            "x_start": left + x * unit,
            "y_start": y * unit,
            "x_end": left + (x + columns) * unit - 1,
            "y_end": (y + rows) * unit - 1,
            "fill": color,
            "outline": color,
            "width": 1,
        }

    outline = {**filled(2, 2, 14, 8, "white"), "outline": "black", "width": unit}
    return [
        filled(0, 0, PLATE_WIDTH, PLATE_HEIGHT, "white"),
        outline,
        filled(16, 4, 2, 4, "black"),
        filled(4, 4, 3, 4, accent),
    ]
