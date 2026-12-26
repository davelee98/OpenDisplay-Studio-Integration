"""A device and the readings and states that belong to it."""

from __future__ import annotations

from functools import partial
from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.const import EntityCategory
from homeassistant.generated.languages import LANGUAGES
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.translation import async_get_translations

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read_part,
)

from . import DataProvider, IncompleteData
from .entity_status import EntityStatusProvider
from .entity_words import NO_DEVICE_CLASS, SHARED

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


def _is_left_out(entry: er.RegistryEntry) -> bool:
    """Return whether a card never shows an entity: a setting, a control or our own."""
    return (
        entry.hidden_by is not None
        or entry.entity_category == EntityCategory.CONFIG
        or entry.platform == DOMAIN
        or entry.domain in CONTROLS
    )


# The domains whose entities somebody uses, or that tell of an update.
CONTROLS: Final = frozenset(
    {
        "button",
        "date",
        "datetime",
        "event",
        "number",
        "select",
        "text",
        "time",
        "update",
    }
)


def _device(hass: HomeAssistant, source_id: str) -> dict[str, Any] | None:
    registry = dr.async_get(hass)
    device = registry.async_get(source_id)
    if device is None:
        return None
    # A child device inherits its area and model. Reading its model directly
    # is deprecated, and older Home Assistant versions have no children.
    parent_id = getattr(device, "parent_device_id", None)
    owner = registry.async_get(parent_id) if parent_id else device
    area_id = device.area_id or (owner.area_id if owner else None)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    return {
        "id": source_id,
        "missing": False,
        "name": device.name_by_user or device.name or "",
        "area": area.name if area else "",
        "model": getattr(owner, "model", None) or "",
    }


async def _kind(
    hass: HomeAssistant, language: str, domain: str, device_class: str | None
) -> str:
    """Name an entity that has no name apart from that of the device."""
    words = await async_get_translations(hass, language, SHARED, [domain])
    for kind in (device_class, NO_DEVICE_CLASS):
        if kind and (name := words.get(f"component.{domain}.{SHARED}.{kind}.name")):
            return name
    return ""


class DeviceEntitiesProvider(DataProvider):
    """Read the current states of visible entities, including diagnostic batteries."""

    name = "device_entities"

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {
            "id": source_id,
            "missing": True,
            "name": "",
            "area": "",
            "model": "",
            "entities": [],
            "entity_ids": [],
        }

    @override
    def entities_read(self, source_id: str, value: Any) -> set[str]:
        return set(value["entity_ids"])

    @override
    async def async_fetch(
        self, hass: HomeAssistant, source_id: str, params: dict[str, Any], language: str
    ) -> dict[str, Any] | IncompleteData:
        device = _device(hass, source_id)
        if device is None:
            return self.placeholder(source_id)
        if language not in LANGUAGES:
            language = language.split("-", maxsplit=1)[0]
        entries = er.async_entries_for_device(er.async_get(hass), source_id)
        status = EntityStatusProvider()
        entities = []
        entity_ids = []
        error: Exception | None = None
        for entry in sorted(entries, key=lambda entity: entity.entity_id):
            if _is_left_out(entry):
                continue
            # The first state after startup or an integration reload must refresh
            # the preview, even when there was nothing to draw this time.
            entity_ids.append(entry.entity_id)
            state = hass.states.get(entry.entity_id)
            if state is None:
                continue
            reading = await status.async_fetch(hass, entry.entity_id, params, language)
            if isinstance(reading, IncompleteData):
                error = reading.error
                reading = reading.value
            # A state can lose its attributes while unavailable. The registry
            # still identifies the reading, including a user override.
            if not reading["available"]:
                reading["device_class"] = (
                    reading["device_class"]
                    or entry.device_class
                    or entry.original_device_class
                )
                reading["unit"] = reading["unit"] or entry.unit_of_measurement or ""
            short = er.async_get_unprefixed_name(hass, entry)
            kind = ""
            if not short:
                word = await async_read_part(
                    partial(
                        _kind, hass, language, state.domain, reading["device_class"]
                    )
                )
                if isinstance(word, ReadError):
                    error = word
                else:
                    kind = word
            entities.append(
                {
                    **reading,
                    "short_name": short,
                    "kind_name": kind,
                    "domain": state.domain,
                    "category": entry.entity_category or "",
                }
            )
        device["entities"] = entities
        device["entity_ids"] = entity_ids
        return IncompleteData(device, None, error) if error else device
