"""The provider that words and pictures a state as Home Assistant does."""

from __future__ import annotations

import json
from pathlib import Path
from typing import TYPE_CHECKING, Any

import homeassistant.components as home_assistant_components
import pytest
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.opendisplay_studio.data_providers.entity_status import (
    UNREADABLE_ICON,
    EntityStatusProvider,
)

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


def word_of(language: str, domain: str, kind: str, state: str) -> str:
    """Return the word of the installed Home Assistant, whose wording changes."""
    folder = Path(home_assistant_components.__file__).parent / domain
    file = folder / "translations" / f"{language}.json"
    words = json.loads(file.read_text(encoding="utf-8"))
    word: str = words["entity_component"][kind]["state"][state]
    return word[0].upper() + word[1:]


async def status_of(
    hass: HomeAssistant,
    entity_id: str,
    state: str,
    device_class: str | None = None,
    language: str = "en",
) -> dict[str, Any]:
    hass.states.async_set(entity_id, state, {"device_class": device_class})
    provider = EntityStatusProvider()
    return await provider.async_fetch(hass, entity_id, {}, language)


@pytest.mark.parametrize(
    ("language", "used"),
    [("en", "en"), ("en-AU", "en"), ("de", "de"), ("de-AT", "de"), ("pl", "pl")],
)
async def test_a_door_is_open_or_closed_and_not_on_or_off(
    hass: HomeAssistant, language: str, used: str
) -> None:
    door = "binary_sensor.door"

    on = await status_of(hass, door, "on", "door", language)
    off = await status_of(hass, door, "off", "door", language)

    assert on["display_state"] == word_of(used, "binary_sensor", "door", "on")
    assert off["display_state"] == word_of(used, "binary_sensor", "door", "off")


@pytest.mark.parametrize(
    ("entity_id", "device_class", "states"),
    [
        ("binary_sensor.door", "door", ("on", "off")),
        ("binary_sensor.window", "window", ("on", "off")),
        ("binary_sensor.motion", "motion", ("on", "off")),
        ("light.kitchen", None, ("on", "off")),
        ("lock.front", None, ("locked", "unlocked", "jammed")),
        ("cover.garage", "garage", ("open", "closed", "opening")),
        ("alarm_control_panel.home", None, ("disarmed", "armed_away", "triggered")),
    ],
)
async def test_every_state_has_its_own_word_and_icon(
    hass: HomeAssistant,
    entity_id: str,
    device_class: str | None,
    states: tuple[str, ...],
) -> None:
    found = [
        await status_of(hass, entity_id, state, device_class)
        for state in (*states, "unavailable")
    ]

    assert len({status["display_state"] for status in found}) == len(states) + 1
    assert len({status["icon"] for status in found}) == len(states) + 1


async def test_a_device_class_without_words_uses_those_of_the_domain(
    hass: HomeAssistant,
) -> None:
    status = await status_of(hass, "cover.garage", "opening", "garage")

    assert status["display_state"] == "Opening"


async def test_a_state_home_assistant_has_no_word_for_stays_as_it_is(
    hass: HomeAssistant,
) -> None:
    person = await status_of(hass, "person.anna", "Work")

    assert person["display_state"] == "Work"


@pytest.mark.parametrize(
    ("state", "word"), [("unavailable", "Nicht verfügbar"), ("unknown", "Unbekannt")]
)
async def test_a_door_that_cannot_be_read_does_not_look_closed(
    hass: HomeAssistant, state: str, word: str
) -> None:
    door = await status_of(hass, "binary_sensor.door", state, "door", "de")

    assert door["available"] is False
    assert door["display_state"] == word
    assert door["icon"] == UNREADABLE_ICON


async def test_an_entity_that_does_not_exist_does_not_look_locked(
    hass: HomeAssistant,
) -> None:
    provider = EntityStatusProvider()

    status = await provider.async_fetch(hass, "lock.gone", {}, "en")

    assert status["missing"] is True
    assert status["icon"] == UNREADABLE_ICON


async def test_an_entity_that_does_not_exist_says_that_it_is_unavailable(
    hass: HomeAssistant,
) -> None:
    status = await EntityStatusProvider().async_fetch(hass, "lock.gone", {}, "de")

    assert status["display_state"] == "Nicht verfügbar"


async def test_an_icon_the_renderer_does_not_have_is_replaced(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "custom_components.opendisplay_studio.sdk.formatting.ICON_NAMES", frozenset()
    )

    status = await status_of(hass, "light.kitchen", "on")

    assert status["icon"] == "lightbulb"


