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
# How many letters of a name or title stay when it has to be cut.
READABLE_LETTERS: Final = 4
# The smallest text and the letters of a title to try, from the best to the last. The
# decimal point is hard to see in the smallest text, so a title loses a letter first.
CUTS: Final = ((11, 4), (11, 3), (11, 2), (10, 4), (10, 3), (10, 2), (10, 1), (10, 0))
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


def _start(text: str, letters: int) -> str:
    """Return a text with only its first letters, if there are more."""
    return text if len(text) <= letters else text[:letters] + CUT_MARK


def _least_title(column: Column, letters: int) -> str:
    """Return the shortest title. The unit can stand alone, dots cannot."""
    if not column.unit:
        return _start(column.title, max(1, letters))
    words = _start(column.words, letters)
    return f"{words} {column.unit}" if letters and words else column.unit


def _least_width(column: Column, size: int, room: int, letters: int) -> int:
    """Return the width of a column when its title and long texts are cut."""
    cells = [*column.cells, *([column.total] if column.total else [])]
    texts = _widest([cell.text for cell in cells if not cell.is_number], size)
    numbers = _widest([cell.text for cell in cells if cell.is_number], size)
    title = _widest([_least_title(column, letters)], title_size(size))
    return max(numbers, title, min(texts, room // TEXT_SHARE))


def _needs(table: Table, letters: int, size: int, width: int, total: str) -> _Needs:
    columns = table.columns
    room = width - 2 * GAP - len(columns) * GAP - icon_room(table, size)
    starts = [_start(name, READABLE_LETTERS) for name in table.names]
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
        least_name=max(
            _widest(starts, size),
            _widest([_start(table.name_title, max(1, letters))], title_size(size)),
        ),
        values=values,
        whole=[max(pair) for pair in zip(values, titles, strict=True)],
        least=[_least_width(column, size, room, letters) for column in columns],
    )


def _spread(needs: _Needs, size: int) -> Widths:
    """Give everything its whole width, and spread what is left over the columns."""
    spare = max(0, needs.room - needs.name - sum(needs.whole))
    each = spare // (len(needs.whole) + 1)
    columns = [width + each for width in needs.whole]
    return Widths(size, needs.room - sum(columns), columns)


def _share(left: int, wanted: list[int]) -> list[int]:
    """Spread `left` evenly; what one does not want goes to the others."""
    shares = [0] * len(wanted)
    smallest_first = sorted(range(len(wanted)), key=lambda index: wanted[index])
    for place, index in enumerate(smallest_first):
        shares[index] = clamp(wanted[index], 0, left // (len(wanted) - place))
        left -= shares[index]
    return shares


def _squeezed(needs: _Needs, size: int) -> Widths:
    """Give what is left first to a part of the name, then to the columns."""
    columns = [min(width, needs.room) for width in needs.least]
    name = clamp(needs.room // NAME_SHARE, needs.least_name, needs.name)
    name = max(0, min(name, needs.room - sum(columns)))
    for wanted in (needs.values, needs.whole):
        left = needs.room - name - sum(columns)
        missing = [
            max(0, width - column)
            for width, column in zip(wanted, columns, strict=True)
        ]
        more = _share(left, missing)
        columns = [sum(pair) for pair in zip(columns, more, strict=True)]
    return Widths(size, needs.room - sum(columns), columns)


def widths_of(
    table: Table, options: dict[str, Any], row_height: int, width: int, total: str
) -> Widths:
    """
    Return the widths for the largest text at which nothing is cut.

    Where that is not possible, names, titles and long texts are cut. In a very narrow
    frame a title has fewer letters than a name. Only when the numbers have no place
    either, columns go, from the right.
    """
    for count in range(len(table.columns), 0, -1):

        def needs(
            size: int, letters: int = READABLE_LETTERS, count: int = count
        ) -> _Needs:
            return _needs(table.first(count), letters, size, width, total)

        whole = list_text_size(options, row_height, lambda size: needs(size).fits_whole)
        if needs(whole).fits_whole:
            return _spread(needs(whole), whole)
        for smallest, letters in CUTS:

            def fits(size: int, letters: int = letters) -> bool:
                return needs(size, letters).fits_cut

            size = largest_size(whole, fits, smallest)
            if fits(size):
                return _squeezed(needs(size, letters), size)
    return _squeezed(needs(MIN_SIZE), MIN_SIZE)
