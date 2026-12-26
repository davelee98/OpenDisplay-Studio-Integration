"""
Bring a group onto a smaller display.

A group that is too large for the display is scaled down as a whole, so that it looks as
it did. It is never made larger.

This is another scale and not another room: when the user drags the handles of a group,
`scale.ts` leaves alone the elements and rules of a container that arranges its elements,
and the backgrounds of containers. Here they get smaller too. What both do alike is
checked with `tests/fixtures/scaled_groups.json`.
"""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass, field
from math import floor
from typing import Any, Final

from .basic_layout import working_area
from .item_fit import CORNERS
from .items import element_label
from .layout_rules import LAYOUT_PROPERTIES, LAYOUT_RULES
from .primitives import PrimitiveRegistry, resolve_limit

# The sizes of what can be cut off when it does not get small enough. A thin line that
# stays one pixel wide does no harm.
CONTENT_SIZES: Final = ("size", "boxsize")
BACKGROUNDS: Final = ("background", "savedBackground")


@dataclass(slots=True)
class GroupScale:
    """Scales elements by one factor and remembers what does not follow."""

    factor: float
    display: dict[str, Any]
    primitives: PrimitiveRegistry
    # The names of the elements with a place or a size from a template.
    templated: list[str] = field(default_factory=list)
    # The names of the elements that would have to be smaller than they can be.
    minimum: list[str] = field(default_factory=list)

    def of(self, item: dict[str, Any]) -> dict[str, Any]:
        """Return a validated element with everything in it scaled."""
        scaled = deepcopy(item)
        if item["kind"] == "primitive":
            self._scale_primitive(scaled)
        elif item["kind"] == "widget":
            _scale_box(scaled["frame"], self.factor)
            padding = item["layout"]["padding"]
            scaled["layout"]["padding"] = _rounded(padding * self.factor)
        else:
            _scale_box(scaled, self.factor)
            for look in filter(None, map(scaled.get, BACKGROUNDS)):
                for key in ("width", "radius"):
                    look[key] = _scaled_length(look[key], self.factor)
            scaled["children"] = [self.of(child) for child in item["children"]]
        if LAYOUT_RULES in item:
            scaled[LAYOUT_RULES] = _scaled_rules(item[LAYOUT_RULES], self.factor)
        return scaled

    def _scale_primitive(self, item: dict[str, Any]) -> None:
        primitive = item["primitive"]
        definition = self.primitives.definition(primitive["type"])
        templates = item.get("expressions", {})
        name = element_label(item, item["id"])
        measures = [entry for entry in definition["fields"] if _is_measure(entry)]
        if any(entry["key"] in templates for entry in measures):
            self.templated.append(name)
        if any(
            self._is_too_large(primitive, entry)
            for entry in measures
            if entry["key"] not in templates
        ):
            self.minimum.append(name)
        for entry in measures:
            self._scale_field(primitive, entry)
        _keep_open(primitive, definition["geometry"])

    def _is_too_large(self, primitive: dict[str, Any], entry: dict[str, Any]) -> bool:
        key = entry["key"]
        value = primitive.get(key)
        if key not in CONTENT_SIZES or value is None:
            return False
        return bool(value * self.factor < self._limit(entry["min"]))

    def _scale_field(self, primitive: dict[str, Any], entry: dict[str, Any]) -> None:
        key, value = entry["key"], primitive.get(entry["key"])
        if value is None:
            return
        if entry["shape"] == "points":
            primitive[key] = [
                [_rounded(x * self.factor), _rounded(y * self.factor)] for x, y in value
            ]
        elif entry["shape"] == "coordinate":
            primitive[key] = _rounded(value * self.factor)
        elif value != 0 or entry["min"] != 0:
            least = max(1, self._limit(entry["min"]))
            primitive[key] = max(least, _rounded(value * self.factor))

    def _limit(self, limit: int | str) -> int:
        return resolve_limit(limit, self.display["width"], self.display["height"])


@dataclass(frozen=True, slots=True)
class PlacedGroup:
    """A group on a display, and the names of the elements that did not follow."""

    group: dict[str, Any]
    templated: list[str] = field(default_factory=list)
    minimum: list[str] = field(default_factory=list)


def group_on_display(
    group: dict[str, Any],
    made_for: dict[str, Any],
    display: dict[str, Any],
    primitives: PrimitiveRegistry,
) -> PlacedGroup:
    """
    Return a validated group for a display that is not the one it was made for.

    On one that is as large or larger it stays as it is, even if it hangs out.
    """
    sides = ("width", "height")
    if all(display[side] >= made_for[side] for side in sides):
        return PlacedGroup(group)
    area = working_area(display["width"], display["height"], display["padding"])
    factor = min(1, area.width / group["width"], area.height / group["height"])
    scale = GroupScale(factor, display, primitives)
    scaled = group if factor == 1 else scale.of(group)
    placed = {
        **scaled,
        "x": _within(group["x"], area.x, area.x + area.width - scaled["width"]),
        "y": _within(group["y"], area.y, area.y + area.height - scaled["height"]),
    }
    return PlacedGroup(placed, scale.templated, scale.minimum)


def _within(value: int, first: int, last: int) -> int:
    return max(first, min(last, value))


def _rounded(value: float) -> int:
    """Return the nearest whole number, as `Math.round` does."""
    return floor(value + 0.5)


def _scaled_length(value: float, factor: float) -> int:
    """Return a scaled length that still shows, unless there was none before."""
    return max(1, _rounded(value * factor)) if value > 0 else 0


def _scale_box(box: dict[str, Any], factor: float) -> None:
    box.update({key: _rounded(box[key] * factor) for key in ("x", "y")})
    box.update({key: _scaled_length(box[key], factor) for key in ("width", "height")})


def _is_measure(entry: dict[str, Any]) -> bool:
    """Return whether a field of a primitive says where it is or how large."""
    if entry["shape"] in ("coordinate", "points"):
        return True
    return entry["shape"] == "number" and entry.get("unit") == "px"


def _scaled_rules(rules: dict[str, Any], factor: float) -> dict[str, Any]:
    """Return layout rules with their pixels scaled; shares and percentages stay."""
    return {
        key: _scaled_rule(value, factor)
        if "pixels" in LAYOUT_PROPERTIES[key].get("values", ())
        else value
        for key, value in rules.items()
    }


def _scaled_rule(value: Any, factor: float) -> Any:
    if isinstance(value, list):
        return [_scaled_length(entry, factor) for entry in value]
    return value if isinstance(value, str) else _scaled_length(value, factor)


def _keep_open(primitive: dict[str, Any], geometry: str) -> None:
    """Keep rounding from making nothing of a box or a line."""
    if geometry == "line":
        if all(primitive[start] == primitive[end] for start, end in CORNERS):
            primitive["x_end"] += 1
    elif geometry == "box":
        for start, end in CORNERS:
            primitive[end] = max(primitive[end], primitive[start] + 1)
