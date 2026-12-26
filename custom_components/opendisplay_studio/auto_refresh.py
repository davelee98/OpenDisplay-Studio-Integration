"""Keep the displays up to date that the user chose, from the start of Studio on."""

from __future__ import annotations

from collections import defaultdict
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
from .refresh_rules import DisplayRetries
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
    Has a `DisplayRefresher` for each display that is kept up to date, or has a rule.

    It sends the dashboard that `RunningRules` says. While a rule takes the place of
    another dashboard, the refresher of that one rests and only notes what changes.

    Nothing of this is stored but the schedules and what runs. After a restart every
    display is due once, because nobody saw what changed meanwhile.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Refresh nothing yet."""
        self._hass = hass
        self._refreshers: dict[str, DisplayRefresher] = {}
        # Those of the dashboards that come back when a rule ends, by dashboard ID.
        self._resting: defaultdict[str, dict[str, DisplayRefresher]] = defaultdict(dict)
        # When displays were drawn whose refresher ended. The next one goes on from it.
        self._drawn_at: dict[str, datetime | None] = {}
        # They belong to a display and not to the refresher of a dashboard.
        self._retries: defaultdict[str, DisplayRetries] = defaultdict(DisplayRetries)
        self._stops: list[CALLBACK_TYPE] = []
        self._is_ready = False
        # When the refreshing begins, once Home Assistant has started.
        self._begins_at: datetime | None = None
        # The displays that did not wait for that, because a trigger fired.
        self._begun_early: set[str] = set()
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
        if self._is_ready or not self._stops or not self._is_wanted(device_id):
            return None
        target = self._studio.running_rules.target(device_id)
        return target and Waiting("starting", target.dashboard_id, self._begins_at)

    def retries_of(self, device_id: str) -> DisplayRetries:
        """Return the failures of a display, for all its refreshers."""
        return self._retries[device_id]

    def waits_for_others(self, device_id: str) -> bool:
        """Return whether a display would get its picture now but for other displays."""
        refresher = self._refreshers.get(device_id)
        return refresher is not None and refresher.waits_for_others

    def _is_wanted(self, device_id: str) -> bool:
        """Return whether Studio sends to a display by itself."""
        is_automatic = device_id in self._studio.schedules.automatic()
        return is_automatic or self._studio.running_rules.decides_about(device_id)

    @callback
    def start(self) -> None:
        """Begin once Home Assistant has started and its entities had time to come."""
        studio = self._studio
        studio.running_rules.open()
        self._stops = [
            studio.running_rules.async_listen(self._note_rules),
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
        studio.armed_rules.start()

    @callback
    def stop(self) -> None:
        """Refresh nothing any more, and leave no timer and no listener."""
        for stop in self._stops:
            stop()
        self._stops = []
        self._studio.armed_rules.stop()
        self._studio.running_rules.close()
        for device_id in list(self._refreshers):
            self._stop_one(device_id)
        self._is_ready = False
        self._begins_at = None
        self._begun_early.clear()
        self._listeners.tell()

    @callback
    def _note_started(self, _hass: HomeAssistant) -> None:
        @callback
        def begin(_now: datetime) -> None:
            self._begin()

        self._begins_at = dt_util.utcnow() + START_TIME
        self._stops.append(async_call_later(self._hass, START_TIME, begin))
        self._note_schedules()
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
        # Somebody may have asked again for the picture that is there.
        self._studio.running_rules.check_change(device_id)
        for refresher in self._refreshers_of(device_id):
            if refresher.dashboard_id != dashboard.get("id"):
                continue
            if self._studio.dashboards.get(refresher.dashboard_id) == dashboard:
                refresher.note_sent(compiled, begun_at, outcome)

    def _refreshers_of(self, device_id: str) -> list[DisplayRefresher]:
        """Return the refresher of a display, and those that rest."""
        refresher = self._refreshers.get(device_id)
        resting = self._resting.get(device_id, {}).values()
        return [*([refresher] if refresher else []), *resting]

    @callback
    def _note_choice(self, device_id: str) -> None:
        """Take in what the user changed for a display."""
        self._studio.running_rules.look_again(device_id)
        self._note_schedules("chosen")

    @callback
    def _note_rules(self, device_id: str) -> None:
        """Show what a rule wants, or what comes after it."""
        if device_id in self._studio.schedules.all():
            self._note_schedules("returned")

    @callback
    def _note_schedules(self, cause: CauseKind = "start") -> None:
        """
        Have a refresher for each display that is there and wants one.

        `cause` is why a new one draws at first.
        """
        self._update_refreshers(cause)
        self._look_at_all()

    def _update_refreshers(self, cause: CauseKind) -> None:
        rules = self._studio.running_rules
        wanted = {
            device_id: target
            for device_id in self._studio.schedules.all()
            if self._may_begin(device_id)
            and self._is_wanted(device_id)
            and display_name(self._hass, device_id) is not None
            and (target := rules.target(device_id)) is not None
        }
        for device_id in list(self._refreshers):
            if device_id not in wanted:
                self._stop_one(device_id)
        for device_id, target in wanted.items():
            self._follow(device_id, target.dashboard_id, Cause(cause))

    def _may_begin(self, device_id: str) -> bool:
        """
        Return whether something may go out to a display already.

        After the start of Home Assistant only what a trigger wants at once does not
        wait. What comes after that does not either.
        """
        if self._is_ready or device_id in self._begun_early:
            return True
        change = self._studio.running_rules.change(device_id)
        if (
            self._begins_at is None
            or change is None
            or not change.has_fired
            or not change.is_hurried
        ):
            return False
        self._begun_early.add(device_id)
        return True

    def _follow(self, device_id: str, dashboard_id: str, cause: Cause) -> None:
        """Have the refresher of the dashboard that a display should show now."""
        refresher = self._refreshers.get(device_id)
        rules = self._studio.running_rules
        resting = self._resting[device_id]
        is_automatic = device_id in self._studio.schedules.automatic()
        if refresher is not None and refresher.dashboard_id != dashboard_id:
            change = rules.change(device_id)
            if change is None or not change.is_next_turn:
                self._retries[device_id].forget()
            self._drawn_at[device_id] = refresher.drawn_at
            refresher.rest()
            resting[refresher.dashboard_id] = self._refreshers.pop(device_id)
            refresher = None
        if refresher is None:
            refresher = resting.pop(dashboard_id, None)
            if refresher is not None:
                refresher.wake()
        for lost_id in resting.keys() - rules.may_return(device_id):
            resting.pop(lost_id).stop()
        if refresher is None:
            refresher = DisplayRefresher(
                self._hass, device_id, dashboard_id, cause, self._listeners.tell
            )
            refresher.is_automatic = is_automatic
            refresher.drawn_at = self._drawn_at.pop(device_id, None)
        self._refreshers[device_id] = refresher
        for one in self._refreshers_of(device_id):
            one.note_automatic(is_automatic=is_automatic)

    def _stop_one(self, device_id: str) -> None:
        refresher = self._refreshers.pop(device_id)
        self._retries.pop(device_id, None)
        self._drawn_at[device_id] = refresher.drawn_at
        for one in (refresher, *self._resting.pop(device_id, {}).values()):
            one.stop()

    @callback
    def _note_settings(self, device_id: str, change: SettingsChange) -> None:
        """Draw anew if the user changed something that the picture shows now."""
        if change == "battery_mark":
            battery = self._studio.display_batteries.get(device_id)
            if battery is None or not battery.is_low:
                return
        for refresher in self._refreshers_of(device_id):
            refresher.draw_anew(Cause(change))

    @callback
    def _note_dashboards(self) -> None:
        # A rule may have lost its dashboard, or got it back.
        self._studio.running_rules.look_at_all()
        self._update_refreshers("returned")
        for device_id in list(self._refreshers):
            for refresher in self._refreshers_of(device_id):
                refresher.note_dashboards()

    @callback
    def _note_delivery(self, delivery: Delivery, has_ended_waiting: bool) -> None:  # noqa: FBT001
        schedule = self._studio.schedules.get(delivery.device_id)
        if delivery.counts_from is not None and schedule and schedule.uses_list:
            # Whoever sent it, the display works. Until an earlier failure would be
            # tried again, the turn of the next dashboard could be over.
            self._retries[delivery.device_id].forget()
        if has_ended_waiting:
            for refresher in self._refreshers_of(delivery.device_id):
                refresher.note_delivery(delivery)

    @callback
    def _note_entry(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        """Look again when a display was loaded, or can no longer be reached."""
        if entry.domain == OPENDISPLAY_DOMAIN:
            # It may have another size now.
            self._studio.running_rules.look_at_all()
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
