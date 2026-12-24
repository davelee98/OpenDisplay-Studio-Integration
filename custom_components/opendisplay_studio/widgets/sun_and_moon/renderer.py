"""Sun and moon: sunrise, sunset and day length, and the moon as it looks today."""

from __future__ import annotations

from collections.abc import Callable, Iterator
from dataclasses import dataclass, replace
from math import ceil
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    SIZE_SCALE,
    Look,
    WidgetContext,
    clamp,
    compose,
    fit_height,
    format_time,
    largest_size,
    line_height,
    text_width,
    widest_digits,
)
from custom_components.opendisplay_studio.widgets.sun_and_moon.picture import (
    moon_picture,
)

MIN_TEXT: Final = 10
# Labels and names give way when the text would be smaller than this.
READABLE_TEXT: Final = 14
MIN_MOON: Final = 12
GAP: Final = 6
SIDE_GAP: Final = 16
# The parts of a line, in shares of its text size.
ICON_SHARE: Final = 1.25
ICON_GAP: Final = 0.4
COLUMN_GAP: Final = 0.8
LINE_GAP: Final = 0.3
# The layout also counts the empty space beside the last letter, which grows with the
# size. A line that gets this part of its size as spare width is never broken.
SPARE_WIDTH: Final = 0.15
# Which digit is the widest is looked up once, at this size.
DIGIT_SIZE: Final = 40
# The moon is beside the times in a frame this much wider than high, else under them.
BESIDE_RATIO: Final = 1.3
# The part of the width for the moon, and a smaller one when the times need more.
MOON_WIDTH_SHARES: Final = (0.34, 0.25)
SUN_HEIGHT_SHARE: Final = 0.55
# A frame this much wider than high has everything on one line, and so has one that is
# too low for two lines.
STRIP_RATIO: Final = 6
LOW_RATIO: Final = 3
# The name of the phase takes at most this part of the height, and only under a moon
# that is higher than the name.
NAME_HEIGHT_SHARE: Final = 0.16
MOON_TO_NAME: Final = 1.5

ALWAYS_ICONS: Final = {"up": "white-balance-sunny", "down": "weather-night"}


@dataclass(frozen=True, slots=True)
class Line:
    """One thing about the sun: its icon, what it is and its value."""

    icon: str
    label: str
    value: str

    @property
    def measured(self) -> str:
        """Return the value to measure, so that the size does not change every day."""
        return widest_digits(self.value, DIGIT_SIZE)


def _width(texts: list[str], size: int) -> int:
    """Return the width of the widest text, with room for the space beside it."""
    widest = max((text_width(text, size) for text in texts if text), default=0)
    return widest + ceil(size * SPARE_WIDTH) if widest else 0


def _scaled(size: int, factor: float) -> int:
    """Return a share of a text size, but not less than readable."""
    return max(min(size, READABLE_TEXT), round(size * factor))


@dataclass(frozen=True, slots=True)
class Moon:
    """The picture of the moon, and the name of its phase under it or beside it."""

    diameter: int
    name: tuple[str, ...] = ()
    size: int = MIN_TEXT
    beside: bool = False

    def scaled(self, factor: float) -> Moon:
        """Return the same at a share of its size."""
        return replace(
            self,
            diameter=max(MIN_MOON, round(self.diameter * factor)),
            size=_scaled(self.size, factor),
        )

    def node(self, context: WidgetContext, look: Look) -> dict[str, Any]:
        """Return the layout of the picture and the name."""
        sky = context.data["sky"][0]
        picture = moon_picture(
            look,
            sky["moon"]["angle"],
            self.diameter,
            southern=sky["southern"],
            accent=context.display.accent_color,
        )
        if not self.name:
            return picture
        height = line_height(self.size)
        width = _width(list(self.name), self.size)
        names = [
            look.text(line, size=self.size, align="center", w=width, h=height)
            for line in self.name
        ]
        return {
            "type": "row" if self.beside else "column",
            "gap": GAP,
            "align": "center",
            "children": [
                picture,
                {"type": "column", "w": width, "align": "center", "children": names},
            ],
        }


