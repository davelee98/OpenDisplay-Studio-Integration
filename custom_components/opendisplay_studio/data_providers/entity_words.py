"""The words Home Assistant itself has for the states and attributes of entities."""

from __future__ import annotations

from typing import TYPE_CHECKING, Final

from homeassistant.generated.languages import LANGUAGES
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.translation import async_get_translations

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, State

ENGLISH: Final = "en"
# Where Home Assistant keeps the words and icons of one integration's own entities, and
# those that all entities of a domain share.
OWN: Final = "entity"
SHARED: Final = "entity_component"
# Stands for an entity without a device class, or with one that has nothing of its own.
NO_DEVICE_CLASS: Final = "_"


def own_key(hass: HomeAssistant, entity_id: str) -> tuple[str, str] | None:
    """Return the integration and the key of an entity that has words of its own."""
    entry = er.async_get(hass).async_get(entity_id)
    if entry is None or entry.translation_key is None:
        return None
    return entry.platform, entry.translation_key


async def _words(
    hass: HomeAssistant, language: str, state: State, value: str
) -> list[tuple[str, str]]:
    """Return each word for the value with its English one, the most specific first."""
    domain = state.domain
    keys = []
    if own := own_key(hass, state.entity_id):
        platform, key = own
        keys.append((OWN, platform, f"{domain}.{key}"))
    device_class = state.attributes.get("device_class")
    keys += [(SHARED, domain, kind) for kind in (device_class, NO_DEVICE_CLASS) if kind]
    found = []
    for category, integration, kind in keys:
        path = f"component.{integration}.{category}.{kind}.{value}"
        words = await async_get_translations(hass, language, category, [integration])
        english = await async_get_translations(hass, ENGLISH, category, [integration])
        if words.get(path):
            found.append((words[path], english.get(path, "")))
    return found


async def async_word(
    hass: HomeAssistant, state: State, value: str, language: str
) -> str | None:
    """
    Return Home Assistant's word for a value of an entity: "Open" for an open door.

    `value` is the place of the word, such as `state.on`. Home Assistant fills gaps in a
    language with English. Where a more general word means the same and is translated,
    that one is used.
    """
    if language not in LANGUAGES:
        language = language.split("-", maxsplit=1)[0]
    found = await _words(hass, language, state, value)
    if not found:
        return None
    word, meaning = found[0]
    if word == meaning:
        same = (other for other, english in found if english == meaning)
        word = next((other for other in same if other != meaning), word)
    # Polish has these words in lower case, unlike Studio's own ones.
    return word[0].upper() + word[1:]
