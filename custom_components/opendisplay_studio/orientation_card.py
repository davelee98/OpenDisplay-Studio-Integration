"""A card that tells which way up a display hangs: it has a number in each corner."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

from .const import DOMAIN

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .rendering import OdlRenderService

# Parts of the shorter side: the font size, which makes a number a quarter as high, and
# how far the middle of a number is from the edges. So a casing covers no number, and
# those of a small display stay apart.
NUMBER_SIZE: Final = 1 / 3
NUMBER_INSET: Final = 1 / 4
FRAME_WIDTH: Final = 1 / 100


def orientation_card(width: int, height: int) -> list[dict[str, Any]]:
    """
    Return the card for a display of this size as ODL.

    The numbers 1 to 4 go clockwise from the top left. The rotation of a dashboard goes
    clockwise too, so each number stands for one of the four rotations. The card has no
    other text, because it can lie on its side, and none of these numbers looks like
    another one then.
    """
    shorter_side = min(width, height)
    inset = round(shorter_side * NUMBER_INSET)
    left, right = inset, width - inset
    top, bottom = inset, height - inset
    corners = ((left, top), (right, top), (right, bottom), (left, bottom))
    frame = {
        "type": "rectangle",
        "x_start": 0,
        "y_start": 0,
        "x_end": width - 1,
        "y_end": height - 1,
        "outline": "black",
        "width": max(1, round(shorter_side * FRAME_WIDTH)),
    }
    numbers = [
        {
            "type": "text",
            "value": str(number),
            "x": x,
            "y": y,
            "size": round(shorter_side * NUMBER_SIZE),
            "color": "black",
            "anchor": "mm",
        }
        for number, (x, y) in enumerate(corners, start=1)
    ]
    return [frame, *numbers]


async def async_draw_orientation_card(
    hass: HomeAssistant, width: int, height: int
) -> bytes:
    """Return the PNG of the card, not turned: it shows how the display hangs itself."""
    renderer: OdlRenderService = hass.data[DOMAIN].renderer
    result = await renderer.async_render(
        width=width,
        height=height,
        elements=orientation_card(width, height),
        background="white",
        accent_color="black",
    )
    return result.png
