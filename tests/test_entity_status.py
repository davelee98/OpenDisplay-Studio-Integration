"""The provider that words and pictures a state as Home Assistant does."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.data_providers.entity_status import (
    UNREADABLE_ICON,
    EntityStatusProvider,
)

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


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
    ("language", "opened", "closed"),
    [
        ("en", "Open", "Closed"),
        ("en-AU", "Open", "Closed"),
        ("de", "Geöffnet", "Geschlossen"),
        ("de-AT", "Geöffnet", "Geschlossen"),
        ("pl", "Otwarto", "Zamknięto"),
    ],
)
async def test_a_door_is_open_or_closed_and_not_on_or_off(
    hass: HomeAssistant, language: str, opened: str, closed: str
) -> None:
    door = "binary_sensor.door"

    on = await status_of(hass, door, "on", "door", language)
    off = await status_of(hass, door, "off", "door", language)

    assert on["display_state"] == opened
    assert off["display_state"] == closed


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


async def test_an_icon_the_renderer_does_not_have_is_replaced(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "custom_components.opendisplay_studio.data_providers.entity_status.ICON_NAMES",
        frozenset(),
    )

    status = await status_of(hass, "light.kitchen", "on")

    assert status["icon"] == "lightbulb"