@dataclass(frozen=True, slots=True)
class Table:
    """The lines about the sun under each other, with or without what they are."""

    lines: tuple[Line, ...]
    labelled: bool
    size: int = MIN_TEXT

    @property
    def icon_size(self) -> int:
        """Return the size of the icons, 0 when no line has one."""
        has_icon = any(line.icon for line in self.lines)
        return round(self.size * ICON_SHARE) if has_icon else 0

    @property
    def icon_gap(self) -> int:
        """Return the empty width between the icons and the text."""
        has_text = any(line.value for line in self.lines)
        return round(self.size * ICON_GAP) if self.icon_size and has_text else 0

    @property
    def line_height(self) -> int:
        """Return the height of one line."""
        return max(self.icon_size, line_height(self.size))

    @property
    def line_gap(self) -> int:
        """Return the empty height between two lines."""
        return round(self.size * LINE_GAP)

    @property
    def height(self) -> int:
        """Return the height of all lines together."""
        gaps = self.line_gap * (len(self.lines) - 1)
        return self.line_height * len(self.lines) + gaps

    @property
    def label_width(self) -> int:
        """Return the width of the longest label, 0 when none is shown."""
        labels = [line.label for line in self.lines] if self.labelled else []
        return _width(labels, self.size)

    @property
    def value_width(self) -> int:
        """Return the width of the longest value that stands behind a label."""
        return self._values_width(self._has_label)

    @property
    def width(self) -> int:
        """Return the width of the widest line."""
        texts = [self._values_width(lambda line: not self._has_label(line))]
        if self.label_width:
            between = round(self.size * COLUMN_GAP)
            texts.append(self.label_width + between + self.value_width)
        return self.icon_size + self.icon_gap + max(texts)

    def fits(self, width: int, height: int) -> bool:
        """Tell whether all lines are inside the room."""
        return self.height <= height and self.width <= width

    def scaled(self, factor: float) -> Table:
        """Return the same at a share of its size."""
        return replace(self, size=_scaled(self.size, factor))

    def node(self, look: Look) -> dict[str, Any]:
        """Return the layout of the lines."""
        return {
            "type": "column",
            "gap": self.line_gap,
            "w": self.width,
            "children": [self._line(look, line) for line in self.lines],
        }

    def _has_label(self, line: Line) -> bool:
        """Tell whether the line says what its value is."""
        return self.labelled and bool(line.label)

    def _values_width(self, wanted: Callable[[Line], bool]) -> int:
        """Return the width of the longest value of the wanted lines."""
        return _width([line.measured for line in self.lines if wanted(line)], self.size)

    def _line(self, look: Look, line: Line) -> dict[str, Any]:
        """Return one line: the icon, what it is, and the value at the right edge."""
        text = {"size": self.size, "h": line_height(self.size)}
        room = self.width - self.icon_size - self.icon_gap
        if self._has_label(line):
            texts = [
                look.text(line.label, w=room - self.value_width, **text),
                look.text(line.value, w=self.value_width, align="right", **text),
            ]
        else:
            texts = [look.text(line.value, w=room, **text)] if line.value else []
        mark = (
            look.icon(line.icon, size=self.icon_size)
            if line.icon
            else {"type": "spacer", "w": self.icon_size}
        )
        words = {"type": "row", "w": room, "children": texts}
        return {
            "type": "row",
            "h": self.line_height,
            "gap": self.icon_gap,
            "align": "center",
            "children": [mark, words],
        }


def _duration(context: WidgetContext, minutes: int) -> str:
    """Return a length of time as hours and minutes."""
    hours, rest = divmod(minutes, 60)
    if not rest:
        return context.t("hours", hours=hours)
    return context.t("hours_minutes", hours=hours, minutes=rest)


def _sun_lines(context: WidgetContext) -> tuple[Line, ...]:
    """Return what to tell about the sun, the day length last."""
    sun = context.data["sky"][0]["sun"]
    if sun is None:
        return (Line("map-marker-question", "", context.t("no_location")),)
    if sun["always"]:
        lines = [
            Line(ALWAYS_ICONS[sun["always"]], "", context.t(f"always_{sun['always']}"))
        ]
    else:
        lines = [
            Line(icon, context.t(label), _event(context, sun[key]))
            for icon, label, key in (
                ("weather-sunset-up", "sunrise", "start"),
                ("weather-sunset-down", "sunset", "end"),
            )
        ]
    if context.options["showDayLength"]:
        length = _duration(context, sun["minutes"])
        lines.append(Line("sun-clock-outline", context.t("day_length"), length))
    return tuple(lines)


def _event(context: WidgetContext, moment: Any) -> str:
    """Return the time of a sunrise or sunset, or a word when there is none today."""
    if moment is None:
        return context.t("none")
    return format_time(moment, use_24h=context.options["use24h"])


def _largest[Part: (Table, Strip)](
    part: Part, ceiling: int, width: int, height: int
) -> Part | None:
    """Return the part as large as the room allows, None if there is too little."""

    def fits(size: int) -> bool:
        return replace(part, size=size).fits(width, height)

    found = replace(part, size=largest_size(ceiling, fits, MIN_TEXT))
    return found if found.fits(width, height) else None


