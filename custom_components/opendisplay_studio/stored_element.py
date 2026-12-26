"""
Store the elements that an Inklet draws as primitives that look the same.

An Inklet can use more of ODL than a primitive stores, and it leaves out what the
renderer fills in. So each element is first written out in full, then stored, and at
last both are compared as the renderer draws them. One that cannot look the same is
refused by name, and never turned into something that only comes close.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from dataclasses import dataclass
from itertools import chain, islice
from math import isfinite
from typing import Any, Final

from odl_renderer.colors import ColorResolver  # type: ignore[import-untyped]
from odl_renderer.coordinates import coerce_bool  # type: ignore[import-untyped]

from .items import MAX_ITEMS
from .palette import SUPPORTED_COLORS
from .primitives import DEFAULT_PRIMITIVES, resolve_limit
from .renderer_defaults import CORNER_RADIUS, RENDERER_DEFAULTS
from .stored_look import ANCHORED_TYPES, WITH_DATA, LookFinder
from .validation import DashboardValidationError, reach

type _Element = dict[str, Any]
type _Field = dict[str, Any]

PATTERN: Final = "rectangle_pattern"
# The types that can be one pixel wide or high in the renderer, but not when stored.
_BOXES: Final = frozenset({"rectangle", "ellipse", "progress_bar"})
_CORNERS: Final = ("x_start", "y_start", "x_end", "y_end")
# The renderer reads the color of these from two fields, and prefers `color`.
_ICONS: Final = frozenset({"icon", "icon_sequence"})
# How a text is drawn, which Studio decides itself.
_EXACT: Final = "exact_layout"


class NotStorableError(Exception):
    """An element cannot be stored so that it looks the same."""

    def __init__(self, message: str, **details: str | float) -> None:
        """Keep what the panel needs to say it in the language of the user."""
        super().__init__(message)
        self.details = details


@dataclass(frozen=True, slots=True)
class StoredElements:
    """Stores what an Inklet draws. It reads fonts and draws, so use it in a job."""

    finder: LookFinder
    display: tuple[int, int]
    accent_color: str

    def written_out(self, elements: list[_Element]) -> list[_Element]:
        """
        Return the elements with every field as the renderer reads it.

        They look the same. What draws nothing because it is not visible or is a text
        without a letter is left out. What is too large to be stored becomes several.
        """
        return [
            part
            for element in elements
            if coerce_bool(element.get("visible", True)) and not _is_blank(element)
            for part in _parts(self._written_out(element))
        ]

    def primitive(self, element: _Element) -> _Element | None:
        """
        Return the primitive that looks like a written out element.

        It is None for one that nobody can see. Raises `NotStorableError` otherwise.
        """
        refusal: NotStorableError | None = None
        for candidate in _candidates(element):
            try:
                stored = self._same(element, candidate)
            except NotStorableError as err:
                refusal = refusal or err
                continue
            if stored is not None:
                return stored
        if self._is_failing(element):
            kind = element["type"]
            message = f"{kind}: it cannot be drawn alone"
            raise NotStorableError(message, reason="cannot_be_drawn", element=kind)
        if not self._is_visible(element):
            return None
        raise refusal or _looks_different(element)

    # -- writing out --------------------------------------------------------

    def _written_out(self, element: _Element) -> _Element:
        kind = element["type"]
        if kind not in DEFAULT_PRIMITIVES.types:
            message = f"Studio has no element of the type {kind}"
            raise NotStorableError(message, reason="unknown_type", element=kind)
        if kind == "plot":
            message = "a history plot would go on with its data"
            raise NotStorableError(message, reason="live_data", element=kind)
        plain = {key: value for key, value in element.items() if key != "visible"}
        if kind in _ICONS and (color := plain.pop("color", None)):
            plain["fill"] = color
        fields = DEFAULT_PRIMITIVES.definition(kind)["fields"]
        whole = RENDERER_DEFAULTS[kind] | _without_empty(fields, plain)
        if kind == "line" and "y_start" in whole:
            whole.setdefault("y_end", whole["y_start"])
        if kind in {"rectangle", PATTERN}:
            whole = _with_radius(whole)
        return self._plain_values(fields, whole)

    def _plain_values(self, fields: list[_Field], values: _Element) -> _Element:
        """Return the values of the known fields in the form that Studio stores."""
        by_key = {field["key"]: field for field in fields}
        return {
            key: self._plain_value(by_key[key], value) if key in by_key else value
            for key, value in values.items()
        }

    def _plain_value(self, field: _Field, value: Any) -> Any:
        """Return one value as the renderer reads it, or as it is if it is no such."""
        shape = field["shape"]
        if shape == "number":
            # Only pixels are cut to whole ones: half a degree is another angle.
            return _whole(value) if field.get("unit") == "px" else _number(value)
        read = {
            "boolean": bool,
            "color": self._color,
            "coordinate": _whole,
            "points": lambda points: [[_whole(x), _whole(y)] for x, y in points],
            "text": str,
        }.get(shape)
        return value if read is None else read(value)

    def _color(self, value: Any) -> Any:
        """Return the color that is drawn, by the name Studio has for it if it does."""
        if value is None or value in SUPPORTED_COLORS:
            return value
        resolver = ColorResolver(self.accent_color)
        drawn = resolver.resolve(value)
        names = {resolver.resolve(color): color for color in sorted(SUPPORTED_COLORS)}
        return names.get(drawn, value)

    # -- storing ------------------------------------------------------------

    def _same(self, element: _Element, candidate: _Element) -> _Element | None:
        """Return a candidate as it is stored, or None when it looks different."""
        kind = candidate["type"]
        known = DEFAULT_PRIMITIVES.field_keys(kind) | {"type"}
        fields = {key: value for key, value in candidate.items() if key in known}
        if kind not in ANCHORED_TYPES:
            stored = self._stored(fields)
            return stored if self._looks_same(element, stored) else None
        fields = _with_known_anchor(fields)
        stored = self._stored(fields)
        if self._looks_same(element, stored):
            return stored
        moved = self.finder.find(DEFAULT_PRIMITIVES.element(stored), element, ())
        stored = self._stored(stored | moved)
        return stored if self._looks_same(element, stored) else None

    def _stored(self, fields: _Element) -> _Element:
        try:
            return DEFAULT_PRIMITIVES.normalize(fields, *self.display, relative=True)
        except DashboardValidationError as err:
            raise self._refused(fields, err) from err

    def _refused(
        self, fields: _Element, error: DashboardValidationError
    ) -> NotStorableError:
        """Return what is wrong with a field, with the numbers if it has some."""
        kind, key = fields["type"], error.field
        if key is None:
            return _looks_different(fields)
        field, value = DEFAULT_PRIMITIVES.field(kind, key), fields.get(key)
        least, most = self._limits(field)
        if (
            not isinstance(value, int | float)
            or isinstance(value, bool)
            or least <= value <= most
        ):
            message = f"{kind}: {error}"
            return NotStorableError(
                message, reason="invalid_field", element=kind, field=key
            )
        return NotStorableError(
            f"{kind}: {key} is {value}, but an element can have {least} to {most}",
            reason="out_of_range",
            element=kind,
            field=key,
            value=value,
            minimum=least,
            maximum=most,
        )

    def _limits(self, field: _Field) -> tuple[int, int]:
        if field["shape"] == "coordinate":
            return reach(self.display[0 if field["axis"] == "x" else 1])
        if field["shape"] != "number":
            return 0, 0
        least = resolve_limit(field["min"], *self.display)
        return least, resolve_limit(field["max"], *self.display)

    def _looks_same(self, element: _Element, stored: _Element) -> bool:
        drawn = DEFAULT_PRIMITIVES.element(stored)
        try:
            return not self._is_failing(element) and self.finder.looks_same(
                element, self.finder.prepared(drawn)
            )
        except ArithmeticError, LookupError, TypeError, ValueError:
            # The element has a value that Studio cannot measure.
            return False

    def _is_failing(self, element: _Element) -> bool:
        if element["type"] in WITH_DATA:
            return False  # It is not drawn here.
        try:
            return self.finder.is_failing(element)
        except ArithmeticError, LookupError, TypeError, ValueError:
            return False  # It has a value that is told by the name of its field.

    def _is_visible(self, element: _Element) -> bool:
        if element["type"] in WITH_DATA:
            return True  # Without its picture nobody knows.
        try:
            return self.finder.is_drawable(element)
        except ArithmeticError, LookupError, TypeError, ValueError:
            return True


def _is_blank(element: _Element) -> bool:
    return element["type"] == "text" and not str(element.get("value", "?")).strip()


def _without_empty(fields: list[_Field], element: _Element) -> _Element:
    """
    Leave out the fields that the renderer reads as if they were missing.

    A color without a value is one of its own: nothing is drawn with it.
    """
    colors = {field["key"] for field in fields if field["shape"] == "color"}
    return {
        key: value
        for key, value in element.items()
        if value is not None or key in colors
    }


def _with_radius(element: _Element) -> _Element:
    """Return a rectangle that says how round its corners are, and which ones."""
    if "corners" not in element:
        return element
    whole = {"radius": CORNER_RADIUS} | element
    if whole["corners"] == "all":
        del whole["corners"]
    elif not whole["corners"]:
        del whole["corners"]
        whole["radius"] = 0
    return whole


def _number(value: Any) -> Any:
    """Return a number, which the renderer also reads from a text."""
    if not isinstance(value, str):
        return value
    try:
        number = float(value)
    except ValueError:
        return value
    return int(number) if number.is_integer() else number


def _whole(value: Any) -> Any:
    """Return a number in whole pixels, cut as the renderer does it."""
    number = _number(value)
    is_cut = isinstance(number, float) and isfinite(number)
    return int(number) if is_cut else number


# -- one element as several, or as another one ------------------------------


def _parts(element: _Element) -> Iterator[_Element]:
    """Yield an element in parts when it has more of something than one can store."""
    split = _SPLITS.get(element["type"])
    if split is None:
        yield element
        return
    try:
        # More of them are refused, however many an Inklet asks for.
        parts = list(islice(split(element), MAX_ITEMS + 1))
    except KeyError, TypeError, ValueError:
        # It is refused by the field that is wrong.
        parts = [element]
    yield from parts


def _tiles(pattern: _Element) -> Iterator[_Element]:
    """Yield a pattern with many repeats as several with fewer."""
    rows = list(_runs(pattern, "y"))
    for column in _runs(pattern, "x"):
        for row in rows:
            yield pattern | column | row


def _runs(element: _Element, axis: str) -> Iterator[_Element]:
    most = DEFAULT_PRIMITIVES.field(PATTERN, f"{axis}_repeat")["max"]
    step = element[f"{axis}_size"] + element[f"{axis}_offset"]
    repeats = element[f"{axis}_repeat"]
    for first in range(0, repeats, most):
        yield {
            f"{axis}_start": element[f"{axis}_start"] + first * step,
            f"{axis}_repeat": min(most, repeats - first),
        }


def _rings(arc: _Element) -> Iterator[_Element]:
    """Yield a wide arc as several, each inside of the one before."""
    most = DEFAULT_PRIMITIVES.field("arc", "width")["max"]
    radius, width = arc["radius"], arc["width"]
    if arc["fill"] is not None:
        yield arc
        return
    # A line that is wider than its radius ends in the middle.
    width = min(width, max(radius + 1, most))
    while width > most:
        yield {**arc, "radius": radius, "width": most}
        # They share a pixel, so that nothing shows between them.
        radius -= most - 1
        width -= most - 1
    yield {**arc, "radius": radius, "width": width}


def _stripes(line: _Element) -> Iterator[_Element]:
    """Yield a wide level or upright line as several, one beside the other."""
    most, width = DEFAULT_PRIMITIVES.field("line", "width")["max"], line["width"]
    for axis, across in (("x", "y"), ("y", "x")):
        middle = line[f"{axis}_start"]
        if width <= most or middle != line[f"{axis}_end"]:
            continue
        # With an odd width the middle is a pixel. With an even one it is between two,
        # and the direction of the line decides which of them it is.
        stripe = most - 1 + most % 2
        is_forward = line[f"{across}_start"] <= line[f"{across}_end"]
        first = middle - (width - is_forward) // 2
        last = first + width - stripe
        for start in chain(range(first, last, stripe), [last]):
            place = start + stripe // 2
            moved = {f"{axis}_start": place, f"{axis}_end": place}
            yield {**line, **moved, "width": stripe}
        return
    yield line


def _boxes(bar: _Element) -> Iterator[_Element]:
    """Yield a progress bar through which one can see as the boxes it is made of."""
    is_opaque = bar["background"] is not None and bar["fill"] is not None
    if is_opaque or bar["show_percentage"]:
        yield bar
        return
    left, top, right, bottom = (bar[key] for key in _CORNERS)
    share = min(100, max(0, bar["progress"])) / 100
    across, down = int((right - left) * share), int((bottom - top) * share)
    filled = {
        "right": (left, top, left + across, bottom),
        "left": (right - across, top, right, bottom),
        "up": (left, bottom - down, right, bottom),
        "down": (left, top, right, top + down),
    }
    box = {"type": "rectangle", "radius": 0, "fill": None, "width": bar["width"]}
    whole = {key: bar[key] for key in _CORNERS}
    if bar["background"] is not None:
        yield {**box, **whole, "fill": bar["background"], "outline": None}
    corners = zip(_CORNERS, filled[bar["direction"]], strict=True)
    yield {**box, **dict(corners), "fill": bar["fill"], "outline": None}
    yield {**box, **whole, "outline": bar["outline"]}


_SPLITS: Final[dict[str, Callable[[_Element], Iterator[_Element]]]] = {
    "arc": _rings,
    "line": _stripes,
    PATTERN: _tiles,
    "progress_bar": _boxes,
}


def _candidates(element: _Element) -> Iterator[_Element]:
    """Yield what may look like an element, the closest first."""
    yield element
    fill = element.get("fill")
    if "outline" in element and element["outline"] is None:
        # Stored shapes always have a color for it. A shape that names no color at all
        # is drawn in white.
        outline = "white" if fill is None else fill
        yield {**element, "outline": outline, "width": 0}
        yield {**element, "outline": outline}
    if element["type"] in _BOXES | {"line"} and element.keys() >= set(_CORNERS):
        yield from _thin(element)


def _thin(element: _Element) -> Iterator[_Element]:
    """Yield a line or a single point for what is only one pixel wide."""
    corners = {key: element[key] for key in _CORNERS}
    left, top, right, bottom = corners.values()
    is_point = (left, top) == (right, bottom)
    is_thin = left == right or top == bottom
    if not is_thin or (element["type"] == "line" and not is_point):
        return
    line = {**RENDERER_DEFAULTS["line"], **corners, "type": "line"}
    # The renderer adds a pixel below both ends of an outline that is one pixel high.
    ends = [[left, top + 1], [left, top], [right, top], [right, top + 1]]
    colors = (element.get(key) for key in ("outline", "fill", "background"))
    # Without any color it is drawn in white.
    for color in dict.fromkeys(filter(None, colors)) or ["white"]:
        if is_point:
            yield _path([[left, top]] * 3, color)
            yield {**line, "y_end": bottom + 1, "fill": color}
        else:
            yield {**line, "fill": color}
            yield _path([*ends, *ends[2:0:-1]], color)


def _path(points: list[list[int]], color: str) -> _Element:
    """Return a polygon that is only a line, in a color that it needs twice."""
    return {"type": "polygon", "points": points, "fill": color, "outline": color}


def _with_known_anchor(element: _Element) -> _Element:
    """Return an element with an anchor that can be stored, on the same side."""
    anchor = element.get("anchor")
    known = DEFAULT_PRIMITIVES.field(element["type"], "anchor")["options"]
    if anchor is None or anchor in known:
        return element
    return {**element, "anchor": f"{str(anchor)[:1]}t"}


def _looks_different(element: _Element) -> NotStorableError:
    """Name what an element has that a primitive cannot store, if there is something."""
    kind = element["type"]
    known = DEFAULT_PRIMITIVES.field_keys(kind) | {"type", _EXACT}
    unknown = sorted(element.keys() - known)
    details = {"field": unknown[0]} if unknown else {}
    because = f" because of {', '.join(unknown)}" if unknown else ""
    return NotStorableError(
        f"{kind}: it would look different{because}",
        reason="looks_different",
        element=kind,
        **details,
    )
