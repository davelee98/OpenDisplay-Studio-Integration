"""Calendar: events as upcoming days, an agenda, against the hours or as weeks."""

from __future__ import annotations

from typing import Any

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    compose,
    show_old_data,
)
from custom_components.opendisplay_studio.widgets.calendar import (
    agenda,
    hours,
    upcoming,
    weeks,
)
from custom_components.opendisplay_studio.widgets.calendar.events import collect


def _render_hours(context: WidgetContext, look: Look) -> list[dict[str, Any]]:
    """Draw the day or week against the hours, or its agenda in a small frame."""
    elements = hours.render(context, look, collect(context, look, hide_past=False))
    if elements is not None:
        return elements
    return agenda.render(context, look, collect(context, look, hide_past=True))


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the view the options ask for, or say that no calendar is picked."""
    look = Look.of(context)
    if not context.sources["calendars"]:
        return compose(
            context, look.message(context.box, context.t("choose_calendars"))
        )
    view = context.options["view"]
    if view in ("day", "week"):
        return _render_hours(context, look)
    events = collect(context, look, hide_past=view != "weeks")
    if view == "weeks":
        return weeks.render(context, look, events)
    if view == "agenda":
        return agenda.render(context, look, events)
    return upcoming.render(context, look, events)


RENDERER = render
