"""
What the frame of a display hides, and where a dashboard fits beside that.

It knows nothing of Home Assistant, so it can be tested as a table.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import floor
from typing import Final, NamedTuple

from .odl import Box
from .validation import fail, integer

# No display has more pixels on one side. The real limit depends on its size.
MAX_MARGIN: Final = 10_000
# Below half of a side no text can be read, so the frame may not hide more.
MOST_HIDDEN: Final = 1 / 2


class Margins(NamedTuple):
    """How many pixels are hidden at each edge, clockwise from the top."""

    top: int
    right: int
    bottom: int
    left: int


NO_MARGINS: Final = Margins(0, 0, 0, 0)


def parse_margins(display: str, value: object) -> Margins:
    """Return margins as the user gave them. An error names the display and field."""
    if not isinstance(value, dict):
        fail(f"{display}: margins must be an object")
    return Margins(
        *(
            integer(value.get(edge), f"{display}: margins.{edge}", 0, MAX_MARGIN)
            for edge in Margins._fields
        )
    )


def check_room(display: str, margins: Margins, size: tuple[int, int]) -> None:
    """Refuse margins that leave too little of a display with this size."""
    width, height = size
    for edges, hidden, side in (
        ("left and right", margins.left + margins.right, width),
        ("top and bottom", margins.top + margins.bottom, height),
    ):
        most = floor(side * MOST_HIDDEN)
        if hidden > most:
            fail(f"{display}: {edges} can hide at most {most} pixels together")


def turned(margins: Margins, rotation: int) -> Margins:
    """
    Return the margins as a picture sees them that is turned clockwise by `rotation`.

    After a turn of 90 degrees the top of the picture is at the right of the display.
    """
    steps = rotation // 90 % len(margins)
    return Margins(*margins[steps:], *margins[:steps])


def visible_box(size: tuple[int, int], hidden: Margins) -> Box:
    """Return what can be seen of a picture whose edges are hidden."""
    width, height = size
    return Box(
        hidden.left,
        hidden.top,
        width - hidden.left - hidden.right,
        height - hidden.top - hidden.bottom,
    )


@dataclass(frozen=True, slots=True)
class Fit:
    """How a dashboard of `size` pixels is made smaller, and where it is then."""

    size: tuple[int, int]
    scale: float
    window: Box
    # What the frame hides, at the edges of the dashboard.
    hidden: Margins

    def as_dict(self) -> dict[str, float]:
        """Return where a pixel of the dashboard is, for the panel."""
        return {
            "scale": self.scale,
            "x": self.window.x,
            "y": self.window.y,
            "width": self.window.width,
            "height": self.window.height,
        }

    def across(self, x: float) -> int:
        """
        Return where a pixel column of the dashboard is on the display.

        All positions are rounded down. So elements that touch still do, and the last
        column of the dashboard is the last one of the window.
        """
        return self.window.x + floor(x * self.window.width / self.size[0])

    def down(self, y: float) -> int:
        """Return where a pixel row of the dashboard is on the display."""
        return self.window.y + floor(y * self.window.height / self.size[1])


def fit_between(size: tuple[int, int], hidden: Margins) -> Fit | None:
    """
    Return how a dashboard fits between margins that are turned to it.

    It keeps its proportions and is in the middle of what can be seen. None stands for a
    dashboard that is drawn as it is, because nothing is hidden.
    """
    if hidden == NO_MARGINS:
        return None
    width, height = size
    visible = visible_box(size, hidden)
    scale = min(visible.width / width, visible.height / height)
    fitted_width, fitted_height = round(width * scale), round(height * scale)
    window = Box(
        visible.x + (visible.width - fitted_width) // 2,
        visible.y + (visible.height - fitted_height) // 2,
        fitted_width,
        fitted_height,
    )
    return Fit(size, scale, window, hidden)
