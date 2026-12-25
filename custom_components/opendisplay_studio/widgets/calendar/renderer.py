"""Calendar: events as upcoming days, an agenda, against the hours or as weeks."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    compose,
    earliest,
    next_midnight,
    show_old_data,
)
from custom_components.opendisplay_studio.sdk.changes import is_any_read
from custom_components.opendisplay_studio.sdk.old_data import above_old_data_strip
from custom_components.opendisplay_studio.widgets.calendar import (
    agenda,
    hours,
    upcoming,
    weeks,
)
from custom_components.opendisplay_studio.widgets.calendar.events import collect

if TYPE_CHECKING:
    from datetime import datetime

BY_THE_HOUR: Final = ("day", "week")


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
    if view in BY_THE_HOUR:
        return _render_hours(context, look)
    events = collect(context, look, hide_past=view != "weeks")
    if view == "weeks":
        return weeks.render(context, look, events)
    if view == "agenda":
        return agenda.render(context, look, events)
    return upcoming.render(context, look, events)


def _is_list(context: WidgetContext, look: Look) -> bool:
    """Tell whether the events are a list, as they also are in a frame too small."""
    view = context.options["view"]
    if view in BY_THE_HOUR:
        return not hours.has_room(context, collect(context, look, hide_past=False))
    return bool(view != "weeks")


def next_change(context: WidgetContext) -> datetime | None:
    """
    Return midnight, or before it the end of an event that a list hides then.

    At midnight another day is today, and another day is read. Without a calendar that
    can be read a list is only a message, but the other views have dates.
    """
    if not context.sources["calendars"]:
        return None
    look = Look.of(context)
    is_list = _is_list(above_old_data_strip(context), look)
    if is_list and not is_any_read(context, "calendars"):
        return None
    moments = [next_midnight(context)]
    if is_list and context.options["hidePast"]:
        moments += [event.end for event in collect(context, look, hide_past=True)]
    return earliest(context, moments)


RENDERER = render
NEXT_CHANGE = next_change
