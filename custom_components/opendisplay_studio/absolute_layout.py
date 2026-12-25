"""
Take the elements out of an automatic layout, so that they stay where they are.

An automatic container decides where its elements are and stores nothing about it. When
it stops arranging them, each one must store its place itself.
"""

from __future__ import annotations

from collections.abc import Collection
from copy import deepcopy
from dataclasses import dataclass
from typing import Any, Final

from .automatic_layout import Arrangement, arrange
from .flatten import Placed, flatten_items, shift_primitive, translate_elements
from .item_fit import fit_items
from .items import every_item
from .layout_rules import LAYOUT_RULES, is_child_rule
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
    container = {**container, "children": container.get("children", [])}
    arrangement = arrange(items, registry, display)
    finder = LookFinder((display.width, display.height), display.accent_color)
    freed = _with_places(container, items, arrangement, finder)
    [freed] = fit_items([freed], display.width, display.height, DEFAULT_PRIMITIVES)

    def picture_after() -> _Picture:
        absolute = _with_absolute(items, container, freed)
        return _Picture(absolute, arrange(absolute, registry, display), finder)

    after = picture_after()
    if _leave_out_percentages(freed, after, finder):
        after = picture_after()
    before = _Picture(items, arrangement, finder)
    changed = _changed_items(before, after, finder)
    return FreedContainer(freed, _without_nested(changed, freed))


# -- the places -------------------------------------------------------------


def _with_places(
    container: _Item, items: list[_Item], arrangement: Arrangement, finder: LookFinder
) -> _Item:
    """Return a container with the place of each element in it."""
    resolved = {item["id"]: item for item in every_item(items)}
    offsets = {
        placed.item["id"]: (placed.x, placed.y)
        for placed in flatten_items(arrangement.place(items))
    }
    freed = deepcopy(container)
    _take_frame(freed, arrangement)
    for child in freed["children"]:
        arranged = arrangement.primitives.get(child["id"])
        if arranged is None:
            _take_frame(child, arrangement)
            continue
        element = DEFAULT_PRIMITIVES.element(resolved[child["id"]]["primitive"])
        # An expression decides these also from now on, so the value beside it stays.
        driven = child.get("expressions", {}).keys()
        fields = _stored_fields(element, arranged, driven, finder)
        kept = {key: value for key, value in fields.items() if key not in driven}
        _store(child["primitive"], kept, offsets[child["id"]])
    return freed


def _take_frame(item: _Item, arrangement: Arrangement) -> None:
    """Give a container or an Inklet the frame that it has."""
    frame = arrangement.frames.get(item["id"])
    if frame is None:
        return
    target = item if item["kind"] == "container" else item["frame"]
    target.update(frame.as_dict())


def _stored_fields(
    element: _Item,
    arranged: PreparedPrimitive,
    driven: Collection[str],
    finder: LookFinder,
) -> _Item:
    """Return what a primitive must store, on the display."""
    if arranged.element is None:
        return _moved_to(element, arranged.box)
    if element["type"] in ANCHORED_TYPES:
        return finder.find(element, arranged.element, driven)
    fields = {
        key: value for key, value in arranged.element.items() if key in _PLACE_FIELDS
    }
    for start, end in _CORNERS:
        # A stored shape needs two different corners, also in a frame of one pixel.
        if start in fields and element["type"] != "line":
            fields[end] = max(fields[end], fields[start] + 1)
    return fields


def _moved_to(element: _Item, frame: Box) -> _Item:
    """Return the place of an element that is not drawn, in the size it has stored."""
    box = primitive_box(element, (0, 0))
    [moved] = translate_elements([element], frame.x - box.x, frame.y - box.y)
    return {key: value for key, value in moved.items() if key in _PLACE_FIELDS}


def _store(primitive: _Item, fields: _Item, offset: tuple[int, int]) -> None:
    """Write fields into a primitive, whose place is relative to its container."""
    [relative] = translate_elements([fields], -offset[0], -offset[1])
    for key, value in relative.items():
        if value is None:
            primitive.pop(key, None)
        else:
            primitive[key] = value


