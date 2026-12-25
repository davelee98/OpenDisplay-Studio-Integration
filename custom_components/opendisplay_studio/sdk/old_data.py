"""Reserve a strip below an Inklet when a provider used earlier data."""

from __future__ import annotations

from dataclasses import replace
from functools import wraps
from typing import TYPE_CHECKING, Any

from custom_components.opendisplay_studio.odl import WidgetContext, clamp

from .compose import compose
from .fitting import MIN_TEXT, line_height, line_width
from .look import BLACK, WHITE, Look

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.widgets import WidgetRenderer

GAP = 3


def _strip(context: WidgetContext) -> list[dict[str, Any]]:
    box = context.box
    look = Look.of(context)
    # A solid backing keeps the warning legible even on a transparent Inklet.
    ink, paper = (BLACK, WHITE) if look.ink == WHITE else (WHITE, BLACK)
    size = min(box.width, box.height - 2)
    children = [look.icon("clock-alert-outline", size=size, color=ink)]
    label = context.t("old_data")
    for font_size in range(min(16, size), MIN_TEXT - 1, -1):
        if (
            line_height(font_size) <= size
            and line_width(label, font_size) + size + 3 * GAP <= box.width
        ):
            children.append(look.text(label, size=font_size, color=ink))
            break
    return compose(
        context,
        {
            "type": "row",
            "background": paper,
            "align": "center",
            "justify": "center",
            "gap": GAP,
            "children": children,
        },
    )


def above_old_data_strip(context: WidgetContext) -> WidgetContext:
    """Return the context that a renderer with `show_old_data` gets for its content."""
    if not any(context.old_data_from(key) for key in context.old_data):
        return context
    box = context.box
    # Leave at least half the height for the content on very small displays.
    height = min(box.height // 2, clamp(box.height // 6, 17, 24))
    if height < 4:
        return context
    return replace(context, box=replace(box, height=box.height - height))


def show_old_data(renderer: WidgetRenderer) -> WidgetRenderer:
    """Draw one clock and a label where it fits, leaving the rest for the renderer."""

    @wraps(renderer)
    def render(context: WidgetContext) -> list[dict[str, Any]]:
        content = above_old_data_strip(context)
        elements = renderer(content)
        box, body = context.box, content.box
        if body == box:
            return elements
        strip = replace(box, y=body.bottom, height=box.height - body.height)
        return elements + _strip(replace(context, box=strip))

    return render
