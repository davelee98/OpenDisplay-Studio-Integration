"""Keep the displays up to date that the user chose, from the start of Studio on."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Final, cast

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.core import CoreState, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .devices import OPENDISPLAY_DOMAIN, display_name
from .display_refresher import DisplayRefresher, Waiting
from .listeners import Listeners
from .send_history import Cause

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant

    from . import OpenDisplayStudioData
    from .compiler import CompiledDashboard
    from .dashboards import Dashboard
    from .delivery_record import Delivery
    from .display_settings import SettingsChange
    from .send_history import CauseKind
    from .sending import Outcome

# Many entities are not there yet when Home Assistant has started.
START_TIME: Final = timedelta(minutes=2)
LONG_AGO: Final = datetime.min.replace(tzinfo=UTC)


class AutoRefresh:
    """
    Has one `DisplayRefresher` for each display that is kept up to date.

    Nothing of this is stored but the schedules. After a restart every display is due
    once, because nobody saw what changed meanwhile.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Refresh nothing yet."""
        self._hass = hass
        self._refreshers: dict[str, DisplayRefresher] = {}
        # When displays were drawn whose refresher ended. The next one goes on from it.
        self._drawn_at: dict[str, datetime | None] = {}
        self._stops: list[CALLBACK_TYPE] = []
        self._is_ready = False
        # When the refreshing begins, once Home Assistant has started.
        self._begins_at: datetime | None = None
        self._listeners = Listeners[()]("Could not tell why a display waits")

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` when `waiting_for` changes, and return what stops this."""
        return self._listeners.add(listener)

    def waiting_for(self, device_id: str) -> Waiting | None:
        """Return why a display that is due does not get its picture yet."""
        refresher = self._refreshers.get(device_id)
        if refresher is not None:
            return refresher.waiting
        schedule = self._studio.schedules.automatic().get(device_id)
        if schedule is None or self._is_ready or not self._stops:
            return None
        return Waiting("starting", schedule.dashboard_id or "", self._begins_at)

    @callback
    def start(self) -> None:
        """Begin once Home Assistant has started and its entities had time to come."""
        studio = self._studio
        self._stops = [
            studio.schedules.async_listen(self._note_choice),
            studio.display_settings.async_listen_to_changes(self._note_settings),
            studio.dashboards.notify_on_change(self._note_dashboards),
            studio.sent_pictures.async_listen(self._note_delivery),
            studio.pending_sends.async_listen(self._look_again),
            studio.pending_sends.turns.async_listen(self._look_at_all),
            async_dispatcher_connect(
                self._hass, SIGNAL_CONFIG_ENTRY_CHANGED, self._note_entry
            ),
            self._hass.bus.async_listen(
                dr.EVENT_DEVICE_REGISTRY_UPDATED, self._note_device
            ),
        ]
        # While it still starts, `is_running` is true already.
        if self._hass.state is CoreState.running:
            self._begin()
        else:
            self._stops.append(async_at_started(self._hass, self._note_started))

    @callback
    def stop(self) -> None:
        """Refresh nothing any more, and leave no timer and no listener."""
        for stop in self._stops:
            stop()
        self._stops = []
        for device_id in list(self._refreshers):
            self._stop_one(device_id)
        self._is_ready = False
        self._begins_at = None
        self._listeners.tell()

    @callback
    def _note_started(self, _hass: HomeAssistant) -> None:
        @callback
        def begin(_now: datetime) -> None:
            self._begin()

        self._begins_at = dt_util.utcnow() + START_TIME
        self._stops.append(async_call_later(self._hass, START_TIME, begin))
        self._listeners.tell()

    @callback
    def _begin(self) -> None:
        self._is_ready = True
        self._begins_at = None
        self._note_schedules()
        self._listeners.tell()

    @callback
    def note_sent(
        self,
        device_id: str,
        dashboard: Dashboard,
        compiled: CompiledDashboard,
        begun_at: datetime,
        outcome: Outcome,
    ) -> None:
        """
        Take in how any send of a dashboard to a display ended.

        If that is the saved dashboard of the display, it is up to date now, whoever
        sent it. Edits that are not saved do not count.
        """
        refresher = self._refreshers.get(device_id)
        if refresher is None or refresher.dashboard_id != dashboard.get("id"):
            return
        if self._studio.dashboards.get(refresher.dashboard_id) == dashboard:
            refresher.note_sent(compiled, begun_at, outcome)

    @callback
    def _note_choice(self, _device_id: str) -> None:
        """Take in what the user changed for a display."""
        self._note_schedules("chosen")

    @callback
    def _note_schedules(self, cause: CauseKind = "start") -> None:
        """
        Have a refresher for each display that is there and wants one.

        `cause` is why a new one draws at first.
        """
        if not self._is_ready:
            return
        wanted = {
            device_id: schedule
            for device_id, schedule in self._studio.schedules.automatic().items()
            if display_name(self._hass, device_id) is not None
        }
        for device_id, refresher in list(self._refreshers.items()):
            schedule = wanted.get(device_id)
            if schedule is None or schedule.dashboard_id != refresher.dashboard_id:
                self._stop_one(device_id)
        for device_id, schedule in wanted.items():
            if device_id not in self._refreshers:
                refresher = DisplayRefresher(
                    self._hass, device_id, schedule, Cause(cause), self._listeners.tell
                )
                refresher.drawn_at = self._drawn_at.pop(device_id, None)
                self._refreshers[device_id] = refresher
        self._look_at_all()

    def _stop_one(self, device_id: str) -> None:
        refresher = self._refreshers.pop(device_id)
        refresher.stop()
        self._drawn_at[device_id] = refresher.drawn_at

    @callback
    def _note_settings(self, device_id: str, change: SettingsChange) -> None:
        """Draw anew if the user changed something that the picture shows now."""
        if change == "battery_mark":
            battery = self._studio.display_batteries.get(device_id)
            if battery is None or not battery.is_low:
                return
        refresher = self._refreshers.get(device_id)
        if refresher is not None:
            refresher.draw_anew(Cause(change))

    @callback
    def _note_dashboards(self) -> None:
        for refresher in list(self._refreshers.values()):
            refresher.note_dashboards()

    @callback
    def _note_delivery(self, delivery: Delivery, has_ended_waiting: bool) -> None:  # noqa: FBT001
        refresher = self._refreshers.get(delivery.device_id)
        if refresher is not None and has_ended_waiting:
            refresher.note_delivery(delivery)

    @callback
    def _note_entry(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        """Look again when a display was loaded, or can no longer be reached."""
        if entry.domain == OPENDISPLAY_DOMAIN:
            self._note_schedules()

    @callback
    def _note_device(self, event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        """Notice a display that was removed or came back."""
        if self._studio.schedules.get(event.data["device_id"]) is not None:
            self._note_schedules()

    @callback
    def _look_again(self, device_id: str) -> None:
        refresher = self._refreshers.get(device_id)
        if refresher is not None:
            refresher.look_again()

    @callback
    def _look_at_all(self) -> None:
        """Let the display go first that was not drawn for the longest time."""
        for device_id in sorted(self._refreshers, key=self._last_drawn):
            self._look_again(device_id)

    def _last_drawn(self, device_id: str) -> datetime:
        return self._refreshers[device_id].drawn_at or LONG_AGO
