"""Sensor list: the values of several entities, one line each."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    BAR_HEIGHT_SHARE,
    CUT_MARK,
    MIN_WIDTH_WITH_BARS,
    REACH,
    Look,
    Reading,
    WidgetContext,
    bar,
    bar_share,
    bar_text_width,
    clamp,
    compose,
    largest_size,
    line_height,
    list_text_size,
    readings_of,
    scale_of,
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
# A bar gets a fifth of the width before the text gets smaller, and at most two fifths.
MIN_BAR: Final = 24
USUAL_BAR_SHARE: Final = 0.2
LONGEST_BAR_SHARE: Final = 0.4


@dataclass(frozen=True, slots=True)
class Bars:
    """The bars of a list: where each one ends, and what they have in common."""

    shares: list[int | None]
    size: int
    length: int
    name_width: int
    value_width: int


def _start_of(name: str) -> str:
    """Return the least of a name that a row has to show."""
    if len(name) <= READABLE_LETTERS:
        return name
    return name[:READABLE_LETTERS] + CUT_MARK


def _needed_width(options: dict[str, Any], value: str, name: str, size: int) -> int:
    """Return the width of a row that shows `name`, which may be a part of the name."""
    widths = [text_width(value, size)]
    if options["showIcon"]:
        widths.append(size)
    # Without a name there is a spacer in its place, with a gap on both sides too.
    widths.append(text_width(name, size) if options["showName"] else 0)
    return sum(widths) + ROW_GAP * (len(widths) + 1)


def _row(
    look: Look,
    options: dict[str, Any],
    reading: Reading,
    size: int,
    *before_value: dict[str, Any],
) -> dict[str, Any]:
    """One reading as a line: icon, name, and the value at the right."""
    children: list[dict[str, Any]] = []
    if options["showIcon"]:
        children.append(look.icon(reading.icon, size=size, color=reading.color))
    if options["showName"]:
        children.append(look.text(reading.name, size=size, truncate=True, grow=1))
    else:
        children.append({"type": "spacer"})
    children += before_value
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
    name = _start_of(reading.name)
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
    context: WidgetContext, look: Look, reading: Reading, height: int, usual: int
) -> dict[str, Any]:
    """
    Return the line of a reading, with smaller text where its value is too long.

    Only that row gets smaller, so one unavailable sensor does not make the whole list
    small. A cut name that still shows a letter is no reason.
    """
    options = context.options
    width = context.box.width
    row = _row(look, options, reading, usual)
    if options["showName"]:
        too_long = _loses_something(context, look, row, height)
    else:
        too_long = _needed_width(options, reading.text, "", usual) > width + SPARE
    if not too_long:
        return row
    return _smaller_row(look, options, reading, width, usual)


def _bars(
    context: WidgetContext, readings: list[Reading], row_height: int
) -> Bars | None:
    """
    Plan the bars beside the values, None when there are none or no room for them.

    All rows with a number get the same text size, and their values the same width, so
    that the bars line up.
    """
    options, width = context.options, context.box.width
    if not options["showBars"] or width < MIN_WIDTH_WITH_BARS:
        return None
    scale = scale_of(options)
    entities = context.data["entities"][: len(readings)]
    shares = [bar_share(entity["state"], scale) for entity in entities]
    measured = [
        reading
        for reading, share in zip(readings, shares, strict=True)
        if share is not None
    ]
    if not measured:
        return None

    def value_width(size: int) -> int:
        return max(bar_text_width(reading.text, size) for reading in measured)

    def room_beside_value(size: int) -> int:
        """Return what a row has left for its name and its bar."""
        taken = _needed_width(options, "", "", size) + value_width(size)
        return width - taken - ROW_GAP

    def room(name: str, size: int) -> int:
        """Return what a row with this name has left for its bar."""
        name_width = bar_text_width(name, size) if options["showName"] else 0
        return room_beside_value(size) - name_width

    def has_room(size: int) -> bool:
        """Return whether every row has the start of its name and a short bar."""
        return all(room(_start_of(r.name), size) >= MIN_BAR for r in measured)

    usual = max(MIN_BAR, round(width * USUAL_BAR_SHARE))
    size = list_text_size(
        options,
        row_height,
        lambda size: all(room(reading.name, size) >= usual for reading in measured),
    )
    size = largest_size(size, has_room, MIN_TEXT)
    if not has_room(size):
        return None
    if options["showName"]:
        left = min(room(reading.name, size) for reading in measured)
        length = clamp(left, MIN_BAR, round(width * LONGEST_BAR_SHARE))
    else:
        length = room("", size)
    name_width = room_beside_value(size) - length
    return Bars(shares, size, length, name_width, value_width(size))


def _bar_row(
    context: WidgetContext, look: Look, reading: Reading, share: int, bars: Bars
) -> dict[str, Any]:
    """Return the line of a reading with its bar, in the color of the value."""
    drawn = bar(
        look,
        share,
        color=look.highlight(reading.color, context.display),
        w=bars.length,
        h=round(bars.size * BAR_HEIGHT_SHARE),
    )
    row = _row(look, context.options, reading, bars.size, drawn)
    if context.options["showName"]:
        # Without a width the layout takes some from all three when a name is long.
        row["children"][-3]["w"] = bars.name_width
    row["children"][-1] |= {"w": bars.value_width, "align": "right"}
    return row


def _list(context: WidgetContext, look: Look, found: list[Reading]) -> dict[str, Any]:
    """Lay out the first readings that fit the frame, one line each."""
    box = context.box
    shown = found[: max(1, box.height // MIN_ROW_HEIGHT)]
    row_height = box.height // len(shown)
    limit = size_limit(context.options, 28)
    usual = clamp(row_height * 6 // 10, MIN_TEXT, limit)
    bars = _bars(context, shown, row_height)
    if bars:
        usual = min(usual, bars.size)
    children: list[dict[str, Any]] = []
    for index, reading in enumerate(shown):
        if index and context.options["showDividers"]:
            children.append(look.divider())
        share = bars.shares[index] if bars else None
        if bars and share is not None:
            children.append(_bar_row(context, look, reading, share, bars))
        else:
            children.append(_fitting_row(context, look, reading, row_height, usual))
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
