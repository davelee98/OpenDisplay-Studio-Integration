"""Battery overview: the charge of many batteries, one line each, the lowest first."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    LIST_GAP,
    ListRows,
    Look,
    WidgetContext,
    clamp,
    compose,
    fits_counter,
    list_counter,
    list_rows,
    list_text_size,
    most_important,
    number_of,
    show_old_data,
    state_word,
    text_room,
    value_width,
    without_line_breaks,
)

BATTERY_CLASS: Final = "battery"
UNAVAILABLE: Final = "unavailable"
UNKNOWN: Final = "unknown"
FULL: Final = 100
WARNING_ICON: Final = "alert"
# A narrower frame has no room for bars and warning signs beside the percentages.
MIN_WIDTH_WITH_BARS: Final = 120
MIN_BAR: Final = 24
MAX_BAR: Final = 140
BAR_HEIGHT_SHARE: Final = 0.6


@dataclass(frozen=True, slots=True)
class Battery:
    """
    What one battery shows.

    It has no level when it only says whether it is low, or when it cannot be read.
    """

    name: str
    caption: str
    level: int | None
    low: bool
    readable: bool


@dataclass(frozen=True, slots=True)
class Plan:
    """Which batteries are shown, in how many rows, and the size of text and bars."""

    shown: list[Battery]
    left_out: list[Battery]
    rows: ListRows
    size: int
    bar_width: int


def _level(state: str) -> int | None:
    """
    Return the charge in percent, or None when the state is not one.

    More than 100 counts as full. Some devices report -1 when they do not know their
    charge, and such a battery must not look empty.
    """
    number = number_of(state)
    if number is None or not math.isfinite(number) or number < 0:
        return None
    return min(round(number), FULL)


def _name(pick: dict[str, Any], data: dict[str, Any]) -> str:
    """Return the label or else the name of the entity, on a single line."""
    return without_line_breaks(pick.get("label", "")) or without_line_breaks(
        data["name"]
    )


def _battery(
    context: WidgetContext, pick: dict[str, Any], data: dict[str, Any]
) -> Battery:
    name, state = _name(pick, data), data["state"]
    level = _level(state)
    if level is not None:
        # Compared as drawn, so that no battery is "20%" once with a warning and once
        # without.
        low = level <= context.options["lowLevel"]
        return Battery(name, f"{level}%", level, low=low, readable=True)
    if data["device_class"] == BATTERY_CLASS and state in {"on", "off"}:
        low = state == "on"
        caption = context.t("low" if low else "ok")
        return Battery(name, caption, None, low=low, readable=True)
    problem = UNAVAILABLE if state == UNAVAILABLE else UNKNOWN
    caption = state_word(problem, context.language) or problem
    return Battery(name, caption, None, low=False, readable=False)


def _batteries(context: WidgetContext) -> list[Battery]:
    """Return the batteries in the order in which they are shown."""
    batteries = [
        _battery(context, pick, data)
        for pick, data in zip(
            context.sources["entities"], context.data["entities"], strict=True
        )
    ]
    if context.options["sortLowest"]:
        batteries.sort(key=_urgency)
    return batteries


def _urgency(battery: Battery) -> tuple[int, int]:
    """
    Return what comes first: low batteries, those that cannot be read, then the rest.

    In each group the lowest comes first. One that only says "low" or "OK" could have
    any level of its group, so it is the first of the low ones or the last of the rest.
    """
    if battery.low:
        return 0, -1 if battery.level is None else battery.level
    if not battery.readable:
        return 1, 0
    return 2, FULL + 1 if battery.level is None else battery.level


def _percentage_width(size: int) -> int:
    """Return the width that all percentages get, so that their bars line up."""
    return max(text_room("100%", size), text_room("88%", size))


def _has_bars(context: WidgetContext) -> bool:
    return context.box.width >= MIN_WIDTH_WITH_BARS


def _room_beside(context: WidgetContext, battery: Battery, size: int) -> int:
    """Return the width left for the name, the bar and a caption in words."""
    width = context.box.width - 3 * LIST_GAP
    if battery.low and _has_bars(context):
        width -= size + LIST_GAP
    if battery.level is not None:
        width -= _percentage_width(size)
    return width


def _min_bar(context: WidgetContext) -> int:
    return clamp(context.box.width // 8, MIN_BAR, MAX_BAR // 2)


def _bar_width(context: WidgetContext, batteries: list[Battery], size: int) -> int:
    """Return the longest bar that leaves every name whole, within limits."""
    left = [
        _room_beside(context, battery, size) - text_room(battery.name, size) - LIST_GAP
        for battery in batteries
        if battery.level is not None
    ]
    shortest = _min_bar(context)
    longest = clamp(context.box.width // 4, shortest, MAX_BAR)
    return clamp(min(left, default=shortest), shortest, longest)


def _text_size(
    context: WidgetContext, batteries: list[Battery], row_height: int
) -> int:
    """Return the largest size at which every line fits beside the shortest bar."""
    bar = _min_bar(context) + LIST_GAP if _has_bars(context) else 0

    def fits(size: int) -> bool:
        return all(
            text_room(battery.name, size)
            + (text_room(battery.caption, size) if battery.level is None else bar)
            <= _room_beside(context, battery, size)
            for battery in batteries
        )

    return list_text_size(context.options, row_height, fits)


def _plan(context: WidgetContext, batteries: list[Battery]) -> Plan:
    """Arrange as many batteries as fit and are allowed, the most urgent ones."""
    most = context.options["maxRows"]
    rows = list_rows(
        context.box.height, len(batteries), None if most is None else int(most)
    )
    shown, left_out = most_important(batteries, rows.count, _urgency)
    size = _text_size(context, shown, rows.height)
    return Plan(shown, left_out, rows, size, _bar_width(context, shown, size))


def _bar(look: Look, battery: Battery, plan: Plan, color: str) -> dict[str, Any]:
    """Return the bar that is filled as far as the battery is."""
    return {
        "type": "progress_bar",
        "w": plan.bar_width,
        "h": round(plan.size * BAR_HEIGHT_SHARE),
        "progress": battery.level,
        "fill": color,
        # Without a frame nobody knows the color behind the bar.
        "background": look.paper if look.framed else None,
        "outline": look.ink,
    }


def _caption(
    context: WidgetContext, look: Look, battery: Battery, size: int, color: str
) -> dict[str, Any]:
    """Return the percentage, or the words that take the place of it and the bar."""
    if battery.level is None:
        room = _room_beside(context, battery, size)
        width = value_width(battery.name, battery.caption, size, room)
    else:
        width = _percentage_width(size)
    return look.text(
        battery.caption, size=size, color=color, align="right", truncate=True, w=width
    )


def _row(
    context: WidgetContext, look: Look, battery: Battery, plan: Plan
) -> dict[str, Any]:
    """Return one battery: its name, a warning sign if it is low, its bar and charge."""
    size = plan.size
    color = _alert_color(context, look) if battery.low else look.ink
    children = [look.text(battery.name, size=size, truncate=True, grow=1)]
    if battery.low and _has_bars(context):
        # Many displays have no color to warn with.
        children.append(look.icon(WARNING_ICON, size=size, color=color))
    if battery.level is not None and _has_bars(context):
        children.append(_bar(look, battery, plan, color))
    children.append(_caption(context, look, battery, size, color))
    return {
        "type": "row",
        "gap": LIST_GAP,
        "padding": [0, LIST_GAP],
        "grow": 1,
        "children": children,
    }


def _alert_color(context: WidgetContext, look: Look) -> str:
    return look.highlight(context.options["alertColor"], context.display)


def _counter_text(context: WidgetContext, left_out: list[Battery]) -> str:
    """Return how many batteries are left out, and how many of them need attention."""
    more = context.t("more", count=len(left_out))
    low = sum(battery.low for battery in left_out)
    unreadable = sum(not battery.readable for battery in left_out)
    parts = [more]
    if low:
        parts.append(context.t("more_low", count=low))
    if unreadable:
        parts.append(context.t("more_unavailable", count=unreadable))
    text = ", ".join(parts)
    if len(parts) == 1 or fits_counter(text, context.box.width):
        return text
    return f"{more}, {context.t('more_to_check', count=low + unreadable)}"


def _list(
    context: WidgetContext, look: Look, batteries: list[Battery]
) -> dict[str, Any]:
    """Lay out the batteries one below the other, and count what does not fit."""
    plan = _plan(context, batteries)
    children: list[dict[str, Any]] = []
    for battery in plan.shown:
        if children and context.options["showDividers"]:
            children.append(look.divider())
        children.append(_row(context, look, battery, plan))
    if plan.rows.has_counter:
        any_low = any(battery.low for battery in plan.left_out)
        color = _alert_color(context, look) if any_low else look.ink
        text = _counter_text(context, plan.left_out)
        children.append(list_counter(look, text, context.box.width, color))
    return {"type": "column", **look.frame(), "children": children}


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the picked batteries, or say that none is picked."""
    look = Look.of(context)
    if not context.sources["entities"]:
        message = context.t("choose_batteries")
        return compose(context, look.message(context.box, message))
    return compose(context, _list(context, look, _batteries(context)))


RENDERER = render
