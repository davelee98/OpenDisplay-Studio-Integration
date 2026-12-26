"""The state of entities in the words and icons Home Assistant itself has for it."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.helpers.icon import async_get_icons
from homeassistant.loader import IntegrationNotFound

from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read_part,
)
from custom_components.opendisplay_studio.sdk.formatting import drawable_icon

from . import IncompleteData
from .entity_state import EntityStateProvider, display_state
from .entity_words import NO_DEVICE_CLASS, OWN, SHARED, async_word, own_key

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, State

# An entity that cannot be read must not look closed, locked or off.
UNREADABLE_ICON: Final = "help-circle-outline"
# Their icon for a state it does not know is a closed door or a closed lock.
CLOSED_BY_DEFAULT: Final = frozenset({"binary_sensor", "lock"})
# Without Home Assistant's icons, these would get Studio's own one of a closed thing.
CLOSED_WITHOUT_ICONS: Final = CLOSED_BY_DEFAULT | {"cover"}


async def _icons(
    hass: HomeAssistant, category: str, integration: str
) -> dict[str, Any]:
    """Return the icons of an integration; none for one that does not exist."""
    try:
        found = await async_get_icons(hass, category, [integration])
    except IntegrationNotFound:
        # A script can make up a state in a domain that no integration has.
        return {}
    icons: dict[str, Any] = found.get(integration, {})
    return icons


async def _icons_of(hass: HomeAssistant, state: State) -> dict[str, Any]:
    """
    Return the icons of an entity: a `default` and those of its states.

    Its integration's own ones go first, unless only the shared ones follow the state.
    """
    kinds = await _icons(hass, SHARED, state.domain)
    device_class = state.attributes.get("device_class")
    shared = kinds.get(device_class or NO_DEVICE_CLASS) or kinds.get(NO_DEVICE_CLASS)
    shared = shared or {}
    if own := own_key(hass, state.entity_id):
        platform, key = own
        icons = (await _icons(hass, OWN, platform)).get(state.domain, {}).get(key, {})
        if icons.get("state") or (icons and not shared.get("state")):
            return dict(icons)
    return dict(shared)


def _state_icon(
    state: State, icons: dict[str, Any], fallback: str, *, has_word: bool
) -> str:
    """
    Return the icon of a state from those of its entity, if the renderer can draw it.

    An icon set for the entity is the same in every state. It is used only where Home
    Assistant's own icon does not follow the state either, so an open door looks open.
    """
    by_state = icons.get("state", {})
    if state.state in by_state:
        return drawable_icon(by_state[state.state], fallback)
    if not has_word and state.domain in CLOSED_BY_DEFAULT:
        return UNREADABLE_ICON
    usual = drawable_icon(icons.get("default"), fallback)
    return usual if by_state else drawable_icon(state.attributes.get("icon"), usual)


class EntityStatusProvider(EntityStateProvider):
    """
    Return the same as `entity_state`, worded and pictured for its kind of entity.

    An open door is "Open" with an open door, not "On" with the icon of any door.
    """

    name = "entity_status"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any] | IncompleteData:
        status = self.current(hass, source_id, language)
        state = hass.states.get(source_id)
        if state is None or not status["available"] or not state.state:
            known = STATE_UNAVAILABLE if state is None else state.state or STATE_UNKNOWN
            return {
                **status,
                "available": False,
                "display_state": display_state(known, language),
                "icon": UNREADABLE_ICON,
            }
        word, icons = await asyncio.gather(
            async_read_part(
                lambda: async_word(hass, state, f"state.{state.state}", language)
            ),
            async_read_part(lambda: _icons_of(hass, state)),
        )
        # An old word or icon could be the one of another state, so none is used.
        errors = [part for part in (word, icons) if isinstance(part, ReadError)]
        known_word = None if isinstance(word, ReadError) else word
        has_word = known_word is not None
        if not isinstance(icons, ReadError):
            icon = _state_icon(state, icons, status["icon"], has_word=has_word)
        elif state.domain in CLOSED_WITHOUT_ICONS:
            icon = UNREADABLE_ICON
        else:
            icon = _state_icon(state, {}, status["icon"], has_word=has_word)
        shown = {
            **status,
            "display_state": known_word or status["display_state"],
            "icon": icon,
        }
        return IncompleteData(shown, None, errors[0]) if errors else shown

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {**super().placeholder(source_id), "icon": UNREADABLE_ICON}
