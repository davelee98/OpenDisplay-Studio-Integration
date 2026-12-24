"""Status list: what is open, on or unlocked, one line for each entity."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    LIST_GAP,
    ListRows,
    Look,
    WidgetContext,
    clamp,
    compose,
    drawable_icon,
    fits_counter,
    list_counter,
    list_rows,
    list_text_size,
    most_important,
    show_old_data,
    text_room,
    value_width,
)
from custom_components.opendisplay_studio.widgets.status_list.activity import is_active

# Columns the user asks for may be narrower than those the widget adds by itself.
MIN_COLUMN_WIDTH: Final = 130
ROOMY_COLUMN_WIDTH: Final = 190
MAX_COLUMNS: Final = 3


@dataclass(frozen=True, slots=True)
class Entry:
    """What one entity shows, and whether it is active or cannot be read."""

    name: str
    state: str
    icon: str
    active: bool
    available: bool


@dataclass(frozen=True, slots=True)
class Plan:
    """How the entries are arranged: which ones, the grid and the size of the text."""

    shown: list[Entry]
    left_out: list[Entry]
    columns: int
    rows: ListRows
    size: int


def _entry(pick: dict[str, Any], data: dict[str, Any]) -> Entry:
    available = data["available"]
    active = available and is_active(data["id"], data["state"], data["device_class"])
    picked = pick.get("activeIcon" if active else "inactiveIcon")
    return Entry(
        name=pick.get("label") or data["name"],
        state=data["display_state"],
        # An icon picked for "closed" would say that an unreadable door is closed.
        icon=drawable_icon(picked, data["icon"]) if available else data["icon"],
        active=active,
        available=available,
    )


def _entries(context: WidgetContext) -> list[Entry]:
    """
    Return the entries to show, in the order they were picked.

    What cannot be read is shown among the active ones too. Without it the list would
    say that all is well.
    """
    entries = [
        _entry(pick, data)
        for pick, data in zip(
            context.sources["entities"], context.data["entities"], strict=True
        )
    ]
    if not context.options["onlyActive"]:
        return entries
    return [entry for entry in entries if entry.active or not entry.available]


def _column_width(context: WidgetContext, columns: int) -> int:
    """Return the width of one column, with a line of a pixel between two of them."""
    return (context.box.width - (columns - 1)) // columns


def _text_room(context: WidgetContext, width: int, size: int) -> int:
    """Return what the name and the state share: the line without icon and gaps."""
    icon = size + LIST_GAP if context.options["showIcon"] else 0
    return width - icon - 3 * LIST_GAP


def _text_size(
    context: WidgetContext, entries: list[Entry], width: int, height: int
) -> int:
    """Return the largest size at which every name and state fits."""

    def fits(size: int) -> bool:
        room = _text_room(context, width, size)
        return all(
            text_room(entry.name, size) + text_room(entry.state, size) <= room
            for entry in entries
        )

    return list_text_size(context.options, height, fits)


def _importance(entry: Entry) -> tuple[bool, bool]:
    """
    Return what gets a place first: what is active, then what cannot be read.

    So an open door is never left out for a closed one.
    """
    return not entry.active, entry.available


def _plan(context: WidgetContext, entries: list[Entry], columns: int) -> Plan:
    """Arrange as many entries as fit in this number of columns."""
    rows = list_rows(context.box.height, -(-len(entries) // columns))
    shown, left_out = most_important(entries, rows.count * columns, _importance)
    width = _column_width(context, columns)
    return Plan(
        shown=shown,
        left_out=left_out,
        columns=columns,
        rows=rows,
        size=_text_size(context, shown, width, rows.height),
    )


def _best_plan(context: WidgetContext, entries: list[Entry]) -> Plan:
    """Use the chosen columns, or those that show the most entries, then the largest."""
    width = context.box.width
    chosen = context.options["columns"]
    if chosen != "auto":
        columns = clamp(int(chosen), 1, max(1, width // MIN_COLUMN_WIDTH))
        return _plan(context, entries, columns)
    most = clamp(width // ROOMY_COLUMN_WIDTH, 1, MAX_COLUMNS)
    plans = [_plan(context, entries, columns) for columns in range(1, most + 1)]
    return max(plans, key=lambda plan: (len(plan.shown), plan.size, -plan.columns))


def _active_color(context: WidgetContext, look: Look) -> str:
    return look.highlight(context.options["activeColor"], context.display)


def _line(
    context: WidgetContext, look: Look, entry: Entry, plan: Plan
) -> dict[str, Any]:
    """Return one entry: its icon, its name and its state at the right."""
    options = context.options
    size = plan.size
    width = _column_width(context, plan.columns)
    color = _active_color(context, look) if entry.active else look.ink
    children: list[dict[str, Any]] = []
    if options["showIcon"]:
        children.append(look.icon(entry.icon, size=size, color=color))
    children.append(look.text(entry.name, size=size, truncate=True, grow=1))
    children.append(
        look.text(
            entry.state,
            size=size,
            color=color,
            align="right",
            truncate=True,
            w=value_width(
                entry.name, entry.state, size, _text_room(context, width, size)
            ),
        )
    )
    return {
        "type": "row",
        "gap": LIST_GAP,
        "padding": [0, LIST_GAP],
        "w": width,
        "children": children,
    }


def _row(
    context: WidgetContext, look: Look, entries: list[Entry], plan: Plan
) -> dict[str, Any]:
    """Return the entries that are next to each other, a line between two of them."""
    children: list[dict[str, Any]] = []
    for entry in entries:
        # A frame of a few pixels has no room for the line.
        if children and context.options["showDividers"] and plan.rows.height > 1:
            children.append(look.vertical_divider(plan.rows.height - 1))
        children.append(_line(context, look, entry, plan))
    return {"type": "row", "grow": 1, "children": children}


def _counter_text(context: WidgetContext, plan: Plan) -> str:
    """Return how many entries are left out, and how many of them matter."""
    active = sum(entry.active for entry in plan.left_out)
    unreadable = sum(not entry.available for entry in plan.left_out)
    text = context.t("more", count=len(plan.left_out))
    if active:
        text += ", " + context.t("more_active", count=active)
    if unreadable:
        longer = text + ", " + context.t("more_unavailable", count=unreadable)
        if not active or fits_counter(longer, context.box.width):
            return longer
    return text


def _counter(context: WidgetContext, look: Look, plan: Plan) -> dict[str, Any]:
    """Return the last line, in the color of what is active if some of that is left."""
    any_active = any(entry.active for entry in plan.left_out)
    color = _active_color(context, look) if any_active else look.ink
    return list_counter(look, _counter_text(context, plan), context.box.width, color)


def _list(context: WidgetContext, look: Look, entries: list[Entry]) -> dict[str, Any]:
    """Lay out the entries in rows from left to right, and count what does not fit."""
    plan = _best_plan(context, entries)
    children: list[dict[str, Any]] = []
    for start in range(0, plan.rows.count * plan.columns, plan.columns):
        if children and context.options["showDividers"]:
            children.append(look.divider())
        neighbours = plan.shown[start : start + plan.columns]
        children.append(_row(context, look, neighbours, plan))
    if plan.rows.has_counter:
        children.append(_counter(context, look, plan))
    return {"type": "column", **look.frame(), "children": children}


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the picked entities, or say that none is picked or none is active."""
    look = Look.of(context)
    if not context.sources["entities"]:
        return compose(context, look.message(context.box, context.t("choose_entities")))
    entries = _entries(context)
    if not entries:
        message = context.options["emptyText"] or context.t("nothing_active")
        return compose(context, look.message(context.box, message))
    return compose(context, _list(context, look, entries))


RENDERER = render
