"""
Colors of imported elements, brought over to the palette of the dashboard they land in.

A file made for a display with six colors may be imported into a dashboard of three. The
colors both palettes have stay as they are; for each other color the user chooses one of
the dashboard's palette, and the nearest is suggested. Every place an element keeps a
color is visited by one walk, so finding the colors and replacing them cannot disagree.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from copy import deepcopy
from typing import Any, Final, TypeGuard

from odl_renderer.colors import (  # type: ignore[import-untyped]
    ACCENT_ALIASES,
    COLOR_TOKEN_PATTERN,
    NAMED_COLORS,
    ColorResolver,
)

from custom_components.opendisplay_studio.bindings import (
    BINDINGS,
    MAX_PART_LENGTH,
    Binding,
)
from custom_components.opendisplay_studio.palette import HEX_BY_COLOR, PALETTE_COLORS
from custom_components.opendisplay_studio.primitives import PrimitiveRegistry
from custom_components.opendisplay_studio.widgets import WidgetRegistry

# Names the renderer resolves against the display itself: they exist in every palette.
EVERY_PALETTE: Final = frozenset({"accent", "transparent"})
COLOR_SELECTOR: Final = "opendisplay_color"
RANGES_SELECTOR: Final = "opendisplay_ranges"

# `[red]Hot[/red]`, as `parse_colored_text` of the renderer reads it.
_MARKUP: Final = re.compile(
    rf"\[({COLOR_TOKEN_PATTERN})\](.*?)\[/\1\]",
    re.DOTALL,
)
_VALUE_BY_HEX: Final = {hex_: value for value, hex_ in HEX_BY_COLOR.items()}

type Recolor = Callable[[str], str]


def _is_color(value: object) -> TypeGuard[str]:
    return isinstance(value, str) and value not in EVERY_PALETTE


def _walk_primitive_fields(
    fields: list[dict[str, Any]], values: dict[str, Any], recolor: Recolor
) -> None:
    """Recolor the color fields of a primitive or of an object nested in one."""
    for field in fields:
        value = values.get(field["key"])
        shape = field["shape"]
        if shape == "color" and _is_color(value):
            values[field["key"]] = recolor(value)
        elif shape == "object" and isinstance(value, dict):
            _walk_primitive_fields(field["nested"], value, recolor)
        elif shape == "objects" and isinstance(value, list):
            for entry in value:
                if isinstance(entry, dict):
                    _walk_primitive_fields(field["nested"], entry, recolor)


def _walk_color_selectors(
    fields: list[dict[str, Any]], values: dict[str, Any], recolor: Recolor
) -> None:
    """Recolor the values of widget fields that are edited as a palette color."""
    for field in fields:
        value = values.get(field["key"])
        if RANGES_SELECTOR in field["selector"] and isinstance(value, list):
            for entry in value:
                if isinstance(entry, dict) and _is_color(entry.get("color")):
                    entry["color"] = recolor(entry["color"])
        if COLOR_SELECTOR in field["selector"] and _is_color(value):
            values[field["key"]] = recolor(value)


def _walk_widget(
    widget: dict[str, Any], registry: WidgetRegistry, recolor: Recolor
) -> None:
    if widget["type"] not in registry.widget_types:
        return
    definition = registry.definition(widget["type"])
    option_fields = [
        field for section in definition["options"] for field in section["fields"]
    ]
    _walk_color_selectors(option_fields, widget["options"], recolor)
    for source in definition["sources"]:
        for pick in widget["sources"].get(source["key"], []):
            _walk_color_selectors(source["perSource"], pick, recolor)


def _markup_color(name: str) -> str | None:
    """
    Return the palette color that a name in the markup of a text stands for.

    The markup knows more names than a palette, such as `r` and `#f00`. The accent fits
    every display. Tones that no palette has are mixed from dots on each display.
    """
    if name in ACCENT_ALIASES:
        return None
    red, green, blue, opacity = ColorResolver().resolve(name)
    if opacity != 255:
        return None
    return _VALUE_BY_HEX.get(f"#{red:02x}{green:02x}{blue:02x}")


def _recolored_markup(text: str, recolor: Recolor) -> str:
    """Recolor the colors written in a text; one that stays keeps its spelling."""

    def replaced(match: re.Match[str]) -> str:
        color = _markup_color(match[1])
        if color is None:
            return match[0]
        target = recolor(color)
        return match[0] if target == color else f"[{target}]{match[2]}[/{target}]"

    return _MARKUP.sub(replaced, text)


def _shortest_name(color: str) -> str:
    """Return the shortest name in the markup of a text for a color of a palette."""
    if color in EVERY_PALETTE:
        return color
    code = HEX_BY_COLOR.get(color, color)
    names = (*NAMED_COLORS, f"#{code[1:7:2]}")
    return min(
        [color, *(name for name in names if _markup_color(name) == color)], key=len
    )


def _recolor_around_value(binding: Binding, recolor: Recolor) -> None:
    """
    Recolor the markup of the texts before and after the value of an entity.

    A color can begin in one and end in the other. A NUL character stands for the value;
    neither text can have one. Another color can have a longer name. Where that makes a
    text too long to be stored, the shortest name is written, and if that is too long as
    well, the colors stay as they are.
    """

    def shortly(color: str) -> str:
        target = recolor(color)
        return color if target == color else _shortest_name(target)

    text = f"{binding['before']}\0{binding['after']}"
    for change in (recolor, shortly):
        parts = _recolored_markup(text, change).split("\0")
        if all(len(part) <= MAX_PART_LENGTH for part in parts):
            binding["before"], binding["after"] = parts
            return


def _walk_text(item: dict[str, Any], recolor: Recolor) -> None:
    """Recolor the markup of a text element, unless a template gives its text."""
    values = item["primitive"]
    text = values.get("value")
    if not values.get("parse_colors") or not isinstance(text, str):
        return
    if (binding := item.get(BINDINGS, {}).get("value")) is not None:
        _recolor_around_value(binding, recolor)
        return
    if "value" in item.get("expressions", {}):
        return
    # The renderer looks for markup in each line of a multiline text by itself.
    delimiter = values.get("delimiter")
    lines = text.split(delimiter) if delimiter else [text]
    changed = [_recolored_markup(line, recolor) for line in lines]
    values["value"] = (delimiter or "").join(changed)


def _walk_background(background: object, recolor: Recolor) -> None:
    if not isinstance(background, dict):
        return
    for key in ("fill", "outline"):
        if _is_color(background.get(key)):
            background[key] = recolor(background[key])


def _walk_items(
    items: list[dict[str, Any]],
    recolor: Recolor,
    registry: WidgetRegistry,
    primitives: PrimitiveRegistry,
) -> None:
    for item in items:
        if item["kind"] == "primitive":
            definition = primitives.definition(item["primitive"]["type"])
            _walk_primitive_fields(definition["fields"], item["primitive"], recolor)
            _walk_text(item, recolor)
        elif item["kind"] == "widget":
            _walk_widget(item["widget"], registry, recolor)
        else:
            _walk_background(item.get("background"), recolor)
            _walk_background(item.get("savedBackground"), recolor)
            _walk_items(item.get("children", []), recolor, registry, primitives)


def used_colors(
    items: list[dict[str, Any]],
    registry: WidgetRegistry,
    primitives: PrimitiveRegistry,
) -> list[str]:
    """Return the colors the elements really use, each once, in order of first use."""
    found: dict[str, None] = {}

    def note(color: str) -> str:
        found.setdefault(color)
        return color

    _walk_items(items, note, registry, primitives)
    return list(found)


def recolored(
    items: list[dict[str, Any]],
    mapping: dict[str, str],
    registry: WidgetRegistry,
    primitives: PrimitiveRegistry,
) -> list[dict[str, Any]]:
    """Return the elements with every color in `mapping` replaced by its target."""
    result = deepcopy(items)
    _walk_items(result, lambda color: mapping.get(color, color), registry, primitives)
    return result


def _rgb(color: str) -> tuple[int, int, int]:
    text = HEX_BY_COLOR.get(color, color).removeprefix("#")
    return int(text[0:2], 16), int(text[2:4], 16), int(text[4:6], 16)


def nearest_color(color: str, palette: str) -> str:
    """Return the color of `palette` that looks most like `color`."""
    source = _rgb(color)

    def distance(candidate: str) -> int:
        return sum((a - b) ** 2 for a, b in zip(source, _rgb(candidate), strict=True))

    return min(PALETTE_COLORS[palette], key=distance)


def colors_to_map(used: list[str], palette: str) -> list[dict[str, str]]:
    """Return the used colors the palette lacks, each with its nearest color."""
    return [
        {"source": color, "suggestion": nearest_color(color, palette)}
        for color in used
        if color not in PALETTE_COLORS[palette]
    ]
