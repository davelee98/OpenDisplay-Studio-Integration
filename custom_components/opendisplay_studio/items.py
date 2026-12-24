"""Validation of the item tree: widgets, primitives and containers."""

from __future__ import annotations

from collections.abc import Iterator
from copy import deepcopy
from dataclasses import dataclass, field
from typing import Any, Final

import voluptuous as vol

from .layout_rules import LAYOUT_RULES, layout_mode, validate_layout_rules
from .primitives import PrimitiveRegistry
from .validation import (
    DashboardValidationError,
    boolean,
    box,
    color,
    expression,
    fail,
    integer,
    reach,
    single_expression_body,
    size_limit,
    string,
)
from .widgets import WidgetPackage, WidgetRegistry
from .widgets.manifest import MAX_VERSION_LENGTH, SIZE_SCHEMA
from .widgets.migrations import (
    MigrationFailedError,
    is_newer,
    migrated,
    migrations_since,
)
from .widgets.options import normalize_options, normalize_sources

MAX_ITEMS: Final = 256
MAX_DEPTH: Final = 8
MAX_NAME_LENGTH: Final = 100
CONTAINER_KIND: Final = "container"
# The grid covers the whole display, so a second one would only draw over the first.
DEBUG_GRID: Final = "debug_grid"
# Every kind of item can be shown or hidden by a template.
ITEM_EXPRESSIONS: Final = frozenset({"visible"})


@dataclass
class _Walk:
    """What one pass over the tree needs to remember."""

    registry: WidgetRegistry
    primitives: PrimitiveRegistry
    width: int
    height: int
    ids: set[str] = field(default_factory=set)
    used_names: set[str] = field(default_factory=set)
    count: int = 0
    has_debug_grid: bool = False


def every_item(items: list[dict[str, Any]]) -> Iterator[dict[str, Any]]:
    """Yield validated elements at any depth, each before what is in it."""
    for item in items:
        yield item
        yield from every_item(item.get("children", []))


def _item_state(
    value: dict[str, Any], walk: _Walk, parent_mode: str | None
) -> dict[str, Any]:
    walk.count += 1
    if walk.count > MAX_ITEMS:
        fail(f"items must contain at most {MAX_ITEMS} items")
    item_id = string(value.get("id"), "item.id", 64)
    if item_id in walk.ids:
        fail("item ids must be unique")
    walk.ids.add(item_id)
    state: dict[str, Any] = {
        "id": item_id,
        "locked": boolean(value.get("locked", False), "item.locked"),
        "hidden": boolean(value.get("hidden", False), "item.hidden"),
    }
    name = value.get("name")
    if name is not None:
        state["name"] = string(name, "item.name", MAX_NAME_LENGTH)
        walk.used_names.add(state["name"])
    if LAYOUT_RULES in value:
        state[LAYOUT_RULES] = validate_layout_rules(
            value[LAYOUT_RULES],
            _label(state),
            is_container=value.get("kind") == CONTAINER_KIND,
            parent_mode=parent_mode,
        )
    return state


def _label(item: dict[str, Any]) -> str:
    """Return what an error calls an item, which may not have a name yet."""
    return str(item.get("name", item["id"]))


def _expressions(
    value: dict[str, Any],
    allowed: frozenset[str],
    label: str,
    *,
    single: frozenset[str] = frozenset(),
) -> dict[str, str]:
    """
    Validate the templates beside an item's literal fields.

    The fields in `single` must be one `{{ ... }}` expression, so the Code view can
    fold a container's offset or visibility into it.
    """
    name = f"{label}.expressions"
    raw = value.get("expressions", {})
    if not isinstance(raw, dict):
        fail(f"{name} must be an object")
    result: dict[str, str] = {}
    for key, template in raw.items():
        if key not in allowed:
            fail(f"{name}.{key} is not a field that can be an expression")
        result[key] = expression(template, f"{name}.{key}")
        if key in single and single_expression_body(result[key]) is None:
            fail(f"{name}.{key} must be a single {{{{ ... }}}} expression")
    return result


