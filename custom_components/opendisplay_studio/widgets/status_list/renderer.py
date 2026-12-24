"""Status list: what is open, on or unlocked, one line for each entity."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    size_limit,
    text_width,
)
from custom_components.opendisplay_studio.widgets.status_list.activity import is_active

MIN_ROW_HEIGHT: Final = 22
# Columns the user asks for may be narrower than those the widget adds by itself.
MIN_COLUMN_WIDTH: Final = 130
ROOMY_COLUMN_WIDTH: Final = 190
MAX_COLUMNS: Final = 3
GAP: Final = 8
MIN_SIZE: Final = 10
MAX_SIZE: Final = 28
# Names are cut rather than drawn smaller than this.
READABLE_SIZE: Final = 12
COUNTER_SIZE: Final = 12
COUNTER_HEIGHT: Final = 18
# The share of the text that a long state may take from a long name.
STATE_SHARE: Final = 0.6
# Text measured alone wraps when its box is exactly as wide.
SLACK: Final = 4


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
    """How the entries are arranged: the grid, the size of the text, what is left."""

    columns: int
    rows: int
    row_height: int
    size: int
    left_out: int


def _entry(pick: dict[str, Any], data: dict[str, Any]) -> Entry:
    available = data["available"]
    active = available and is_active(data["id"], data["state"], data["device_class"])
    picked = pick.get("activeIcon" if active else "inactiveIcon")
    return Entry(
        name=pick.get("label") or data["name"],
        state=data["display_state"],
        # An icon picked for "closed" would say that an unreadable door is closed.
        icon=picked if picked and available else data["icon"],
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
    icon = size + GAP if context.options["showIcon"] else 0
    return width - icon - 3 * GAP


def _width_of(text: str, size: int) -> int:
    return text_width(text, size) + SLACK


def _state_width(entry: Entry, size: int, room: int) -> int:
    """Return the width of the state: whole, unless a long name needs some of it."""
    left_by_name = room - _width_of(entry.name, size)
    longest = max(left_by_name, round(room * STATE_SHARE))
    return max(1, min(_width_of(entry.state, size), longest))


def _text_size(
    context: WidgetContext, entries: list[Entry], width: int, height: int
) -> int:
    """Return the largest size at which every line fits, but keep it readable."""
    largest = clamp(height * 6 // 10, MIN_SIZE, size_limit(context.options, MAX_SIZE))
    smallest = min(largest, READABLE_SIZE)
    for size in range(largest, smallest, -1):
        room = _text_room(context, width, size)
        if all(
            _width_of(entry.name, size) + _width_of(entry.state, size) <= room
            for entry in entries
        ):
            return size
    return smallest


def _plan(context: WidgetContext, entries: list[Entry], columns: int) -> Plan:
    """Arrange as many entries as fit in this number of columns."""
    height = context.box.height
    rows = max(1, height // MIN_ROW_HEIGHT)
    if len(entries) > rows * columns:
        rows = max(1, (height - COUNTER_HEIGHT) // MIN_ROW_HEIGHT)
        height -= COUNTER_HEIGHT
    rows = min(rows, -(-len(entries) // columns))
    shown = entries[: rows * columns]
    width = _column_width(context, columns)
    return Plan(
        columns=columns,
        rows=rows,
        row_height=height // rows,
        size=_text_size(context, shown, width, height // rows),
        left_out=len(entries) - len(shown),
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
    return max(plans, key=lambda plan: (-plan.left_out, plan.size, -plan.columns))


def _active_color(context: WidgetContext, look: Look) -> str:
    """Return the color of what is active, as this display can show it."""
    color = context.options["activeColor"]
    if color == "accent":
        # The renderer draws "accent" in red even on a display without colors, where
        # red text turns into a pattern of dots.
        color = context.display.accent_color
    return look.visible(color)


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
            w=_state_width(entry, size, _text_room(context, width, size)),
        )
    )
    return {
        "type": "row",
        "gap": GAP,
        "padding": [0, GAP],
        "w": width,
        "children": children,
    }


def _row(
    context: WidgetContext, look: Look, entries: list[Entry], plan: Plan
) -> dict[str, Any]:
    """Return the entries that are next to each other, a line between two of them."""
    children: list[dict[str, Any]] = []
    for entry in entries:
        if children and context.options["showDividers"]:
            children.append(look.vertical_divider(plan.row_height - 1))
        children.append(_line(context, look, entry, plan))
    return {"type": "row", "grow": 1, "children": children}


def _list(context: WidgetContext, look: Look, entries: list[Entry]) -> dict[str, Any]:
    """Lay out the entries in rows from left to right, and count what does not fit."""
    plan = _best_plan(context, entries)
    children: list[dict[str, Any]] = []
    for start in range(0, plan.rows * plan.columns, plan.columns):
        if children and context.options["showDividers"]:
            children.append(look.divider())
        neighbours = entries[start : start + plan.columns]
        children.append(_row(context, look, neighbours, plan))
    if plan.left_out:
        more = look.text(
            context.t("more", count=plan.left_out),
            size=COUNTER_SIZE,
            align="right",
            grow=1,
        )
        children.append(
            {
                "type": "row",
                "h": COUNTER_HEIGHT,
                "padding": [0, GAP],
                "children": [more],
            }
        )
    return {"type": "column", **look.frame(), "children": children}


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
