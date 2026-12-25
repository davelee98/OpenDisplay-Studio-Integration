"""
The layout of a basic dashboard: a grid cut into regions, a widget in each.

The columns and rows are equal, or share the display by `columnSizes` and `rowSizes`. A
region can be split in two, and each part again, without a new line through the grid.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Final

from .odl import Box
from .sdk.layout import columns as side_by_side
from .sdk.layout import rows as stacked
from .validation import (
    DashboardValidationError,
    LayoutDoesNotFitError,
    box,
    fail,
    integer,
    string,
)

MIN_LINES: Final = 1
MAX_LINES: Final = 12
DEFAULT_GAP: Final = 8
MAX_GAP: Final = 64
MAX_ID_LENGTH: Final = 64
# Fine enough for every pixel of the largest display, in every number of columns.
MAX_SIZE: Final = 100_000
MAX_SPLITS: Final = MAX_LINES * MAX_LINES

# How a grid or a region is cut: `columns` are side by side, `rows` one above the other.
CUTS: Final = {"columns": side_by_side, "rows": stacked}
# The setting with the sizes of the columns or rows; without it they are equal.
SIZES: Final = {"columns": "columnSizes", "rows": "rowSizes"}
# Where a frame starts and how long it is, across the columns or the rows.
SIDES: Final = {"columns": ("x", "width"), "rows": ("y", "height")}

type Layout = dict[str, Any]
type Frame = dict[str, int]

LAYOUT_LIMITS: Final = {
    "minLines": MIN_LINES,
    "maxLines": MAX_LINES,
    "defaultGap": DEFAULT_GAP,
    "maxGap": MAX_GAP,
    "maxSize": MAX_SIZE,
    "maxSplits": MAX_SPLITS,
}


@dataclass(frozen=True, slots=True)
class PlacedLayout:
    """Where the parts of a layout are on a display."""

    # The cells of the grid in reading order.
    cells: list[Frame]
    # By id: first the regions of the grid, then the new one of each split.
    regions: dict[str, Frame]
    # The two parts of each split, before a later split cut them again.
    halves: list[tuple[Frame, Frame]]


def working_area(width: int, height: int, padding: int) -> Box:
    """Return what is left of the display inside its padding."""
    return Box(padding, padding, width - 2 * padding, height - 2 * padding)


def grid_cells(
    area: Box, columns: Sequence[int] | int, rows: Sequence[int] | int, gap: int
) -> list[Box]:
    """Return the cells of the grid in reading order; a number means equal lines."""
    return [
        cell
        for row in stacked(area, rows, gap)
        for cell in side_by_side(row, columns, gap)
    ]


def _frame(cell: Box) -> Frame:
    return {"x": cell.x, "y": cell.y, "width": cell.width, "height": cell.height}


def region_frame(cells: list[Box], columns: int, region: dict[str, Any]) -> Frame:
    """Return the frame of a region: from its first cell to its last."""
    first = cells[region["row"] * columns + region["column"]]
    last = cells[
        (region["row"] + region["rowSpan"] - 1) * columns
        + region["column"]
        + region["columnSpan"]
        - 1
    ]
    return {
        "x": first.x,
        "y": first.y,
        "width": last.x + last.width - first.x,
        "height": last.y + last.height - first.y,
    }


def _region(value: object, index: int, columns: int, rows: int) -> dict[str, Any]:
    name = f"layout.regions[{index}]"
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    region: dict[str, Any] = {
        "id": string(value.get("id"), f"{name}.id", MAX_ID_LENGTH),
        "row": integer(value.get("row"), f"{name}.row", 0, rows - 1),
        "column": integer(value.get("column"), f"{name}.column", 0, columns - 1),
        "rowSpan": integer(value.get("rowSpan"), f"{name}.rowSpan", 1, rows),
        "columnSpan": integer(
            value.get("columnSpan"), f"{name}.columnSpan", 1, columns
        ),
    }
    if (
        region["row"] + region["rowSpan"] > rows
        or region["column"] + region["columnSpan"] > columns
    ):
        fail(f"{name} reaches beyond the grid")
    return region


def _check_tiling(regions: list[dict[str, Any]], columns: int, rows: int) -> None:
    """Every cell of the grid belongs to exactly one region."""
    owners = [[0] * columns for _ in range(rows)]
    for region in regions:
        for row in range(region["row"], region["row"] + region["rowSpan"]):
            for column in range(
                region["column"], region["column"] + region["columnSpan"]
            ):
                owners[row][column] += 1
    if any(count != 1 for line in owners for count in line):
        fail("layout.regions must cover every cell of the grid exactly once")


def _sizes(value: object, name: str, count: int) -> list[int]:
    """Check the shares that lines or parts have of the space between them."""
    if not isinstance(value, list) or len(value) != count:
        fail(f"{name} must be a list with {count} numbers")
    return [
        integer(size, f"{name}[{index}]", 1, MAX_SIZE)
        for index, size in enumerate(value)
    ]


def _line_sizes(value: dict[str, Any], counts: dict[str, int]) -> dict[str, list[int]]:
    """Return the sizes of the columns and rows, of those that have any."""
    return {
        key: _sizes(value[key], f"layout.{key}", counts[direction])
        for direction, key in SIZES.items()
        if key in value
    }


def _split(value: object, name: str, known: set[str]) -> dict[str, Any]:
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    region_id = string(value.get("region"), f"{name}.region", MAX_ID_LENGTH)
    if region_id not in known:
        fail(f"{name}.region must be a region of the layout or of an earlier split")
    new_id = string(value.get("newRegion"), f"{name}.newRegion", MAX_ID_LENGTH)
    if new_id in known:
        fail(f"{name}.newRegion must be an id that no other region has")
    direction = value.get("direction")
    if direction not in tuple(CUTS):
        fail(f"{name}.direction must be {' or '.join(CUTS)}")
    return {
        "region": region_id,
        "newRegion": new_id,
        "direction": direction,
        "sizes": _sizes(value.get("sizes"), f"{name}.sizes", 2),
    }


def _splits(value: object, region_ids: set[str]) -> list[dict[str, Any]]:
    """Check the splits in their order: each cuts a region that is there by then."""
    if not isinstance(value, list) or len(value) > MAX_SPLITS:
        fail(f"layout.splits must be a list of at most {MAX_SPLITS} splits")
    known = set(region_ids)
    splits = []
    for index, raw in enumerate(value):
        split = _split(raw, f"layout.splits[{index}]", known)
        known.add(split["newRegion"])
        splits.append(split)
    return splits


def validate_layout(value: object) -> Layout:
    """Check the grid and its regions and return them in normal form."""
    if not isinstance(value, dict):
        fail("layout is required for a basic dashboard")
    columns = integer(value.get("columns"), "layout.columns", MIN_LINES, MAX_LINES)
    rows = integer(value.get("rows"), "layout.rows", MIN_LINES, MAX_LINES)
    gap = integer(value.get("gap", DEFAULT_GAP), "layout.gap", 0, MAX_GAP)
    raw = value.get("regions")
    if not isinstance(raw, list) or not raw:
        fail("layout.regions must be a list of regions")
    regions = [_region(item, index, columns, rows) for index, item in enumerate(raw)]
    region_ids = {region["id"] for region in regions}
    if len(region_ids) != len(regions):
        fail("layout.regions must have unique ids")
    _check_tiling(regions, columns, rows)
    layout: Layout = {
        "columns": columns,
        "rows": rows,
        "gap": gap,
        **_line_sizes(value, {"columns": columns, "rows": rows}),
        "regions": regions,
    }
    if "splits" in value:
        layout["splits"] = _splits(value["splits"], region_ids)
    return layout


def _does_not_fit(
    reason: object, layout: Layout, display: dict[str, int]
) -> LayoutDoesNotFitError:
    return LayoutDoesNotFitError(
        f"layout does not fit the display ({reason}): {layout['columns']} columns and "
        f"{layout['rows']} rows with a gap of {layout['gap']} px and a padding of "
        f"{display['padding']} px on {display['width']} x {display['height']} px; "
        "use fewer columns, rows or splits, a smaller gap or a smaller padding"
    )


def _leaves_room(lengths: Sequence[int], gap: int, total: int) -> bool:
    """
    Return whether parts share a length exactly, with only the gap between them.

    Where there is too little of it, the SDK makes a part one pixel long all the same,
    and the parts together are longer than what they were cut from.
    """
    return sum(lengths) + gap * (len(lengths) - 1) == total


def _check_lines(
    area: Box, cells: list[Box], layout: Layout, display: dict[str, int]
) -> None:
    """Refuse columns or rows that need more than the area that they share."""
    gap = layout["gap"]
    widths = [cell.width for cell in cells[: layout["columns"]]]
    heights = [cell.height for cell in cells[:: layout["columns"]]]
    lines = {"columns": (widths, area.width), "rows": (heights, area.height)}
    for direction, (lengths, total) in lines.items():
        if not _leaves_room(lengths, gap, total):
            key = SIZES[direction] if SIZES[direction] in layout else direction
            reason = f"layout.{key} leaves no room for one of the {direction}"
            raise _does_not_fit(reason, layout, display)


def _halves(whole: Frame, split: dict[str, Any], gap: int) -> tuple[Frame, Frame]:
    """Cut the frame of a region in two."""
    first, second = CUTS[split["direction"]](Box(**whole), split["sizes"], gap)
    return _frame(first), _frame(second)


def _shares(layout: Layout, direction: str) -> Sequence[int] | int:
    """Return the sizes of the columns or rows, or their number when they are equal."""
    key = SIZES[direction]
    shares: Sequence[int] | int = layout[key if key in layout else direction]
    return shares


def place_layout(layout: Layout, display: dict[str, int]) -> PlacedLayout:
    """
    Return where the cells and regions of a valid layout are on a display.

    A grid of equal lines may be larger than the display, as it always could. One with
    sizes or splits has to fit, so that nothing overlaps and every gap is the same.
    """
    columns, gap = layout["columns"], layout["gap"]
    area = working_area(display["width"], display["height"], display["padding"])
    cells = grid_cells(area, _shares(layout, "columns"), _shares(layout, "rows"), gap)
    if any(layout.get(key) for key in (*SIZES.values(), "splits")):
        _check_lines(area, cells, layout, display)
    frames = {
        region["id"]: region_frame(cells, columns, region)
        for region in layout["regions"]
    }
    halves = []
    for index, split in enumerate(layout.get("splits", ())):
        whole = frames[split["region"]]
        parts = _halves(whole, split, gap)
        _, side = SIDES[split["direction"]]
        if not _leaves_room([part[side] for part in parts], gap, whole[side]):
            reason = f"layout.splits[{index}] leaves no room for two parts"
            raise _does_not_fit(reason, layout, display)
        frames[split["region"]], frames[split["newRegion"]] = parts
        halves.append(parts)
    return PlacedLayout([_frame(cell) for cell in cells], frames, halves)


def region_frames(layout: Layout, display: dict[str, int]) -> dict[str, Frame]:
    """Return the frame of each region by its id."""
    return place_layout(layout, display).regions


def in_regions(items: object, layout: Layout, display: dict[str, int]) -> object:
    """
    Return items that are not checked yet, in the frames that the layout gives them.

    The frames a client sends can still be those of a bigger display. A frame that the
    layout gives has to be one that any widget may have, or the dashboard could be
    stored but not loaded again.
    """
    if not isinstance(items, list):
        return items
    frames = region_frames(layout, display)
    placed: list[object] = []
    for item in items:
        region_id = item.get("region") if isinstance(item, dict) else None
        if not isinstance(region_id, str) or region_id not in frames:
            placed.append(item)
            continue
        frame = frames[region_id]
        _check_frame(frame, layout, display)
        placed.append({**item, "frame": frame})
    return placed


def _check_frame(frame: Frame, layout: Layout, display: dict[str, int]) -> None:
    """Refuse a layout that puts a widget where none may lie."""
    try:
        box(frame, display["width"], display["height"])
    except DashboardValidationError as err:
        raise _does_not_fit(err, layout, display) from err


def apply_layout(
    items: list[dict[str, Any]],
    labels: list[str],
    layout: Layout,
    display: dict[str, int],
) -> None:
    """
    Put each widget of a basic dashboard in the frame of its region.

    A basic dashboard holds widgets only, each in a region of its own. The frame a
    client sent is replaced: the layout is the one place that says where a widget is.
    `labels` are what an error calls the items.
    """
    frames = region_frames(layout, display)
    taken: set[str] = set()
    for item, label in zip(items, labels, strict=True):
        if item["kind"] != "widget":
            fail(f"{label}.kind must be widget: a basic dashboard holds widgets only")
        region_id = item.get("region")
        if not isinstance(region_id, str) or region_id not in frames:
            fail(f"{label}.region: the widget needs a region of the layout")
        if region_id in taken:
            fail(f"{label}.region has a widget already: a region holds one widget")
        taken.add(region_id)
        # `in_regions` misses an id that only the validation of the items cleaned up.
        _check_frame(frames[region_id], layout, display)
        item["frame"] = frames[region_id]


def without_region(item: dict[str, Any]) -> dict[str, Any]:
    """Return a widget that is no longer in a region; it keeps its frame."""
    return {key: value for key, value in item.items() if key != "region"}


def as_advanced(basic: dict[str, Any]) -> dict[str, Any]:
    """Return the advanced dashboard that looks like a valid basic one."""
    freed = {key: value for key, value in basic.items() if key != "layout"}
    items = [without_region(item) for item in basic["items"]]
    return {**freed, "mode": "advanced", "items": items}
