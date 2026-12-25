"""Hero weather: the temperature as large as the frame allows, the rest around it."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    condition_icon,
    fit_height,
    format_temperature,
    largest_size,
    line_height,
    line_width,
    next_midnight,
    show_old_data,
    widest_digits,
)

if TYPE_CHECKING:
    from datetime import datetime

MIN_TEXT: Final = 10
MAX_TEMPERATURE: Final = 400
# Something is left out before the temperature becomes smaller than this.
MIN_TEMPERATURE_WITH_DETAILS: Final = 20
# The words and the range are at least this large, compared to the temperature.
DETAIL_SHARE: Final = 0.25
GAP_SHARE: Final = 0.12
# The space between the lowest and the highest, compared to the size of their text.
RANGE_GAP_SHARE: Final = 0.6
# Which digit is the widest is looked up once, at this size.
DIGIT_SIZE: Final = 40


@dataclass(frozen=True, slots=True)
class Content:
    """What is shown. Everything but the temperature may be missing."""

    temperature: str
    icon: str | None = None
    words: str | None = None
    lowest: str | None = None
    highest: str | None = None

    @property
    def extremes(self) -> list[tuple[str, str]]:
        """Return the arrow and the text of the lowest and the highest."""
        found = (("arrow-down", self.lowest), ("arrow-up", self.highest))
        return [(arrow, value) for arrow, value in found if value is not None]

    def shorter(self) -> list[Content]:
        """Return this content, then with less and less around the temperature."""
        without_words = replace(self, words=None)
        without_range = replace(without_words, lowest=None, highest=None)
        return [self, without_words, without_range, Content(self.temperature)]


@dataclass(frozen=True, slots=True)
class Shape:
    """One way to arrange the content. The shares are compared to the temperature."""

    icon_share: float
    largest_icon_share: float
    largest_detail_share: float
    icon_above: bool = False
    details_beside: bool = False
    details_in_one_line: bool = False


SHAPES: Final = (
    Shape(1.1, 1.1, 0.32),
    Shape(1.1, 1.1, 0.32, details_in_one_line=True),
    Shape(1.3, 2.0, 0.32, icon_above=True),
    Shape(1.1, 1.1, 0.4, details_beside=True),
)


@dataclass(frozen=True, slots=True)
class Plan:
    """The content in a shape: how large the temperature, the icon and the rest are."""

    content: Content
    shape: Shape
    size: int
    icon_size: int
    detail_size: int

    @property
    def gap(self) -> int:
        """Return the space beside the temperature."""
        return round(self.size * GAP_SHARE)

    @property
    def range_gap(self) -> int:
        """Return the space between the lowest and the highest."""
        return round(self.detail_size * RANGE_GAP_SHARE)

    @property
    def words_width(self) -> int:
        """Return the width of the condition in words, 0 without it."""
        words = self.content.words
        return line_width(words, self.detail_size) if words else 0

    @property
    def range_width(self) -> int:
        """Return the width of the lowest and the highest, each with its arrow."""
        widths = [
            self.detail_size + line_width(value, self.detail_size)
            for _, value in self.content.extremes
        ]
        return sum(widths) + self.range_gap * max(0, len(widths) - 1)

    def head(self, temperature: str) -> tuple[int, int]:
        """Return the width and height of the icon and `temperature` together."""
        icon, width = self.icon_size, line_width(temperature, self.size)
        height = line_height(self.size)
        if self.shape.icon_above:
            return max(icon, width), icon + height
        gap = self.gap if icon else 0
        return icon + gap + width, max(icon, height)

    @property
    def details(self) -> tuple[int, int]:
        """Return the width and height of the words and the range together."""
        widths = [width for width in (self.words_width, self.range_width) if width]
        if not widths:
            return 0, 0
        height = line_height(self.detail_size)
        if self.shape.details_in_one_line:
            return sum(widths) + self.detail_size * (len(widths) - 1), height
        return max(widths), height * len(widths)

    def fits(self, width: int, height: int) -> bool:
        """Tell whether all of it is inside the room, whichever digits it has."""
        widest = widest_digits(self.content.temperature, DIGIT_SIZE)
        head_width, head_height = self.head(widest)
        details_width, details_height = self.details
        if self.shape.details_beside and details_width:
            needed = head_width + 2 * self.gap + details_width
            return needed <= width and max(head_height, details_height) <= height
        needed = head_height + details_height
        return max(head_width, details_width) <= width and needed <= height


def _with_smallest_around(content: Content, shape: Shape, size: int) -> Plan:
    """Return the shape with the least that belongs to a temperature of this size."""
    return Plan(
        content=content,
        shape=shape,
        size=size,
        icon_size=round(size * shape.icon_share) if content.icon else 0,
        detail_size=max(MIN_TEXT, round(size * DETAIL_SHARE)),
    )


def _fitted(
    content: Content, shape: Shape, width: int, height: int, smallest: int
) -> Plan | None:
    """
    Return the shape at the largest temperature that fits, None if `smallest` does not.

    The words, the range and then the icon grow into the room that is left.
    """
    size = largest_size(
        fit_height(height, MAX_TEMPERATURE),
        lambda size: _with_smallest_around(content, shape, size).fits(width, height),
        smallest,
    )
    plan = _with_smallest_around(content, shape, size)
    if not plan.fits(width, height):
        return None
    detail_size = largest_size(
        round(size * shape.largest_detail_share),
        lambda size: replace(plan, detail_size=size).fits(width, height),
        plan.detail_size,
    )
    plan = replace(plan, detail_size=detail_size)
    if not content.icon:
        return plan
    icon_size = largest_size(
        round(size * shape.largest_icon_share),
        lambda size: replace(plan, icon_size=size).fits(width, height),
        plan.icon_size,
    )
    return replace(plan, icon_size=icon_size)


def _best_shape(content: Content, width: int, height: int) -> Plan | None:
    """Return the shape with the largest temperature, then the largest text around."""
    best: Plan | None = None
    for shape in SHAPES:
        # What cannot be as large as the best one so far is not measured any further.
        smallest = best.size if best is not None else MIN_TEMPERATURE_WITH_DETAILS
        plan = _fitted(content, shape, width, height, smallest)
        if plan is None:
            continue
        if best is None or (plan.size, plan.detail_size) > (
            best.size,
            best.detail_size,
        ):
            best = plan
    return best


def _plan(content: Content, width: int, height: int) -> Plan | None:
    """
    Return the most content that fits around a temperature of a readable size.

    None when even the temperature alone does not fit: one that is cut off could be
    read as another one.
    """
    *with_details, alone = content.shorter()
    for shown in with_details:
        plan = _best_shape(shown, width, height)
        if plan is not None:
            return plan
    return _fitted(alone, SHAPES[0], width, height, MIN_TEXT)


def _line(look: Look, value: str, size: int) -> dict[str, Any]:
    """Return one line of text with the room it needs."""
    return look.text(value, size=size, w=line_width(value, size), h=line_height(size))


def _head(look: Look, plan: Plan, accent: str) -> dict[str, Any]:
    """Return the weather icon and the temperature."""
    width, height = plan.head(plan.content.temperature)
    children = [_line(look, plan.content.temperature, plan.size)]
    if plan.content.icon:
        icon = look.icon(plan.content.icon, size=plan.icon_size, color=accent)
        children.insert(0, icon)
    above = plan.shape.icon_above
    return {
        "type": "column" if above else "row",
        "gap": 0 if above else plan.gap,
        "align": "center",
        "w": width,
        "h": height,
        "children": children,
    }


def _range(look: Look, plan: Plan) -> dict[str, Any]:
    """Return the lowest and the highest temperature of today, each with an arrow."""
    size = plan.detail_size
    children = [
        {
            "type": "row",
            "align": "center",
            "children": [look.icon(arrow, size=size), _line(look, value, size)],
        }
        for arrow, value in plan.content.extremes
    ]
    return {
        "type": "row",
        "gap": plan.range_gap,
        "w": plan.range_width,
        "h": line_height(size),
        "children": children,
    }


def _details(look: Look, plan: Plan) -> list[dict[str, Any]]:
    """Return the words and the range in their shape; nothing without them."""
    children: list[dict[str, Any]] = []
    if plan.content.words:
        children.append(_line(look, plan.content.words, plan.detail_size))
    if plan.content.extremes:
        children.append(_range(look, plan))
    if not children:
        return []
    width, height = plan.details
    one_line = plan.shape.details_in_one_line
    node = {
        "type": "row" if one_line else "column",
        "gap": plan.detail_size if one_line else 0,
        "align": "start" if plan.shape.details_beside else "center",
        "w": width,
        "h": height,
        "children": children,
    }
    return [node]


def _extremes_of_today(
    context: WidgetContext, data: dict[str, Any]
) -> tuple[object, object]:
    """Return the lowest and highest in the forecast for today, None when unknown."""
    today = context.now.date()
    for item in data["forecast"]:
        if item["datetime"] is not None and item["datetime"].date() == today:
            return item["templow"], item["temperature"]
    return None, None


def _degrees(context: WidgetContext, value: object) -> str:
    """Return a temperature with a degree sign."""
    return format_temperature(value, "°", context.options["decimals"], context.language)


def _content(context: WidgetContext, data: dict[str, Any]) -> Content | None:
    """Return what can be shown of the weather; None when that is nothing."""
    condition = data["condition"]
    # An icon for a condition nobody knows would show weather that is not there.
    is_known = f"condition.{condition}" in context.strings
    is_unreadable = data["missing"] or condition == "unavailable"
    if is_unreadable or (data["temperature"] is None and not is_known):
        return None
    lowest, highest = _extremes_of_today(context, data)
    return Content(
        temperature=_degrees(context, data["temperature"]),
        icon=condition_icon(condition) if is_known else None,
        words=context.t(f"condition.{condition}") if is_known else None,
        lowest=None if lowest is None else _degrees(context, lowest),
        highest=None if highest is None else _degrees(context, highest),
    )


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the weather of now and today, or say why there is none."""
    look = Look.of(context)
    box = context.box
    if not context.sources["weather"]:
        return compose(context, look.message(box, context.t("choose_weather")))
    content = _content(context, context.data["weather"][0])
    if content is None:
        return compose(context, look.message(box, context.t("weather_unavailable")))
    padding = clamp(min(box.width, box.height) // 16, 4, 20)
    width, height = max(1, box.width - 2 * padding), max(1, box.height - 2 * padding)
    plan = _plan(content, width, height)
    children: list[dict[str, Any]] = []
    if plan is not None:
        accent = look.highlight(context.options["accentColor"], context.display)
        children = [_head(look, plan, accent), *_details(look, plan)]
    beside = plan is not None and plan.shape.details_beside
    root = {
        "type": "row" if beside else "column",
        "gap": 2 * plan.gap if plan is not None and beside else 0,
        "padding": padding,
        "justify": "center",
        "align": "center",
        **look.frame(),
        "children": children,
    }
    return compose(context, root)


def next_change(context: WidgetContext) -> datetime | None:
    """Return midnight when the lowest or highest of today or a later day is known."""
    if not context.sources["weather"]:
        return None
    data = context.data["weather"][0]
    if _content(context, data) is None:
        return None
    today = context.now.date()
    is_known = any(
        item["templow"] is not None or item["temperature"] is not None
        for item in data["forecast"]
        if item["datetime"] is not None and item["datetime"].date() >= today
    )
    return next_midnight(context) if is_known else None


RENDERER = render
NEXT_CHANGE = next_change
