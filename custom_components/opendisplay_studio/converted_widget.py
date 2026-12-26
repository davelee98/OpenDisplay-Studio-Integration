"""
Turn an Inklet into a group of the elements that it draws now.

The group takes the place of the Inklet, and its elements are primitives like those a
user adds, with fixed values. The picture stays the same to the pixel. When it cannot,
the Inklet stays and the reason is told.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping
from copy import deepcopy
from dataclasses import dataclass
from time import monotonic
from typing import Any, Final
from uuid import uuid4

from odl_renderer.measure import (  # type: ignore[import-untyped]
    parse_colored_text,
)

from .automatic_layout import Arrangement, arrange
from .flatten import translate_elements
from .items import MAX_DEPTH, MAX_ITEMS, MAX_NAME_LENGTH, every_item
from .layout_rules import LAYOUT_RULES, layout_mode
from .odl import Box, DisplayContext
from .primitives import DEFAULT_PRIMITIVES
from .stored_element import NotStorableError, StoredElements
from .stored_look import LookFinder
from .validation import single_expression_body
from .widgets import WidgetRegistry

type _Item = dict[str, Any]
type _Element = dict[str, Any]

TOO_MANY: Final = "too_many_elements"
NOT_STORABLE: Final = "cannot_be_stored"
NOTHING: Final = "nothing_to_convert"
NO_SOURCES: Final = "sources_missing"
TOO_SLOW: Final = "too_slow"
# A conversion holds one of the few places for pictures, so it may not take for ever.
MOST_SECONDS = 20


class ConversionError(Exception):
    """An Inklet cannot become elements that look the same."""

    def __init__(
        self, code: str, message: str, item: _Item, **details: str | float
    ) -> None:
        """Keep the code and the values with which the panel says it."""
        super().__init__(f"{item['name']}: {message}")
        self.code = code
        self.details = {"name": item["name"], **details}


class UndrawableElementsError(Exception):
    """The renderer cannot draw what the Inklet returned."""


@dataclass(frozen=True, slots=True)
class DrawnWidget:
    """An Inklet of a valid dashboard, and what it draws now."""

    item: _Item
    # Where it is on the display, and in its container.
    on_display: Box
    frame: Box
    elements: list[_Element]
    # The whole dashboard with its templates replaced by their values.
    items: list[_Item]
    arrangement: Arrangement


def converted_widget(
    widget: DrawnWidget,
    registry: WidgetRegistry,
    display: DisplayContext,
    type_names: Mapping[str, str],
) -> _Item:
    """
    Return the group that takes the place of an Inklet.

    `type_names` are the names of the types of elements in the language of the user.
    Raises `ConversionError` with the reason when it cannot look the same. Reads font
    files and draws: run it as a render job.
    """
    item = widget.item
    path = _path_to(widget.items, item["id"])
    if len(path) > MAX_DEPTH:
        message = f"containers can be nested at most {MAX_DEPTH} levels"
        raise ConversionError(
            NOT_STORABLE, message, item, reason="too_deep", maximum=MAX_DEPTH
        )
    # The group takes the place of the Inklet, so only its elements are new.
    room = MAX_ITEMS - sum(1 for _ in every_item(widget.items))
    try:
        children = _children(widget, display, room, type_names)
    except NotStorableError as err:
        raise ConversionError(NOT_STORABLE, str(err), item, **err.details) from err
    group: _Item = {
        "id": item["id"],
        "name": item["name"],
        "locked": item["locked"],
        "hidden": item["hidden"],
        "kind": "container",
        **widget.frame.as_dict(),
        "grouped": True,
        "background": None,
        "children": children,
    }
    for key in ("expressions", LAYOUT_RULES):
        if key in item:
            group[key] = deepcopy(item[key])
    parent = path[-2] if len(path) > 1 else None
    if parent is not None and layout_mode(parent) is not None:
        return _in_layout(parent, group, widget, registry, display)
    return group


def _path_to(items: list[_Item], item_id: str) -> list[_Item]:
    """Return the containers around an item, the outermost first, and the item."""
    for item in items:
        if item["id"] == item_id:
            return [item]
        if path := _path_to(item.get("children", []), item_id):
            return [item, *path]
    return []


def check_template(item: _Item) -> None:
    """Refuse an Inklet with a template that only something outside a group can have."""
    template = item.get("expressions", {}).get("visible")
    if template is not None and single_expression_body(template) is None:
        message = "its `visible` must be a single {{ ... }} expression"
        raise ConversionError(
            NOT_STORABLE, message, item, reason="template", field="visible"
        )


# -- the elements -----------------------------------------------------------


def _children(
    widget: DrawnWidget,
    display: DisplayContext,
    room: int,
    type_names: Mapping[str, str],
) -> list[_Item]:
    """Return the primitives that look like the Inklet, or refuse it."""
    end = monotonic() + MOST_SECONDS
    size = (display.width, display.height)
    finder = LookFinder(size, display.accent_color)
    storing = StoredElements(finder, size, display.accent_color)
    try:
        before = finder.pictures(widget.elements)
    except (TypeError, ValueError, OSError) as err:
        raise UndrawableElementsError(str(err)) from err
    elements = storing.written_out(widget.elements)
    if len(elements) > room:
        message = f"it has {len(elements)} elements, but there is room for {room}"
        raise ConversionError(
            TOO_MANY, message, widget.item, count=len(elements), room=room
        )
    x, y = widget.on_display.x, widget.on_display.y
    primitives = []
    for element in translate_elements(elements, -x, -y):
        if monotonic() >= end:
            message = f"it takes more than {MOST_SECONDS} seconds"
            raise ConversionError(TOO_SLOW, message, widget.item, seconds=MOST_SECONDS)
        if (primitive := storing.primitive(element)) is not None:
            primitives.append(primitive)
    if not primitives:
        raise ConversionError(NOTHING, "it draws nothing now", widget.item)
    drawn = translate_elements(
        [DEFAULT_PRIMITIVES.element(primitive) for primitive in primitives], x, y
    )
    if finder.pictures([finder.prepared(element) for element in drawn]) != before:
        # Each element looks the same alone, but not all of them together.
        message = "it would look different"
        raise NotStorableError(message, reason="looks_different")
    return _named(primitives, type_names)


def _named(primitives: list[_Element], type_names: Mapping[str, str]) -> list[_Item]:
    """Return the items of the primitives, each with a name that tells them apart."""
    numbers: Counter[str] = Counter()
    items = []
    for primitive in primitives:
        kind = primitive["type"]
        name = _shown_text(primitive)[:MAX_NAME_LENGTH].strip()
        if not name:
            numbers[kind] += 1
            name = f"{type_names[kind]} {numbers[kind]}"
        items.append(
            {
                "id": str(uuid4()),
                "name": name,
                "locked": False,
                "hidden": False,
                "kind": "primitive",
                "primitive": primitive,
            }
        )
    return items


def _shown_text(primitive: _Element) -> str:
    """Return what a text says on one line, without its color markup."""
    if primitive["type"] == "text":
        value = primitive["value"]
    elif primitive["type"] == "multiline":
        value = primitive["value"].replace(primitive["delimiter"], " ")
    else:
        return ""
    if primitive["parse_colors"]:
        value = "".join(part.text for part in parse_colored_text(value, "black"))
    return " ".join(value.split())


# -- the place --------------------------------------------------------------


def _in_layout(
    parent: _Item,
    group: _Item,
    widget: DrawnWidget,
    registry: WidgetRegistry,
    display: DisplayContext,
) -> _Item:
    """
    Return a group for which its container keeps everything where it is.

    A container asks an Inklet for the default size of its package, and a group for the
    size that is stored. Only an Inklet lets itself be made smaller without a rule. So
    the group stores the size it has, or asks for the same as the Inklet, or gets a
    fixed size, whatever comes first that changes no place.
    """
    rules: _Item = group.get(LAYOUT_RULES, {})
    package = registry.definition(widget.item["widget"]["type"])
    asked: _Item = package["layout"]["defaultSize"]
    fixed = {**rules, "w": group["width"], "h": group["height"]}
    if layout_mode(parent) == "flex":
        fixed |= {"grow": 0, "shrink": 0}
    for changes in (
        {LAYOUT_RULES: rules},
        {**asked, LAYOUT_RULES: rules},
        {**asked, LAYOUT_RULES: {"min_w": 0, "min_h": 0, **rules}},
        {LAYOUT_RULES: fixed},
    ):
        candidate = {**group, **changes}
        arranged = arrange(_with_group(widget.items, candidate), registry, display)
        if arranged.frames == widget.arrangement.frames:
            return candidate
    message = f"{parent['name']} would arrange its elements in another way"
    raise ConversionError(NOT_STORABLE, message, widget.item, reason="other_layout")


def _with_group(items: list[_Item], group: _Item) -> list[_Item]:
    """Return the items with the group in the place of the Inklet with its id."""
    replaced = []
    for item in items:
        if item["id"] == group["id"]:
            replaced.append(group)
        elif item["kind"] == "container":
            children = _with_group(item["children"], group)
            replaced.append({**item, "children": children})
        else:
            replaced.append(item)
    return replaced


def with_group(dashboard: dict[str, Any], group: _Item) -> dict[str, Any]:
    """Return a dashboard with the group in the place of the Inklet with its id."""
    return {**dashboard, "items": _with_group(dashboard["items"], group)}
