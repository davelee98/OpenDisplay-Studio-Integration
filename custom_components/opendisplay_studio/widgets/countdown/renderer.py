"""Countdown: the days until a date or an event as one large number."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime
from typing import Any, Final

from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    compose,
    day_heading,
    earliest,
    fit_text,
    line_height,
    next_midnight,
    show_old_data,
    text_width,
)
from custom_components.opendisplay_studio.sdk.fitting import widest_digits
from custom_components.opendisplay_studio.widgets.countdown.target import (
    NoTarget,
    Target,
    find_target,
)

MIN_TEXT: Final = 10
MAX_TITLE: Final = 40
MAX_DATE: Final = 28
MAX_NUMBER: Final = 400
# Below this height the date makes room for the number.
MIN_HEIGHT_WITH_DATE: Final = 84
# The words beside the number, such as "in" and "days", compared to the number.
WORD_SHARE: Final = 0.35
WORD_GAP_SHARE: Final = 0.12
# Digits end here, measured from the top of their line. The rest of a line is room for
# letters such as "g", which a number does not have.
DIGIT_HEIGHT_SHARE: Final = 1.1
GAP: Final = 2
# There is nothing to count until the user or a source changes something.
UNCHANGING_MESSAGES: Final = {"choose_target", "invalid_date", "calendar_missing"}
# Text measured alone wraps when its box is exactly as wide.
SLACK: Final = 4
DAYS_WITHOUT_YEAR: Final = 365


def _largest(maximum: int, fits: Callable[[int], bool]) -> int:
    """Return the largest size up to `maximum` that fits, or the smallest there is."""
    low, high = MIN_TEXT, max(MIN_TEXT, maximum)
    while low < high:
        middle = (low + high + 1) // 2
        if fits(middle):
            low = middle
        else:
            high = middle - 1
    return low


def _word_size(number_size: int) -> int:
    return max(MIN_TEXT, round(number_size * WORD_SHARE))


def _word_gap(number_size: int) -> int:
    return max(GAP, round(number_size * WORD_GAP_SHARE))


def _line(look: Look, value: str, size: int) -> dict[str, Any]:
    """Return one centered line of text."""
    return look.text(value, size=size, align="center", h=line_height(size))


def _number_height(size: int) -> int:
    return min(line_height(size), round(size * DIGIT_HEIGHT_SHARE))


def _single_word(look: Look, word: str, area: Box) -> dict[str, Any]:
    """Return "Today" or "Tomorrow" as large as the area allows."""
    tallest = _largest(MAX_NUMBER, lambda size: line_height(size) <= area.height)
    return _line(look, word, fit_text(word, area.width - SLACK, tallest, MIN_TEXT))


def _number(look: Look, phrase: str, days: int, area: Box) -> dict[str, Any]:
    """
    Return the number large, with the words of the phrase small around it.

    The words are beside the number, or above and below it where that makes the number
    larger. The size depends on how many digits the number has and not on which.
    """
    before, after = (part.strip() for part in phrase.split("{count}"))
    words = [word for word in (before, after) if word]
    number = str(days)

    def number_width(size: int) -> int:
        return text_width(widest_digits(number, size), size) + SLACK

    def widths(size: int) -> list[int]:
        return [text_width(word, _word_size(size)) + SLACK for word in words]

    def fits_beside(size: int) -> bool:
        gaps = len(words) * _word_gap(size)
        width = number_width(size) + sum(widths(size)) + gaps
        return width <= area.width and _number_height(size) <= area.height

    def fits_stacked(size: int) -> bool:
        height = _number_height(size) + len(words) * line_height(_word_size(size))
        widest = max(number_width(size), *widths(size))
        return widest <= area.width and height <= area.height

    beside = _largest(MAX_NUMBER, fits_beside)
    stacked = _largest(MAX_NUMBER, fits_stacked)
    size = max(beside, stacked)
    word_size = _word_size(size)
    if stacked > beside:
        lines = [
            {**_line(look, number, size), "h": _number_height(size)}
            if part == number
            else _line(look, part, word_size)
            for part in (before, number, after)
            if part
        ]
        return {"type": "column", "children": lines}
    parts = [
        look.text(number, size=size, h=_number_height(size))
        if part == number
        else look.text(part, size=word_size)
        for part in (before, number, after)
        if part
    ]
    return {
        "type": "row",
        "gap": _word_gap(size),
        "justify": "center",
        "align": "end",
        "h": _number_height(size),
        "children": parts,
    }


def _distance(
    context: WidgetContext, look: Look, days: int, area: Box
) -> dict[str, Any]:
    """Return how far the day is, in the words of the dashboard's language."""
    word = {-1: "yesterday", 0: "today", 1: "tomorrow"}.get(days)
    if word is not None:
        return _single_word(look, context.t(word), area)
    phrase = context.t("in_days" if days > 0 else "days_ago")
    return _number(look, phrase, abs(days), area)


def _date_text(
    context: WidgetContext, day: date, days: int, width: int, size: int
) -> str:
    """Return the day in words, in short when the whole does not fit."""
    year = f" {day.year}" if abs(days) >= DAYS_WITHOUT_YEAR else ""
    full = day_heading(day, context.language, "full") + year
    if text_width(full, size) + SLACK <= width:
        return full
    return day_heading(day, context.language, "short") + year


def _card(context: WidgetContext, look: Look, target: Target) -> dict[str, Any]:
    """Return the title, the distance and the date, one above the other."""
    box = context.box
    padding = clamp(min(box.width, box.height) // 14, 4, 16)
    width = max(1, box.width - 2 * padding)
    height = max(1, box.height - 2 * padding)
    days = (target.day - context.now.date()).days
    room = height
    title = None
    if target.title:
        largest = clamp(height // 6, 12, MAX_TITLE)
        size = fit_text(target.title, width - SLACK, largest, min(largest, 12))
        title = {**_line(look, target.title, size), "truncate": True}
        room -= title["h"] + GAP
    day = None
    if context.options["showDate"] and box.height >= MIN_HEIGHT_WITH_DATE:
        size = clamp(height // 9, MIN_TEXT, MAX_DATE)
        text = _date_text(context, target.day, days, width, size)
        size = fit_text(text, width - SLACK, size, MIN_TEXT)
        day = {**_line(look, text, size), "truncate": True}
        room -= day["h"] + GAP
    distance = _distance(context, look, days, Box(0, 0, width, max(1, room)))
    return {
        "type": "column",
        "padding": padding,
        "gap": GAP,
        "justify": "center",
        **look.frame(),
        "children": [part for part in (title, distance, day) if part is not None],
    }


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the days that are left, or say why there is nothing to count."""
    look = Look.of(context)
    target = find_target(context)
    if isinstance(target, NoTarget):
        return compose(context, look.message(context.box, context.t(target.message)))
    return compose(context, _card(context, look, target))


def next_change(context: WidgetContext) -> datetime | None:
    """Return the end of the event, which another one can replace, or midnight."""
    target = find_target(context)
    if isinstance(target, NoTarget):
        is_unchanging = target.message in UNCHANGING_MESSAGES
        # In an empty calendar the next day comes into its range.
        return None if is_unchanging else next_midnight(context)
    return earliest(context, (target.end, next_midnight(context)))


RENDERER = render
NEXT_CHANGE = next_change
