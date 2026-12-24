"""Section title: one line of text as a heading, with an icon and a line under it."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    ALIGN_JUSTIFY,
    SIZE_SCALE,
    Look,
    WidgetContext,
    clamp,
    compose,
    drawable_icon,
    largest_size,
    line_height,
    spare_width,
    text_width,
    truncate,
)
from custom_components.opendisplay_studio.sdk.fitting import ELLIPSIS, MIN_TEXT

# A long title is cut rather than drawn smaller than this.
READABLE_TEXT: Final = 12
# These follow the size of the text.
ICON_SHARE: Final = 1.1
ICON_GAP_SHARE: Final = 0.25
LINE_GAP_SHARE: Final = 0.1
LINE_WIDTH_SHARE: Final = 0.07


@dataclass(frozen=True, slots=True)
class Heading:
    """What a heading shows, and how much room it needs at a size of its text."""

    title: str
    icon: str
    has_line: bool

    def icon_side(self, size: int) -> int:
        """Return the width and height of the icon, never higher than the text."""
        return min(round(size * ICON_SHARE), line_height(size))

    def icon_room(self, size: int) -> int:
        """Return the width in front of the text: the icon and the space after it."""
        return self.icon_side(size) + _share(size, ICON_GAP_SHARE) if self.icon else 0

    def width(self, size: int) -> int:
        """Return the width that the icon and the whole title need."""
        return self.icon_room(size) + _text_room(self.title, size)

    def smallest_width(self) -> int:
        """Return the width below which nothing of the title is left."""
        return self.icon_room(MIN_TEXT) + _text_room(ELLIPSIS, MIN_TEXT)

    def height(self, size: int) -> int:
        """Return the height that the text and the line under it need."""
        if not self.has_line:
            return line_height(size)
        line = _share(size, LINE_GAP_SHARE) + _share(size, LINE_WIDTH_SHARE)
        return line_height(size) + line


def _text_room(value: str, size: int) -> int:
    """Return the width of a box in which `value` stays on one line."""
    return text_width(value, size) + spare_width(size)


def _share(size: int, share: float) -> int:
    return max(1, round(size * share))


def _heading(context: WidgetContext) -> Heading:
    """Return the heading of the options; line breaks in the text become spaces."""
    options = context.options
    return Heading(
        title=" ".join(options["text"].split()) or context.t("title"),
        icon=drawable_icon(options["icon"], ""),
        has_line=options["showLine"],
    )


def _reduced(heading: Heading, width: int, height: int) -> Heading | None:
    """
    Return the heading without what has no room at the smallest size.

    The line and the icon give way to the text. None is returned if the text has no
    room either.
    """
    if heading.height(MIN_TEXT) > height:
        heading = replace(heading, has_line=False)
    if heading.smallest_width() > width:
        heading = replace(heading, icon="")
    if heading.height(MIN_TEXT) > height or heading.smallest_width() > width:
        return None
    return heading


def _text_size(heading: Heading, width: int, height: int, scale: float) -> int:
    """
    Return the size of the text: as the height allows, smaller for a long title.

    The chosen scale counts before the width does, so titles of different lengths in
    frames of the same height have the same size as long as they fit.
    """
    tallest = largest_size(
        height, lambda size: heading.height(size) <= height, MIN_TEXT
    )
    largest = max(min(tallest, READABLE_TEXT), round(tallest * scale))
    smallest = min(largest, READABLE_TEXT)
    # Measuring a very long title is slow, so it is not tried at larger sizes.
    if heading.width(smallest) > width:
        return smallest
    return largest_size(largest, lambda size: heading.width(size) <= width, smallest)


def _nodes(
    context: WidgetContext, look: Look, width: int, height: int
) -> list[dict[str, Any]]:
    """Return the title with its icon, and the line, one above the other."""
    heading = _reduced(_heading(context), width, height)
    if heading is None:
        return []
    options = context.options
    size = _text_size(heading, width, height, SIZE_SCALE[options["size"]])
    room = width - heading.icon_room(size) - spare_width(size)
    title = truncate(heading.title, room, size)
    text = look.text(
        title,
        size=size,
        align=options["align"],
        w=_text_room(title, size),
        h=line_height(size),
    )
    children = [text]
    if heading.icon:
        children.insert(0, look.icon(heading.icon, size=heading.icon_side(size)))
    row = {
        "type": "row",
        "h": line_height(size),
        "gap": _share(size, ICON_GAP_SHARE),
        "justify": ALIGN_JUSTIFY[options["align"]],
        "align": "center",
        "children": children,
    }
    if not heading.has_line:
        return [row]
    thickness = _share(size, LINE_WIDTH_SHARE)
    gap = {"type": "spacer", "h": _share(size, LINE_GAP_SHARE), "grow": 0}
    return [row, gap, look.divider(width=thickness, h=thickness)]


def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the heading in the middle of the height, at the chosen side."""
    look = Look.of(context)
    box = context.box
    above, beside = clamp(box.height // 12, 2, 16), clamp(box.height // 6, 4, 16)
    # Close to the frame, the line under the title would look like a second frame.
    below = 2 * above if context.options["showLine"] and look.framed else above
    width, height = max(1, box.width - 2 * beside), max(1, box.height - above - below)
    root = {
        "type": "column",
        "justify": "center",
        "padding": [above, beside, below, beside],
        **look.frame(),
        "children": _nodes(context, look, width, height),
    }
    return compose(context, root)


RENDERER = render
