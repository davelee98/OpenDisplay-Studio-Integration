"""
Find out what became of a picture that OpenDisplay queued for a sleeping display.

Only OpenDisplay from HACS queues. It announces the end of a wait with an event, and its
binary sensor "Update pending" is on while a picture waits. It says nothing when
another picture takes the place of the one that waits, or when it is loaded again and
forgets it.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.const import (
    ATTR_DEVICE_ID,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import HassJob, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import (
    async_call_later,
    async_track_state_change_event,
)
from homeassistant.util import dt as dt_util

from .const import DOMAIN, EVENT_CONTENT_DELIVERED, EVENT_CONTENT_EXPIRED
from .devices import OPENDISPLAY_DOMAIN, image_states, loaded_display
from .sent_pictures import EXPIRY_MARGIN, News
from .upload_record import as_moment, is_same_moment

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import (
        Event,
        EventStateChangedData,
        HomeAssistant,
        State,
    )

    from .sent_pictures import SentPictures
    from .upload_record import Upload


def _sensor(hass: HomeAssistant, device_id: str) -> str | None:
    """Return the sensor that is on while a picture waits, unless it is disabled."""
    entries = er.async_entries_for_device(er.async_get(hass), device_id)
    return next(
        (
            entry.entity_id
            for entry in entries
            if entry.platform == OPENDISPLAY_DOMAIN
            and entry.domain == "binary_sensor"
            and entry.unique_id.endswith("-update_pending")
        ),
        None,
    )


def _sensor_state(hass: HomeAssistant, device_id: str) -> State | None:
    """Return the state of that sensor, or None while it cannot tell."""
    entity_id = _sensor(hass, device_id)
    state = hass.states.get(entity_id) if entity_id else None
    return None if state is None or state.state == STATE_UNAVAILABLE else state


class _Watcher:
    """Follows the pictures that wait, for as long as they do."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures

    @callback
    def note_upload(self, upload: Upload) -> None:
        """Look at a display again when an upload to it ended."""
        if upload.status == "sending":
            return
        device_id = upload.device_id
        if upload.status == "queued" and upload.cancel_timer is None:
            self._follow(upload)
        self._sent_pictures.replay_news(device_id)
        state = _sensor_state(self._hass, device_id)
        for waiting in self._sent_pictures.waiting(device_id):
            self._compare(waiting, state)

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
            for upload in self._sent_pictures.all_waiting():
                self._compare(upload, None)

    def _follow(self, upload: Upload) -> None:
        """Begin to follow a picture that OpenDisplay just queued."""

        @callback
        def give_up(_now: datetime) -> None:
            self._sent_pictures.settle(upload, "unconfirmed")

        assert upload.expires_at is not None
        wait = upload.expires_at + EXPIRY_MARGIN - dt_util.utcnow()
        upload.cancel_timer = async_call_later(
            self._hass, wait, HassJob(give_up, cancel_on_shutdown=True)
        )
        state = _sensor_state(self._hass, upload.device_id)
        if state is not None and is_same_moment(
            as_moment(state.attributes.get("expires_at")), upload.expires_at
        ):
            upload.queued_at = as_moment(state.attributes.get("queued_at"))
        self._track_sensor(upload)

    def _track_sensor(self, upload: Upload) -> None:
        """Compare a waiting picture with the sensor each time that changes."""
        if upload.stop_tracking is not None:
            upload.stop_tracking()
            upload.stop_tracking = None
        entity_id = _sensor(self._hass, upload.device_id)
        if entity_id is None:
            return

        @callback
        def note_change(event: Event[EventStateChangedData]) -> None:
            state = event.data["new_state"]
            if state is None:
                # It was renamed, disabled or removed.
                self._track_sensor(upload)
            self._compare(upload, state)

        upload.stop_tracking = async_track_state_change_event(
            self._hass, entity_id, note_change
        )

    def _compare(self, upload: Upload, state: State | None) -> None:
        """End the wait of a picture that OpenDisplay dropped without an event."""
        settle = self._sent_pictures.settle
        if loaded_display(self._hass, upload.device_id) is not upload.loaded:
            settle(upload, "dropped", reason="lost")
        elif state is None:
            return
        elif state.state in (STATE_OFF, STATE_UNAVAILABLE):
            settle(upload, "dropped", reason="lost")
        elif state.state == STATE_ON and not self._sent_pictures.is_sending(
            upload.device_id
        ):
            # While an upload is on its way, its picture may be the one that waits now.
            queued_at = as_moment(state.attributes.get("queued_at"))
            if queued_at is not None and not upload.was_queued_at(queued_at):
                settle(upload, "dropped", reason="replaced")


@callback
def async_watch_deliveries(hass: HomeAssistant) -> None:
    """Follow every picture that waits. This only listens and never sends."""
    watcher = _Watcher(hass)
    hass.data[DOMAIN].sent_pictures.async_listen(watcher.note_upload)
    for event_type in (EVENT_CONTENT_DELIVERED, EVENT_CONTENT_EXPIRED):
        hass.bus.async_listen(event_type, watcher.note_event)
    async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, watcher.note_entry)
