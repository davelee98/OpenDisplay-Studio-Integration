"""
Find out what became of a picture that OpenDisplay queued for a sleeping display.

Only OpenDisplay from HACS queues. It announces the end of a wait with an event, and its
binary sensor "Update pending" is on while a picture waits. It says nothing when
another picture takes the place of the one that waits, or when it is loaded again and
forgets it. The image entity of the display knows the same as the sensor.
"""

from __future__ import annotations

from itertools import chain
from typing import TYPE_CHECKING, Any, NamedTuple

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.const import (
    ATTR_DEVICE_ID,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import (
    async_call_later,
    async_track_state_change_event,
)
from homeassistant.util import dt as dt_util

from .const import DOMAIN, EVENT_CONTENT_DELIVERED, EVENT_CONTENT_EXPIRED
from .delivery_record import as_moment, is_same_moment
from .devices import OPENDISPLAY_DOMAIN, image_states, loaded_display
from .sent_pictures import EXPIRY_MARGIN, News

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import (
        Event,
        EventStateChangedData,
        HomeAssistant,
        State,
    )

    from .delivery_record import Delivery
    from .sent_pictures import SentPictures


class _Place(NamedTuple):
    """The place in OpenDisplay for the one picture that waits for a display."""

    is_taken: bool
    queued_at: datetime | None
    # Only the sensor tells this one.
    expires_at: datetime | None


def _find_entity(hass: HomeAssistant, device_id: str) -> str | None:
    """
    Return the entity that tells whether a picture waits, unless none is enabled.

    That is the sensor, or without it the image entity, which knows the same.
    """
    entries = [
        entry
        for entry in er.async_entries_for_device(er.async_get(hass), device_id)
        if entry.platform == OPENDISPLAY_DOMAIN
    ]
    sensors = (e for e in entries if e.unique_id.endswith("-update_pending"))
    images = (e for e in entries if e.domain == "image")
    entry = next(chain(sensors, images), None)
    return entry.entity_id if entry else None


def _read_place(state: State | None) -> _Place | None:
    """Return what the state of that entity says, or None if it does not tell."""
    if state is None:
        return None
    is_taken = (
        state.attributes.get("pending")
        if state.domain == "image"
        else {STATE_ON: True, STATE_OFF: False}.get(state.state)
    )
    if state.state == STATE_UNAVAILABLE or is_taken is None:
        return None
    return _Place(
        bool(is_taken),
        as_moment(state.attributes.get("queued_at")),
        as_moment(state.attributes.get("expires_at")),
    )


class _Watcher:
    """Follows the pictures that wait, for as long as they do."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures

    @callback
    def note_change(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Look at a display again when an upload to it ended."""
        if delivery.status == "sending":
            return
        device_id = delivery.device_id
        place = self._place(device_id)
        if delivery.status == "queued" and delivery.cancel_timer is None:
            self._follow(delivery, place)
        self._sent_pictures.replay_news(device_id)
        for waiting in self._sent_pictures.waiting(device_id):
            self._compare(waiting, place)

    @callback
    def note_event(self, event: Event[Any]) -> None:
        """Take in that a queued picture arrived or was given up."""
        device_id = event.data.get(ATTR_DEVICE_ID)
        if not isinstance(device_id, str):
            return
        news = News(
            queued_at=as_moment(event.data.get("queued_at")),
            at=event.time_fired,
            has_arrived=event.event_type == EVENT_CONTENT_DELIVERED,
            image_states=image_states(self._hass, device_id, even_if_pending=True),
        )
        self._sent_pictures.note_news(device_id, news)

    @callback
    def note_entry(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        """Notice that OpenDisplay unloaded a display, and with it what waited."""
        if entry.domain == OPENDISPLAY_DOMAIN:
            for delivery in self._sent_pictures.all_waiting():
                self._compare(delivery, None)

    @callback
    def note_device(self, event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        """Notice that a display was removed."""
        for delivery in self._sent_pictures.waiting(event.data["device_id"]):
            self._compare(delivery, None)

    def _place(self, device_id: str) -> _Place | None:
        entity_id = _find_entity(self._hass, device_id)
        return _read_place(self._hass.states.get(entity_id)) if entity_id else None

    def _follow(self, delivery: Delivery, place: _Place | None) -> None:
        """Begin to follow a picture that OpenDisplay just queued."""

        @callback
        def give_up(_now: datetime) -> None:
            self._sent_pictures.settle(delivery, "unconfirmed")

        assert delivery.expires_at is not None
        wait = delivery.expires_at + EXPIRY_MARGIN - dt_util.utcnow()
        delivery.cancel_timer = async_call_later(self._hass, wait, give_up)
        # OpenDisplay answers in the same step in which it queues the picture, so the
        # place has this one. The sensor proves it, the image entity cannot.
        if (
            place is not None
            and place.queued_at is not None
            and delivery.was_queued_at(place.queued_at)
            and (
                place.expires_at is None
                or is_same_moment(place.expires_at, delivery.expires_at)
            )
        ):
            delivery.queued_at = place.queued_at
        self._track_entity(delivery)

    def _track_entity(self, delivery: Delivery) -> None:
        """Compare a waiting picture with the entity each time that changes."""
        if delivery.stop_tracking is not None:
            delivery.stop_tracking()
            delivery.stop_tracking = None
        entity_id = _find_entity(self._hass, delivery.device_id)
        if entity_id is None:
            return

        @callback
        def note_change(event: Event[EventStateChangedData]) -> None:
            state = event.data["new_state"]
            if state is None:
                # It was renamed, disabled or removed.
                self._track_entity(delivery)
            elif state.state == STATE_UNAVAILABLE:
                self._sent_pictures.settle(delivery, "dropped", reason="lost")
            else:
                self._compare(delivery, _read_place(state))

        delivery.stop_tracking = async_track_state_change_event(
            self._hass, entity_id, note_change
        )

    def _compare(self, delivery: Delivery, place: _Place | None) -> None:
        """End the wait of a picture that OpenDisplay dropped without an event."""
        settle = self._sent_pictures.settle
        device_id = delivery.device_id
        if loaded_display(self._hass, device_id) is not delivery.loaded:
            settle(delivery, "dropped", reason="lost")
        elif place is None:
            return
        elif not place.is_taken:
            settle(delivery, "dropped", reason="lost")
        elif (
            # While an upload is on its way, its picture may be the one that waits now.
            not self._sent_pictures.is_sending(device_id)
            and place.queued_at is not None
            and not delivery.was_queued_at(place.queued_at)
        ):
            settle(delivery, "dropped", reason="replaced")


@callback
def async_watch_deliveries(hass: HomeAssistant) -> None:
    """Follow every picture that waits. This only listens and never sends."""
    watcher = _Watcher(hass)
    hass.data[DOMAIN].sent_pictures.async_listen(watcher.note_change)
    for event_type in (EVENT_CONTENT_DELIVERED, EVENT_CONTENT_EXPIRED):
        hass.bus.async_listen(event_type, watcher.note_event)
    hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, watcher.note_device)
    async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, watcher.note_entry)
