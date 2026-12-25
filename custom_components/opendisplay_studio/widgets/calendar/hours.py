"""One day or a week against the hours: events as blocks at their time."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, Final

from custom_components.opendisplay_studio.flatten import translate_elements
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    day_heading,
    largest_size,
    line_height,
    one_line,
    size_limit,
    text_width,
    weekday_name,
    without_line_breaks,
)
from custom_components.opendisplay_studio.widgets.calendar.blocks import (
    HOURS_PER_DAY,
    DayPieces,
    Piece,
    Slot,
    fills_days,
    pieces_of,
    side_by_side,
)
from custom_components.opendisplay_studio.widgets.calendar.drawing import (
    Element,
    day_heading_at,
    dots,
    edges,
    grid_lines,
    text_at,
)
from custom_components.opendisplay_studio.widgets.calendar.events import (
    SATURDAY,
    WEEK_LENGTH,
    Event,
    clock,
    first_fetched_day,
    week_floor,
)
from custom_components.opendisplay_studio.widgets.calendar.lanes import (
    Segment,
    segments_of,
)
from custom_components.opendisplay_studio.widgets.calendar.wording import (
    Written,
    write_event,
)

MIN_TEXT: Final = 10
MAX_TEXT: Final = 16
MAX_HEADING: Final = 20
AXIS_GAP: Final = 10
# A block has room for some letters of a title when it is this many times as wide as
# the text is high, and a column has room for two of them.
BLOCK_WIDTH: Final = 3.8
MAX_BESIDE: Final = 5
# An event of this many hours is high enough for a line of text.
HOURS_FOR_A_LINE: Final = 1.75
LANE_SHARE: Final = 0.2
LABEL_STEPS: Final = (1, 2, 3, 4, 6, 12)
STRIPE: Final = 4
TEXT_GAP: Final = 3
ARROW_WIDTH: Final = 7
ARROW_HEIGHT: Final = 4
MARK_SIZE: Final = 4
MIN_COUNTED: Final = 2


@dataclass(frozen=True, slots=True)
class Plan:
    """Where everything goes when the text has `size`."""

    size: int
    detail: int
    heading: int
    labels: list[str]
    days: list[date]
    columns: list[int]
    header: Box
    lanes: int
    earlier_top: int
    grid_top: int
    grid_bottom: int
    hours: range

    @property
    def lane_height(self) -> int:
        """Return the height of a bar over days, with the gap below it."""
        return line_height(self.size) + 4

    @property
    def block_height(self) -> int:
        """Return the smallest height of a block: a line of text, borders and a gap."""
        return line_height(self.size) + 3

    @property
    def hour_height(self) -> float:
        """Return how high an hour is."""
        return (self.grid_bottom - self.grid_top) / len(self.hours)

    def y(self, hour: float) -> int:
        """Return where a time of day is."""
        return self.grid_top + round((hour - self.hours.start) * self.hour_height)

    def area(self, column: int) -> Box:
        """Return the room for the blocks of a day, inside the lines around it."""
        left, right = self.columns[column] + 2, self.columns[column + 1] - 2
        return Box(left, self.grid_top, right - left, self.grid_bottom - self.grid_top)


@dataclass(frozen=True, slots=True)
class Content:
    """What the view shows: its days and what lies in them."""

    days: list[date]
    hours: range
    bars: list[Segment]
    pieces: list[DayPieces]

    @property
    def lanes(self) -> int:
        """Return how many lanes the bars over days need."""
        return max((bar.lane + 1 for bar in self.bars), default=0)


def _hours(options: dict[str, Any]) -> range:
    """Return the hours to show; to midnight when the last is not after the first."""
    first, last = int(options["firstHour"]), int(options["lastHour"])
    return range(first, last if last > first else HOURS_PER_DAY)


def _days(context: WidgetContext) -> list[date]:
    """Return the days of the view, starting where the calendars' data starts."""
    today = context.now.date()
    if context.options["view"] == "day":
        return [first_fetched_day(context) or today]
    first = first_fetched_day(context)
    first = first or week_floor(today, context.options["firstDay"])
    return [first + timedelta(days=offset) for offset in range(WEEK_LENGTH)]


