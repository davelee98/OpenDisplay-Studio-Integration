"""How wide the columns of a table are, and how many of them there is room for."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    CUT_MARK,
    clamp,
    largest_size,
    list_text_size,
    text_room,
)
from custom_components.opendisplay_studio.widgets.table.cells import Column, Table

GAP: Final = 10
MIN_SIZE: Final = 10
TITLE_SCALE: Final = 0.85
ICON_SCALE: Final = 1.25
# How much of a name stays when it has to be cut.
READABLE_LETTERS: Final = 4
# A long text, such as the title of a song, leaves room for the other columns.
TEXT_SHARE: Final = 4
# The share of the width that a name gets before the titles grow.
NAME_SHARE: Final = 3


@dataclass(frozen=True, slots=True)
class Widths:
    """The text size and the width of the names and of each column that is shown."""

    size: int
    name: int
    columns: list[int]

    @property
    def title_size(self) -> int:
        """Return the size of the titles, a little smaller than the values."""
        return title_size(self.size)


def title_size(size: int) -> int:
    """Return the size of the titles beside values of `size`."""
    return max(MIN_SIZE, round(size * TITLE_SCALE))


def icon_size(size: int) -> int:
    """Return the size of an icon beside text of `size`."""
    return round(size * ICON_SCALE)


def icon_room(table: Table, size: int) -> int:
    """Return the width in front of the names; all rows leave it, so they line up."""
    return icon_size(size) + GAP if any(table.icons) else 0


@dataclass(frozen=True, slots=True)
class _Needs:
    """What the names and columns need at one text size, whole and at least."""

    room: int
    name: int
    least_name: int
    values: list[int]
    whole: list[int]
    least: list[int]

    @property
    def fits_whole(self) -> bool:
        return self.name + sum(self.whole) <= self.room

    @property
    def fits_cut(self) -> bool:
        return self.least_name + sum(self.least) <= self.room


def _widest(texts: list[str], size: int) -> int:
    return max((text_room(text, size) for text in texts if text), default=0)


def _least_width(column: Column, size: int, room: int) -> int:
    """Return the width of a column that cuts a long text, but no number or unit."""
    cells = [*column.cells, *([column.total] if column.total else [])]
    texts = _widest([cell.text for cell in cells if not cell.is_number], size)
    numbers = _widest([cell.text for cell in cells if cell.is_number], size)
    unit = _widest([column.unit], title_size(size))
    return max(numbers, unit, min(texts, room // TEXT_SHARE))


def _needs(table: Table, count: int, size: int, width: int, total: str) -> _Needs:
    columns = table.columns[:count]
    room = width - 2 * GAP - count * GAP - icon_room(table, size)
    starts = [
        name if len(name) <= READABLE_LETTERS else name[:READABLE_LETTERS] + CUT_MARK
        for name in table.names
    ]
    values = [
        _widest(
            [cell.text for cell in column.cells]
            + ([column.total.text] if column.total else []),
            size,
        )
        for column in columns
    ]
    titles = [_widest([column.title], title_size(size)) for column in columns]
    name = max(
        _widest([*table.names, total], size),
        _widest([table.name_title], title_size(size)),
    )
    return _Needs(
        room=room,
        name=name,
        least_name=_widest(starts, size),
        values=values,
        whole=[max(pair) for pair in zip(values, titles, strict=True)],
        least=[_least_width(column, size, room) for column in columns],
    )


def _spread(needs: _Needs, size: int) -> Widths:
    """Give everything its whole width, and spread what is left over the columns."""
    spare = max(0, needs.room - needs.name - sum(needs.whole))
    each = spare // (len(needs.whole) + 1)
    columns = [width + each for width in needs.whole]
    return Widths(size, needs.room - sum(columns), columns)


def _squeezed(needs: _Needs, size: int) -> Widths:
    """Give what is left first to a part of the name, then to the columns."""
    columns = [min(width, needs.room) for width in needs.least]
    name = clamp(needs.room // NAME_SHARE, needs.least_name, needs.name)
    name = max(0, min(name, needs.room - sum(columns)))
    left = needs.room - name - sum(columns)
    for wanted in (needs.values, needs.whole):
        for index, width in enumerate(wanted):
            more = clamp(width - columns[index], 0, left)
            columns[index] += more
            left -= more
    return Widths(size, name + left, columns)


def widths_of(
    table: Table, options: dict[str, Any], row_height: int, width: int, total: str
) -> Widths:
    """
    Return the widths for the largest text at which nothing is cut.

    Where that is not possible, names, titles and long texts are cut. Only when the
    numbers have no place either, columns go, from the right.
    """
    for count in range(len(table.columns), 0, -1):

        def needs(size: int, count: int = count) -> _Needs:
            return _needs(table, count, size, width, total)

        size = list_text_size(options, row_height, lambda size: needs(size).fits_whole)
        if needs(size).fits_whole:
            return _spread(needs(size), size)
        size = largest_size(size, lambda size: needs(size).fits_cut, MIN_SIZE)
        if needs(size).fits_cut:
            return _squeezed(needs(size), size)
    return _squeezed(needs(MIN_SIZE), MIN_SIZE)