@pytest.mark.parametrize(
    ("entity_id", "state"),
    [("foo.x", "ready"), ("counter.x", "3"), ("group.x", "ok"), ("alert.x", "idle")],
)
async def test_a_domain_without_words_or_icons_stays_readable(
    hass: HomeAssistant, entity_id: str, state: str
) -> None:
    status = await status_of(hass, entity_id, state)

    assert status["available"] is True
    assert status["display_state"].lower() == state
    assert status["icon"]


@pytest.mark.parametrize(
    ("entity_id", "device_class"),
    [("binary_sensor.door", "door"), ("lock.front", None), ("light.hall", None)],
)
async def test_an_empty_state_cannot_be_read(
    hass: HomeAssistant, entity_id: str, device_class: str | None
) -> None:
    status = await status_of(hass, entity_id, "", device_class)

    assert status["available"] is False
    assert status["display_state"] == "Unknown"
    assert status["icon"] == UNREADABLE_ICON


async def test_a_lock_in_a_state_without_a_word_does_not_look_locked(
    hass: HomeAssistant,
) -> None:
    status = await status_of(hass, "lock.front", "weird")

    assert status["display_state"] == "weird"
    assert status["icon"] == UNREADABLE_ICON


def serve_words(
    monkeypatch: pytest.MonkeyPatch, words: dict[str, dict[str, str]]
) -> None:
    """Let Home Assistant have only these words, by language and key."""

    async def translations(
        _hass: HomeAssistant, language: str, _category: str, _integrations: list[str]
    ) -> dict[str, str]:
        return {**words["en"], **words.get(language, {})}

    monkeypatch.setattr(
        "custom_components.opendisplay_studio.data_providers.entity_status"
        ".async_get_translations",
        translations,
    )


async def test_a_word_of_the_domain_goes_before_an_english_one(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    shared = "component.switch.entity_component"
    serve_words(
        monkeypatch,
        {
            "en": {f"{shared}.outlet.state.on": "On", f"{shared}._.state.on": "On"},
            "pl": {f"{shared}._.state.on": "włączono"},
        },
    )

    outlet = await status_of(hass, "switch.plug", "on", "outlet", "pl")

    assert outlet["display_state"] == "Włączono"


async def test_a_word_that_is_the_same_in_english_is_kept(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    shared = "component.binary_sensor.entity_component"
    serve_words(
        monkeypatch,
        {
            "en": {
                f"{shared}.battery.state.off": "Normal",
                f"{shared}._.state.off": "Off",
            },
            "de": {
                f"{shared}.battery.state.off": "Normal",
                f"{shared}._.state.off": "Aus",
            },
        },
    )

    battery = await status_of(hass, "binary_sensor.a", "off", "battery", "de")

    assert battery["display_state"] == "Normal"


async def test_an_entity_with_words_of_its_own_uses_them(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    entry = MockConfigEntry(domain="roborock")
    entry.add_to_hass(hass)
    registered = er.async_get(hass).async_get_or_create(
        "binary_sensor",
        "roborock",
        "1",
        config_entry=entry,
        translation_key="detergent_empty",
    )
    serve_words(
        monkeypatch,
        {
            "en": {
                "component.roborock.entity.binary_sensor.detergent_empty.state.on": (
                    "Empty"
                ),
                "component.binary_sensor.entity_component.problem.state.on": "Problem",
            }
        },
    )

    status = await status_of(hass, registered.entity_id, "on", "problem")

    assert status["display_state"] == "Empty"


@pytest.mark.parametrize(
    ("entity_id", "state", "device_class", "expected"),
    [
        # The words of a siren are in the state; its usual icon is always the same.
        ("siren.a", "on", None, "mdi:alarm-light"),
        # A door with one icon for every state would not show that it is open.
        ("binary_sensor.a", "on", "door", "mdi:door-open"),
        ("binary_sensor.a", "off", "door", "mdi:door-closed"),
    ],
)
async def test_an_icon_set_for_the_entity_never_hides_its_state(
    hass: HomeAssistant,
    entity_id: str,
    state: str,
    device_class: str | None,
    expected: str,
) -> None:
    attributes = {"icon": "mdi:alarm-light", "device_class": device_class}
    hass.states.async_set(entity_id, state, attributes)

    status = await EntityStatusProvider().async_fetch(hass, entity_id, {}, "en")

    assert status["icon"] == expected