def _first_readable[Part: (Moon, Table, Strip)](
    candidates: Iterator[Part],
) -> Part | None:
    """Return the first readable candidate, else the largest; None if there is none."""
    largest: Part | None = None
    for candidate in candidates:
        if candidate.size >= READABLE_TEXT:
            return candidate
        if largest is None or candidate.size > largest.size:
            largest = candidate
    return largest


def _broken(line: Line, parts: list[str]) -> tuple[Line, ...]:
    """Return a message on several lines, with its icon at the first one."""
    first, *others = parts
    return replace(line, value=first), *(Line("", "", part) for part in others)


def _choices(lines: tuple[Line, ...]) -> list[list[tuple[Line, ...]]]:
    """
    Return what to show, and then what to show instead when nothing of it fits.

    The length of the day, which is the last line, is left out first. A message, which
    is a line without a label, is broken into its words, and then loses its icon.
    """
    message = lines[0]
    words = message.value.split()
    middle = (len(words) + 1) // 2
    halves = _broken(
        message,
        [part for part in (" ".join(words[:middle]), " ".join(words[middle:])) if part],
    )
    first = [lines, lines[:-1]] if len(lines) > 1 else [lines, halves]
    if message.label:
        return [first]
    broken = [halves, _broken(message, words)]
    bare = [
        (replace(message, icon=""),),
        *((replace(shown[0], icon=""), *shown[1:]) for shown in broken),
    ]
    return [first, broken, bare]


