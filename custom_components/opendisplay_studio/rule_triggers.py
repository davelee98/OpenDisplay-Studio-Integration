"""Home Assistant's part of a rule: whether it takes the triggers, and what they use."""

from __future__ import annotations

import asyncio
from copy import deepcopy
from typing import TYPE_CHECKING, Any, Final

from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.trigger import (
    async_extract_devices,
    async_extract_entities,
    async_validate_trigger_config,
)

from .rules import MAX_TRIGGERS, RuleRefusedError

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator

    from homeassistant.core import HomeAssistant

# How long Home Assistant has to check the triggers of a rule, which may load an
# integration.
CHECK_SECONDS: Final = 30


async def async_checked(
    hass: HomeAssistant, triggers: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """
    Return the triggers as Home Assistant uses them, or raise `RuleRefusedError`.

    The given ones stay as they are, because they are what is stored.
    """
    try:
        # A list inside the list becomes part of it.
        listed = cv.TRIGGER_SCHEMA(deepcopy(triggers))
        async with asyncio.timeout(CHECK_SECONDS):
            checked = await async_validate_trigger_config(hass, listed)
    except TimeoutError as err:
        message = f"Home Assistant did not answer within {CHECK_SECONDS} seconds"
        raise _refused(message) from err
    except Exception as err:
        # The library that checks has changed, and an integration can raise anything.
        raise _refused(str(err) or type(err).__name__) from err
    if len(checked) > MAX_TRIGGERS:
        message = f"a rule can have at most {MAX_TRIGGERS} triggers"
        raise _refused(message)
    if not any(_is_on(trigger) for trigger in checked):
        raise _refused("a rule needs at least one trigger that is turned on")
    return checked


def _refused(message: str) -> RuleRefusedError:
    return RuleRefusedError("invalid_trigger", message)


def _is_on(trigger: dict[str, Any]) -> bool:
    """Return False for one that is turned off. Nobody knows what a template says."""
    return trigger.get("enabled", True) is not False


def used_entities(checked: list[dict[str, Any]]) -> set[str]:
    """Return the entities in checked triggers, as an ID or as that of the registry."""
    return {
        entity_id
        for trigger in filter(_is_on, checked)
        # Home Assistant does not tell the entity of a device trigger.
        for entity_id in (*async_extract_entities(trigger), *_device_entity(trigger))
    }


def _device_entity(trigger: dict[str, Any]) -> list[str]:
    entity_id = trigger.get("entity_id")
    if _kind(trigger) == "device" and isinstance(entity_id, str):
        return [entity_id]
    return []


def _kind(trigger: dict[str, Any]) -> object:
    return trigger.get("trigger", trigger.get("platform"))


def uses_something_missing(hass: HomeAssistant, checked: list[dict[str, Any]]) -> bool:
    """Return whether an entity or a device in checked triggers is gone."""
    devices = [
        device_id
        for trigger in filter(_is_on, checked)
        for device_id in async_extract_devices(trigger)
    ]
    return _is_one_missing(hass, devices, used_entities(checked))


def names_something_missing(
    hass: HomeAssistant, triggers: list[dict[str, Any]]
) -> bool:
    """
    Return whether an entity or a device in refused triggers is gone.

    Home Assistant refuses the trigger of such a device, and an entity that is named by
    its ID in the registry, instead of ignoring them.
    """
    devices = [
        str(trigger.get("device_id"))
        for trigger in triggers
        if _kind(trigger) == "device"
    ]
    entities = [
        entity_id for trigger in triggers for entity_id in _raw_entities(trigger)
    ]
    return _is_one_missing(hass, devices, entities)


def _raw_entities(trigger: dict[str, Any]) -> Iterator[str]:
    """Return what stands where a trigger names its entities, in any of their forms."""
    for part in (trigger, trigger.get("options"), trigger.get("target")):
        named = part.get("entity_id") if isinstance(part, dict) else None
        for entity_id in named if isinstance(named, list) else [named]:
            if isinstance(entity_id, str):
                yield from (one.strip() for one in entity_id.split(","))


def _is_one_missing(
    hass: HomeAssistant, devices: Iterable[str], entities: Iterable[str]
) -> bool:
    known_devices, known_entities = dr.async_get(hass), er.async_get(hass)
    return any(
        known_devices.async_get(device_id) is None for device_id in devices
    ) or any(
        # One that was not set up yet is in the registry only.
        hass.states.get(entity_id) is None
        and known_entities.async_get(entity_id) is None
        for entity_id in entities
    )
