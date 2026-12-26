"""What a table says: the names, the cells of each column and their total."""

from __future__ import annotations

from dataclasses import dataclass, replace
from decimal import Decimal
from math import isfinite
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    WidgetContext,
    drawable_icon,
    format_value,
    number_of,
    without_line_breaks,
)

SOURCE: Final = "rows"
NO_VALUE: Final = "—"
# The first column is the pick itself; the others are fields of it.
OTHER_COLUMNS: Final = ("value2", "value3", "value4")
# Nobody wants to know what the temperatures of all rooms add up to.
NEVER_ADDED: Final = frozenset({"%", "°", "°C", "°F", "K"})
# What some devices report without a value.
NOT_A_NUMBER: Final = frozenset({"nan", "inf", "infinity"})


@dataclass(frozen=True, slots=True)
class Cell:
    """The text of one cell. A number is drawn whole or not at all."""

    text: str
    is_number: bool = False


@dataclass(frozen=True, slots=True)
class Column:
    """
    One column of values, with the total below it if it has one.

    `unit` is the end of a title such as "Today (kWh)" when the cells rely on it.
    """

    title: str
    unit: str
    cells: list[Cell]
    total: Cell | None

    @property
    def words(self) -> str:
        """Return the title without that unit."""
        return self.title.removesuffix(self.unit).rstrip()


@dataclass(frozen=True, slots=True)
class Table:
    """All that is shown when there is room for it."""

    name_title: str
    names: list[str]
    icons: list[str]
    columns: list[Column]

    @property
    def has_titles(self) -> bool:
        """Return whether the first line of the table names its columns."""
        return bool(self.name_title or any(column.title for column in self.columns))

    @property
    def has_total(self) -> bool:
        """Return whether any column has a total."""
        return any(column.total is not None for column in self.columns)

    def first(self, count: int) -> Table:
        """Return the table with only its first `count` columns."""
        return replace(self, columns=self.columns[:count])


def _number(data: dict[str, Any]) -> Decimal | None:
    """
    Return a state as the exact number it is written as, or None.

    A text such as "7e1234567" is not one. An exact "1e-9999" would have thousands of
    digits, so a state with an exponent is only as exact as a float.
    """
    state = data["state"]
    number = number_of(state)
    if number is None or not isfinite(number):
        return None
    return Decimal(repr(number) if "e" in state.lower() else state)


def _is_readable(data: dict[str, Any]) -> bool:
    """Return whether an entity has a value."""
    state = data["state"].strip().lower().lstrip("+-")
    return data["available"] and state not in NOT_A_NUMBER


def _names_unit(title: str, unit: str) -> bool:
    """Return whether a title such as "Today (kWh)" ends with the unit in brackets."""
    return bool(unit) and title.endswith(f"({unit})")


def _with_unit(text: str, unit: str, title: str, options: dict[str, Any]) -> str:
    """Return a value with its unit, unless the title has it already."""
    if not unit or not options["showUnit"] or _names_unit(title, unit):
        return text
    return f"{text} {unit}"


def _cell(context: WidgetContext, data: dict[str, Any] | None, title: str) -> Cell:
    if data is None or not _is_readable(data):
        return Cell(NO_VALUE)
    options = context.options
    value = format_value(
        data["state"], data["display_state"], options["decimals"], context.language
    )
    text = _with_unit(without_line_breaks(value), data["unit"], title, options)
    return Cell(text, is_number=_number(data) is not None)


def _total(
    context: WidgetContext, column: list[dict[str, Any] | None], title: str
) -> Cell | None:
    """
    Return the sum of a column, or None when its values cannot be added.

    A sum without an entity that has no value now would be wrong, so there is none then.
    """
    entities = [data for data in column if data is not None]
    readable = [data for data in entities if _is_readable(data)]
    numbers = [number for data in readable if (number := _number(data)) is not None]
    # An entity without a value now may still have its unit.
    units = {data["unit"] for data in readable}
    units |= {data["unit"] for data in entities if data["unit"]}
    if len(numbers) < len(readable) or len(units) > 1 or units & NEVER_ADDED:
        return None
    if len(readable) < len(entities):
        return Cell(NO_VALUE)
    text = f"{sum(numbers):f}"
    value = format_value(text, text, context.options["decimals"], context.language)
    return Cell(_with_unit(value, units.pop(), title, context.options), is_number=True)


def _column(
    context: WidgetContext,
    title: str,
    column: list[dict[str, Any] | None],
    *,
    with_total: bool,
) -> Column:
    units = {data["unit"] for data in column if data is not None}
    named = next((unit for unit in units if _names_unit(title, unit)), None)
    total = _total(context, column, title) if with_total else None
    return Column(
        title=title,
        unit=f"({named})" if named else "",
        cells=[_cell(context, data, title) for data in column],
        total=total,
    )


def table_of(
    context: WidgetContext, *, with_titles: bool = True, with_total: bool = True
) -> Table:
    """
    Read the rows. A column in which no row has an entity is left out.

    Without titles the cells have the units that the titles would have shown.
    """
    with_total = with_total and context.options["showTotal"]

    def title(key: str) -> str:
        return without_line_breaks(context.options[key]) if with_titles else ""

    picks, data = context.sources[SOURCE], context.data[SOURCE]
    fields = context.field_data[SOURCE]
    found: list[list[dict[str, Any] | None]] = [
        list(data),
        *([values.get(key) for values in fields] for key in OTHER_COLUMNS),
    ]
    return Table(
        name_title=title("nameTitle"),
        names=[
            without_line_breaks(pick.get("label", ""))
            or without_line_breaks(entity["name"])
            for pick, entity in zip(picks, data, strict=True)
        ],
        icons=[drawable_icon(pick.get("icon"), "") for pick in picks],
        columns=[
            _column(context, title(f"title{number}"), column, with_total=with_total)
            for number, column in enumerate(found, start=1)
            if any(entity is not None for entity in column)
        ],
    )
