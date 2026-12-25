"""The dividers between the regions of a basic layout, as the panel shows them."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from .basic_layout import SIDES, Frame, Layout, PlacedLayout

type Divider = dict[str, Any]


def layout_dividers(layout: Layout, placed: PlacedLayout) -> list[Divider]:
    """
    Return each divider: which way it cuts, what it shares out and where it is.

    `direction` tells whether columns or rows are beside it. It is either a `line` of
    the grid, with the index of the column or row after it, or it belongs to the split
    that made `newRegion`. The sizes are shares of `available` pixels, which begin at
    `start` and do not count the gaps. Its `pieces` are the gaps between regions, so
    there is none where a merged region reaches over the line.
    """
    splits = zip(layout.get("splits", ()), placed.halves, strict=True)
    return [
        *_line_dividers(layout, placed.cells, "columns"),
        *_line_dividers(layout, placed.cells, "rows"),
        *(
            {
                "newRegion": split["newRegion"],
                **_shared(split["direction"], halves),
                "pieces": [_gap(split["direction"], *halves)],
            }
            for split, halves in splits
        ),
    ]


def _shared(direction: str, parts: tuple[Frame, ...]) -> Divider:
    """Return what the parts on both sides of a divider are cut from."""
    start, length = SIDES[direction]
    return {
        "direction": direction,
        "start": parts[0][start],
        "available": sum(part[length] for part in parts),
    }


def _gap(direction: str, before: Frame, after: Frame) -> Frame:
    """
    Return the space between two frames.

    `before` is the first frame on its near side and `after` the last on its far side.
    """
    start, length = SIDES[direction]
    along, reach = SIDES["rows" if direction == "columns" else "columns"]
    end = before[start] + before[length]
    return {
        start: end,
        length: after[start] - end,
        along: before[along],
        reach: after[along] + after[reach] - before[along],
    }


def _line_dividers(
    layout: Layout, cells: list[Frame], direction: str
) -> Iterator[Divider]:
    """Return the lines of the grid, but for those that every region reaches over."""
    owners = _owners(layout)
    tracks = _tracks(layout, direction)
    shared = _shared(direction, tuple(cells[index] for index in tracks[0]))
    for line in range(1, layout[direction]):
        sides = [(track[line - 1], track[line]) for track in tracks]
        cut = [owners[before] != owners[after] for before, after in sides]
        pieces = [
            _gap(direction, cells[sides[first][0]], cells[sides[last][1]])
            for first, last in _runs(cut)
        ]
        if pieces:
            yield {"line": line, **shared, "pieces": pieces}


def _tracks(layout: Layout, direction: str) -> list[range]:
    """Return the cells of each row, one column after the other, or the other way."""
    columns, rows = layout["columns"], layout["rows"]
    if direction == "columns":
        return [range(row * columns, (row + 1) * columns) for row in range(rows)]
    return [range(column, columns * rows, columns) for column in range(columns)]


def _owners(layout: Layout) -> dict[int, str]:
    """Return the region of the grid that each cell belongs to."""
    return {
        row * layout["columns"] + column: region["id"]
        for region in layout["regions"]
        for row in range(region["row"], region["row"] + region["rowSpan"])
        for column in range(region["column"], region["column"] + region["columnSpan"])
    }


def _runs(flags: list[bool]) -> Iterator[tuple[int, int]]:
    """Return the first and the last place of each unbroken run of true flags."""
    first: int | None = None
    for index, flag in enumerate([*flags, False]):
        if flag and first is None:
            first = index
        elif not flag and first is not None:
            yield first, index - 1
            first = None
