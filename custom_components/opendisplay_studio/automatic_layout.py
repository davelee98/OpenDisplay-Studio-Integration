"""
Give the items of automatic containers their place, so that the rest can be compiled.

A container with a `display` in its layout rules decides itself where its children are.
The layout engine calculates that here, before anything is drawn. After that every item
has a position and a size, and is compiled like any item of an absolute layout.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from typing import Any, Final

from odl_layout import (  # type: ignore[import-untyped]
    Constraints,
    ContentSize,
    LayoutError,
    LayoutGeometry,
    MeasuredSize,
    TextMeasurer,
    resolve_layout,
)

from .frame_primitives import (
    TEXT_TYPES,
    empty_frame_warnings,
    fit_outline,
    fit_primitive,
    measure_primitive,
)
from .items import every_item
from .layout_rules import LAYOUT_RULES, layout_mode
from .measure import font_directories_in_use, refresh_fonts
from .odl import Box, DisplayContext
from .prepared_primitives import PreparedPrimitive
from .primitives import DEFAULT_PRIMITIVES
from .render_warnings import (
    RenderWarning,
    Shortage,
    WarningCode,
    item_warning,
    shortages_by_item,
)
from .validation import size_limit
from .widgets import WidgetPackageError, WidgetRegistry

type _Item = dict[str, Any]

# How the layout engine names a container that arranges, and anything placed by one.
_BOX: Final = "box"
_LEAF: Final = "item"
# The size of an Inklet that is not installed, so nobody knows the size it would have.
_UNKNOWN_SIZE: Final = {"width": 100, "height": 100}


@dataclass(frozen=True, slots=True)
class Arrangement:
    """What the automatic containers of a dashboard do with the items in them."""

    # The frame of each item that a container arranged, relative to that container.
    frames: dict[str, Box] = field(default_factory=dict)
    # The items below an automatic container that are hidden and so take no space.
    left_out: set[str] = field(default_factory=set)
    # Hidden automatic containers. Nobody knows where their children would be.
    hidden_containers: set[str] = field(default_factory=set)
    # How the primitives directly in an automatic container are drawn.
    primitives: dict[str, PreparedPrimitive] = field(default_factory=dict)
    failures: dict[str, Exception] = field(default_factory=dict)
    warnings: list[RenderWarning] = field(default_factory=list)

    def place(self, items: list[_Item]) -> list[_Item]:
        """
        Return the tree with the calculated frames in it, or `items` if there are none.

        `items` is never changed. It can be the stored tree, or the same tree with its
        templates replaced by their values.
        """
        if not (self.frames or self.left_out or self.hidden_containers):
            return items
        return [self._placed(item) for item in items if item["id"] not in self.left_out]

    def _placed(self, item: _Item) -> _Item:
        frame = self.frames.get(item["id"])
        if item["kind"] == "container":
            placed = {**item, "children": self.place(item["children"])}
            if item["id"] in self.hidden_containers:
                placed["hidden"] = True
            if frame is not None:
                placed |= frame.as_dict()
                placed["background"] = _fitted_background(item["background"], frame)
            return placed
        if item["kind"] == "widget" and frame is not None:
            return {**item, "frame": frame.as_dict()}
        return item


def _fitted_background(
    background: dict[str, Any] | None, frame: Box
) -> dict[str, Any] | None:
    if background is None or frame.is_empty:
        return None
    return fit_outline(background, frame)


def has_automatic_containers(items: list[_Item]) -> bool:
    """Return whether a container at any depth arranges its children."""
    return any(layout_mode(item) is not None for item in every_item(items))


def arrange(
    items: list[_Item], registry: WidgetRegistry, display: DisplayContext
) -> Arrangement:
    """
    Calculate where the automatic containers in `items` put what is in them.

    The templates in `items` must be replaced by their values, and missing fonts by
    installed ones. Reads font files: call it from an executor job. Raises a
    `LayoutError` that names the item when something cannot be calculated.
    """
    refresh_fonts()
    arranger = _Arranger(registry, TextMeasurer(font_directories_in_use()), display)
    arranger.visit(items, Box(0, 0, 0, 0), is_hidden=False, is_arranged=False)
    return arranger.result


class _Arranger:
    """One pass over a dashboard."""

    def __init__(
        self, registry: WidgetRegistry, texts: TextMeasurer, display: DisplayContext
    ) -> None:
        self.result = Arrangement()
        self._registry = registry
        self._texts = texts
        self._max_width = size_limit(display.width)
        self._max_height = size_limit(display.height)

    def visit(
        self, items: list[_Item], parent: Box, *, is_hidden: bool, is_arranged: bool
    ) -> None:
        """
        Find the automatic containers among `items`, which are placed absolutely.

        `parent` is the frame on the display of what they are in. `is_arranged` says
        that an automatic container is somewhere above them.
        """
        for item in items:
            hidden = is_hidden or item.get("hidden", False)
            if hidden and is_arranged:
                self.result.left_out.add(item["id"])
                continue
            if item["kind"] != "container":
                continue
            frame = Box(item["x"], item["y"], item["width"], item["height"])
            on_display = frame.moved(parent.x, parent.y)
            children = item["children"]
            if layout_mode(item) is None:
                self.visit(
                    children, on_display, is_hidden=hidden, is_arranged=is_arranged
                )
            elif hidden:
                self.result.hidden_containers.add(item["id"])
                self.result.left_out.update(child["id"] for child in children)
            else:
                self._arrange(item, on_display)

    def _arrange(self, container: _Item, frame: Box) -> None:
        """Let the engine place everything in an outermost automatic container."""
        leaves: dict[str, _Item] = {}
        tree = self._node(container, leaves)

        def measure(leaf: _Item, constraints: Constraints) -> MeasuredSize:
            try:
                return self._measured(leaves[leaf["id"]], constraints)
            except (KeyError, TypeError, ValueError) as err:
                message = f"{leaf['id']}: {err}"
                raise LayoutError(message) from err

        try:
            geometry = resolve_layout(tree, frame.width, frame.height, measure=measure)
        except LayoutError as err:
            raise LayoutError(_with_item_name(str(err), container)) from err
        shortages = shortages_by_item(geometry.overflows, lambda node_id: node_id)
        self._report(container, frame, shortages)
        self._settle(container, geometry, frame, shortages)

    def _node(self, item: _Item, leaves: dict[str, _Item]) -> _Item:
        """Return an item as the engine gets it, and remember what it has to measure."""
        node = {"id": item["id"], **item.get(LAYOUT_RULES, {})}
        if layout_mode(item) is None:
            leaves[item["id"]] = item
            return {**node, "type": _LEAF}
        shown = [child for child in item["children"] if not child.get("hidden", False)]
        self.result.left_out.update(
            child["id"] for child in item["children"] if child.get("hidden", False)
        )
        children = [self._node(child, leaves) for child in shown]
        return {**node, "type": _BOX, "children": children}

    def _measured(self, item: _Item, constraints: Constraints) -> MeasuredSize:
        """Return the size an item wants when no layout rule sets it."""
        if item["kind"] == "primitive":
            element = DEFAULT_PRIMITIVES.element(item["primitive"])
            return measure_primitive(element, constraints, self._texts)
        size = item if item["kind"] == "container" else self._default_size(item)
        width, height = size["width"], size["height"]
        if item["kind"] == "widget":
            # Inklets adapt to their frame. A package minimum only triggers a warning.
            if constraints.available_width is ContentSize.MIN_CONTENT:
                width = 0
            if constraints.available_height is ContentSize.MIN_CONTENT:
                height = 0
        return MeasuredSize(
            width if constraints.width is None else constraints.width,
            height if constraints.height is None else constraints.height,
            # What is in it is drawn where it is, or fitted to the frame later.
            drawn=(0, 0),
        )

    def _default_size(self, item: _Item) -> dict[str, int]:
        widget = item["widget"]
        try:
            definition = self._registry.definition(widget["type"])
        except WidgetPackageError:
            size: dict[str, int] = widget.get("fallbackSize", _UNKNOWN_SIZE)
        else:
            size = definition["layout"]["defaultSize"]
        return size

    def _settle(
        self,
        container: _Item,
        geometry: LayoutGeometry,
        origin: Box,
        shortages: dict[str, list[Shortage]],
    ) -> None:
        """Keep the frame of everything the engine placed in `container`."""
        around = geometry.boxes[container["id"]]
        for item in container["children"]:
            box = geometry.boxes.get(item["id"])
            if box is None:
                continue
            on_display = Box(origin.x + box.x, origin.y + box.y, box.w, box.h)
            frame = replace(on_display, x=box.x - around.x, y=box.y - around.y)
            self.result.frames[item["id"]] = frame
            self._report(item, frame, shortages)
            if item["kind"] != "container":
                self._fit_leaf(item, on_display)
            elif layout_mode(item) is not None:
                self._settle(item, geometry, origin, shortages)
            else:
                self.visit(
                    item["children"], on_display, is_hidden=False, is_arranged=True
                )

    def _check_size(self, item: _Item, frame: Box) -> None:
        # Pictures and Inklets can allocate a bitmap as large as the entire
        # frame, even when most of it lies outside the display.
        if (
            not frame.is_empty
            and (item["kind"] == "widget" or item["primitive"]["type"] == "dlimg")
            and (frame.width > self._max_width or frame.height > self._max_height)
        ):
            message = (
                f"Frame {frame.width} x {frame.height} exceeds the maximum "
                f"of {self._max_width} x {self._max_height} pixels"
            )
            raise ValueError(message)

    def _fit_leaf(self, item: _Item, frame: Box) -> None:
        """Keep the frame but skip drawing when the item cannot safely fill it."""
        is_primitive = item["kind"] == "primitive"
        try:
            self._check_size(item, frame)
            if is_primitive:
                element = DEFAULT_PRIMITIVES.element(item["primitive"])
                self.result.primitives[item["id"]] = fit_primitive(
                    item, element, frame, self._texts
                )
        except (KeyError, TypeError, ValueError, OSError) as error:
            self.result.failures[item["id"]] = error
            if is_primitive:
                self.result.primitives[item["id"]] = PreparedPrimitive(None, frame, [])

    def _report(
        self, item: _Item, frame: Box, shortages: dict[str, list[Shortage]]
    ) -> None:
        """Warn about a frame that is too small for what is in it, or that is empty."""
        is_container = item["kind"] == "container"
        if frame.is_empty and item["kind"] != "primitive":
            # A primitive gets this warning when it is fitted into its frame.
            self.result.warnings.extend(empty_frame_warnings(item, frame))
        if frame.is_empty and not is_container:
            return  # Nothing of it is drawn, so nothing hangs out.
        is_text = (
            item["kind"] == "primitive" and item["primitive"]["type"] in TEXT_TYPES
        )
        code = WarningCode.TEXT_OVERFLOW if is_text else WarningCode.CONTENT_OVERFLOW
        self.result.warnings.extend(
            item_warning(item, code, shortage)
            for shortage in shortages.get(item["id"], [])
        )


def _with_item_name(message: str, container: _Item) -> str:
    """
    Return an error of the engine with the name of an item in place of its id.

    An error about the whole layout has no id, and gets the name of the container.
    """
    for item in every_item([container]):
        prefix = f"{item['id']}: "
        if message.startswith(prefix):
            return f"{item['name']}: {message.removeprefix(prefix)}"
    return f"{container['name']}: {message}"