def _table(lines: tuple[Line, ...], width: int, height: int) -> Table | None:
    """Return the lines with their labels if these are readable, else without them."""

    def candidates(choices: list[tuple[Line, ...]]) -> Iterator[Table]:
        for shown in dict.fromkeys(choices):
            ceiling = fit_height(height // len(shown), height)
            for labelled in (True, False):
                found = _largest(Table(shown, labelled), ceiling, width, height)
                if found is not None:
                    yield found

    for choices in _choices(lines):
        table = _first_readable(candidates(choices))
        if table is not None:
            return table
    return None


def _message_icon(lines: tuple[Line, ...], width: int, height: int) -> Table | None:
    """Return only the icon of a message, for a frame without room for its words."""
    if lines[0].label:
        return None
    alone = Table((replace(lines[0], value=""),), labelled=False)
    return _largest(alone, fit_height(height, height), width, height)


def _moon(context: WidgetContext, width: int, height: int, maximum: int) -> Moon | None:
    """Return the moon with the name of its phase, or alone when there is no room."""
    alone = min(width, height)
    if alone < MIN_MOON:
        return None
    name = context.t(context.data["sky"][0]["moon"]["phase"])

    def candidates() -> Iterator[Moon]:
        for lines in dict.fromkeys(((name,), tuple(name.split(" ", 1)))):
            found = _named_moon(lines, width, height, maximum)
            if found is not None:
                yield found

    return _first_readable(candidates()) or Moon(alone)


def _named_moon(
    name: tuple[str, ...], width: int, height: int, maximum: int
) -> Moon | None:
    """Return the moon with these lines beside it in a wide room, else under it."""
    beside = width >= height * 2
    room = width - height - GAP if beside else width
    limit = height // len(name) if beside else round(height * NAME_HEIGHT_SHARE)
    ceiling = min(maximum, max(READABLE_TEXT, fit_height(limit, maximum)))
    size = largest_size(
        ceiling, lambda tried: _width(list(name), tried) <= room, MIN_TEXT
    )
    text_height = line_height(size) * len(name)
    diameter = height if beside else min(width, height - text_height - GAP)
    enough = text_height if beside else round(line_height(size) * MOON_TO_NAME)
    if diameter < max(MIN_MOON, enough) or _width(list(name), size) > room:
        return None
    return Moon(diameter, name, size, beside)


@dataclass(frozen=True, slots=True)
class Strip:
    """Everything on one line, for a wide and low frame."""

    tables: tuple[Table, ...]
    moon: Moon | None
    size: int = MIN_TEXT

    def _sized(self) -> tuple[list[Table], Moon | None]:
        """Return the parts at the size of the strip."""
        tables = [replace(table, size=self.size) for table in self.tables]
        if self.moon is None:
            return tables, None
        diameter = round(line_height(self.size) * 1.1)
        return tables, replace(self.moon, diameter=diameter, size=self.size)

    def fits(self, width: int, height: int) -> bool:
        """Tell whether the line is inside the room."""
        tables, moon = self._sized()
        heights = [table.height for table in tables]
        widths = [table.width for table in tables]
        if moon is not None:
            heights.append(moon.diameter)
            name = _width(list(moon.name), moon.size) + GAP if moon.name else 0
            widths.append(moon.diameter + name)
        needed = sum(widths) + SIDE_GAP * (len(widths) - 1)
        return max(heights) <= height and needed <= width

    def scaled(self, factor: float) -> Strip:
        """Return the same at a share of its size."""
        return replace(self, size=_scaled(self.size, factor))

    def nodes(self, context: WidgetContext, look: Look) -> list[dict[str, Any]]:
        """Return the layout of the parts, from left to right."""
        tables, moon = self._sized()
        nodes = [table.node(look) for table in tables]
        return nodes if moon is None else [*nodes, moon.node(context, look)]


def _strip(
    context: WidgetContext, lines: tuple[Line, ...], width: int, height: int
) -> Strip | None:
    """Return the most that is readable on one line."""
    with_moon = context.options["show"] == "both"
    name = context.t(context.data["sky"][0]["moon"]["phase"])
    named = Moon(MIN_MOON, (name,), beside=True) if with_moon else None
    unnamed = Moon(MIN_MOON) if with_moon else None

    def candidates() -> Iterator[Strip]:
        for shown in (lines, lines[:-1]) if len(lines) > 1 else (lines,):
            tables = tuple(Table((line,), labelled=False) for line in shown)
            for moon in dict.fromkeys((named, unnamed)):
                found = _largest(
                    Strip(tables, moon), fit_height(height, height), width, height
                )
                if found is not None:
                    yield found

    return _first_readable(candidates())


def _both(
    context: WidgetContext,
    look: Look,
    lines: tuple[Line, ...],
    room: tuple[int, int],
    scale: float,
) -> tuple[str, list[dict[str, Any]]]:
    """Return the times and the moon, beside or under each other."""
    width, height = room
    beside = width >= height * BESIDE_RATIO
    if beside:
        for share in MOON_WIDTH_SHARES:
            moon_room = (min(height, round(width * share)), height)
            table = _table(lines, width - moon_room[0] - SIDE_GAP, height)
            if table is not None:
                break
    else:
        table = _table(lines, width, round(height * SUN_HEIGHT_SHARE))
        used = table.height + 2 * GAP if table else 0
        moon_room = (width, height - used)
    if table is None:
        # The times are more useful than the moon where there is room for one of them.
        table = _table(lines, width, height)
        moon_room = (width, height) if table is None else (0, 0)
    if table is None and beside:
        table = _message_icon(lines, (width - SIDE_GAP) // 2, height)
        moon_room = (width - table.width - SIDE_GAP if table else width, height)
    elif table is None:
        table = _message_icon(lines, width, height // 2 - GAP)
        moon_room = (width, height - table.height - 2 * GAP if table else height)
    maximum = max(READABLE_TEXT, table.size) if table else height
    moon = _moon(context, *moon_room, maximum)
    nodes = [] if table is None else [table.scaled(scale).node(look)]
    if moon is not None:
        nodes.append(moon.scaled(scale).node(context, look))
    return ("row" if beside else "column"), nodes


def _content(
    context: WidgetContext, look: Look, room: tuple[int, int], scale: float
) -> tuple[str, list[dict[str, Any]]]:
    """Return the direction and the parts of what the user wants to see."""
    width, height = room
    show = context.options["show"]
    if show == "moon":
        moon = _moon(context, width, height, height)
        return "row", [moon.scaled(scale).node(context, look)] if moon else []
    lines = _sun_lines(context)
    low = height < 2 * line_height(READABLE_TEXT) and width >= height * LOW_RATIO
    if low or width >= height * STRIP_RATIO:
        strip = _strip(context, lines, width, height)
        if strip is not None:
            return "row", strip.scaled(scale).nodes(context, look)
    if show == "both":
        return _both(context, look, lines, room, scale)
    table = _table(lines, width, height) or _message_icon(lines, width, height)
    return "row", [table.scaled(scale).node(look)] if table else []


def render(context: WidgetContext) -> list[dict[str, Any]]:
    """
    Draw the times of the sun and the moon of this render in the middle of the frame.

    What does not fit at a readable size is left out: first the labels, then the length
    of the day. A time is never cut off, because it could be read as another one.
    """
    look = Look.of(context)
    box = context.box
    # A narrow frame needs its width for the words.
    padding = clamp(min(box.width // 16, box.height // 12), 4, 20)
    room = (max(1, box.width - 2 * padding), max(1, box.height - 2 * padding))
    scale = SIZE_SCALE[context.options["size"]]
    direction, nodes = _content(context, look, room, scale)
    root = {
        "type": direction,
        "gap": SIDE_GAP if direction == "row" else 2 * GAP,
        "padding": padding,
        "justify": "center",
        "align": "center",
        **look.frame(),
        "children": nodes,
    }
    return compose(context, root)


RENDERER = render
