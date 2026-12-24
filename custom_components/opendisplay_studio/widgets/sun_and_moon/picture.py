"""The moon as it looks in the sky, readable in black and white."""

from __future__ import annotations

from math import cos, radians, sin, sqrt
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.palette import lightness

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.sdk import Look

HALF_TURN: Final = 180
FULL_TURN: Final = 360
# How many degrees of the edge lie between two corners of the lit part.
STEP: Final = 6
# One pixel of outline for every so many pixels of diameter.
OUTLINE_SHARE: Final = 60
# Between black and white.
MIDDLE: Final = 0.5


def _lit_part(angle: float, radius: int, *, southern: bool) -> list[tuple[int, int]]:
    """
    Return the corners of the lit part, in a square with the moon in it.

    One side of it is the edge of the moon. The other is the border of the shadow, half
    an ellipse that moves from one edge to the other between new and full moon.
    """
    waxing = angle <= HALF_TURN
    shadow = cos(radians(angle if waxing else FULL_TURN - angle))
    # The right side is lit while the moon grows, and the left one in the south.
    side = 1 if waxing != southern else -1
    heights = [
        radius * sin(radians(degrees)) for degrees in range(-90, 90 + STEP, STEP)
    ]
    edge = [(sqrt(max(0.0, radius**2 - y**2)), y) for y in heights]
    corners = [*edge, *((x * shadow, y) for x, y in reversed(edge))]
    return [(round(radius + side * x), round(radius + y)) for x, y in corners]


def _shades(look: Look, accent: str) -> tuple[str, str]:
    """
    Return the color of the shadow and of the lit part: the darker and the lighter one.

    What is transparent has no color to draw with. Black or white takes its place, and
    so it does when ink and paper are the same.
    """
    colors = {
        accent if color == "accent" else color for color in (look.ink, look.paper)
    }
    colors.discard("transparent")
    if len(colors) == 1:
        only = next(iter(colors))
        colors.add("white" if lightness(only) < MIDDLE else "black")
    dark, light = sorted(colors or {"black", "white"}, key=lightness)
    return dark, light


def moon_picture(
    look: Look, angle: float, diameter: int, *, southern: bool, accent: str
) -> dict[str, Any]:
    """Return the moon as a node of the layout: its shadow dark and the rest light."""
    radius = (diameter - 1) // 2
    dark, light = _shades(look, accent)
    disc = {"type": "circle", "position": "absolute", "x": 0, "y": 0, "radius": radius}
    lit = {
        "type": "polygon",
        "position": "absolute",
        "x": 0,
        "y": 0,
        "w": diameter,
        "h": diameter,
        "points": _lit_part(angle, radius, southern=southern),
        "fill": light,
        "outline": light,
    }
    outline = 1 + diameter // OUTLINE_SHARE
    return {
        "type": "stack",
        "w": diameter,
        "h": diameter,
        "children": [
            {**disc, "fill": dark, "outline": dark},
            lit,
            {**disc, "fill": None, "outline": look.ink, "width": outline},
        ],
    }