def _single(*, relative: bool) -> frozenset[str]:
    """Return the templates that must be a single expression inside a container."""
    return ITEM_EXPRESSIONS if relative else frozenset()


def _with_expressions(item: dict[str, Any], expressions: dict[str, str]) -> None:
    if expressions:
        item["expressions"] = expressions


def _installed_body(
    widget: dict[str, Any], package: WidgetPackage, walk: _Walk, label: str
) -> dict[str, Any]:
    """Return what an installed widget stores, in the form of its installed version."""
    definition = package.manifest
    widget_type = definition["id"]
    installed = definition["version"]
    stored = string(
        widget.get("version", installed), "widget.version", MAX_VERSION_LENGTH
    )
    config = {
        "sources": widget.get("sources", {}),
        "options": widget.get("options", {}),
    }
    migrations = migrations_since(package.migrations, stored)
    not_converted = (
        f"{label}: {widget_type} was not converted from {stored} to {installed}"
    )
    try:
        # A part of the wrong type is refused below, and no migration has to expect it.
        if migrations and all(isinstance(part, dict) for part in config.values()):
            config = migrated(migrations, config)
        return {
            "type": widget_type,
            "version": installed,
            "sources": normalize_sources(definition, config["sources"]),
            "options": normalize_options(definition, config["options"]),
        }
    except MigrationFailedError as err:
        walk.registry.failure_log.write_once(
            ("migration", widget_type),
            f"convert {widget_type} from {stored} to {installed}",
            str(err),
            # An error can count as false.
            err if err.__cause__ is None else err.__cause__,
        )
        message = f"{not_converted}: {err}"
        raise DashboardValidationError(message) from err
    except DashboardValidationError as err:
        if migrations:
            message = f"{not_converted}: {err}"
        elif is_newer(stored, installed):
            message = (
                f"{label}: made with {widget_type} {stored}, which is newer than the "
                f"installed {installed}: {err}"
            )
        else:
            raise
        raise DashboardValidationError(message) from err


def _widget_body(
    widget: dict[str, Any], walk: _Walk, label: str, *, automatic: bool
) -> dict[str, Any]:
    """Validate a widget's sources and options; keep those of an uninstalled widget."""
    widget_type = string(widget.get("type"), "widget.type", 64)
    if widget_type not in walk.registry.widget_types:
        # The package may return; until then the item keeps everything it had.
        version = string(
            widget.get("version", "0.0.0"), "widget.version", MAX_VERSION_LENGTH
        )
        sources = widget.get("sources", {})
        options = widget.get("options", {})
        if not isinstance(sources, dict):
            fail("widget.sources must be an object")
        if not isinstance(options, dict):
            fail("widget.options must be an object")
        return {
            "type": widget_type,
            "version": version,
            "sources": deepcopy(sources),
            "options": deepcopy(options),
        }
    package = walk.registry.package(widget_type)
    body = _installed_body(widget, package, walk, label)
    if automatic and "fallbackSize" not in widget:
        body["fallbackSize"] = dict(package.manifest["layout"]["defaultSize"])
    return body


def _fallback_size(value: object, label: str) -> dict[str, int]:
    """Check a saved size even when its package is no longer installed."""
    try:
        size: dict[str, int] = SIZE_SCHEMA(value)
    except vol.Invalid as error:
        message = f"{label}.widget.fallbackSize: {error}"
        raise DashboardValidationError(message) from error
    return size