def _content(context: WidgetContext, events: list[Event]) -> Content:
    days = _days(context)
    hours = _hours(context.options)
    timed = [event for event in events if not fills_days(event)]
    bars = [event for event in events if fills_days(event)]
    return Content(
        days,
        hours,
        segments_of(bars, days[0], len(days)),
        [pieces_of(timed, day, hours) for day in days],
    )


def _hour_label(context: WidgetContext, hour: int) -> str:
    """Return the name of an hour: "09:00" or "9 AM"."""
    if context.options["use24h"]:
        return f"{hour:02d}:00"
    return f"{hour % 12 or 12} {'AM' if hour < HOURS_PER_DAY // 2 else 'PM'}"


def _heading_labels(context: WidgetContext, days: list[date], room: int) -> list[str]:
    """Return the names of the days; of a single day in the longest form that fits."""
    language = context.language
    if len(days) > 1:
        return [f"{weekday_name(day, language)} {day.day}" for day in days]
    styles = [context.options["dateFormat"], "short", "numeric"]
    labels = [day_heading(days[0], language, style) for style in styles]
    fitting = (label for label in labels if text_width(label, MIN_TEXT) <= room)
    return [next(fitting, labels[-1])]


def _plan(context: WidgetContext, content: Content, size: int) -> Plan | None:
    """Lay the view out with text of `size`; None when the frame is too small."""
    box = context.box
    padding = clamp(min(box.width, box.height) // 60, 3, 8)
    detail = max(MIN_TEXT, size - 1)
    axis = max(text_width(_hour_label(context, hour), detail) for hour in content.hours)
    left = padding + axis + AXIS_GAP
    columns = edges(left, box.width - padding - left, len(content.days))
    room = columns[1] - columns[0] - 4
    if room < 2 * round(BLOCK_WIDTH * size):
        return None
    labels = _heading_labels(context, content.days, room)
    heading = largest_size(
        clamp(size + 3, MIN_TEXT, max(MAX_HEADING, size)),
        lambda tried: all(text_width(label, tried) <= room for label in labels),
        MIN_TEXT,
    )
    if any(text_width(label, heading) > room for label in labels):
        return None
    header = Box(left, padding, columns[-1] - left, line_height(heading) + 6)
    lane_height = line_height(size) + 4
    lanes = min(content.lanes, max(1, int(box.height * LANE_SHARE) // lane_height))
    top = header.bottom + 2 + lanes * lane_height
    strip = line_height(detail) + 2
    has_earlier = any(pieces.earlier for pieces in content.pieces)
    has_later = any(pieces.later for pieces in content.pieces)
    plan = Plan(
        size=size,
        detail=detail,
        heading=heading,
        labels=labels,
        days=content.days,
        columns=columns,
        header=header,
        lanes=lanes,
        earlier_top=top,
        grid_top=top + (strip if has_earlier else 0),
        grid_bottom=box.height - padding - (strip if has_later else 1),
        hours=content.hours,
    )
    # A single hour also has to be as high as a block, or a block would leave the grid.
    line_room = plan.hour_height * min(HOURS_FOR_A_LINE, len(plan.hours))
    if line_room < plan.block_height:
        return None
    return plan


def _arrow(look: Look, point: tuple[int, int], *, up: bool) -> Element:
    """Return a small triangle, placed by its top left corner."""
    x, y = point
    half = ARROW_WIDTH // 2
    tip, base = (y, y + ARROW_HEIGHT - 1) if up else (y + ARROW_HEIGHT - 1, y)
    return {
        "type": "polygon",
        "points": [[x, base], [x + 2 * half, base], [x + half, tip]],
        "fill": look.ink,
        "outline": look.ink,
    }


def _headers(context: WidgetContext, look: Look, plan: Plan) -> list[Element]:
    """Name the days; today is inverted."""
    elements: list[Element] = []
    today = context.now.date()
    for column, (day, label) in enumerate(zip(plan.days, plan.labels, strict=True)):
        left, right = plan.columns[column], plan.columns[column + 1]
        cell = Box(left, plan.header.y, right - left, plan.header.height)
        marked = day == today and context.options["highlightToday"]
        elements += day_heading_at(look, label, cell, plan.heading, marked=marked)
    return elements


def _grid(context: WidgetContext, look: Look, plan: Plan) -> list[Element]:
    """Draw the lines of the hours and days, their labels and the shaded weekend."""
    elements: list[Element] = []
    if context.options["shadeWeekends"] and len(plan.days) > 1:
        height = plan.grid_bottom - plan.grid_top
        elements += [
            dots(look, Box(left, plan.grid_top, right - left, height))
            for day, left, right in zip(
                plan.days, plan.columns, plan.columns[1:], strict=False
            )
            if day.weekday() >= SATURDAY
        ]
    rows = [plan.y(hour) for hour in (*plan.hours, plan.hours.stop)]
    elements += grid_lines(look, plan.columns, rows)
    height = line_height(plan.detail)
    step = next(
        (step for step in LABEL_STEPS if step * plan.hour_height > height),
        LABEL_STEPS[-1],
    )
    right = plan.columns[0] - AXIS_GAP
    for hour in plan.hours[::step]:
        y = plan.y(hour) + 1
        if y + height <= plan.grid_bottom + 1:
            label = _hour_label(context, hour)
            elements.append(text_at(look, label, (right, y), plan.detail, anchor="ra"))
    return elements


def _now(context: WidgetContext, look: Look, plan: Plan) -> list[Element]:
    """
    Draw a line at the time of the refresh, with a mark beside the hours.

    The line runs behind the blocks, so it never crosses a text. The mark is beside the
    grid and always visible.
    """
    now = context.now
    hour = now.hour + now.minute / 60
    today = now.date()
    if not context.options["showNow"] or today not in plan.days:
        return []
    if not plan.hours.start <= hour < plan.hours.stop:
        return []
    column = plan.days.index(today)
    y = plan.y(hour)
    color = look.highlight("accent", context.display)
    tip = plan.columns[0] - 1
    return [
        {
            "type": "rectangle",
            "x_start": plan.columns[column] + 1,
            "y_start": y,
            "x_end": plan.columns[column + 1] - 1,
            "y_end": y + 1,
            "fill": color,
            "outline": color,
            "width": 0,
        },
        {
            "type": "polygon",
            "points": [
                [tip - MARK_SIZE - 1, y - MARK_SIZE],
                [tip - MARK_SIZE - 1, y + MARK_SIZE],
                [tip, y],
            ],
            "fill": color,
            "outline": color,
        },
    ]


def _box(look: Look, box: Box, stripe: str | None) -> list[Element]:
    """Draw an empty block, with the color of its calendar as a stripe on the left."""
    outline = {
        "type": "rectangle",
        "x_start": box.x,
        "y_start": box.y,
        "x_end": box.right - 1,
        "y_end": box.bottom - 1,
        "fill": look.paper,
        "outline": look.ink,
        "width": 1,
    }
    if stripe is None:
        return [outline]
    band = {
        **outline,
        "x_start": box.x + 1,
        "y_start": box.y + 1,
        "x_end": box.x + STRIPE,
        "y_end": box.bottom - 2,
        "fill": stripe,
        "outline": stripe,
        "width": 0,
    }
    return [outline, band]


def _written(
    look: Look, lines: list[Written], origin: tuple[int, int]
) -> list[Element]:
    left, top = origin
    return [
        text_at(look, line.text, (left + line.x, top + line.y), line.size)
        for line in lines
    ]


def _bars(
    context: WidgetContext, look: Look, plan: Plan, bars: list[Segment]
) -> list[Element]:
    """Draw the events that fill days; the last lane counts what has no lane."""
    elements: list[Element] = []
    needed = max((bar.lane + 1 for bar in bars), default=0)
    lanes = plan.lanes if needed <= plan.lanes else plan.lanes - 1
    top = plan.header.bottom + 2
    for bar in (bar for bar in bars if bar.lane < lanes):
        left = plan.columns[bar.first] + 2
        right = plan.columns[bar.last + 1] - 2
        box = Box(
            left, top + bar.lane * plan.lane_height, right - left, plan.lane_height - 1
        )
        elements += _box(look, box, bar.event.color)
        x = left + 1 + STRIPE + TEXT_GAP
        title = one_line(bar.event.title, right - TEXT_GAP - x, plan.size)
        elements.append(text_at(look, title, (x, box.y + 1), plan.size))
    without_lane = [bar for bar in bars if bar.lane >= lanes]
    for column in range(len(plan.days)):
        hidden = sum(bar.first <= column <= bar.last for bar in without_lane)
        if hidden:
            room = plan.columns[column + 1] - plan.columns[column] - 6
            label = _counted(context, hidden, room, plan.size)
            point = (plan.columns[column + 1] - 3, top + lanes * plan.lane_height + 1)
            elements.append(text_at(look, label, point, plan.size, anchor="ra"))
    return elements


def _counted(context: WidgetContext, count: int, room: int, size: int) -> str:
    """Return "+3 more", or "+3" where that does not fit."""
    label = context.t("more", count=count)
    return label if text_width(label, size) <= room else f"+{count}"


def _name_outside(context: WidgetContext, piece: Piece) -> str:
    """Return the title with the start, or with the end if it started a day before."""
    event = piece.event
    title = without_line_breaks(event.title)
    if not context.options["includeTime"]:
        return title
    if piece.starts_here:
        return f"{clock(context, event.start)} {title}"
    return f"- {clock(context, event.end)} {title}"


def _outside_label(
    context: WidgetContext, pieces: list[Piece], room: int, size: int
) -> str:
    """Return what lies outside the hours: the event, all of them or how many."""
    everything = ", ".join(_name_outside(context, piece) for piece in pieces)
    if len(pieces) < MIN_COUNTED:
        return one_line(everything, room, size)
    if text_width(everything, size) <= room:
        return everything
    return _counted(context, len(pieces), room, size)


def _outside(
    context: WidgetContext, look: Look, plan: Plan, pieces: list[DayPieces]
) -> list[Element]:
    """Say above and below the grid what lies before and after the hours shown."""
    elements: list[Element] = []
    height = line_height(plan.detail)
    for column, day in enumerate(pieces):
        left = plan.columns[column] + 3
        room = plan.columns[column + 1] - 3 - left - ARROW_WIDTH - TEXT_GAP
        for found, top, up in (
            (day.earlier, plan.earlier_top, True),
            (day.later, plan.grid_bottom + 2, False),
        ):
            if not found:
                continue
            arrow_top = top + (height - ARROW_HEIGHT) // 2
            elements.append(_arrow(look, (left, arrow_top), up=up))
            label = _outside_label(context, found, room, plan.detail)
            point = (left + ARROW_WIDTH + TEXT_GAP, top)
            elements.append(text_at(look, label, point, plan.detail))
    return elements


def _span(plan: Plan, piece: Piece) -> tuple[int, int]:
    """Return the top and bottom of a piece, high enough for a line of text."""
    top = plan.y(max(piece.start, plan.hours.start))
    bottom = plan.y(min(piece.end, plan.hours.stop))
    bottom = max(bottom, top + plan.block_height)
    if bottom > plan.grid_bottom:
        return min(top, plan.grid_bottom - plan.block_height), plan.grid_bottom
    return top, bottom


def _block(
    context: WidgetContext, look: Look, plan: Plan, piece: Piece, box: Box
) -> list[Element]:
    """Draw an event; an arrow shows that it goes on above or below."""
    elements = _box(look, box, piece.event.color)
    goes_up = not piece.starts_here or piece.start < plan.hours.start
    goes_down = not piece.ends_here or piece.end > plan.hours.stop
    x = box.x + 1 + STRIPE + TEXT_GAP
    room = box.right - TEXT_GAP - x
    if goes_up or goes_down:
        room -= ARROW_WIDTH + 1
    arrow_x = box.right - 2 - ARROW_WIDTH
    if goes_up:
        elements.append(_arrow(look, (arrow_x, box.y + 3), up=True))
    if goes_down:
        arrow_y = box.bottom - 3 - ARROW_HEIGHT
        elements.append(_arrow(look, (arrow_x, arrow_y), up=False))
    lines = write_event(
        context, piece.event, Box(0, 0, room, box.height - 2), (plan.size, plan.detail)
    )
    return elements + _written(look, lines, (x, box.y + 1))


def _slot_box(area: Box, slot: Slot) -> Box:
    """Return the box of a slot, with a gap of a pixel to the next one on each side."""
    sides = edges(area.x, area.width + 1, slot.columns)
    left, right = sides[slot.column], sides[slot.column + slot.width] - 1
    return Box(left, slot.top + 1, right - left, slot.bottom - slot.top - 1)


def _blocks(
    context: WidgetContext, look: Look, plan: Plan, pieces: list[DayPieces]
) -> list[Element]:
    """Draw the events of every day; a last column counts what has no room beside."""
    elements: list[Element] = []
    for column, day in enumerate(pieces):
        area = plan.area(column)
        limit = clamp(area.width // round(BLOCK_WIDTH * plan.size), 2, MAX_BESIDE)
        spans = [_span(plan, piece) for piece in day.inside]
        for slot in side_by_side(spans, limit):
            box = _slot_box(area, slot)
            if len(slot.members) < MIN_COUNTED:
                piece = day.inside[slot.members[0]]
                elements += _block(context, look, plan, piece, box)
                continue
            elements += _box(look, box, None)
            label = _counted(context, len(slot.members), box.width - 6, plan.size)
            middle = box.y + (box.height - line_height(plan.size)) // 2
            point = ((box.x + box.right) // 2, middle)
            elements.append(text_at(look, label, point, plan.size, anchor="ma"))
    return elements


def _largest_plan(context: WidgetContext, content: Content) -> Plan | None:
    """Return the plan with the largest text, or None when the frame is too small."""
    zoom = 1.25 if context.options["zoom"] else 1
    automatic = clamp(round(context.box.height / 40 * zoom), MIN_TEXT, MAX_TEXT)
    size = largest_size(
        size_limit(context.options, automatic),
        lambda tried: _plan(context, content, tried) is not None,
        MIN_TEXT,
    )
    return _plan(context, content, size)


def has_room(context: WidgetContext, events: list[Event]) -> bool:
    """Tell whether the frame is large enough for the day or the week."""
    return _largest_plan(context, _content(context, events)) is not None


def render(
    context: WidgetContext, look: Look, events: list[Event]
) -> list[dict[str, Any]] | None:
    """Draw the day or the week, or return None when the frame is too small for it."""
    box = context.box
    content = _content(context, events)
    plan = _largest_plan(context, content)
    if plan is None:
        return None
    frame = compose(context, {"type": "column", **look.frame(), "children": []})
    drawn = [
        *_grid(context, look, plan),
        *_now(context, look, plan),
        *_headers(context, look, plan),
        *_bars(context, look, plan, content.bars),
        *_outside(context, look, plan, content.pieces),
        *_blocks(context, look, plan, content.pieces),
    ]
    return frame + translate_elements(drawn, box.x, box.y)
