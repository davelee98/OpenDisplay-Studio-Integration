"""How a widget looks: its ink, its paper, its frame and how round the frame is."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.odl import (
    Box,
    DisplayContext,
    WidgetContext,
    clamp,
)

from .fitting import REACH, fit_text, text_width
from .wrapping import one_line

ACCENT: Final = "accent"
BLACK: Final = "black"
WHITE: Final = "white"
DEFAULT_RADIUS: Final = 6
MESSAGE_PADDING: Final = 4
# How a row places its content for the choices of an alignment option.
ALIGN_JUSTIFY: Final = {"left": "start", "center": "center", "right": "end"}


@dataclass(frozen=True, slots=True)
class Look:
    """
    The colors a widget draws with, from its appearance options.

    Ink is the color of everything drawn: text, icons, lines and the frame's outline.
    Paper is what is filled behind the widget when it has a frame; without one the
    widget draws only its content, on whatever lies behind it.
    """

    ink: str
    paper: str
    framed: bool
    radius: int

    @classmethod
    def of(cls, context: WidgetContext) -> Look:
        """Read the look from the options of a widget; the defaults are a plain card."""
        options = context.options
        return cls(
            ink=options.get("color", BLACK),
            paper=options.get("background", WHITE),
            framed=bool(options.get("showFrame", True)),
            radius=int(options.get("cornerRadius", DEFAULT_RADIUS)),
        )

    def frame(self) -> dict[str, Any]:
        """Return the container fields that paint the frame; none when it is off."""
        if not self.framed:
            return {}
        return {
            "background": self.paper,
            "border": self.ink,
            "border_width": 1,
            "radius": self.radius,
        }

    def visible(self, color: str | None) -> str:
        """Return a picked color, or the ink when none is picked or it is the paper."""
        if color is None or (self.framed and color == self.paper):
            return self.ink
        return color

    def highlight(self, color: str, display: DisplayContext) -> str:
        """
        Return the color picked for what needs attention, as the display can show it.

        The renderer draws "accent" in red even on a display without colors, where red
        text turns into a pattern of dots.
        """
        return self.visible(display.accent_color if color == ACCENT else color)

    def message(self, box: Box, message: str) -> dict[str, Any]:
        """Return the frame of a widget with one centered line, for a missing source."""
        size = clamp(min(box.height // 5, box.width // 14), 10, 22)
        room = box.width - 2 * MESSAGE_PADDING + 2
        size = fit_text(message, room, size)
        if text_width(message, size) > room:
            message = one_line(message, room - REACH, size)  # clear of the outline
        text = self.text(message, size=size, align="center", truncate=True)
        return {
            "type": "column",
            "justify": "center",
            # The layout needs a little more width than the text, or it cuts the end.
            "padding": [MESSAGE_PADDING, 1],
            **self.frame(),
            "children": [text],
        }

    def text(self, value: object, **fields: Any) -> dict[str, Any]:
        """Return a text node in ink unless a color is given."""
        return {"type": "text", "value": str(value), "color": self.ink, **fields}

    def icon(self, name: str, **fields: Any) -> dict[str, Any]:
        """Return an icon node in ink unless a color is given."""
        return {"type": "icon", "value": name, "color": self.ink, **fields}

    def divider(self, **fields: Any) -> dict[str, Any]:
        """Return a thin line across the box it is placed in."""
        return {"type": "line", "fill": self.ink, **fields}

    def vertical_divider(self, height: int, **fields: Any) -> dict[str, Any]:
        """Return a one pixel wide line of `height`, for placing between columns."""
        return {
            "type": "rectangle",
            "w": 1,
            "h": height,
            "fill": self.ink,
            "outline": self.ink,
            "width": 0,
            **fields,
        }
