"""
What the editor is told about a render: a code and its values, never a sentence.

The panel turns a warning into text in the language of the user (`warningText` in
`warning-text.ts`). Warnings never reach the picture and never stop a delivery.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, Final

# Up to this many pixels, content only takes a part of the gap or padding beside it.
# Rounding to whole pixels alone can cost one of them.
TOLERANCE: Final = 3


class WarningCode(StrEnum):
    """What happened. The panel has a text and a type with the values of each one."""

    CONTENT_OVERFLOW = "content_overflow"
    BELOW_MINIMUM_SIZE = "below_minimum_size"
    TEXT_OVERFLOW = "text_overflow"
    ELEMENTS_DROPPED = "elements_dropped"
    FRAME_EMPTY = "frame_empty"
    WIDGET_NOT_INSTALLED = "widget_not_installed"
    WIDGET_SLOW = "widget_slow"
    WIDGET_FAILED = "widget_failed"
    ELEMENT_FAILED = "element_failed"
    FONT_NOT_INSTALLED = "font_not_installed"
    EXPRESSION_FAILED = "expression_failed"
    ENTITY_MISSING = "entity_missing"
    SOURCE_FAILED = "source_failed"
    IMAGE_FAILED = "image_failed"
    RECORDER_NOT_RUNNING = "recorder_not_running"
    HISTORY_EMPTY = "history_empty"
    HISTORY_FAILED = "history_failed"


@dataclass(frozen=True, slots=True)
class Shortage:
    """An axis on which something needs more pixels than it has."""

    axis: str
    available: int
    required: int

    @property
    def excess(self) -> int:
        """Return how many pixels are missing."""
        return self.required - self.available


@dataclass(frozen=True, slots=True)
class RenderWarning:
    """One warning; the item is unknown when several can cause it."""

    code: WarningCode
    item_id: str | None = None
    item_name: str | None = None
    shortage: Shortage | None = None
    # Values of the code, named as the panel reads them.
    details: Mapping[str, str | int] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        """Return the warning as the panel receives it, without what is unknown."""
        value: dict[str, Any] = {"code": self.code.value}
        if self.item_id is not None:
            value |= {"itemId": self.item_id, "itemName": self.item_name}
        if self.shortage is not None:
            value |= {
                "axis": self.shortage.axis,
                "available": self.shortage.available,
                "required": self.shortage.required,
                "excess": self.shortage.excess,
            }
        return value | dict(self.details)


def item_warning(
    item: dict[str, Any],
    code: WarningCode,
    shortage: Shortage | None = None,
    **details: str | int,
) -> RenderWarning:
    """Return a warning about one item of the dashboard."""
    return RenderWarning(code, item["id"], item["name"], shortage, details)


def shortages_by_item(
    overflows: Iterable[Any], item_of: Callable[[str | None], str | None]
) -> dict[str, list[Shortage]]:
    """
    Return the largest shortage on each axis for every item, the width first.

    `overflows` are the `frame_overflows` of `odl_layout.layout_report()`. `item_of`
    gives the item that a layout node belongs to from the node's `id`, or None for a
    node of no item. All nodes inside a widget belong to that widget.
    """
    largest: defaultdict[str, dict[str, Shortage]] = defaultdict(dict)
    for overflow in overflows:
        shortage = Shortage(overflow.axis, overflow.available, overflow.required)
        item_id = item_of(overflow.node_id)
        if item_id is None or shortage.excess <= TOLERANCE:
            continue
        known = largest[item_id].get(shortage.axis)
        if known is None or shortage.excess > known.excess:
            largest[item_id][shortage.axis] = shortage
    return {
        item_id: [axes[axis] for axis in ("width", "height") if axis in axes]
        for item_id, axes in largest.items()
    }
