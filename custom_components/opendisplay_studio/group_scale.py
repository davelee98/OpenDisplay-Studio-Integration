"""
Bring a group onto a smaller display.

A group that is too large for the display is scaled down as a whole, so that it looks as
it did. It is never made larger. `scale.ts` scales a group in the same way when the user
drags its handles, and `tests/fixtures/scaled_groups.json` checks both.
"""

from __future__ import annotations

from copy import deepcopy
from math import floor
from typing import Any

from .basic_layout import working_area
from .item_fit import CORNERS
from .layout_rules import layout_mode
from .primitives import PrimitiveRegistry, resolve_limit


def group_on_display(
    group: dict[str, Any],
    made_for: dict[str, Any],
    display: dict[str, Any],
    primitives: PrimitiveRegistry,
) -> dict[str, Any]:
    """
    Return a validated group for a display that is not the one it was made for.

    On one that is as large or larger it stays as it is, even if it hangs out.
    """
    sides = ("width", "height")
    if all(display[side] >= made_for[side] for side in sides):
        return group
    area = working_area(display["width"], display["height"], display["padding"])
    factor = min(1, area.width / group["width"], area.height / group["height"])
    scaled = group if factor == 1 else scaled_item(group, factor, display, primitives)
    return {
        **scaled,
        "x": _within(group["x"], area.x, area.x + area.width - scaled["width"]),
        "y": _within(group["y"], area.y, area.y + area.height - scaled["height"]),
    }


def _within(value: int, first: int, last: int) -> int:
    return max(first, min(last, value))


def scaled_item(
    item: dict[str, Any],
    factor: float,
    display: dict[str, Any],
    primitives: PrimitiveRegistry,
) -> dict[str, Any]:
    """Return a validated element with everything in it scaled by a factor."""
    scaled = deepcopy(item)
    if item["kind"] == "primitive":
        _scale_primitive(scaled["primitive"], factor, display, primitives)
    elif item["kind"] == "widget":
        _scale_box(scaled["frame"], factor)
        scaled["layout"]["padding"] = _rounded(item["layout"]["padding"] * factor)
    else:
        _scale_box(scaled, factor)
        # A layout arranges what is in it again, with the rules as they are.
        if layout_mode(item) is None:
            scaled["children"] = [
                scaled_item(child, factor, display, primitives)
                for child in item["children"]
            ]
    return scaled


def _rounded(value: float) -> int:
    """Return the nearest whole number, as `Math.round` does."""
    return floor(value + 0.5)


def _scale_box(box: dict[str, Any], factor: float) -> None:
    box.update({key: _rounded(box[key] * factor) for key in ("x", "y")})
    sizes = {key: max(1, _rounded(box[key] * factor)) for key in ("width", "height")}
    box.update(sizes)


def _scale_primitive(
    primitive: dict[str, Any],
    factor: float,
    display: dict[str, Any],
    primitives: PrimitiveRegistry,
) -> None:
    definition = primitives.definition(primitive["type"])
    for field in definition["fields"]:
        key, value = field["key"], primitive.get(field["key"])
        if field["shape"] == "points" and value:
            primitive[key] = [
                [_rounded(x * factor), _rounded(y * factor)] for x, y in value
            ]
        elif not isinstance(value, int | float) or isinstance(value, bool):
            continue
        elif field["shape"] == "coordinate":
            primitive[key] = _rounded(value * factor)
        elif field["shape"] == "number" and field.get("unit") == "px":
            primitive[key] = _scaled_size(value, factor, field["min"], display)
    _keep_open(primitive, definition["geometry"])


def _scaled_size(
    value: float, factor: float, minimum: int | str, display: dict[str, Any]
) -> int:
    """Return a scaled size that still shows, unless there was none before."""
    if value == 0 and minimum == 0:
        return 0
    least = max(1, resolve_limit(minimum, display["width"], display["height"]))
    return max(least, _rounded(value * factor))


def _keep_open(primitive: dict[str, Any], geometry: str) -> None:
    """Keep rounding from making nothing of a box or a line."""
    if geometry == "line":
        if all(primitive[start] == primitive[end] for start, end in CORNERS):
            primitive["x_end"] += 1
    elif geometry == "box":
        for start, end in CORNERS:
            primitive[end] = max(primitive[end], primitive[start] + 1)
