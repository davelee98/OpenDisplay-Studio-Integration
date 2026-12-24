"""
The entities of this installation, and which of them the selector of a field offers.

The panel shows Home Assistant's own picker, which applies a selector in the browser.
The backend has to check a choice too, and the core only checks the form of an id. So
the filters are applied here, and the picker gets the list that is left.
"""

from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any, Final, cast

import voluptuous as vol
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity import entity_sources
from homeassistant.helpers.selector import EntitySelector

if TYPE_CHECKING:
    from collections.abc import Collection

    from homeassistant.core import HomeAssistant, State
    from homeassistant.helpers.selector import EntitySelectorConfig

ENTITY_SELECTOR: Final = "entity"
# Older selectors have these beside each other, without a `filter` around them.
_FILTER_KEYS: Final = (
    "domain",
    "device_class",
    "integration",
    "supported_features",
    "capabilities",
    "unit_of_measurement",
    "device",
)
# Everything else a selector for entities can have.
_OTHER_KEYS: Final = frozenset(
    [
        "exclude_entities",
        "filter",
        "include_entities",
        "multiple",
        "read_only",
        "reorder",
    ]
)


def entity_config(selector: dict[str, Any]) -> dict[str, Any] | None:
    """Return the settings of a selector for entities; none for any other selector."""
    if ENTITY_SELECTOR not in selector:
        return None
    return selector[ENTITY_SELECTOR] or {}


def checked_config(config: dict[str, Any]) -> dict[str, Any] | None:
    """
    Return the settings as Home Assistant reads them; none when it does not know them.

    The first call with a feature such as `light.LightEntityFeature.EFFECT` can load a
    module from the disk.
    """
    try:
        return dict(EntitySelector(cast("EntitySelectorConfig", config)).config)
    except vol.Invalid, TypeError, ValueError:
        return None


class HomeEntities:
    """What exists here at the moment; without Home Assistant, nothing does."""

    def __init__(self, hass: HomeAssistant | None = None) -> None:
        """Look at the entities that have a state."""
        self._hass = hass
        states = hass.states.async_all() if hass else []
        self._states = {state.entity_id: state for state in states}
        self._offered: dict[str, frozenset[str] | None] = {}

    def exists(self, entity_id: str) -> bool:
        """Return whether an entity has a state here."""
        return entity_id in self._states

    @property
    def entity_ids(self) -> frozenset[str]:
        """The ids of all entities."""
        return frozenset(self._states)

    @property
    def domains(self) -> Collection[str]:
        """The domains of all entities, those of custom integrations included."""
        return {state.domain for state in self._states.values()}

    def offered(self, config: dict[str, Any]) -> frozenset[str] | None:
        """
        Return the entities a selector with these settings offers.

        None when Studio or this version of Home Assistant does not know one of the
        filters, because then nobody can tell whether an entity fits.
        """
        key = json.dumps(config, sort_keys=True, default=str)
        if key not in self._offered:
            self._offered[key] = self._find_offered(config)
        return self._offered[key]

    def _find_offered(self, config: dict[str, Any]) -> frozenset[str] | None:
        checked = checked_config(config)
        if checked is None or not checked.keys() <= {*_FILTER_KEYS, *_OTHER_KEYS}:
            return None
        included = checked.get("include_entities")
        excluded = checked.get("exclude_entities", [])
        filters = checked.get("filter") or [
            {key: checked[key] for key in _FILTER_KEYS if key in checked}
        ]
        if any(not one.keys() <= set(_FILTER_KEYS) for one in filters):
            return None
        return frozenset(
            entity_id
            for entity_id, state in self._states.items()
            if (included is None or entity_id in included)
            and entity_id not in excluded
            and any(self.matches(state, one) for one in filters)
        )

    def matches(self, state: State, wanted: dict[str, Any]) -> bool:
        """Return whether an entity has everything one filter asks for."""
        attributes = state.attributes
        if "domain" in wanted and state.domain not in wanted["domain"]:
            return False
        for key in ("device_class", "unit_of_measurement"):
            if key in wanted and attributes.get(key) not in wanted[key]:
                return False
        if "supported_features" in wanted and not _has_features(
            attributes.get("supported_features"), wanted["supported_features"]
        ):
            return False
        if "capabilities" in wanted and not all(
            _has_capability(attributes.get(name), alternatives)
            for name, alternatives in wanted["capabilities"].items()
        ):
            return False
        if "integration" in wanted and (
            self._integration(state.entity_id) != wanted["integration"]
        ):
            return False
        return "device" not in wanted or self._is_of_device(
            state.entity_id, wanted["device"]
        )

    def _integration(self, entity_id: str) -> str | None:
        """Return the integration that provides an entity."""
        if self._hass is None:
            return None
        source = entity_sources(self._hass).get(entity_id)
        return source["domain"] if source else None

    def _is_of_device(self, entity_id: str, wanted: dict[str, str]) -> bool:
        if self._hass is None:
            return False
        entry = er.async_get(self._hass).async_get(entity_id)
        if entry is None or entry.device_id is None:
            return False
        device = dr.async_get(self._hass).async_get(entry.device_id)
        if device is None:
            return False
        config_entries = self._hass.config_entries
        integrations = {
            config_entry.domain
            for entry_id in device.config_entries
            if (config_entry := config_entries.async_get_entry(entry_id))
        }
        return all(
            value in integrations
            if key == "integration"
            else getattr(device, key, None) == value
            for key, value in wanted.items()
        )


def _has_features(supported: object, wanted: list[int]) -> bool:
    """Return whether an entity can do one of the wanted combinations."""
    return isinstance(supported, int) and any(
        supported & features == features for features in wanted
    )


def _has_capability(value: object, alternatives: list[str | list[str]]) -> bool:
    """
    Return whether an attribute has one of the alternatives.

    One that is a list asks for everything in it.
    """
    if value is None:
        return False
    values = value if isinstance(value, list | tuple | set | frozenset) else [value]
    return any(
        all(wanted in values for wanted in (one if isinstance(one, list) else [one]))
        for one in alternatives
    )
