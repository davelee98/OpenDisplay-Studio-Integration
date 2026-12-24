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
    readings_of,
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


def _needed_width(
    options: dict[str, Any], reading: Reading, name: str, size: int
) -> int:
    """Return the width of a row that shows `name`, which may be a part of the name."""
    widths = [text_width(reading.text, size)]
    if options["showIcon"]:
        widths.append(size)
    # Without a name there is a spacer in its place, with a gap on both sides too.
    widths.append(text_width(name, size) if options["showName"] else 0)
    return sum(widths) + ROW_GAP * (len(widths) + 1)


def _row_size(options: dict[str, Any], reading: Reading, width: int, usual: int) -> int:
    """
    Return the text size of a row, smaller than `usual` where its value is too long.

    Only a row without room for even the dots of a cut name gets smaller, and only that
    row, so one unavailable sensor does not make the whole list small.
    """
    if _needed_width(options, reading, CUT_MARK, usual) <= width + SPARE:
        return usual
    name = reading.name
    if len(name) > READABLE_LETTERS:
        name = name[:READABLE_LETTERS] + CUT_MARK
    # The layout counts a little more width than the letters have.
    room = width - REACH
    return largest_size(
        usual,
        lambda size: _needed_width(options, reading, name, size) <= room,
        MIN_TEXT,
    )


def _row(
    context: WidgetContext, look: Look, reading: Reading, height: int
) -> dict[str, Any]:
    """One reading as a line: icon, name, and the value at the right."""
    options = context.options
    usual = clamp(height * 6 // 10, MIN_TEXT, size_limit(options, 28))
    size = _row_size(options, reading, context.box.width, usual)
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


def _list(context: WidgetContext, look: Look, found: list[Reading]) -> dict[str, Any]:
    """Lay out the first readings that fit the frame, one line each."""
    box = context.box
    shown = found[: max(1, box.height // MIN_ROW_HEIGHT)]
    row_height = box.height // len(shown)
    children: list[dict[str, Any]] = []
    for index, reading in enumerate(shown):
        if index and context.options["showDividers"]:
            children.append(look.divider())
        children.append(_row(context, look, reading, row_height))
    return {"type": "column", **look.frame(), "children": children}


def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the picked entities as lines, or say that none is picked."""
    look = Look.of(context)
    found = readings_of(context, look.ink)
    if not found:
        return compose(context, look.message(context.box, context.t("choose_entities")))
    return compose(context, _list(context, look, found))


RENDERER = render
