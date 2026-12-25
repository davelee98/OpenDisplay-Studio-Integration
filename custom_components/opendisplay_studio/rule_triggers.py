"""Home Assistant's part of a rule: whether it takes the triggers, and what they use."""

from __future__ import annotations

from copy import deepcopy
from typing import TYPE_CHECKING, Any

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
    from homeassistant.core import HomeAssistant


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
        checked = await async_validate_trigger_config(hass, listed)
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


def is_for_missing_device(hass: HomeAssistant, triggers: list[dict[str, Any]]) -> bool:
    """
    Return whether triggers that were refused name a device that is gone.

    Home Assistant refuses the trigger of such a device instead of ignoring it.
    """
    devices = dr.async_get(hass)
    return any(
        trigger.get("trigger", trigger.get("platform")) == "device"
        and devices.async_get(str(trigger.get("device_id"))) is None
        for trigger in triggers
    )


def _is_on(trigger: dict[str, Any]) -> bool:
    """Return False for one that is turned off. Nobody knows what a template says."""
    return trigger.get("enabled", True) is not False


def uses_something_missing(hass: HomeAssistant, checked: list[dict[str, Any]]) -> bool:
    """Return whether an entity or a device in checked triggers is gone."""
    devices, entities = dr.async_get(hass), er.async_get(hass)
    for trigger in filter(_is_on, checked):
        if any(
            devices.async_get(device_id) is None
            for device_id in async_extract_devices(trigger)
        ):
            return True
        if any(
            # One that was not set up yet is in the registry only.
            hass.states.get(entity_id) is None and entities.async_get(entity_id) is None
            for entity_id in async_extract_entities(trigger)
        ):
            return True
    return False