def _validate_widget(
    value: dict[str, Any], walk: _Walk, *, relative: bool, parent_mode: str | None
) -> dict[str, Any]:
    state = _item_state(value, walk, parent_mode)
    widget = value.get("widget")
    if not isinstance(widget, dict):
        fail("widget item requires widget")
    layout = value.get("layout", {})
    if not isinstance(layout, dict):
        fail("widget layout must be an object")
    body = _widget_body(widget, walk, _label(state), automatic=parent_mode is not None)
    if "fallbackSize" in widget:
        body["fallbackSize"] = _fallback_size(widget["fallbackSize"], _label(state))
    item = {
        **state,
        "kind": "widget",
        "widget": body,
        "frame": box(value.get("frame"), walk.width, walk.height),
        "layout": {
            "padding": integer(layout.get("padding", 0), "layout.padding", 0, 128)
        },
    }
    if "region" in value:
        # The region of a basic dashboard the widget fills; its frame follows from it.
        item["region"] = string(value["region"], "item.region", 64)
    _with_expressions(
        item,
        _expressions(
            value, ITEM_EXPRESSIONS, _label(state), single=_single(relative=relative)
        ),
    )
    item["_type"] = body["type"]
    return item


def _validate_primitive(
    value: dict[str, Any], walk: _Walk, *, relative: bool, parent_mode: str | None
) -> dict[str, Any]:
    state = _item_state(value, walk, parent_mode)
    primitive = value.get("primitive")
    if not isinstance(primitive, dict):
        fail("primitive item requires primitive")
    primitive_type = primitive.get("type")
    if not isinstance(primitive_type, str):
        fail(f"Unsupported primitive type: {primitive_type}")
    # An unknown type has no fields; `normalize` reports it.
    if primitive_type == DEBUG_GRID:
        if walk.has_debug_grid:
            fail("a dashboard can have only one debug_grid")
        walk.has_debug_grid = True
    known = walk.primitives.field_keys(primitive_type)
    single = _single(relative=relative)
    if relative:
        single |= walk.primitives.coordinate_keys(primitive_type)
    label = _label(state)
    expressions = _expressions(value, known | ITEM_EXPRESSIONS, label, single=single)
    points = walk.primitives.keys_of_shape(primitive_type, "points")
    if relative:
        _reject_relative_points(points & expressions.keys(), label)
    item = {
        **state,
        "kind": "primitive",
        "primitive": walk.primitives.normalize(
            primitive,
            walk.width,
            walk.height,
            relative=relative,
            expressed=frozenset(expressions),
        ),
    }
    _with_expressions(item, expressions)
    if parent_mode is not None:
        _check_direct_placement(item, walk.primitives)
    item["_type"] = primitive_type
    return item


def _check_direct_placement(
    item: dict[str, Any], primitives: PrimitiveRegistry
) -> None:
    """
    Refuse a primitive that an automatic container cannot place itself.

    The panel applies the same rules in `automatic-placement.ts`. An absolute container
    around the primitive is placed in its stead, so all of these are allowed in there.
    """
    label = _label(item)
    primitive_type = item["primitive"]["type"]
    advice = "in an automatic container; put it in an absolute container there"
    if not primitives.allows_automatic_placement(primitive_type):
        fail(
            f"{label}.primitive.type {primitive_type} cannot be used directly {advice}"
        )
    if item["primitive"].get("rotation"):
        fail(f"{label}.primitive.rotation cannot be used directly {advice}")
    placed = primitives.coordinate_keys(primitive_type) | {"rotation"}
    for key in item.get("expressions", {}):
        if key in placed:
            fail(f"{label}.expressions.{key} cannot be used directly {advice}")


def _reject_relative_points(expressed: frozenset[str], label: str) -> None:
    """
    Refuse a template for the points of a shape inside a container.

    The container's offset has to be added to every point, which the Code view can do
    for a single coordinate but not for the points a template returns.
    """
    for key in expressed:
        fail(f"{label}.expressions.{key} cannot be an expression inside a container")


def _validate_background(value: object) -> dict[str, Any] | None:
    if value is None:
        return None
    if not isinstance(value, dict):
        fail("container.background must be an object")
    return {
        "fill": color(value.get("fill"), "background.fill", allow_none=True),
        "outline": color(value.get("outline", "black"), "background.outline"),
        "width": integer(value.get("width", 1), "background.width", 0, 32),
        "radius": integer(value.get("radius", 0), "background.radius", 0, 256),
    }


