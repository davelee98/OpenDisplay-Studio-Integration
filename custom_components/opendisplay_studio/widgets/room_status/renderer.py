"""Room status: free or busy as large as the frame allows, with until when and next."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.palette import SUPPORTED_COLORS, lightness
from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    earliest,
    fit_height,
    fit_text,
    largest_size,
    line_height,
    next_midnight,
    show_old_data,
    text_width,
    truncate,
    without_line_breaks,
)
from custom_components.opendisplay_studio.widgets.room_status.schedule import (
    Schedule,
    is_read_after,
    schedule_of,
)
from custom_components.opendisplay_studio.widgets.room_status.wording import (
    next_start,
    next_time,
    until,
)

if TYPE_CHECKING:
    from datetime import datetime

MIN_TEXT: Final = 10
MAX_DETAIL: Final = 48
# How many of the other lines would fit the height, so that the status stays larger.
LINES_BELOW: Final = 9
LINES_BESIDE: Final = 5
MAX_STATUS: Final = 400
GAP: Final = 2
# Text wraps in a box that is only as wide as its ink. Large text needs more room.
SLACK: Final = 4
SLACK_SHARE: Final = 0.025
# A frame this much wider than high has the status beside the other lines.
WIDE: Final = 2.2
# How much of the height the lines may use below the status, and of the width beside it.
DETAILS_SHARE: Final = 0.5
# How much of the width of its block the status may fill.
WORD_SHARE: Final = 0.88
# The time until which the status is true matters more than the other lines.
UNTIL_SCALE: Final = 1.4
# A name or title shrinks until about this many letters fit, and is then shortened.
LETTERS_PER_LINE: Final = 28
SEPARATOR: Final = " · "
# A title is worth its room from this many letters on.
MIN_TITLE: Final = 4
# What the lines are, the most important first.
UNTIL: Final = 0
NAME: Final = 1
NEXT: Final = 2
TITLE: Final = 3
# Between black and white.
MIDDLE: Final = 0.5


@dataclass(frozen=True, slots=True)
class Line:
    """
    One line beside the status.

    It shows the first of its `texts` that fits, because a time that is cut off could be
    read as another one. Only `title`, which is what somebody typed, may be shortened.
    It stands alone or after the first text. The lines of the highest `rank` are the
    first to be left out.
    """

    rank: int
    texts: tuple[str, ...] = ()
    title: str = ""
    scale: float = 1.0

    def fitted(self, width: int, size: int) -> tuple[str, int] | None:
        """Return the text and the size to draw it at, or None if nothing fits."""
        largest = round(size * self.scale)
        if self.title:
            before = f"{self.texts[0]}{SEPARATOR}" if self.texts else ""
            smallest = clamp(2 * width // LETTERS_PER_LINE, MIN_TEXT, largest)
            text = before + self.title
            fitting = fit_text(text, width, largest, smallest)
            shown = truncate(text, width, fitting)
            if shown == text or len(shown) > len(before) + MIN_TITLE:
                return shown, fitting
        for text in self.texts:
            fitting = fit_text(text, width, largest, MIN_TEXT)
            if text_width(text, fitting) <= width:
                return text, fitting
        return None


def _lines(context: WidgetContext, schedule: Schedule) -> list[Line]:
    """Return what there is to say besides the status, from top to bottom."""
    current, following = schedule.current, schedule.following
    lines = []
    name = without_line_breaks(context.options["title"])
    if name:
        lines.append(Line(rank=NAME, title=name))
    if current and (title := current.title_at(context.now)):
        lines.append(Line(rank=TITLE, title=title))
    if current:
        words = until(context, current.end)
    elif following:
        words = until(context, following.start)
    else:
        words = context.t("nothing_planned")
    lines.append(Line(rank=UNTIL, texts=(words,), scale=UNTIL_SCALE))
    if following:
        start = next_start(context, following)
        title = following.events[0].title
        # The end is that of all events without a gap, not of the one with the title.
        texts = (start,) if title else (next_time(context, following), start)
        lines.append(Line(rank=NEXT, texts=texts, title=title))
    elif current and is_read_after(context, current):
        lines.append(Line(rank=NEXT, texts=(context.t("nothing_after"),)))
    return lines


def _room(width: int) -> int:
    """Return how wide a line may be that stays on one line in a box of `width`."""
    return width - max(SLACK, round(width * SLACK_SHARE))


def _height(lines: list[Line], size: int) -> int:
    return sum(line_height(round(size * line.scale)) + GAP for line in lines)


def _largest_that_fits(lines: list[Line], height: int, largest: int) -> int:
    return largest_size(largest, lambda size: _height(lines, size) <= height, MIN_TEXT)


def _fitted_lines(
    lines: list[Line], width: int, height: int, largest: int
) -> list[tuple[Line, str, int]]:
    """Return as many lines as fit, with their sizes, without the least important."""
    kept = lines
    while kept:
        size = _largest_that_fits(kept, height, min(largest, MAX_DETAIL))
        fitted = [(line, line.fitted(width, size)) for line in kept]
        if _height(kept, size) <= height and all(shown for _, shown in fitted):
            return [(line, *shown) for line, shown in fitted if shown]
        least = max(line.rank for line in kept)
        kept = [line for line in kept if line.rank != least]
    return []


def _busy_fill(context: WidgetContext, look: Look) -> str:
    """Return the color behind "Busy", which the display has and which can be seen."""
    color = look.highlight(context.options["busyColor"], context.display)
    if color not in SUPPORTED_COLORS:
        color = look.highlight(look.ink, context.display)
    return color if color in SUPPORTED_COLORS else "black"


def _status(
    context: WidgetContext, look: Look, width: int, height: int, *, busy: bool
) -> dict[str, Any]:
    """
    Return "Free" in an outline or "Busy" on a filled block.

    The two differ in more than their color, because many displays have none, and in
    more than their word, which is hard to read from afar.
    """
    word = context.t("busy" if busy else "free")
    shortest = min(width, height)
    block: dict[str, Any] = {
        "type": "column",
        "justify": "center",
        "h": height,
        "radius": min(look.radius, shortest // 4),
    }
    if busy:
        fill = _busy_fill(context, look)
        ink = "white" if lightness(fill) < MIDDLE else "black"
        block["background"] = fill
    else:
        ink = look.ink
        border = min(clamp(shortest // 40, 2, 5), shortest // 2)
        block |= {"border": ink, "border_width": border}
    room = round(width * WORD_SHARE)
    size = fit_text(word, room, fit_height(height - SLACK, MAX_STATUS))
    # The block alone still tells free from busy where there is no room for the word.
    if text_width(word, size) <= room and line_height(size) <= height:
        text = look.text(
            word, size=size, color=ink, align="center", h=line_height(size)
        )
        block["children"] = [text]
    return block


def _text(look: Look, text: str, size: int) -> dict[str, Any]:
    """Return one centered line of text."""
    return look.text(text, size=size, align="center", h=line_height(size))


def _stacked(
    context: WidgetContext, look: Look, schedule: Schedule, width: int, height: int
) -> dict[str, Any]:
    """Return the name, the status and the other lines, one above the other."""
    fitted = _fitted_lines(
        _lines(context, schedule),
        _room(width),
        round(height * DETAILS_SHARE),
        height // LINES_BELOW,
    )
    rest = height - sum(line_height(size) + GAP for _, _, size in fitted)
    busy = schedule.current is not None
    children = [_text(look, text, size) for _, text, size in fitted]
    has_name = bool(fitted) and fitted[0][0].rank == NAME
    children.insert(
        1 if has_name else 0,
        _status(context, look, width, max(1, rest), busy=busy),
    )
    return {"type": "column", "gap": GAP, "children": children}


def _side_by_side(
    context: WidgetContext, look: Look, schedule: Schedule, width: int, height: int
) -> dict[str, Any]:
    """Return the status with the other lines beside it."""
    gap = max(SLACK, height // 14)
    beside = round((width - gap) * DETAILS_SHARE)
    fitted = _fitted_lines(
        _lines(context, schedule), _room(beside), height, height // LINES_BESIDE
    )
    room = width - gap - beside if fitted else width
    busy = schedule.current is not None
    status = _status(context, look, room, height, busy=busy)
    children = [{**status, "w": room}]
    if fitted:
        details = {
            "type": "column",
            "justify": "center",
            "gap": GAP,
            "grow": 1,
            "children": [_text(look, text, size) for _, text, size in fitted],
        }
        children.append(details)
    return {"type": "row", "gap": gap, "children": children}


def _card(context: WidgetContext, look: Look) -> dict[str, Any]:
    """Return the status and the other lines, arranged for the shape of the frame."""
    box = context.box
    padding = clamp(min(box.width, box.height) // 14, 0, 16)
    width = max(1, box.width - 2 * padding)
    height = max(1, box.height - 2 * padding)
    arrange = _side_by_side if box.width > WIDE * box.height else _stacked
    card = arrange(context, look, schedule_of(context), width, height)
    return {**card, "padding": padding, **look.frame()}


def _missing_message(context: WidgetContext) -> str | None:
    """Return the key of what to say without a calendar, or None when there is one."""
    if not context.sources["calendar"]:
        return "choose_calendar"
    if context.data["calendar"][0]["missing"]:
        return "calendar_missing"
    return None


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the status, or say why there is none. Without an answer nobody is free."""
    look = Look.of(context)
    message = _missing_message(context)
    if message is not None:
        return compose(context, look.message(context.box, context.t(message)))
    return compose(context, _card(context, look))


def next_change(context: WidgetContext) -> datetime | None:
    """
    Return when the status or the title changes, but at the latest midnight.

    By midnight "tomorrow" has another meaning, and one more day is read.
    """
    if _missing_message(context) is not None:
        return None
    schedule = schedule_of(context)
    moments = [next_midnight(context)]
    if schedule.current:
        moments.append(schedule.current.end)
        if context.options["showTitles"]:
            for event in schedule.current.events:
                moments += (event.start, event.end)
    elif schedule.following:
        moments.append(schedule.following.start)
    return earliest(context, moments)


RENDERER = render
NEXT_CHANGE = next_change
