"""Status strip: when the picture was made, and the battery and signal of a display."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    fit_height,
    format_time,
    largest_size,
    line_height,
    line_width,
    short_date,
    widest_digits,
)

if TYPE_CHECKING:
    from collections.abc import Iterator

MIN_TEXT: Final = 10
MAX_TEXT: Final = 60
# Something is left out rather than drawn smaller than this, if the height allows it.
READABLE_TEXT: Final = 13
# Which digit is the widest is looked up once, at this size.
DIGIT_SIZE: Final = 40
LOW_ICON: Final = "battery-alert-variant-outline"
# How far the rest in it is from the top, right, bottom and left of the icon.
LOW_REST: Final = (14 / 24, 11 / 24, 5 / 24, 7 / 24)
BARS: Final = 4
# These follow the size of the text.
ICON_SHARE: Final = 1.1
ICON_GAP_SHARE: Final = 0.2
PART_GAP_SHARE: Final = 0.75
BARS_HEIGHT_SHARE: Final = 0.8
BAR_WIDTH_SHARE: Final = 0.18
BAR_GAP_SHARE: Final = 0.08
MISSING_BAR_SHARE: Final = 0.1

type Node = dict[str, Any]


def _share(size: int, share: float) -> int:
    return max(1, round(size * share))


def _with_rest(icon: Node, side: int, color: str) -> Node:
    """
    Return the icon of a low battery with the little that is left, in a color.

    Only that has the color, because a yellow icon could hardly be seen.
    """
    rest = {"type": "column", "grow": 1, "background": color, "children": []}
    padding = [round(side * share) for share in LOW_REST]
    inside = {"type": "column", "padding": padding, "children": [rest]}
    return {"type": "stack", "w": side, "h": side, "children": [icon, inside]}


@dataclass(frozen=True, slots=True)
class Part:
    """An icon with a text after it, which can be empty."""

    icon: str
    text: str
    is_alert: bool = False

    def width(self, size: int) -> int:
        """Return the width it needs at a size of the text, whatever digits it has."""
        side = _share(size, ICON_SHARE)
        if not self.text:
            return side
        widest = widest_digits(self.text, DIGIT_SIZE)
        return side + _share(size, ICON_GAP_SHARE) + line_width(widest, size)

    def nodes(self, context: WidgetContext, look: Look, size: int) -> list[Node]:
        """Return what is drawn, from left to right."""
        side = _share(size, ICON_SHARE)
        icon = look.icon(self.icon, size=side)
        if self.is_alert:
            icon = _with_rest(icon, side, look.highlight("accent", context.display))
        if not self.text:
            return [icon]
        return [icon, _gap(size, ICON_GAP_SHARE), _line(look, self.text, size)]


@dataclass(frozen=True, slots=True)
class Signal:
    """The signal as bars, the missing ones as dots."""

    level: int

    def width(self, size: int) -> int:
        """Return the width of all bars and the gaps between them."""
        gaps = (BARS - 1) * _share(size, BAR_GAP_SHARE)
        return BARS * _share(size, BAR_WIDTH_SHARE) + gaps

    def nodes(self, context: WidgetContext, look: Look, size: int) -> list[Node]:
        """Return the bars. They stand on one line."""
        del context
        tallest = _share(size, BARS_HEIGHT_SHARE)
        heights = [
            round(tallest * (index + 2) / (BARS + 1))
            if index < self.level
            else _share(size, MISSING_BAR_SHARE)
            for index in range(BARS)
        ]
        width = _share(size, BAR_WIDTH_SHARE)
        bars = [
            {
                "type": "column",
                "w": width,
                "h": height,
                "background": look.ink,
                "children": [],
            }
            for height in heights
        ]
        return [
            {
                "type": "row",
                "h": tallest,
                "gap": _share(size, BAR_GAP_SHARE),
                "align": "end",
                "children": bars,
            }
        ]


@dataclass(frozen=True, slots=True)
class Content:
    """What is shown, and in how many words."""

    has_label: bool = True
    has_date: bool = True
    has_signal: bool = True
    has_percent: bool = True
    has_battery: bool = True

    def shorter(self) -> Iterator[Content]:
        """Yield this and then less and less, down to the time alone."""
        content = self
        yield content
        for name in (
            "has_label",
            "has_date",
            "has_signal",
            "has_percent",
            "has_battery",
        ):
            content = replace(content, **{name: False})
            yield content


def _time(context: WidgetContext, content: Content) -> Part:
    """Return when the picture was made, with the date because it can be days old."""
    drawn_at = context.data["display"][0]["drawn_at"]
    text = format_time(drawn_at, use_24h=context.options["use24h"])
    if content.has_date:
        text = f"{short_date(drawn_at.date(), context.language)}, {text}"
    if content.has_label:
        text = context.t("updated", time=text)
    return Part("clock-outline", text)


def _battery(status: dict[str, Any], content: Content) -> Part | None:
    """Return the battery, also a low one that is silent and so has no number."""
    level, is_low = status["battery"], status["battery_low"]
    if level is None and not is_low:
        return None
    if is_low:
        icon = LOW_ICON
    else:
        tens = clamp(round(level / 10), 0, 10)
        icon = f"battery-{tens}0" if tens else "battery-outline"
    has_text = content.has_percent and level is not None
    return Part(icon, f"{level}%" if has_text else "", is_alert=is_low)


def _parts(context: WidgetContext, content: Content) -> list[Part | Signal]:
    """Return what is known and wanted, the most important first."""
    options = context.options
    status = context.data["display"][0]
    parts: list[Part | Signal] = []
    if options["showTime"]:
        parts.append(_time(context, content))
    if options["showBattery"] and content.has_battery:
        battery = _battery(status, content)
        parts += [battery] if battery else []
    if options["showSignal"] and content.has_signal and status["signal"] is not None:
        parts.append(Signal(status["signal"]))
    return parts


def _width(parts: list[Part | Signal], size: int) -> int:
    gaps = (len(parts) - 1) * _share(size, PART_GAP_SHARE)
    return sum(part.width(size) for part in parts) + gaps


def _best(
    context: WidgetContext, width: int, height: int
) -> tuple[list[Part | Signal], int]:
    """Return as much as can be read well, and the size of the text."""
    tallest = fit_height(height, MAX_TEXT, MIN_TEXT)
    shown: list[Part | Signal] = []
    for smallest in (min(tallest, READABLE_TEXT), MIN_TEXT):
        for content in Content().shorter():
            parts = _parts(context, content)
            if parts and _width(parts, smallest) <= width:
                return parts, _largest(parts, width, tallest)
            shown = parts or shown
    return shown, MIN_TEXT


def _largest(parts: list[Part | Signal], width: int, tallest: int) -> int:
    return largest_size(tallest, lambda size: _width(parts, size) <= width, MIN_TEXT)


def _gap(size: int, share: float) -> Node:
    return {"type": "spacer", "w": _share(size, share), "grow": 0}


def _line(look: Look, text: str, size: int) -> Node:
    width, height = line_width(text, size), line_height(size)
    return look.text(text, size=size, w=width, h=height)


def _reason_for_nothing(context: WidgetContext) -> str:
    """Return the key of the text for a strip without anything to show."""
    wanted = (context.options["showBattery"], context.options["showSignal"])
    return "nothing_known" if any(wanted) else "nothing_chosen"


def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw what the display reports, in one line."""
    look = Look.of(context)
    box = context.box
    above = clamp(box.height // 12, 2, 16)
    beside = clamp(min(box.height // 5, box.width // 24), 3, 16)
    parts, size = _best(context, box.width - 2 * beside, box.height - 2 * above)
    if not parts:
        message = context.t(_reason_for_nothing(context))
        return compose(context, look.message(box, message))
    children: list[Node] = []
    for part in parts:
        if children:
            children.append(_gap(size, PART_GAP_SHARE))
        children += part.nodes(context, look, size)
    root = {
        "type": "row",
        "align": "center",
        "padding": [above, beside],
        **look.frame(),
        "children": children,
    }
    return compose(context, root)


RENDERER = render