def _validate_container(
    value: dict[str, Any],
    walk: _Walk,
    *,
    relative: bool,
    parent_mode: str | None,
    depth: int,
) -> dict[str, Any]:
    if depth > MAX_DEPTH:
        fail(f"containers can be nested at most {MAX_DEPTH} levels")
    state = _item_state(value, walk, parent_mode)
    width, height = walk.width, walk.height
    x = integer(value.get("x"), "container.x", *reach(width))
    y = integer(value.get("y"), "container.y", *reach(height))
    grouped = boolean(value.get("grouped", False), "container.grouped")
    if grouped and layout_mode(state) is not None:
        # A group is as large as its members, so there is no space to arrange them in.
        fail(f"{_label(state)}.grouped cannot be used with {LAYOUT_RULES}.display")
    background = None if grouped else _validate_background(value.get("background"))
    raw_children = value.get("children", [])
    if not isinstance(raw_children, list):
        fail("container.children must be a list")
    item = {
        **state,
        "kind": CONTAINER_KIND,
        "x": x,
        "y": y,
        "width": integer(value.get("width"), "container.width", 1, size_limit(width)),
        "height": integer(
            value.get("height"), "container.height", 1, size_limit(height)
        ),
        "grouped": grouped,
        "background": background,
        "children": [
            _validate_item(
                child,
                walk,
                relative=True,
                parent_mode=layout_mode(state),
                depth=depth + 1,
            )
            for child in raw_children
        ],
    }
    if grouped and "savedBackground" in value:
        # What the container looked like before it became a group, kept so that
        # ungrouping can give it back instead of dissolving it.
        item["savedBackground"] = _validate_background(value["savedBackground"])
    _with_expressions(
        item,
        _expressions(
            value, ITEM_EXPRESSIONS, _label(state), single=_single(relative=True)
        ),
    )
    item["_type"] = CONTAINER_KIND
    return item


def _validate_item(
    value: object, walk: _Walk, *, relative: bool, parent_mode: str | None, depth: int
) -> dict[str, Any]:
    if not isinstance(value, dict):
        fail("every item must be an object")
    kind = value.get("kind")
    if kind != CONTAINER_KIND and "children" in value:
        fail("only a container can have children")
    if kind == "widget":
        return _validate_widget(value, walk, relative=relative, parent_mode=parent_mode)
    if kind == "primitive":
        return _validate_primitive(
            value, walk, relative=relative, parent_mode=parent_mode
        )
    if kind == CONTAINER_KIND:
        return _validate_container(
            value, walk, relative=relative, parent_mode=parent_mode, depth=depth
        )
    message = "item.kind must be widget, primitive or container"
    raise DashboardValidationError(message)


def _name_items(items: list[dict[str, Any]], walk: _Walk) -> None:
    """Give every unnamed item `<type>_<n>`, numbering per type in document order."""
    counters: dict[str, int] = {}
    stack = list(reversed(items))
    while stack:
        item = stack.pop()
        item_type = item.pop("_type")
        if "name" not in item:
            number = counters.get(item_type, 0) + 1
            while f"{item_type}_{number}" in walk.used_names:
                number += 1
            counters[item_type] = number
            item["name"] = f"{item_type}_{number}"
            walk.used_names.add(item["name"])
        stack.extend(reversed(item.get("children", [])))


def validate_items(
    raw_items: object,
    registry: WidgetRegistry,
    primitives: PrimitiveRegistry,
    width: int,
    height: int,
) -> list[dict[str, Any]]:
    """Validate and normalize the whole item tree of a dashboard."""
    if not isinstance(raw_items, list):
        fail("items must be a list")
    walk = _Walk(registry, primitives, width, height)
    items = [
        _validate_item(raw, walk, relative=False, parent_mode=None, depth=1)
        for raw in raw_items
    ]
    _name_items(items, walk)
    return items
