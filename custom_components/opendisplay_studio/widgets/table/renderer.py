"""Table: a row for each room or thing, with up to four values side by side."""

from __future__ import annotations

from dataclasses import dataclass
from math import ceil
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    CUT_MARK,
    ListRows,
    Look,
    WidgetContext,
    clamp,
    compose,
    list_counter,
    list_rows,
    show_old_data,
    size_limit,
    text_room,
    truncate,
)
from custom_components.opendisplay_studio.widgets.table.cells import (
    SOURCE,
    Cell,
    Column,
    Table,
    table_of,
)
from custom_components.opendisplay_studio.widgets.table.widths import (
    GAP,
    Widths,
    icon_room,
    icon_size,
    widths_of,
)

ROW_HEIGHT: Final = 22
TITLE_HEIGHT: Final = 18
COUNTER_HEIGHT: Final = 18
# The titles are smaller than the values, and so is their line.
TITLE_SHARE: Final = 0.85
USUAL_TEXT: Final = 28
# The text takes this part of the height of a row.
TEXT_SHARE: Final = 0.6
TOTAL_LINE: Final = 2


@dataclass(frozen=True, slots=True)
class Lines:
    """The lines of a table from top to bottom, and how high they are."""

    rows: ListRows
    has_titles: bool
    has_total: bool

    @property
    def title_height(self) -> int:
        """Return the height of the titles."""
        return max(TITLE_HEIGHT, int(self.rows.height * TITLE_SHARE))


def _fixed_height(*, has_titles: bool, has_total: bool) -> int:
    return has_titles * TITLE_HEIGHT + has_total * ROW_HEIGHT


def _lines(context: WidgetContext, table: Table) -> Lines:
    """
    Return the lines that fit: at least one row, and a count of those left out.

    A frame too low for that has no total, and then no titles either.
    """
    needed, height = len(table.names), context.box.height
    least = ROW_HEIGHT + (COUNTER_HEIGHT if needed > 1 else 0)
    has_titles, has_total = table.has_titles, table.has_total
    if has_total and height - _fixed_height(has_titles=has_titles, has_total=True) < (
        least
    ):
        has_total = False
    if has_titles and height - TITLE_HEIGHT < least:
        has_titles = False
    fixed = _fixed_height(has_titles=has_titles, has_total=has_total)
    rows = list_rows(height - fixed, needed)
    room = height - rows.has_counter * COUNTER_HEIGHT
    room -= has_titles + has_total * TOTAL_LINE
    room -= context.options["showDividers"] * (rows.count - 1)
    row_height = int(room / (rows.count + has_total + has_titles * TITLE_SHARE))
    if has_titles and row_height * TITLE_SHARE < TITLE_HEIGHT:
        row_height = (room - TITLE_HEIGHT) // (rows.count + has_total)
    # Rows are only as high as their text needs. The rest of the frame stays empty.
    highest = ceil(size_limit(context.options, USUAL_TEXT) / TEXT_SHARE)
    row_height = clamp(row_height, 1, highest)
    return Lines(
        ListRows(rows.count, row_height, rows.has_counter), has_titles, has_total
    )


def _name(look: Look, value: str, width: int, size: int) -> dict[str, Any]:
    """Return a name at the left, or empty room where not even dots fit."""
    if not value or width < text_room(CUT_MARK, size):
        return {"type": "spacer"}
    return look.text(value, size=size, truncate=True, w=width)


def _title(column: Column, width: int, size: int) -> str:
    """Return a title. When it is cut, its unit stays, because the cells have none."""
    if not column.unit or text_room(column.title, size) <= width:
        return column.title
    left = width - text_room(f" {column.unit}", size)
    short = truncate(column.words, left, size, CUT_MARK)
    # Dots without a letter say nothing.
    return f"{short} {column.unit}" if short != CUT_MARK else column.unit


def _value(look: Look, cell: Cell, width: int, size: int) -> dict[str, Any]:
    """Return a cell at the right of its column. Part of a number would be wrong."""
    fits = text_room(cell.text, size) <= width
    text = cell.text if fits or not cell.is_number else CUT_MARK
    return look.text(text, size=size, align="right", truncate=True, w=width)


