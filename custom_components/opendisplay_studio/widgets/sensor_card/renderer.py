"""Sensor card: the value of one entity as a tile that follows its frame."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Any, Final

from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import (
    ALIGN_JUSTIFY,
    REACH,
    SIZE_SCALE,
    Look,
    Reading,
    WidgetContext,
    clamp,
    compose,
    fit_height,
    fit_text,
    is_alert,
    largest_size,
    line_height,
    readings_of,
    show_old_data,
    text_width,
    truncate,
    value_of,
    widest_digits,
    without_line_breaks,
)

SQUARE, WIDE, TALL = "square", "wide", "tall"
WIDE_RATIO: Final = 1.5
TALL_RATIO: Final = 0.7
GAP: Final = 4
MIN_TEXT: Final = 10
UNIT_SCALE: Final = 0.5
STACKED_UNIT_SCALE: Final = 0.2
SQUARE_ICON_SHARE: Final = 0.34
TALL_ICON_SHARE: Final = 0.2
STRIP_ICON_SHARE: Final = 0.58
STRIP_SLOT_SHARE: Final = 0.24
UNIT_GAP: Final = 10
STRIP_SEPARATOR_SHARE: Final = 0.6
STRIP_VALUE_SHARE: Final = 0.42
STRIP_GAP: Final = 10
# With a second line the icon of a square card gives way, so that the value stays large.
SQUARE_ICON_SHARE_WITH_SECOND: Final = 0.26
# With a second line the unit beside the value is this part of its size.
UNIT_SHARE: Final = 0.6


@dataclass(frozen=True, slots=True)
class SecondLine:
    """The small line under the value: a text, the value of an entity, or both."""

    text: str
    value: str = ""

    @property
    def line(self) -> str:
        """Return the whole line."""
        return f"{self.text} {self.value}".strip()

    def fitting(self, width: int, size: int) -> str:
        """Return the line for `width`: the text is cut before the value is."""
        if not self.value or text_width(self.line, size) <= width:
            return self.line
        room = width - text_width(f" {self.value}", size)
        shortened = truncate(self.text, room, size)
        # The mark alone says nothing.
        return self.value if len(shortened) < 2 else f"{shortened} {self.value}"


@dataclass(frozen=True, slots=True)
class Content:
    """What the card shows, apart from the choices of the user how it looks."""

    reading: Reading
    second: SecondLine | None

    def without_second(self) -> Content:
        """Return the content of a card that is too low for a second line."""
        return replace(self, second=None)


def _second_line_of(context: WidgetContext) -> SecondLine | None:
    """Return what the user wants under the value, or None for nothing."""
    text = without_line_breaks(context.options["secondaryText"])
    if not context.sources.get("secondary"):
        return SecondLine(text) if text else None
    data = context.data["secondary"][0]
    value = "—"
    if data["available"]:
        value = value_of(data, context.options["decimals"], context.language)
        # Unlike the value of the card, nothing else says what this number is.
        value = f"{value} {data['unit']}".rstrip()
    return SecondLine(text or data["name"], value)


def _state_color(context: WidgetContext, look: Look, state: str) -> str:
    """Return the color that the user chose for a state, else the ink."""
    options = context.options
    chosen = options["coloredStates"]
    count = 0 if chosen == "none" else int(chosen)
    for number in range(1, count + 1):
        if state and options[f"state{number}"] == state:
            return look.highlight(options[f"stateColor{number}"], context.display)
    return look.ink


def _content_of(context: WidgetContext, look: Look) -> Content | None:
    """Return what the card shows, in the color of a limit or else of the state."""
    found = readings_of(context, look.ink)
    if not found:
        return None
    reading = found[0]
    state = context.data["entities"][0]["state"]
    if not is_alert(state, context.options):
        reading = replace(reading, color=_state_color(context, look, state))
    return Content(reading, _second_line_of(context))


def _shape(width: int, height: int) -> str:
    """Name the shape of a cell: wide as a strip, tall as a column, else square."""
    ratio = width / height
    if ratio >= WIDE_RATIO:
        return WIDE
    if ratio <= TALL_RATIO:
        return TALL
    return SQUARE


def _alignment(options: dict[str, Any]) -> str:
    """Return where the text sits: centered unless the user asks for a side."""
    chosen: str = options["align"]
    return "center" if chosen == "auto" else chosen


def _value_size(options: dict[str, Any], value: str, width: int, height: int) -> int:
    """Return the size of the value: as large as the width and height allow."""
    ceiling = round(clamp(height, 12, 96) * SIZE_SCALE[options["valueSize"]])
    return fit_text(
        value,
        width,
        max(MIN_TEXT, fit_height(height, ceiling)),
        MIN_TEXT,
        steady_digits=True,
    )


def _unit_size(value_height: int, scale: float = UNIT_SCALE) -> int:
    """Return the size of the unit: a good deal smaller than the value."""
    return clamp(round(value_height * scale), MIN_TEXT, 40)


def _value(look: Look, reading: Reading, size: int, **fields: Any) -> dict[str, Any]:
    """Return the value in its color; an attribute that is too long is cut."""
    if reading.is_attribute:
        fields["truncate"] = True
    return look.text(reading.value, size=size, color=reading.color, **fields)


def _value_row(
    look: Look, reading: Reading, value_size: int, unit_size: int, align: str
) -> dict[str, Any]:
    """Return the value with its unit beside it."""
    children = [_value(look, reading, value_size)]
    if reading.unit:
        unit = look.text(reading.unit, size=unit_size, color=reading.color)
        children.append(unit)
    return {
        "type": "row",
        "gap": UNIT_GAP,
        "align": "end",
        "justify": ALIGN_JUSTIFY[align],
        "h": line_height(value_size),
        "children": children,
    }


def _value_over_unit(
    look: Look, reading: Reading, value_size: int, unit_size: int, align: str
) -> list[dict[str, Any]]:
    """Return the value and the line with its unit under it."""
    height = line_height(value_size)
    children = [_value(look, reading, value_size, align=align, h=height)]
    if reading.unit:
        unit = look.text(
            reading.unit,
            size=unit_size,
            color=reading.color,
            align=align,
            h=line_height(unit_size),
        )
        children.append(unit)
    return children


def _sizes_side_by_side(
    options: dict[str, Any], reading: Reading, width: int, height: int
) -> tuple[int, int] | None:
    """
    Return the sizes of the value and of the unit beside it, over a second line.

    They shrink together, so that a wide unit is never larger than the value and never
    reaches into the second line. None when even the smallest are too wide.
    """
    largest = _value_size(options, reading.value, width, height)
    if not reading.unit:
        return largest, MIN_TEXT

    def unit_size(size: int) -> int:
        return clamp(round(size * UNIT_SHARE), MIN_TEXT, 40)

    def fits(size: int) -> bool:
        value_width = text_width(widest_digits(reading.value, size), size)
        return value_width + _unit_width(reading, unit_size(size)) <= width

    size = largest_size(largest, fits, MIN_TEXT)
    return (size, unit_size(size)) if fits(size) else None


def _unit_width(reading: Reading, unit_size: int) -> int:
    """Return how much width the unit takes beside the value."""
    return text_width(reading.unit, unit_size) + UNIT_GAP if reading.unit else 0


def _second_height(second: SecondLine | None, size: int) -> int:
    """Return how much room the second line takes, without the gap above it."""
    return line_height(size) + 2 if second else 0


def _is_too_low(second_height: int, value_height: int) -> bool:
    """Return whether the value would get less room than the second line has."""
    return value_height < second_height


def _second_text(
    look: Look, second: SecondLine, area: Box, size: int, align: str
) -> dict[str, Any]:
    """Return the second line up to `size`, smaller when wide, cut as a last resort."""
    room = area.width - 4
    fitted = fit_text(second.line, room, size, MIN_TEXT, steady_digits=True)
    return look.text(
        second.fitting(room, fitted),
        size=fitted,
        align=align,
        truncate=True,
        h=area.height,
    )


def _icon_row(
    look: Look, reading: Reading, size: int, align: str, height: int
) -> dict[str, Any]:
    icon = look.icon(reading.icon, size=size, color=reading.color)
    return {
        "type": "row",
        "justify": ALIGN_JUSTIFY[align],
        "h": height,
        "children": [icon],
    }


def _stacked(
    context: WidgetContext,
    look: Look,
    content: Content,
    area: Box,
    shape: str,
) -> list[dict[str, Any]]:
    """Icon, name, value, the unit under it and the second line, from top to bottom."""
    options = context.options
    reading, second = content.reading, content.second
    align = _alignment(options)
    tall = shape == TALL
    square_share = SQUARE_ICON_SHARE_WITH_SECOND if second else SQUARE_ICON_SHARE
    icon_share = TALL_ICON_SHARE if tall else square_share
    icon_height = round(area.height * icon_share) if options["showIcon"] else 0
    name_size = clamp(area.height // 9, MIN_TEXT, 22)
    name_height = line_height(name_size) + 2 if options["showName"] else 0
    separated = tall and options["showSeparator"] and (icon_height or name_height)
    second_height = _second_height(second, name_size)
    room = area.height - icon_height - name_height - GAP * 3 - (1 if separated else 0)
    room -= second_height + GAP if second else 0
    # A square has no room for a line of the unit as well as a second line.
    is_unit_beside = second is not None and not tall
    unit_size = _unit_size(room, STACKED_UNIT_SCALE)
    has_unit_line = bool(reading.unit) and not is_unit_beside
    unit_height = line_height(unit_size) if has_unit_line else 0
    value_height = max(MIN_TEXT, room - unit_height)
    width = area.width - 4
    if is_unit_beside:
        sizes = _sizes_side_by_side(options, reading, width, value_height)
    else:
        sizes = (_value_size(options, reading.value, width, value_height), unit_size)
    if sizes is None or _is_too_low(second_height, value_height):
        return _stacked(context, look, content.without_second(), area, shape)
    value_size, unit_size = sizes
    if second and not is_unit_beside:
        unit_size = fit_text(reading.unit, width, min(unit_size, value_size))
    children: list[dict[str, Any]] = []
    if icon_height:
        size = min(icon_height, area.width)
        children.append(_icon_row(look, reading, size, align, icon_height))
    if name_height:
        name = look.text(
            reading.name, size=name_size, align=align, truncate=True, h=name_height
        )
        children.append(name)
    if separated:
        children.append(look.divider())
    if is_unit_beside:
        children.append(_value_row(look, reading, value_size, unit_size, align))
    else:
        children += _value_over_unit(look, reading, value_size, unit_size, align)
    if second:
        place = Box(0, 0, area.width, second_height)
        children.append(
            _second_text(look, second, place, min(name_size, value_size), align)
        )
    return children


def _strip(
    context: WidgetContext,
    look: Look,
    content: Content,
    area: Box,
) -> list[dict[str, Any]]:
    """Lay out the icon and a line on the left, the texts one above the other beside."""
    options = context.options
    reading, second = content.reading, content.second
    align = _alignment(options)
    show_icon = options["showIcon"]
    separated = show_icon and options["showSeparator"]
    slot = round(area.width * STRIP_SLOT_SHARE) if show_icon else 0
    icon_side = min(round(area.height * STRIP_ICON_SHARE), round(slot * 0.9))
    lead = slot + STRIP_GAP + (1 + STRIP_GAP if separated else 0) if show_icon else 0
    name_size = clamp(area.height // 7, MIN_TEXT, 22)
    name_height = line_height(name_size) + 2 if options["showName"] else 0
    second_height = _second_height(second, name_size)
    room = area.height - name_height - GAP
    room -= second_height + GAP if second else 0
    value_height = max(MIN_TEXT, min(room, round(area.height * STRIP_VALUE_SHARE)))
    unit_size = _unit_size(value_height)
    width = area.width - lead - 4
    if second:
        sizes = _sizes_side_by_side(options, reading, width, value_height)
    else:
        room_for_value = width - _unit_width(reading, unit_size)
        sizes = (
            _value_size(options, reading.value, room_for_value, value_height),
            unit_size,
        )
    if sizes is None or _is_too_low(second_height, value_height):
        return _strip(context, look, content.without_second(), area)
    value_size, unit_size = sizes
    texts: list[dict[str, Any]] = []
    if name_height:
        name = look.text(
            reading.name, size=name_size, align=align, truncate=True, h=name_height
        )
        texts.append(name)
    texts.append(_value_row(look, reading, value_size, unit_size, align))
    if second:
        place = Box(0, 0, area.width - lead, second_height)
        texts.append(
            _second_text(look, second, place, min(name_size, value_size), align)
        )
    children: list[dict[str, Any]] = []
    if show_icon:
        icon = look.icon(reading.icon, size=icon_side, color=reading.color)
        children.append(
            {
                "type": "row",
                "w": slot,
                "justify": "center",
                "align": "center",
                "children": [icon],
            }
        )
    if separated:
        children.append(
            look.vertical_divider(round(area.height * STRIP_SEPARATOR_SHARE))
        )
    children.append(
        {
            "type": "column",
            "grow": 1,
            "justify": "center",
            "gap": GAP,
            "children": texts,
        }
    )
    return children


def _strip_tile(
    context: WidgetContext, look: Look, content: Content, area: Box, padding: int
) -> dict[str, Any]:
    """Return a tile with everything side by side, the lowest it can be."""
    return {
        "type": "row",
        "padding": padding,
        "gap": STRIP_GAP,
        "align": "center",
        **look.frame(),
        "children": _strip(context, look, content, area),
    }


def _height(children: list[dict[str, Any]]) -> int:
    """Return how high the children of a stacked tile are with the gaps between them."""
    # Only the divider has no height of its own: it is a line of one pixel.
    heights = [int(child.get("h", 1)) for child in children]
    return sum(heights) + GAP * (len(heights) - 1)


def _tile(
    context: WidgetContext, look: Look, content: Content, cell: tuple[int, int]
) -> dict[str, Any]:
    """Return the content as a tile whose arrangement follows the shape of its cell."""
    width, height = cell
    padding = clamp(min(width, height) // 14, 4, 14)
    if _shape(width, height) == WIDE:
        padding = clamp(min(width, height) // 8, 6, 20)
    area = Box(0, 0, max(1, width - 2 * padding), max(1, height - 2 * padding))
    shape = _shape(width, height)
    if shape == WIDE:
        return _strip_tile(context, look, content, area, padding)
    children = _stacked(context, look, content, area, shape)
    # The children are centered: what is too much reaches out at both ends.
    if _height(children) > area.height + 2 * REACH:
        return _strip_tile(context, look, content, area, padding)
    return {
        "type": "column",
        "padding": padding,
        "gap": GAP,
        "justify": "center",
        **look.frame(),
        "children": children,
    }


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the picked entity as a tile whose layout follows the shape of the frame."""
    look = Look.of(context)
    content = _content_of(context, look)
    if content is None:
        return compose(context, look.message(context.box, context.t("choose_entity")))
    box = context.box
    return compose(context, _tile(context, look, content, (box.width, box.height)))


RENDERER = render
