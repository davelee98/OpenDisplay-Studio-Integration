"""Say what of a widget does not fit: its frame, its content or single elements."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from .odl import Box
from .render_warnings import (
    RenderWarning,
    Shortage,
    WarningCode,
    item_warning,
    shortages_by_item,
)


def _axes_outside(box: Box, element: dict[str, Any]) -> set[str]:
    """Return the axes on which an element's anchor is not in the frame."""
    x = element.get("x", element.get("x_start"))
    y = element.get("y", element.get("y_start"))
    if not isinstance(x, int) or not isinstance(y, int):
        return set()
    axes = set()
    if not box.x <= x <= box.right:
        axes.add("width")
    if not box.y <= y <= box.bottom:
        axes.add("height")
    return axes


def inside(box: Box, element: dict[str, Any]) -> bool:
    """Return whether an element's anchor is in the frame, its edges included."""
    return not _axes_outside(box, element)


def _size_warnings(
    item: dict[str, Any], minimum: dict[str, int], overflows: Iterable[Any]
) -> list[RenderWarning]:
    """Return one warning per axis: the frame or the content, whichever lacks more."""
    content = shortages_by_item(overflows, lambda _node: item["id"])
    largest = {
        shortage.axis: item_warning(item, WarningCode.CONTENT_OVERFLOW, shortage)
        for shortage in content.get(item["id"], [])
    }
    for axis in ("width", "height"):
        frame = Shortage(axis, item["frame"][axis], minimum[axis])
        known = largest.get(axis)
        content_excess = known.shortage.excess if known and known.shortage else 0
        if frame.excess > content_excess:
            largest[axis] = item_warning(item, WarningCode.BELOW_MINIMUM_SIZE, frame)
    return [largest[axis] for axis in ("width", "height") if axis in largest]


def fit_warnings(
    item: dict[str, Any],
    minimum: dict[str, int],
    box: Box,
    elements: Iterable[dict[str, Any]],
    overflows: Iterable[Any],
) -> list[RenderWarning]:
    """
    Return the warnings about the size of a widget and what it draws.

    Elements outside the frame are not drawn. That is said only when no warning about
    the content already explains it.
    """
    warnings = _size_warnings(item, minimum, overflows)
    explained = {
        warning.shortage.axis
        for warning in warnings
        if warning.code is WarningCode.CONTENT_OVERFLOW and warning.shortage
    }
    if any(_axes_outside(box, element) - explained for element in elements):
        warnings.append(item_warning(item, WarningCode.ELEMENTS_DROPPED))
    return warnings
