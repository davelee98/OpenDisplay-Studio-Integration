"""
The columns and rows that elements snap to in the Advanced editor.

They are kept with the dashboard, beside the snap size, and are never drawn. Whether
they have room is not checked, because the display can become smaller than they need.
The editor then says so and snaps to pixels.
"""

from __future__ import annotations

from typing import Final

from .validation import fail, integer

COLUMN_GRID: Final = "columnGrid"
# The smallest and the largest value of each number; `column-grid.ts` has the same.
GRID_LIMITS: Final = {
    "columns": (1, 48),
    "rows": (1, 48),
    "margin": (0, 1024),
    "gap": (0, 256),
}


def checked_column_grid(value: object) -> dict[str, int]:
    """Return the column grid that a dashboard may have."""
    name = f"display.{COLUMN_GRID}"
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    return {
        key: integer(value.get(key), f"{name}.{key}", minimum, maximum)
        for key, (minimum, maximum) in GRID_LIMITS.items()
    }
