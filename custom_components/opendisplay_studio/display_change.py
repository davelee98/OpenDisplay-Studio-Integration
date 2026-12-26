"""Bring a design onto a display: that of an import, or another one for a dashboard."""

from __future__ import annotations

from collections.abc import Collection, Iterator
from dataclasses import dataclass, field
from itertools import chain
from typing import Any, Final, NamedTuple

from .color_mapping import EVERY_PALETTE, colors_to_map, recolored, used_colors
from .const import SCHEMA_VERSION
from .dashboards import checked_area, validate_dashboard
from .display_fill import fill_display
from .home_entities import HomeEntities
from .item_fit import CORNERS, fit_items
from .items import element_label
from .layout_rules import layout_mode
from .palette import PALETTE_COLORS
from .primitives import PrimitiveRegistry
from .validation import check_nesting, fail
from .widgets import WidgetRegistry

# The fields that say where a primitive is.
_POSITION: Final = ("x", "y", "points", *chain(*CORNERS))


@dataclass(frozen=True, slots=True)
class Installation:
    """What is installed here, which decides what a file may hold and what it misses."""

    widgets: WidgetRegistry
    primitives: PrimitiveRegistry
    fonts: Collection[str]
    entities: HomeEntities = field(default_factory=HomeEntities)


class FittedDesign(NamedTuple):
    """A design on another display, and what became of its elements on the way."""

    # The validated design.
    design: dict[str, Any]
    # The elements as they came, but for what follows the display by itself.
    filled: list[dict[str, Any]]
    # The same elements, but for what the display does not take as it is.
    fitted: list[dict[str, Any]]


def validated_design(
    design: dict[str, Any], installation: Installation
) -> dict[str, Any]:
    """
    Validate a design as a whole and return only the settings it came with.

    A design out of a file has no `schemaVersion`; that of a dashboard counts.
    """
    dashboard = validate_dashboard(
        {"schemaVersion": SCHEMA_VERSION, **design},
        installation.widgets,
        installation.primitives,
    )
    return {key: dashboard[key] for key in design if key in dashboard}


def fitted_design(
    design: dict[str, Any], display: dict[str, Any], installation: Installation
) -> FittedDesign:
    """
    Put a design on a display, with its elements within what the display takes.

    In a basic dashboard the layout and the display decide the frames.
    """
    area = checked_area(display)
    filled: Any = fill_display(design["items"], area)
    fitted = fit_items(filled, area["width"], area["height"], installation.primitives)
    on_display = {**design, "display": display, "items": fitted}
    return FittedDesign(validated_design(on_display, installation), filled, fitted)


def with_mapped_colors(
    design: dict[str, Any], color_map: dict[str, str], installation: Installation
) -> tuple[dict[str, Any], list[dict[str, str]]]:
    """
    Replace the mapped colors of a validated design.

    Also returns the colors its palette lacks that are not mapped yet, each with the
    nearest one the palette has.
    """
    palette = design["display"]["palette"]
    registry, primitives = installation.widgets, installation.primitives
    lacking = colors_to_map(used_colors(design["items"], registry, primitives), palette)
    left = [row for row in lacking if row["source"] not in color_map]
    _check_mapping(color_map, palette)
    if not color_map:
        return design, left
    items = recolored(design["items"], color_map, registry, primitives)
    return validated_design({**design, "items": items}, installation), left


def _check_mapping(color_map: dict[str, str], palette: str) -> None:
    """Refuse a mapping onto a color the palette does not have."""
    allowed = set(PALETTE_COLORS[palette]) | EVERY_PALETTE
    for source, target in color_map.items():
        if target not in allowed:
            fail(f"colorMap.{source}: {target} is not a color of the palette")


def change_display(
    dashboard: dict[str, Any],
    display: dict[str, Any],
    color_map: dict[str, str],
    installation: Installation,
) -> dict[str, Any]:
    """
    Return the content of a dashboard for another display; nothing is stored.

    `moved` names the elements whose place or size the new display does not take, so
    they are nearer or smaller now. The widgets of a basic dashboard follow its layout,
    and a full side of a container the display.
    """
    check_nesting(dashboard)
    raw = {**dashboard, "items": dashboard.get("items", [])}
    design, filled, fitted = fitted_design(raw, display, installation)
    is_basic = design.get("mode") == "basic"
    moved = [] if is_basic else list(_moved(filled, fitted))
    design, left = with_mapped_colors(design, color_map, installation)
    return {
        "content": {"items": design["items"]},
        "colorsToMap": left,
        "moved": moved,
    }


def _moved(
    before: list[dict[str, Any]],
    after: list[dict[str, Any]],
    *,
    is_arranged: bool = False,
) -> Iterator[str]:
    """
    Name the elements that have another place or size, in the order of the tree.

    `is_arranged` says that an automatic container places them, so only a size counts.
    """
    for index, (old, new) in enumerate(zip(before, after, strict=True)):
        places = [_place(item, is_arranged=is_arranged) for item in (old, new)]
        if places[0] != places[1]:
            yield element_label(new, f"items[{index}]")
        if new["kind"] == "container":
            yield from _moved(
                old.get("children", []),
                new.get("children", []),
                is_arranged=layout_mode(new) is not None,
            )


def _place(item: dict[str, Any], *, is_arranged: bool) -> object:
    """Return what says where an item is and how large, as far as it has an effect."""
    if item["kind"] == "primitive":
        values = item["primitive"]
        return _size(values) if is_arranged else values
    frame = item["frame"] if item["kind"] == "widget" else item
    size = (frame["width"], frame["height"])
    if not is_arranged:
        return (frame["x"], frame["y"], *size)
    # The layout rules decide the frame of everything but an absolute container.
    is_sized = item["kind"] == "container" and layout_mode(item) is None
    return size if is_sized else None


def _size(primitive: dict[str, Any]) -> object:
    """Return a primitive without its position: its settings and what it measures."""
    settings = {key: value for key, value in primitive.items() if key not in _POSITION}
    lengths = [
        abs(primitive[end] - primitive[start])
        for start, end in CORNERS
        if start in primitive and end in primitive
    ]
    points = primitive.get("points", [])
    sides = [max(line) - min(line) for line in zip(*points, strict=True)]
    return (settings, lengths, sides)
