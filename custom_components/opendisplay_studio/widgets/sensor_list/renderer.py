"""Sensor list: the values of several entities, one line each."""

from __future__ import annotations

from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    CUT_MARK,
    REACH,
    Look,
    Reading,
    WidgetContext,
    clamp,
    compose,
    largest_size,
    line_height,
    readings_of,
    show_old_data,
    size_limit,
    text_width,
)

MIN_ROW_HEIGHT: Final = 22
ROW_GAP: Final = 8
MIN_TEXT: Final = 10
# How much of a name a row that gets smaller has room for.
READABLE_LETTERS: Final = 4
# A row this much wider than its frame still looks right.
SPARE: Final = 1


def _needed_width(options: dict[str, Any], value: str, name: str, size: int) -> int:
    """Return the width of a row that shows `name`, which may be a part of the name."""
    widths = [text_width(value, size)]
    if options["showIcon"]:
        widths.append(size)
    # Without a name there is a spacer in its place, with a gap on both sides too.
    widths.append(text_width(name, size) if options["showName"] else 0)
    return sum(widths) + ROW_GAP * (len(widths) + 1)


def _row(
    look: Look, options: dict[str, Any], reading: Reading, size: int
) -> dict[str, Any]:
    """One reading as a line: icon, name, and the value at the right."""
    children: list[dict[str, Any]] = []
    if options["showIcon"]:
        children.append(look.icon(reading.icon, size=size, color=reading.color))
    if options["showName"]:
        children.append(look.text(reading.name, size=size, truncate=True, grow=1))
    else:
        children.append({"type": "spacer"})
    children.append(look.text(reading.text, size=size, color=reading.color))
    return {
        "type": "row",
        "gap": ROW_GAP,
        "padding": [0, ROW_GAP],
        "grow": 1,
        "children": children,
    }


def _loses_something(
    context: WidgetContext, look: Look, row: dict[str, Any], height: int
) -> bool:
    """
    Tell whether a row has no letter of its name left, or a value too high for the row.

    The row is laid out alone, because only the layout knows where it cuts a name and
    where it breaks a value into lines.
    """
    alone = compose(context, {"type": "column", **look.frame(), "children": [row]})
    name, value = [element for element in alone if element["type"] == "text"]
    lines = value["value"].count("\n") + 1
    too_high = lines > 1 and lines * line_height(value["size"]) > height + REACH
    return bool(too_high or name["value"] == CUT_MARK)


def _smaller_row(
    look: Look, options: dict[str, Any], reading: Reading, width: int, usual: int
) -> dict[str, Any]:
    """
    Return the row in the largest text size that leaves room for the start of the name.

    An attribute that is too long for the smallest text is cut.
    """
    name = reading.name
    if len(name) > READABLE_LETTERS:
        name = name[:READABLE_LETTERS] + CUT_MARK
    # The layout counts a little more width than the letters have.
    room = width - REACH
    size = largest_size(
        usual,
        lambda size: _needed_width(options, reading.text, name, size) <= room,
        MIN_TEXT,
    )
    row = _row(look, options, reading, size)
    if reading.is_attribute:
        room_for_value = room - _needed_width(options, "", name, size)
        if text_width(reading.text, size) > room_for_value > 0:
            row["children"][-1] |= {"w": room_for_value, "truncate": True}
    return row


def _fitting_row(
    context: WidgetContext, look: Look, reading: Reading, height: int
) -> dict[str, Any]:
    """
    Return the line of a reading, with smaller text where its value is too long.

    Only that row gets smaller, so one unavailable sensor does not make the whole list
    small. A cut name that still shows a letter is no reason.
    """
    options = context.options
    width = context.box.width
    usual = clamp(height * 6 // 10, MIN_TEXT, size_limit(options, 28))
    row = _row(look, options, reading, usual)
    if options["showName"]:
        too_long = _loses_something(context, look, row, height)
    else:
        too_long = _needed_width(options, reading.text, "", usual) > width + SPARE
    if not too_long:
        return row
    return _smaller_row(look, options, reading, width, usual)


def _list(context: WidgetContext, look: Look, found: list[Reading]) -> dict[str, Any]:
    """Lay out the first readings that fit the frame, one line each."""
    box = context.box
    shown = found[: max(1, box.height // MIN_ROW_HEIGHT)]
    row_height = box.height // len(shown)
    children: list[dict[str, Any]] = []
    for index, reading in enumerate(shown):
        if index and context.options["showDividers"]:
            children.append(look.divider())
        children.append(_fitting_row(context, look, reading, row_height))
    return {"type": "column", **look.frame(), "children": children}


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the picked entities as lines, or say that none is picked."""
    look = Look.of(context)
    found = readings_of(context, look.ink)
    if not found:
        return compose(context, look.message(context.box, context.t("choose_entities")))
    return compose(context, _list(context, look, found))


RENDERER = render
