"""Energy overview: solar, grid, battery and home, now and today."""

from __future__ import annotations

from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    largest_size,
    line_height,
    show_old_data,
    text_width,
    wrap,
)
from custom_components.opendisplay_studio.widgets.energy_overview.amounts import (
    OPTIONS,
    fields_of,
)
from custom_components.opendisplay_studio.widgets.energy_overview.plans import (
    Content,
    best_plan,
)

MIN_PADDING: Final = 4
MAX_PADDING: Final = 10
MIN_MESSAGE: Final = 10
MAX_MESSAGE: Final = 22


def _padding(context: WidgetContext) -> int:
    shorter = min(context.box.width, context.box.height)
    return clamp(shorter // 24, MIN_PADDING, MAX_PADDING)


def _message(context: WidgetContext, look: Look, message: str) -> dict[str, Any]:
    """Return a message on as many lines as it needs."""
    box = context.box
    padding = _padding(context)
    width, height = box.width - 2 * padding, box.height - 2 * padding

    def fits(size: int) -> bool:
        lines = wrap(message, width, size)
        # A word that is wider than the frame would be cut.
        is_whole = "".join(lines).replace(" ", "") == message.replace(" ", "")
        return is_whole and len(lines) * line_height(size) <= height

    largest = clamp(min(box.height // 5, box.width // 14), MIN_MESSAGE, MAX_MESSAGE)
    size = largest_size(largest, fits, MIN_MESSAGE)
    lines = wrap(message, width, size)[: max(1, height // line_height(size))]
    return {
        "type": "column",
        "justify": "center",
        "align": "center",
        **look.frame(),
        "children": [
            look.text(line, size=size, align="center", w=text_width(line, size) + size)
            for line in lines
        ],
    }


def _missing(context: WidgetContext) -> str | None:
    """Return what to say instead of the numbers, or None when there are some."""
    data = context.data["energy"][0]
    if data.get("missing"):
        return context.t("unavailable")
    if not data["configured"]:
        return context.t("set_up")
    return None


def _reason_for_nothing(context: WidgetContext) -> str:
    """Return the key of the text for a home without any of the chosen numbers."""
    options = context.options
    has_field = any(options[option] for option in OPTIONS.values())
    if not has_field or not (options["showNow"] or options["showToday"]):
        return "nothing_chosen"
    return "unavailable" if options["showToday"] else "no_power_sensors"


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw what the home has, or say what is missing."""
    look = Look.of(context)
    if (message := _missing(context)) is not None:
        return compose(context, _message(context, look, message))
    fields = fields_of(context)
    if not fields:
        message = context.t(_reason_for_nothing(context))
        return compose(context, _message(context, look, message))
    padding = _padding(context)
    content = Content(
        fields=fields,
        width=context.box.width - 2 * padding,
        height=context.box.height - 2 * padding,
        now=context.t("now"),
        today=context.t("today"),
    )
    plan = best_plan(content)
    if plan is None:
        return compose(context, {"type": "column", **look.frame(), "children": []})
    root = {**plan.draw(look), "padding": padding, **look.frame()}
    return compose(context, root)


RENDERER = render
