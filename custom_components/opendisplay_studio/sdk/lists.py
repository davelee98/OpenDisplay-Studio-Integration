"""Lists with a name and a value per line, that count what has no place."""

from __future__ import annotations

from bisect import bisect_left
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.odl import clamp

from .fitting import fit_text, size_limit, text_width
from .look import Look

LIST_GAP: Final = 8
MIN_ROW_HEIGHT: Final = 22
MIN_SIZE: Final = 10
MAX_SIZE: Final = 28
# Names are cut rather than drawn smaller than this.
READABLE_SIZE: Final = 12
COUNTER_SIZE: Final = 12
COUNTER_HEIGHT: Final = 18
# The share of the text that a long value may take from a long name.
VALUE_SHARE: Final = 0.6
# Text measured alone wraps when its box is exactly as wide.
SLACK: Final = 4


@dataclass(frozen=True, slots=True)
class ListRows:
    """How many rows a list has, how high each is and whether a count follows them."""

    count: int
    height: int
    has_counter: bool


def list_rows(height: int, needed: int, most: int | None = None) -> ListRows:
    """
    Return the rows that fit in `height`, at least one and at most `most`.

    When some of the `needed` rows have no place, room is kept for a line that says so,
    unless the list is too low for it.
    """
    allowed = needed if most is None else min(needed, most)
    rows = clamp(height // MIN_ROW_HEIGHT, 1, allowed)
    has_counter = needed > rows and height >= MIN_ROW_HEIGHT + COUNTER_HEIGHT
    if has_counter:
        height -= COUNTER_HEIGHT
        rows = min(rows, height // MIN_ROW_HEIGHT)
    return ListRows(rows, height // rows, has_counter)


def most_important[Entry](
    entries: list[Entry], places: int, importance: Callable[[Entry], Any]
) -> tuple[list[Entry], list[Entry]]:
    """
    Return the entries that get a place and those that do not.

    The lowest `importance` comes first. Both lists keep the order of `entries`.
    """
    ranked = sorted(range(len(entries)), key=lambda index: importance(entries[index]))
    placed = set(ranked[:places])
    shown = [entry for index, entry in enumerate(entries) if index in placed]
    left_out = [entry for index, entry in enumerate(entries) if index not in placed]
    return shown, left_out


def list_text_size(
    options: dict[str, Any], row_height: int, fits: Callable[[int], bool]
) -> int:
    """Return the largest size at which every line `fits`, but keep it readable."""
    largest = clamp(row_height * 6 // 10, MIN_SIZE, size_limit(options, MAX_SIZE))
    # Measuring text at every size would take long for a high list.
    sizes = range(largest, min(largest, READABLE_SIZE), -1)
    first_fitting = bisect_left(sizes, x=True, key=fits)
    return largest - first_fitting


def text_room(value: str, size: int) -> int:
    """Return the width of a box in which `value` stays on one line."""
    return text_width(value, size) + SLACK


def value_width(name: str, value: str, size: int, room: int) -> int:
    """Return the width of a value: whole, unless a long name needs some of it."""
    left_by_name = room - text_room(name, size)
    longest = max(left_by_name, round(room * VALUE_SHARE))
    return max(1, min(text_room(value, size), longest))


def list_counter(look: Look, value: str, width: int, color: str) -> dict[str, Any]:
    """Return the last line of a list `width` pixels wide: what is left out."""
    room = width - 2 * LIST_GAP
    line = look.text(
        value,
        size=fit_text(value, room - SLACK, COUNTER_SIZE),
        color=color,
        align="right",
        truncate=True,
        grow=1,
    )
    return {
        "type": "row",
        "h": COUNTER_HEIGHT,
        "padding": [0, LIST_GAP],
        "children": [line],
    }


def fits_counter(value: str, width: int) -> bool:
    """Return whether the text of a counter fits a list at its usual size."""
    return text_room(value, COUNTER_SIZE) <= width - 2 * LIST_GAP
