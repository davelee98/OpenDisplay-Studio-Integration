"""The Code view: the flat ODL a dashboard compiles to, with templates left in."""

from __future__ import annotations

from collections.abc import Collection, Mapping
from types import MappingProxyType
from typing import Any, Final

from .flatten import Placed, background_element, shift_primitive
from .prepared_primitives import PreparedPrimitive
from .primitives import DEFAULT_PRIMITIVES, PrimitiveRegistry
from .validation import single_expression_body

NOTHING_ARRANGED: Final[Mapping[str, PreparedPrimitive]] = MappingProxyType({})


def _shifted_template(template: str, offset: int) -> str:
    """Add a container's offset to a position template so it stays absolute."""
    body = single_expression_body(template)
    if body is None or offset == 0:
        return template
    sign = "+" if offset > 0 else "-"
    return f"{{{{ ({body}) | float(0) {sign} {abs(offset)} }}}}"


def _visible(placed: Placed, template: str | None) -> str | None:
    """Combine the item's own `visible` template with those of its containers."""
    if not placed.conditions:
        return template
    own = single_expression_body(template) if template else None
    bodies = (*placed.conditions, *((own,) if own else ()))
    return "{{ " + " and ".join(f"({body})" for body in bodies) + " }}"


def _primitive_element(
    placed: Placed, primitives: PrimitiveRegistry, *, exact: bool
) -> dict[str, Any]:
    item = placed.item
    element = shift_primitive(item["primitive"], placed.x, placed.y, primitives)
    axes = {
        field["key"]: field["axis"]
        for field in primitives.definition(element["type"])["fields"]
        if field["shape"] == "coordinate"
    }
    for key, template in item.get("expressions", {}).items():
        if key in axes:
            offset = placed.x if axes[key] == "x" else placed.y
            element[key] = _shifted_template(template, offset)
        elif key != "visible":
            element[key] = template
    if exact:
        element["exact_layout"] = True
    return element


def _arranged_element(
    item: dict[str, Any], arranged: PreparedPrimitive
) -> list[dict[str, Any]]:
    """
    Return the element of a primitive that an automatic container placed.

    It keeps its templates, except for what its frame decided. There is no element when
    the frame has no pixels.
    """
    if arranged.element is None:
        return []
    templates = {
        key: template
        for key, template in item.get("expressions", {}).items()
        if key != "visible" and key not in arranged.frame_fields
    }
    return [{**arranged.element, **templates}]


def raw_elements(
    placed_items: list[Placed],
    widget_elements: dict[str, list[dict[str, Any]]],
    exact_items: Collection[str] = (),
    arranged: Mapping[str, PreparedPrimitive] = NOTHING_ARRANGED,
    primitives: PrimitiveRegistry = DEFAULT_PRIMITIVES,
) -> list[dict[str, Any]]:
    """
    Return the elements of every visible item, expressions kept as written.

    `exact_items` holds the ids of the texts that the renderer only draws with its
    exact text layout. `arranged` holds the primitives that automatic containers placed.
    """
    elements: list[dict[str, Any]] = []
    for placed in placed_items:
        item = placed.item
        if placed.hidden:
            continue
        if item["kind"] == "container":
            drawn = (
                [background_element(item, placed.x, placed.y)]
                if item["background"] is not None
                else []
            )
        elif item["id"] in arranged:
            drawn = _arranged_element(item, arranged[item["id"]])
        elif item["kind"] == "primitive":
            drawn = [
                _primitive_element(placed, primitives, exact=item["id"] in exact_items)
            ]
        else:
            drawn = [dict(element) for element in widget_elements.get(item["id"], [])]
        visible = _visible(placed, item.get("expressions", {}).get("visible"))
        elements.extend(
            {**element, "visible": visible} if visible else element for element in drawn
        )
    return elements
