"""
Every place an element names an entity, visited by one walk.

Finding the entities and replacing them cannot disagree this way. What a field is comes
from the manifest of an Inklet or the definition of a primitive. An Inklet that is not
installed has no manifest, so nobody knows which of its texts are entities.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from .home_entities import entity_config
from .items import every_item
from .primitives import ENTITY_ID_PATTERN, ENTITY_SHAPES, PrimitiveRegistry
from .widgets import WidgetRegistry
from .widgets.options import option_fields

# Gets the entity of a field, the settings of the selector for it and the name of the
# element, and returns the entity the field has from now on.
type VisitEntity = Callable[[str, dict[str, Any], str], str]
# Gets a template and the name of the element, and returns the template it has then.
type VisitTemplate = Callable[[str, str], str]


def entity_configs(registry: WidgetRegistry) -> list[dict[str, Any]]:
    """Return the settings of every selector for entities the Inklets have."""
    fields: list[dict[str, Any]] = []
    for widget_type in sorted(registry.widget_types):
        definition = registry.definition(widget_type)
        fields += option_fields(definition).values()
        for source in definition["sources"]:
            fields += [source, *source["perSource"]]
    configs = [entity_config(field["selector"]) for field in fields]
    return [config for config in configs if config is not None]


class EntityPlaces:
    """Walks over elements and changes them where a visitor returns something else."""

    def __init__(self, registry: WidgetRegistry, primitives: PrimitiveRegistry) -> None:
        """Take the definitions that say which fields are entities."""
        self._registry = registry
        self._primitives = primitives

    def visit(
        self,
        items: list[dict[str, Any]],
        visit_entity: VisitEntity,
        visit_template: VisitTemplate,
    ) -> None:
        """Visit validated elements at any depth, in their order."""
        for item in every_item(items):
            name = item["name"]
            for key, template in item.get("expressions", {}).items():
                item["expressions"][key] = visit_template(template, name)
            if item["kind"] == "primitive":
                primitive = item["primitive"]
                fields = self._primitives.definition(primitive["type"])["fields"]
                _visit_fields(fields, primitive, name, visit_entity)
            elif item["kind"] == "widget":
                self._visit_widget(item["widget"], name, visit_entity)

    def _visit_widget(
        self, widget: dict[str, Any], name: str, visit_entity: VisitEntity
    ) -> None:
        if widget["type"] not in self._registry.widget_types:
            return
        definition = self._registry.definition(widget["type"])
        options = list(option_fields(definition).values())
        _visit_selectors(options, widget["options"], name, visit_entity)
        for source in definition["sources"]:
            for pick in widget["sources"][source["key"]]:
                fields = [{"key": "id", "selector": source["selector"]}]
                fields += source["perSource"]
                _visit_selectors(fields, pick, name, visit_entity)


def _visit_fields(
    fields: list[dict[str, Any]],
    values: dict[str, Any],
    name: str,
    visit_entity: VisitEntity,
) -> None:
    """Visit the fields of a primitive or of an object nested in one."""
    for field in fields:
        value = values.get(field["key"])
        if field["shape"] == "object" and isinstance(value, dict):
            _visit_fields(field["nested"], value, name, visit_entity)
        elif field["shape"] == "objects" and isinstance(value, list):
            for entry in value:
                _visit_fields(field["nested"], entry, name, visit_entity)
        elif isinstance(value, str) and _names_entity(field, value):
            config = {"domain": field["domains"]} if "domains" in field else {}
            values[field["key"]] = visit_entity(value, config, name)


def _names_entity(field: dict[str, Any], value: str) -> bool:
    """Return whether a field holds an entity; an image can be a file or address too."""
    if field["shape"] not in ENTITY_SHAPES or not ENTITY_ID_PATTERN.fullmatch(value):
        return False
    return field["shape"] == "entity" or value.partition(".")[0] in field["domains"]


def _visit_selectors(
    fields: list[dict[str, Any]],
    values: dict[str, Any],
    name: str,
    visit_entity: VisitEntity,
) -> None:
    """Visit the fields of an Inklet that are edited with a selector for entities."""
    for field in fields:
        config = entity_config(field["selector"])
        value = values.get(field["key"])
        if config is None or not value:
            continue
        if isinstance(value, list):
            values[field["key"]] = [
                visit_entity(entity_id, config, name) for entity_id in value
            ]
        else:
            values[field["key"]] = visit_entity(value, config, name)
