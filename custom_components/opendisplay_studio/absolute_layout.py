"""
Take the elements out of an automatic layout, so that they stay where they are.

An automatic container decides where its elements are and stores nothing about it. When
it stops arranging them, each one must store its place itself.
"""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass
from typing import Any, Final

from .automatic_layout import Arrangement, arrange
from .flatten import flatten_items, translate_elements
from .item_fit import fit_items
from .items import every_item
from .measure import primitive_box
from .odl import Box, DisplayContext
from .prepared_primitives import PreparedPrimitive
from .primitives import DEFAULT_PRIMITIVES
from .stored_look import ANCHORED_TYPES, LookFinder
from .widgets import WidgetRegistry

type _Item = dict[str, Any]

# What the frame decides of the other types. It can also leave out an outline or labels
# that have no room in it, which stay stored as the user made them.
_PLACE_FIELDS: Final = frozenset(
    {
        *("x", "y", "x_start", "y_start", "x_end", "y_end", "points"),
        *("radius", "xsize", "ysize"),
    }
)
_CORNERS: Final = (("x_start", "x_end"), ("y_start", "y_end"))


@dataclass(frozen=True, slots=True)
class FreedContainer:
    """A container whose elements store their own place, still with its layout rules."""

    container: _Item
    # The elements that cannot be stored so that they look the same.
    changed: list[str]


def free_container(
    container: _Item,
    items: list[_Item],
    registry: WidgetRegistry,
    display: DisplayContext,
) -> FreedContainer:
    """
    Return `container` with its elements stored where its layout has put them.

    `container` is as the user stored it. `items` is the whole dashboard with its
    templates replaced by their values, as `arrange()` takes it. Hidden elements have no
    place in a layout and keep the one they have. Reads font files and draws: run it as
    a render job.
    """
    arrangement = arrange(items, registry, display)
    resolved = {item["id"]: item for item in every_item(items)}
    offsets = {
        placed.item["id"]: (placed.x, placed.y)
        for placed in flatten_items(arrangement.place(items))
    }
    finder = LookFinder((display.width, display.height), display.accent_color)
    freed = deepcopy(container)
    _take_frame(freed, arrangement)
    changed = []
    for child in freed["children"]:
        arranged = arrangement.primitives.get(child["id"])
        if arranged is None:
            _take_frame(child, arrangement)
            continue
        element = DEFAULT_PRIMITIVES.element(resolved[child["id"]]["primitive"])
        fields, is_same = _stored_fields(element, arranged, finder)
        _store(child["primitive"], fields, offsets[child["id"]])
        if not is_same:
            changed.append(child["id"])
    fitted = fit_items([freed], display.width, display.height, DEFAULT_PRIMITIVES)
    return FreedContainer(fitted[0], changed)


def _take_frame(item: _Item, arrangement: Arrangement) -> None:
    """Give a container or an Inklet the frame that it has."""
    frame = arrangement.frames.get(item["id"])
    if frame is None:
        return
    target = item if item["kind"] == "container" else item["frame"]
    target.update(frame.as_dict())


def _stored_fields(
    element: _Item, arranged: PreparedPrimitive, finder: LookFinder
) -> tuple[_Item, bool]:
    """Return what a primitive must store, on the display, and if it looks the same."""
    if arranged.element is None:
        return _moved_to(element, arranged.box), True
    if element["type"] in ANCHORED_TYPES:
        look = finder.find(element, arranged.element)
        return look.fields, look.is_same
    fields = {
        key: value for key, value in arranged.element.items() if key in _PLACE_FIELDS
    }
    for start, end in _CORNERS:
        # A stored shape needs two different corners, also in a frame of one pixel.
        if start in fields and element["type"] != "line":
            fields[end] = max(fields[end], fields[start] + 1)
    return fields, True


def _moved_to(element: _Item, frame: Box) -> _Item:
    """Return the place of an element that is not drawn, in the size it has stored."""
    box = primitive_box(element, (0, 0))
    [moved] = translate_elements([element], frame.x - box.x, frame.y - box.y)
    return {
        key: value
        for key, value in moved.items()
        if key in _PLACE_FIELDS and value != element[key]
    }


def _store(primitive: _Item, fields: _Item, offset: tuple[int, int]) -> None:
    """Write fields into a primitive, whose place is relative to its container."""
    [relative] = translate_elements([fields], -offset[0], -offset[1])
    for key, value in relative.items():
        if value is None:
            primitive.pop(key, None)
        else:
            primitive[key] = value