def _row(children: list[dict[str, Any]], height: int, **fields: Any) -> dict[str, Any]:
    return {
        "type": "row",
        "gap": GAP,
        "padding": [0, GAP],
        "align": "center",
        "h": height,
        "children": children,
        **fields,
    }


class _Drawing:
    """Turns a table into lines, all with the same columns."""

    def __init__(
        self, look: Look, table: Table, lines: Lines, widths: Widths, total: str
    ) -> None:
        self._look = look
        self._table = table
        self._lines = lines
        self._widths = widths
        self._total = total

    def _name(self, value: str, icon: str = "") -> list[dict[str, Any]]:
        """Return the name of a row, behind the place for the icons if there is one."""
        size, width = self._widths.size, self._widths.name
        if icon:
            return [
                self._look.icon(icon, size=icon_size(size)),
                _name(self._look, value, width, size),
            ]
        wide = width + icon_room(self._table, size)
        return [{**_name(self._look, value, width, size), "w": wide}]

    def titles(self) -> dict[str, Any]:
        """Return the first line, with the titles of the columns."""
        size = self._widths.title_size
        name_width = self._widths.name + icon_room(self._table, self._widths.size)
        children = [_name(self._look, self._table.name_title, name_width, size)]
        children[0]["w"] = name_width
        children += [
            self._look.text(
                _title(column, width, size),
                size=size,
                align="right",
                truncate=True,
                w=width,
            )
            if column.title
            else {"type": "spacer", "w": width}
            for column, width in zip(
                self._table.columns, self._widths.columns, strict=True
            )
        ]
        return _row(children, self._lines.title_height)

    def row(self, index: int) -> dict[str, Any]:
        """Return one row of values."""
        cells = [column.cells[index] for column in self._table.columns]
        name = self._name(self._table.names[index], self._table.icons[index])
        return self._line(name, cells)

    def total(self) -> dict[str, Any]:
        """Return the last line. A column that cannot be added stays empty."""
        cells = [column.total or Cell("") for column in self._table.columns]
        return self._line(self._name(self._total), cells)

    def _line(self, name: list[dict[str, Any]], cells: list[Cell]) -> dict[str, Any]:
        size = self._widths.size
        values = [
            _value(self._look, cell, width, size)
            if cell.text
            else {"type": "spacer", "w": width}
            for cell, width in zip(cells, self._widths.columns, strict=True)
        ]
        return _row([*name, *values], self._lines.rows.height)


def _fitted(context: WidgetContext) -> tuple[Table, Lines, Widths]:
    """
    Return the columns that fit, with the lines and widths for just these.

    A column that goes can take the only title or total with it, which gives their line
    to the rows. Every round has fewer columns than the one before, so this ends.
    """
    whole, total = table_of(context), context.t("total")
    count = len(whole.columns)
    while True:
        lines = _lines(context, whole.first(count))
        table = table_of(
            context, with_titles=lines.has_titles, with_total=lines.has_total
        ).first(count)
        widths = widths_of(
            table,
            context.options,
            lines.rows.height,
            context.box.width,
            total if lines.has_total else "",
        )
        if len(widths.columns) == count:
            return table, lines, widths
        count = len(widths.columns)


def _table(context: WidgetContext, look: Look) -> dict[str, Any]:
    """Lay out the lines of a table, one below the other."""
    table, lines, widths = _fitted(context)
    width = context.box.width
    drawing = _Drawing(look, table, lines, widths, context.t("total"))
    children: list[dict[str, Any]] = []
    if lines.has_titles:
        children += [drawing.titles(), look.divider()]
    for index in range(lines.rows.count):
        if index and context.options["showDividers"]:
            children.append(look.divider())
        children.append(drawing.row(index))
    if lines.rows.has_counter:
        more = context.t("more", count=len(table.names) - lines.rows.count)
        children.append(list_counter(look, more, width, look.ink))
    if lines.has_total:
        children.append(look.divider(width=TOTAL_LINE, h=TOTAL_LINE))
        children.append(drawing.total())
    return {"type": "column", **look.frame(), "children": children}


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the picked entities as rows, or say that none is picked."""
    look = Look.of(context)
    if not context.sources[SOURCE]:
        return compose(context, look.message(context.box, context.t("choose_entities")))
    return compose(context, _table(context, look))


RENDERER = render
