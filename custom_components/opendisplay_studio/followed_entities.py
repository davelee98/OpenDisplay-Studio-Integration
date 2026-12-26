"""Follow entities that OpenDisplay has for its displays, whatever their names are."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_state_change_event

from .devices import OPENDISPLAY_DOMAIN, list_display_ids

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import CALLBACK_TYPE, HomeAssistant


def find_entity(
    hass: HomeAssistant, device_id: str, domain: str, key: str
) -> str | None:
    """
    Return the entity that OpenDisplay has for a display, also if it is turned off.

    Both OpenDisplay integrations end the unique ID with `key`. The user can rename the
    entity, and other integrations can add their own ones to the device.
    """
    entries = er.async_entries_for_device(
        er.async_get(hass), device_id, include_disabled_entities=True
    )
    return next(
        (
            entry.entity_id
            for entry in entries
            if entry.platform == OPENDISPLAY_DOMAIN
            and entry.domain == domain
            and entry.unique_id.endswith(f"-{key}")
        ),
        None,
    )


def find_entities(hass: HomeAssistant, domain: str, key: str) -> dict[str, str]:
    """Return that entity of each display that has one, by the ID of the device."""
    found = {
        device_id: find_entity(hass, device_id, domain, key)
        for device_id in list_display_ids(hass)
    }
    return {device_id: entity_id for device_id, entity_id in found.items() if entity_id}


class _Follower:
    """Looks for the entities again whenever others may be the right ones."""

    def __init__(
        self, hass: HomeAssistant, domain: str, key: str, notify: Callable[[], None]
    ) -> None:
        self._hass = hass
        self._domain = domain
        self._key = key
        self._notify = notify
        self._entity_ids: set[str] = set()
        self._stop_tracking: CALLBACK_TYPE | None = None
        self._track()
        listen = hass.bus.async_listen
        self._stops = [
            listen(er.EVENT_ENTITY_REGISTRY_UPDATED, self._look_again),
            listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, self._look_again),
            async_dispatcher_connect(
                hass, SIGNAL_CONFIG_ENTRY_CHANGED, self._note_entry
            ),
        ]

    @callback
    def stop(self) -> None:
        for stop in self._stops:
            stop()
        if self._stop_tracking is not None:
            self._stop_tracking()

    def _track(self) -> None:
        """Listen to the entities of now, unless they are the same."""
        found = find_entities(self._hass, self._domain, self._key)
        entity_ids = set(found.values())
        if entity_ids == self._entity_ids:
            return
        if self._stop_tracking is not None:
            self._stop_tracking()
        self._entity_ids = entity_ids
        self._stop_tracking = async_track_state_change_event(
            self._hass, entity_ids, self._note_state
        )

    @callback
    def _note_state(self, _event: Any) -> None:
        self._notify()

    @callback
    def _note_entry(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        if entry.domain == OPENDISPLAY_DOMAIN:
            self._look_again()

    @callback
    def _look_again(self, _event: Any = None) -> None:
        self._track()
        self._notify()


@callback
def async_follow_entities(
    hass: HomeAssistant, domain: str, key: str, notify: Callable[[], None]
) -> CALLBACK_TYPE:
    """
    Call `notify` at each change of those entities, and return what stops this.

    It is also called when a display, its device or its entry changes.
    """
    return _Follower(hass, domain, key, notify).stop
