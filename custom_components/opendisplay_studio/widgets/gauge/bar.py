"""The style "Bar" of the gauge: a bar that lies or stands, with its texts around it."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    REACH,
    Look,
    Reading,
    Span,
    WidgetContext,
    bar_text_width,
    clamp,
    colored_bar,
    fit_height,
    largest_size,
    line_height,
    widest_digits,
)

HORIZONTAL: Final = "horizontal"
VERTICAL: Final = "vertical"
MIN_TEXT: Final = 10
MAX_NAME: Final = 24
MAX_LIMIT: Final = 20
MAX_VALUE: Final = 96
MIN_THICKNESS: Final = 8
MAX_THICKNESS: Final = 56
GAP: Final = 6
# In a frame this much wider than high, the name and the value share a line.
FLAT_RATIO: Final = 3
# How much of a line the value may take from a name beside it.
VALUE_SHARE: Final = 0.6
# A standing bar is at least this many times as high as it is thick.
STANDING_RATIO: Final = 3


@dataclass(frozen=True, slots=True)
class BarGauge:
    """What the gauge shows. Without a value it has no bar, only its texts."""

    reading: Reading
    value: float | None
    scale: tuple[float, float]
    spans: list[Span]
    # The lowest and the highest value as they are written.
    ends: tuple[str, str]


@dataclass(frozen=True, slots=True)
class Room:
    """The room inside the frame, and which of the texts around the bar are drawn."""

    width: int
    height: int
    name: bool
    value: bool
    limits: bool
    # Whether the value may be cut, when it is whole nowhere.
    cut: bool = False

    @property
    def name_size(self) -> int:
        """Return the size of the name."""
        return clamp(min(self.height // 7, self.width // 10), MIN_TEXT, MAX_NAME)

    @property
    def limit_size(self) -> int:
        """Return the size of the lowest and the highest value."""
        return clamp(min(self.height // 9, self.width // 8), MIN_TEXT, MAX_LIMIT)


type Nodes = list[dict[str, Any]]


def _name(look: Look, gauge: BarGauge, size: int, **fields: Any) -> dict[str, Any]:
    return look.text(gauge.reading.name, size=size, truncate=True, **fields)


def _value(look: Look, gauge: BarGauge, size: int, **fields: Any) -> dict[str, Any]:
    reading = gauge.reading
    return look.text(
        reading.text, size=size, color=reading.color, truncate=True, **fields
    )


def _value_size(gauge: BarGauge, width: int, height: int) -> int | None:
    """
    Return the largest size of the value, None when it has no room at all.

    It depends on how long the value is and not on which digits it has.
    """
    if line_height(MIN_TEXT) > height + REACH:
        return None
    highest = fit_height(height, MAX_VALUE)
    text = gauge.reading.text
    return largest_size(
        highest,
        lambda size: bar_text_width(widest_digits(text, size), size) <= width,
        MIN_TEXT,
    )


def _is_shown(gauge: BarGauge, room: Room, size: int, width: int) -> bool:
    """Return whether the value is whole in this width, or may be cut."""
    return room.cut or bar_text_width(gauge.reading.text, size) <= width


def _texts(look: Look, gauge: BarGauge, room: Room) -> tuple[Nodes, bool]:
    """Return the name over the value, and whether both have enough room."""
    nodes: Nodes = []
    height = room.height
    if room.name:
        nodes.append(_name(look, gauge, room.name_size, align="center"))
        height -= line_height(room.name_size) + GAP
    if not room.value:
        return nodes, height >= 0
    size = _value_size(gauge, room.width, height)
    if size is None:
        return nodes, False
    nodes.append(_value(look, gauge, size, align="center"))
    return nodes, _is_shown(gauge, room, size, room.width)


def _bar(look: Look, gauge: BarGauge, value: float, **fields: Any) -> dict[str, Any]:
    return colored_bar(look, value, gauge.scale, gauge.spans, **fields)


def _lying(look: Look, gauge: BarGauge, value: float, room: Room) -> tuple[Nodes, bool]:
    """Return the texts over a lying bar, and the limits under its ends."""
    share = 6 if room.value else 3
    thickness = clamp(room.height // share, MIN_THICKNESS, MAX_THICKNESS)
    height = room.height - thickness
    if room.limits:
        height -= line_height(room.limit_size) + GAP
    if room.name or room.value:
        height -= GAP
    above = replace(room, height=height)
    if room.width >= FLAT_RATIO * room.height and room.name and room.value:
        texts, fits = _line(look, gauge, above)
    else:
        texts, fits = _texts(look, gauge, above)
    nodes = [*texts, _bar(look, gauge, value, h=thickness)]
    if room.limits:
        low, high = (look.text(end, size=room.limit_size) for end in gauge.ends)
        nodes.append(
            {"type": "row", "justify": "space-between", "children": [low, high]}
        )
        ends_width = sum(bar_text_width(end, room.limit_size) for end in gauge.ends)
        fits = fits and ends_width + 2 * GAP <= room.width
    return nodes, fits


def _line(look: Look, gauge: BarGauge, room: Room) -> tuple[Nodes, bool]:
    """Return the name and the value beside each other, in one line."""
    longest = round(room.width * VALUE_SHARE)
    size = _value_size(gauge, longest, room.height)
    if size is None:
        return [], False
    name_size = clamp(size * 3 // 4, MIN_TEXT, MAX_NAME)
    texts = [_name(look, gauge, name_size, grow=1), _value(look, gauge, size)]
    line = {"type": "row", "gap": 2 * GAP, "children": texts}
    return [line], _is_shown(gauge, room, size, longest)


def _standing_bar(
    look: Look, gauge: BarGauge, value: float, room: Room, thickness: int
) -> tuple[dict[str, Any], int]:
    """Return a standing bar with the limits beside its ends, and its width."""
    parts = [_bar(look, gauge, value, w=thickness, direction="up")]
    width = thickness
    if room.limits:
        limits_width = max(bar_text_width(end, room.limit_size) for end in gauge.ends)
        width += GAP + limits_width
        low, high = (look.text(end, size=room.limit_size) for end in gauge.ends)
        limits = {
            "type": "column",
            "w": limits_width,
            "justify": "space-between",
            "children": [high, low],
        }
        parts.append(limits)
    row = {
        "type": "row",
        "gap": GAP,
        "justify": "center",
        "align": "stretch",
        "children": parts,
    }
    return row, width


def _standing(
    look: Look, gauge: BarGauge, value: float, room: Room
) -> tuple[Nodes, bool]:
    """Return a standing bar, under the texts or beside them in a wide frame."""
    shorter = min(room.width, room.height)
    thickness = clamp(shorter // 5, MIN_THICKNESS, MAX_THICKNESS)
    bar, width = _standing_bar(look, gauge, value, room, thickness)
    least = max(
        STANDING_RATIO * thickness,
        2 * line_height(room.limit_size) + GAP if room.limits else 0,
    )
    if not (room.name or room.value):
        return [{**bar, "grow": 1}], width <= room.width and room.height >= least
    if room.width > room.height:
        beside = replace(room, width=room.width - width - 2 * GAP)
        texts, fits = _texts(look, gauge, beside)
        if room.limits and room.name:
            # Without the limits the name has more width.
            name_width = bar_text_width(gauge.reading.name, beside.name_size)
            fits = fits and name_width <= beside.width
        column = {"type": "column", "grow": 1, "gap": GAP, "justify": "center"}
        parts = [{**bar, "w": width}, {**column, "children": texts}]
        row = {"type": "row", "gap": 2 * GAP, "align": "stretch", "children": parts}
        return [{**row, "grow": 1}], fits and beside.width > 0 and room.height >= least
    # The value gives way to the bar, which has at least half of the height.
    above = replace(room, height=room.height - GAP - max(least, room.height // 2))
    texts, fits = _texts(look, gauge, above)
    return [*texts, {**bar, "grow": 1}], fits and width <= room.width


def bar_nodes(context: WidgetContext, look: Look, gauge: BarGauge) -> dict[str, Any]:
    """Return the frame with the bar in it, and as many texts as have room."""
    options, box = context.options, context.box
    padding = clamp(min(box.width, box.height) // 12, 4, 16)
    wanted = Room(
        width=max(1, box.width - 2 * padding),
        height=max(1, box.height - 2 * padding),
        name=bool(options["showName"]),
        value=bool(options["showValue"]),
        limits=bool(options["showLimits"]),
    )
    orientation = _orientation(options["orientation"], wanted)
    plain = replace(wanted, limits=False, name=False)
    children: Nodes = []
    for room, direction in (
        (wanted, orientation),
        (replace(wanted, limits=False), orientation),
        (plain, orientation),
        # A small frame has room for a long value over a bar, but not beside one.
        (plain, HORIZONTAL),
        (replace(plain, cut=True), orientation),
        (replace(plain, value=False), orientation),
    ):
        children, fits = _arranged(look, gauge, room, direction)
        if fits:
            break
    return {
        "type": "column",
        "padding": padding,
        "gap": GAP,
        "justify": "center",
        **look.frame(),
        "children": children,
    }


def _orientation(chosen: str, room: Room) -> str:
    """Return how the bar lies: as chosen, or else along the frame."""
    if chosen != "auto":
        return chosen
    return VERTICAL if room.height > room.width else HORIZONTAL


def _arranged(
    look: Look, gauge: BarGauge, room: Room, orientation: str
) -> tuple[Nodes, bool]:
    """Return the bar and its texts, and whether they have enough room."""
    if gauge.value is None:
        # The value says why there is no bar, so it is there in any case.
        return _texts(look, gauge, replace(room, value=True))
    if orientation == VERTICAL:
        return _standing(look, gauge, gauge.value, room)
    return _lying(look, gauge, gauge.value, room)
