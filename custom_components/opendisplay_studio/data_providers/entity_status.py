"""The state of entities in the words and icons Home Assistant itself has for it."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.core import split_entity_id
from homeassistant.generated.languages import LANGUAGES
from homeassistant.helpers.icon import async_get_icons
from homeassistant.helpers.translation import async_get_translations

from custom_components.opendisplay_studio.icons import ICON_NAMES, icon_name

from .entity_state import EntityStateProvider

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

# Where Home Assistant keeps the words and icons that all entities of a domain share.
SHARED_BY_DOMAIN: Final = "entity_component"
# Stands for an entity without a device class, or with one that has nothing of its own.
NO_DEVICE_CLASS: Final = "_"
# An entity that cannot be read must not look closed, locked or off.
UNREADABLE_ICON: Final = "help-circle-outline"


async def _state_word(
    hass: HomeAssistant,
    status: dict[str, Any],
    language: str,
) -> str | None:
    """Return Home Assistant's word for a state: "Open" and not "On" for a door."""
    domain = split_entity_id(status["id"])[0]
    if language not in LANGUAGES:
        language = language.split("-", maxsplit=1)[0]
    words = await async_get_translations(hass, language, SHARED_BY_DOMAIN, [domain])
    for device_class in (status["device_class"], NO_DEVICE_CLASS):
        key = f"component.{domain}.{SHARED_BY_DOMAIN}.{device_class}"
        word = words.get(f"{key}.state.{status['state']}")
        if word:
            # Polish has these words in lower case, unlike Studio's own ones.
            return word[0].upper() + word[1:]
    return None


async def _state_icon(hass: HomeAssistant, status: dict[str, Any]) -> str | None:
    """Return Home Assistant's icon for a state, if the renderer can draw it."""
    domain = split_entity_id(status["id"])[0]
    found = await async_get_icons(hass, SHARED_BY_DOMAIN, [domain])
    by_device_class = found.get(domain, {})
    icons = by_device_class.get(status["device_class"])
    icons = icons or by_device_class.get(NO_DEVICE_CLASS, {})
    icon = icon_name(icons.get("state", {}).get(status["state"]) or icons["default"])
    return icon if icon in ICON_NAMES else None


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
    ) -> dict[str, Any]:
        status = await super().async_fetch(hass, source_id, params, language)
        if not status["available"]:
            return {**status, "icon": UNREADABLE_ICON}
        word = await _state_word(hass, status, language)
        icon = await _state_icon(hass, status)
        return {
            **status,
            "display_state": word or status["display_state"],
            "icon": icon or status["icon"],
        }

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {**super().placeholder(source_id), "icon": UNREADABLE_ICON}
