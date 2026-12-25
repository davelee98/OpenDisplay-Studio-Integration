"""The ways to lay out the energy overview, each with the sizes that fit its frame."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field, replace
from itertools import batched
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    largest_size,
    line_height,
    line_width,
    most_important,
    widest_digits,
)
from custom_components.opendisplay_studio.widgets.energy_overview.amounts import (
    BATTERY,
    GRID,
    HOME,
    SOLAR,
)

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

    from .amounts import Amount, Field

type Node = dict[str, Any]
# One text for each of the fields that are beside each other.
type Line = Sequence[str]

MIN_SIZE: Final = 10
MAX_SIZE: Final = 30
# Text of this size is easy to read, so more room goes to the numbers of now.
READABLE_SIZE: Final = 14
GAP: Final = 6
# How large the power of now is beside the other text. The first share that has room
# for the text counts.
VALUE_SHARES: Final = (1.7, 1.25)
LARGEST_VALUE: Final = 3.0
ICON_SHARE: Final = 1.25
DIGIT_SIZE: Final = 20
# What keeps its place in a frame that is too low for everything.
IMPORTANCE: Final = (HOME, SOLAR, GRID, BATTERY)
# Takes an equal share of the free height.
SPACER: Final[Node] = {"type": "spacer"}


def _width(texts: Iterable[str], size: int) -> int:
    """Return the width of the widest text, the same whatever digits it has."""
    measured = {widest_digits(text, DIGIT_SIZE) for text in texts if text}
    return max((line_width(text, size) for text in measured), default=0)


@dataclass(frozen=True, slots=True)
class Content:
    """What is drawn, the room for it and the words above the numbers."""

    fields: Sequence[Field]
    width: int
    height: int
    now: str
    today: str
    has_icons: bool = True
    has_level: bool = True

    @property
    def has_now(self) -> bool:
        """Tell whether the power of now is shown."""
        return any(shown.now for shown in self.fields)

    @property
    def has_today(self) -> bool:
        """Tell whether the energy of today is shown."""
        return any(shown.today for shown in self.fields)

    def without_today(self) -> Content:
        """Return the same with only the power of now."""
        return replace(self, fields=[replace(one, today=()) for one in self.fields])

    def with_most_important(self, count: int) -> Content:
        """Return the same with only `count` of its fields."""
        fields, _ = most_important(
            [*self.fields], count, lambda shown: IMPORTANCE.index(shown.kind)
        )
        return replace(self, fields=fields)

    def icon_size(self, size: int) -> int:
        """Return the size of an icon beside a text, 0 without icons."""
        return round(size * ICON_SHARE) if self.has_icons else 0

    def name_width(self, names: Iterable[str], size: int) -> int:
        """Return the width of the widest name with its icon."""
        icon = self.icon_size(size) + size // 3 if self.has_icons else 0
        return icon + _width(names, size)

    def name_height(self, size: int) -> int:
        """Return the height of a name with its icon."""
        return max(line_height(size), self.icon_size(size))

    def with_level(self, name: str, shown: Field) -> str:
        """Return a name of a field, with the charge of a battery if there is room."""
        return f"{name} {shown.level}".rstrip() if self.has_level else name


@dataclass(frozen=True, slots=True)
class Row:
    """One line of a list."""

    icon: str
    name: str
    value: str


@dataclass(frozen=True, slots=True)
class Plan:
    """One way to lay out the content, at the largest sizes that fit."""

    size: int
    value_size: int
    draw: Callable[[Look], Node] = field(compare=False)

    @property
    def rank(self) -> tuple[int, int, int]:
        """Return how easy it is to read; the largest is the best."""
        return min(self.size, READABLE_SIZE), self.value_size, self.size


def _planned(
    fits: Callable[[int, int], bool],
    draw: Callable[[Look, int, int], Node],
    shares: tuple[float, ...] = VALUE_SHARES,
) -> Plan | None:
    """
    Return a plan with the largest text beside numbers that are larger, or None.

    `fits` tells whether there is room for a size of the text and one of the numbers.
    """
    plans = (_with_share(fits, draw, share) for share in shares)
    return next((plan for plan in plans if plan), None)


def _with_share(
    fits: Callable[[int, int], bool],
    draw: Callable[[Look, int, int], Node],
    share: float,
) -> Plan | None:
    """Return a plan with numbers at least `share` times as large as the text."""

    def text_fits(size: int) -> bool:
        return fits(size, round(size * share))

    if not text_fits(MIN_SIZE):
        return None
    size = largest_size(MAX_SIZE, text_fits, MIN_SIZE)
    value_size = largest_size(
        round(size * LARGEST_VALUE),
        lambda value: fits(size, value),
        round(size * share),
    )
    return Plan(size, value_size, lambda look: draw(look, size, value_size))


def _line(look: Look, value: str, size: int, **fields: Any) -> Node:
    """Return a text on a line of its own height."""
    return look.text(value, size=size, h=line_height(size), **fields)


def _named(look: Look, content: Content, icon: str, names: Line, size: int) -> Node:
    """Return an icon beside a name and the words below it."""
    words = [_line(look, name, size, w=_width([name], size)) for name in names]
    children: list[Node] = [{"type": "column", "children": words}]
    if content.has_icons:
        children.insert(0, look.icon(icon, size=content.icon_size(size)))
    return {"type": "row", "gap": size // 3, "align": "center", "children": children}


def _band(look: Look, word: str, size: int) -> Node:
    """Return a word with a line behind it, across the frame."""
    return {
        "type": "row",
        "gap": GAP,
        "align": "center",
        "h": line_height(size),
        "children": [
            _line(look, word, size, w=_width([word], size)),
            look.divider(grow=1),
        ],
    }


def _large(shown: Field) -> tuple[Amount, ...]:
    """Return what is drawn large: the power of now, or else the energy of today."""
    return (shown.now,) if shown.now else shown.today


def _written(amount: Amount) -> str:
    """Return an amount with its word on one line."""
    return f"{amount.value} {amount.word}".rstrip()


def _lines(columns: Iterable[Sequence[str]], count: int) -> list[Line]:
    """Return `count` lines across the columns; a short column ends in empty texts."""
    return [
        [column[index] if index < len(column) else "" for column in columns]
        for index in range(count)
    ]


def in_columns(content: Content, per_row: int, *, joined: bool) -> Plan | None:
    """
    Put `per_row` fields beside each other, each with its numbers below its name.

    With `joined` an amount of today has its word on the same line.
    """
    fields = content.fields
    row_count = len(fields) // per_row
    room = (content.width - 2 * GAP * (per_row - 1)) // per_row
    large = [_large(shown) for shown in fields]
    small = [
        [
            line
            for amount in (shown.today if shown.now else ())
            for line in ([_written(amount)] if joined else [amount.value, amount.word])
            if line
        ]
        for shown in fields
    ]
    large_count = max(map(len, large))
    small_count = max(map(len, small))
    names = [content.with_level(shown.name, shown) for shown in fields]
    values = [[amount.value for amount in amounts] for amounts in large]
    words = [[amount.word for amount in amounts] for amounts in large]
    has_words = any(map(any, words))
    # The word "Today" is above the small numbers, or above everything.
    bands = row_count if small_count else 0 if content.has_now else 1

    def block_height(size: int, value_size: int) -> int:
        lines = large_count * has_words + small_count
        numbers = large_count * line_height(value_size)
        return content.name_height(size) + numbers + lines * line_height(size)

    def height(size: int, value_size: int) -> int:
        dividers = (row_count - 1) * GAP
        blocks = row_count * block_height(size, value_size)
        return blocks + bands * line_height(size) + dividers

    def fits(size: int, value_size: int) -> bool:
        texts = [text for column in (*words, *small) for text in column]
        numbers = [value for column in values for value in column]
        return (
            height(size, value_size) <= content.height
            and content.name_width(names, size) <= room
            and _width(texts, size) <= room
            and _width(numbers, value_size) <= room
        )

    def across(nodes: Iterable[Node]) -> Node:
        return {"type": "row", "gap": 2 * GAP, "children": [*nodes]}

    def texts_across(look: Look, line: Line, size: int) -> Node:
        empty = {"type": "column", "w": room, "children": []}
        return across(
            _line(look, text, size, w=room, align="center") if text else empty
            for text in line
        )

    def block(
        look: Look, chosen: Sequence[int], size: int, value_size: int
    ) -> list[Node]:
        """Return the lines of the fields that are beside each other."""
        titles = (
            _named(look, content, fields[index].icon, [names[index]], size)
            for index in chosen
        )
        children = [
            across(
                {"type": "row", "w": room, "justify": "center", "children": [title]}
                for title in titles
            )
        ]
        value_lines = _lines([values[index] for index in chosen], large_count)
        word_lines = _lines([words[index] for index in chosen], large_count)
        for value_line, word_line in zip(value_lines, word_lines, strict=True):
            children.append(texts_across(look, value_line, value_size))
            if any(word_line):
                children.append(texts_across(look, word_line, size))
        if small_count:
            children += [SPACER, _band(look, content.today, size)]
        children += [
            texts_across(look, line, size)
            for line in _lines([small[index] for index in chosen], small_count)
            if any(line)
        ]
        return [SPACER, *children, SPACER]

    def draw(look: Look, size: int, value_size: int) -> Node:
        children: list[Node] = []
        if not content.has_now:
            children.append(_band(look, content.today, size))
        for chosen in batched(range(len(fields)), per_row, strict=True):
            if chosen[0]:
                children.append(look.divider())
            children += block(look, chosen, size, value_size)
        return {"type": "column", "children": children}

    return _planned(fits, draw)


def in_table(content: Content) -> Plan | None:
    """Put the fields below each other, with now and today beside each other."""
    fields = content.fields
    powers = [shown.now for shown in fields if shown.now]
    today = [[_written(amount) for amount in shown.today] for shown in fields]
    # The direction of the power is below the name.
    titles = [
        [
            text
            for text in (
                content.with_level(shown.name, shown),
                shown.now.word if shown.now else "",
            )
            if text
        ]
        for shown in fields
    ]
    line_count = max(map(len, (*titles, *today)))

    def widths(size: int, value_size: int) -> tuple[int, int, int]:
        name = content.name_width((text for title in titles for text in title), size)
        value = max(
            _width([content.now], size),
            _width([one.value for one in powers], value_size),
        )
        energy = [content.today, *(line for lines in today for line in lines)]
        return name, value, _width(energy, size)

    def row_height(size: int) -> int:
        return (content.height - line_height(size)) // len(fields) - 1

    def fits(size: int, value_size: int) -> bool:
        needed = max(line_count * line_height(size), line_height(value_size))
        return (
            needed <= row_height(size)
            and sum(widths(size, value_size)) + 2 * 2 * GAP <= content.width
        )

    def draw(look: Look, size: int, value_size: int) -> Node:
        _, value_width, energy_width = widths(size, value_size)

        def cells(first: Node, second: Node, third: Node, height: int) -> Node:
            left = {"type": "row", "grow": 1, "children": [first]}
            return {
                "type": "row",
                "h": height,
                "gap": 2 * GAP,
                "align": "center",
                "children": [left, second, third],
            }

        def right(text: str, text_size: int, width: int) -> Node:
            return _line(look, text, text_size, w=width, align="right")

        children = [
            cells(
                {"type": "spacer"},
                right(content.now, size, value_width),
                right(content.today, size, energy_width),
                line_height(size),
            )
        ]
        for shown, title, lines in zip(fields, titles, today, strict=True):
            energy = {
                "type": "column",
                "w": energy_width,
                "children": [right(line, size, energy_width) for line in lines],
            }
            value = shown.now.value if shown.now else ""
            children += [
                look.divider(),
                cells(
                    _named(look, content, shown.icon, title, size),
                    right(value, value_size, value_width),
                    energy,
                    row_height(size),
                ),
            ]
        return {"type": "column", "justify": "center", "children": children}

    return _planned(fits, draw)


def _rows(content: Content) -> list[Row]:
    """Return each number on a line of its own."""
    rows = []
    for shown in content.fields:
        if shown.now:
            name = content.with_level(shown.now.name, shown)
            rows.append(Row(shown.icon, name, shown.now.value))
            continue
        # The charge is that of now, so it is no part of what was charged today.
        if shown.level and content.has_level:
            rows.append(Row(shown.icon, shown.name, shown.level))
        rows += [Row(shown.icon, amount.name, amount.value) for amount in shown.today]
    return rows


def in_list(content: Content) -> Plan | None:
    """Put each number on a line of its own, for a frame without room for more."""
    rows = _rows(content)

    def heading_height(size: int) -> int:
        return 0 if content.has_now else line_height(size)

    def row_height(size: int) -> int:
        return (content.height - heading_height(size)) // len(rows) - 1

    def value_width(value_size: int) -> int:
        return _width([row.value for row in rows], value_size)

    def fits(size: int, value_size: int) -> bool:
        name = content.name_width([row.name for row in rows], size)
        return (
            max(line_height(value_size), content.name_height(size)) <= row_height(size)
            and name + GAP + value_width(value_size) <= content.width
        )

    def draw(look: Look, size: int, value_size: int) -> Node:
        children: list[Node] = []
        if not content.has_now:
            children.append(_band(look, content.today, size))
        for row in rows:
            if children and content.has_now:
                children.append(look.divider())
            title = _named(look, content, row.icon, [row.name], size)
            width = value_width(value_size)
            number = _line(look, row.value, value_size, w=width, align="right")
            children.append(
                {
                    "type": "row",
                    "h": row_height(size),
                    "align": "center",
                    "justify": "space-between",
                    "children": [title, number],
                }
            )
        return {"type": "column", "justify": "center", "children": children}

    return _planned(fits, draw, (1.3, 1.0))


def _largest(plans: Iterable[Plan | None]) -> Plan | None:
    found = [plan for plan in plans if plan is not None]
    return max(found, key=lambda plan: plan.rank, default=None)


def _plans(content: Content) -> Iterable[Plan | None]:
    """Return every way to show all of the content."""
    count = len(content.fields)
    has_both = content.has_now and content.has_today
    for per_row in range(1, count + 1):
        if count % per_row == 0:
            yield in_columns(content, per_row, joined=True)
    yield in_table(content) if has_both else in_list(content)


def _narrow_plans(content: Content) -> Iterable[Plan | None]:
    """Return the ways for a narrow frame, which are harder to read."""
    count = len(content.fields)
    for per_row in range(1, count + 1):
        if count % per_row == 0:
            yield in_columns(content, per_row, joined=False)


def _best_with_level(content: Content) -> Plan | None:
    """Return the best plan, with the charge of the battery unless the text suffers."""
    if (plan := _largest(_plans(content))) and plan.size >= READABLE_SIZE:
        return plan
    other = _largest(_plans(replace(content, has_level=False)))
    return plan if plan and other and plan.rank >= other.rank else other


def best_plan(content: Content) -> Plan | None:
    """
    Return the plan that is easiest to read, or None when not even a number fits.

    In a small frame the energy of today goes first, then the icons, and then fields.
    """
    if plan := _best_with_level(content):
        return plan
    if content.has_now and content.has_today:
        if plan := _largest(_narrow_plans(replace(content, has_level=False))):
            return plan
        return best_plan(content.without_today())
    bare = replace(content, has_icons=False, has_level=False)
    # A field goes with all its numbers: "From grid" alone would look as if nothing
    # had gone back.
    counts = range(len(bare.fields), 0, -1)
    lists = (in_list(bare.with_most_important(count)) for count in counts)
    return next((plan for plan in lists if plan), None)