def _leave_out_percentages(freed: _Item, after: _Picture, finder: LookFinder) -> bool:
    """
    Turn off each percentage without room for it, and return whether there was one.

    The renderer fails on it, and then nothing of the bar is drawn. Only what is stored
    in the end says how much room there is.
    """
    failing = []
    for child in freed["children"]:
        # A template can hide it too, and a hidden container may have nothing placed.
        placed = after.placed.get(child["id"])
        if child["kind"] != "primitive" or placed is None or placed.hidden:
            continue
        element = after.element(child["id"])
        if (
            element is not None
            and element.get("show_percentage")
            and "show_percentage" not in child.get("expressions", {})
            and not finder.is_drawable(element)
        ):
            failing.append(child)
    for child in failing:
        child["primitive"]["show_percentage"] = False
    return bool(failing)


# -- what looks different ---------------------------------------------------


def _with_absolute(items: list[_Item], container: _Item, freed: _Item) -> list[_Item]:
    """Return the dashboard as it is drawn once `freed` has replaced `container`."""
    replaced = []
    for item in items:
        if item["kind"] != "container":
            replaced.append(item)
        elif item["id"] != freed["id"]:
            children = _with_absolute(item["children"], container, freed)
            replaced.append({**item, "children": children})
        else:
            pairs = zip(container["children"], freed["children"], strict=True)
            stored = {before["id"]: (before, after) for before, after in pairs}
            children = [
                _with_rules(_as_stored(child, *stored[child["id"]]), of_child=False)
                for child in item["children"]
            ]
            absolute = {**_as_stored(item, container, freed), "children": children}
            replaced.append(_with_rules(absolute, of_child=True))
    return replaced


def _as_stored(item: _Item, before: _Item, after: _Item) -> _Item:
    """Return `item`, whose templates are replaced, with its new place."""
    if item["kind"] == "container":
        frame = {key: after[key] for key in ("x", "y", "width", "height")}
        return {**item, **frame}
    if item["kind"] == "widget":
        return {**item, "frame": after["frame"]}
    old, new = before["primitive"], after["primitive"]
    primitive = {
        key: value
        for key, value in item["primitive"].items()
        if key in new or key not in old
    }
    primitive |= {key: value for key, value in new.items() if old.get(key) != value}
    return {**item, "primitive": primitive}


def _with_rules(item: _Item, *, of_child: bool) -> _Item:
    """Keep only the rules for the container around an item, or only its own layout."""
    rules = {
        key: value
        for key, value in item.get(LAYOUT_RULES, {}).items()
        if is_child_rule(key) == of_child
    }
    return {**item, LAYOUT_RULES: rules}


class _Picture:
    """Where everything in a dashboard is, each element relative to its container."""

    def __init__(
        self, items: list[_Item], arrangement: Arrangement, finder: LookFinder
    ) -> None:
        placed_items = flatten_items(arrangement.place(items))
        self.placed = {placed.item["id"]: placed for placed in placed_items}
        self._arranged = arrangement.primitives
        self._finder = finder

    def element(self, item_id: str) -> _Item | None:
        """Return what a primitive is drawn as; None when it cannot be drawn."""
        placed = self.placed[item_id]
        arranged = self._arranged.get(item_id)
        if arranged is None:
            return self._finder.prepared(
                shift_primitive(placed.item["primitive"], 0, 0)
            )
        if arranged.element is None:
            return None
        return translate_elements([arranged.element], -placed.x, -placed.y)[0]


def _changed_items(before: _Picture, after: _Picture, finder: LookFinder) -> list[str]:
    """Return the ids of the items that are not where they were, or look different."""
    return [
        item_id
        for item_id, placed in before.placed.items()
        if not placed.hidden and not _is_same(placed, before, after, finder)
    ]


def _is_same(
    placed: Placed, before: _Picture, after: _Picture, finder: LookFinder
) -> bool:
    item, item_id = placed.item, placed.item["id"]
    now = after.placed[item_id].item
    if item["kind"] == "widget":
        return bool(item["frame"] == now["frame"])
    if item["kind"] == "container":
        keys = ("x", "y", "width", "height", "background")
        return all(item[key] == now[key] for key in keys)
    return finder.looks_same(before.element(item_id), after.element(item_id))


def _without_nested(changed: list[str], container: _Item) -> list[str]:
    """Name an element of `container` in place of what is in it, each one once."""
    owners = {
        item["id"]: child["id"]
        for child in container["children"]
        for item in every_item([child])
    }
    return list(dict.fromkeys(owners.get(item_id, item_id) for item_id in changed))
