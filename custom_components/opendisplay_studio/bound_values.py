"""Put the values of entities into the fields that show one without a template."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Final

from .bindings import AS_REPORTED, BINDINGS, NO_UNIT, Binding
from .data_providers.entity_state import EntityStateProvider
from .items import every_item
from .render_warnings import WarningCode, item_warning
from .sdk.readings import format_value

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .expressions import Resolution

# What the Inklets show for an entity without a value.
NO_VALUE: Final = "—"


@dataclass(slots=True)
class BoundValues:
    """The item tree with plain values instead of its bindings, and where they are."""

    # Still with the templates, but without `bindings`.
    items: list[dict[str, Any]]
    # The entity of each field that shows one, by the id of its item.
    entities: dict[str, dict[str, str]] = field(default_factory=dict)
    # Those of them that Home Assistant does not have.
    missing: set[str] = field(default_factory=set)


def bound_values(
    hass: HomeAssistant, items: list[dict[str, Any]], language: str
) -> BoundValues:
    """
    Return the tree with the value of its entity in every field with a binding.

    All states are read now, without waiting, so the layout, the picture and the Code
    view show the same. Nothing is read for what the user has hidden. This is the only
    place that reads a state for a binding. `without_values_of_home` stands in for it
    where no state may be read.
    """
    bound = BoundValues(items=items)
    if any(item.get(BINDINGS) for item in every_item(items)):
        reader = _Reader(hass, language, bound)
        bound.items = [reader.item(item) for item in items]
    return bound


def note_bound_values(resolution: Resolution, bound: BoundValues) -> None:
    """
    Add the entities that are shown to what a picture depends on, and warn of missing.

    `resolution` has the values of the templates. What one of them hides is left out:
    nobody sees it, so it must not wake a display.
    """
    if bound.entities:
        _note(resolution.items, resolution, bound)


def _note(
    items: list[dict[str, Any]], resolution: Resolution, bound: BoundValues
) -> None:
    for item in items:
        if item["hidden"]:
            continue
        for key, entity in bound.entities.get(item["id"], {}).items():
            resolution.entities.add(entity)
            if entity in bound.missing:
                resolution.warnings.append(
                    item_warning(
                        item, WarningCode.ENTITY_MISSING, field=key, entity=entity
                    )
                )
        _note(item.get("children", []), resolution, bound)


class _Reader:
    """Writes the values of entities into copies of the items that show them."""

    def __init__(self, hass: HomeAssistant, language: str, bound: BoundValues) -> None:
        self._hass = hass
        self._language = language
        self._bound = bound
        self._provider = EntityStateProvider()

    def item(self, item: dict[str, Any]) -> dict[str, Any]:
        """Return an item without bindings; what the user hid keeps its literals."""
        written = {key: value for key, value in item.items() if key != BINDINGS}
        if item["hidden"]:
            return written
        if "children" in item:
            written["children"] = [self.item(child) for child in item["children"]]
        if bindings := item.get(BINDINGS):
            texts = {key: self._text(binding) for key, binding in bindings.items()}
            written["primitive"] = item["primitive"] | texts
            self._bound.entities[item["id"]] = {
                key: binding["entity"] for key, binding in bindings.items()
            }
        return written

    def _text(self, binding: Binding) -> str:
        entity = binding["entity"]
        data = self._provider.current(self._hass, entity, self._language)
        if data["missing"]:
            self._bound.missing.add(entity)
        value = self._value(binding, data) if data["available"] else NO_VALUE
        text: str = binding["before"] + value + binding["after"]
        return text

    def _value(self, binding: Binding, data: dict[str, Any]) -> str:
        """Return a state with its unit; one that is an empty text has none."""
        state = data["state"]
        if not state:
            return ""
        value = format_value(
            state, data["display_state"], str(binding["decimals"]), self._language
        )
        unit = _unit(binding["unit"], data["unit"])
        return f"{value} {unit}" if unit else value


def _unit(choice: str | dict[str, str], reported: str) -> str:
    if isinstance(choice, dict):
        return choice["text"]
    return {AS_REPORTED: reported, NO_UNIT: ""}[choice]
