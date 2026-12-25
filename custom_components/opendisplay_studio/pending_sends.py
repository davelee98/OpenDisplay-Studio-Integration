"""The sends of automations that came too early, one for each display."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta
from typing import TYPE_CHECKING, Final, Literal, cast

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import async_call_later
from homeassistant.util import dt as dt_util

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER
from .devices import display_name, loaded_display
from .listeners import Listeners
from .rendering import OdlRenderError
from .send_checks import check_display, ready_dashboard
from .send_rules import Paused, Wait
from .sending import (
    SendRequest,
    async_send_dashboard,
    decision_for,
    is_overridden,
    log_refused,
    traceback_without_addresses,
    without_addresses,
)
from .turns import Turns

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant

    from . import OpenDisplayStudioData
    from .dashboards import Dashboard
    from .delivery_record import Delivery
    from .send_rules import WaitReason

# How long OpenDisplay may take to load a display again, and Home Assistant Studio.
RELOAD_TIME: Final = timedelta(minutes=1)


@dataclass(slots=True)
class PendingSend:
    """What an automation asked for. The dashboard is read when its time has come."""

    dashboard_id: str
    request: SendRequest
    # The earliest time as far as anybody knows now.
    send_at: datetime = field(default_factory=dt_util.utcnow)
    # Why it waits. `other_display` means that another display has its turn.
    reason: WaitReason | Literal["display_unavailable", "other_display"] = (
        "minimum_interval"
    )


def _has_a_person_sent(delivery: Delivery, waiting: PendingSend) -> bool:
    """Return whether a display got the same dashboard from a person since."""
    return (
        delivery.origin == "person"
        and delivery.counts_from is not None
        and delivery.dashboard_id == waiting.dashboard_id
        and delivery.request > waiting.request.asked
    )


class PendingSends:
    """
    Sends the latest request of an automation once its display may be updated.

    They go one after the other, together with the refreshes of Studio, see `Turns`.

    This is lost on a restart on purpose: a send that was missed is never made up for.
    It lives on when the entry of Studio is only loaded again, which Home Assistant does
    by itself after an entity was enabled.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Wait for nothing."""
        self._hass = hass
        self._pending: dict[str, PendingSend] = {}
        self._timers: dict[str, CALLBACK_TYPE] = {}
        # What ends the time that OpenDisplay gets to load a display again.
        self._reloads: dict[str, CALLBACK_TYPE] = {}
        # Shared with the refreshes. Whoever waits here takes the next turn first.
        self.turns = Turns(hass)
        self.turns.async_listen(self.look_at_all)
        self._listeners = Listeners[str]("Could not tell of a send that waits")
        # The number of the latest request that each display got, or had already.
        self._served: dict[str, int] = {}
        # Whether nothing can wait, because Studio is unloaded or Home Assistant stops.
        self.is_closed = False
        # When Studio was unloaded, as long as it may only be loaded again.
        self._paused_at: datetime | None = None

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    @callback
    def open(self) -> None:
        """Accept sends again after Studio was loaded, and go on with what waits."""
        paused_at, self._paused_at = self._paused_at, None
        self.is_closed = False
        if paused_at is not None and abs(dt_util.utcnow() - paused_at) > RELOAD_TIME:
            self._pending.clear()
        for device_id in self._pending:
            if loaded_display(self._hass, device_id) is None:
                self._allow_reload(device_id)
        self.look_at_all()

    @callback
    def pause(self) -> None:
        """Send nothing until Studio is loaded again. An upload goes on."""
        self._paused_at = dt_util.utcnow()
        self._stop_all()

    @callback
    def close(self) -> None:
        """Forget what waits, and stop what is being drawn. An upload goes on."""
        self._paused_at = None
        self._stop_all()
        self._pending.clear()

    def _stop_all(self) -> None:
        self.is_closed = True
        for timers in (self._timers, self._reloads):
            for cancel_timer in timers.values():
                cancel_timer()
            timers.clear()
        self.turns.stop()
        for device_id in list(self._pending):
            self._listeners.tell(device_id)

    @callback
    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """
        Call `listener` with the ID of each display about which was decided again.

        Returns what stops this.
        """
        return self._listeners.add(listener)

    def get(self, device_id: str) -> PendingSend | None:
        """Return what waits for a display. Nothing does while Studio is unloaded."""
        return None if self.is_closed else self._pending.get(device_id)

    @callback
    def remember(
        self, device_id: str, dashboard_id: str, request: SendRequest
    ) -> datetime | Paused | None:
        """
        Keep a send for later and return when, or None if a later one came before it.

        Nothing is kept for a display that is paused, and the pause is returned.
        Only the latest request of an automation is kept. If one for the same dashboard
        had `force`, the picture is sent even if it is unchanged. If one named the
        dashboard itself, another choice for the display does not drop it.
        """
        if (paused := self._studio.pauses.current(device_id)) is not None:
            return paused
        waiting = self._pending.get(device_id)
        if waiting is not None and waiting.dashboard_id == dashboard_id:
            force = waiting.request.force or request.force
            is_for_usual = waiting.request.is_for_usual and request.is_for_usual
            waiting.request = waiting.request._replace(
                force=force, is_for_usual=is_for_usual
            )
            request = request._replace(force=force, is_for_usual=is_for_usual)
        if waiting is not None and waiting.request.asked > request.asked:
            return None
        if is_overridden(self._hass, device_id, dashboard_id, request):
            return None
        pending = self._pending[device_id] = PendingSend(dashboard_id, request)
        self.look_again(device_id)
        return pending.send_at

    @callback
    def note_served(self, device_id: str, asked: int) -> None:
        """Drop what waits if it is older than this request, and refuse it from now."""
        self._served[device_id] = max(self._served.get(device_id, 0), asked)
        self._forget_older(device_id, asked)

    def is_outdated(self, device_id: str, asked: int) -> bool:
        """Return whether a display got what an automation asked for later than this."""
        return asked < self._served.get(device_id, 0)

    def _forget_older(self, device_id: str, number: int) -> None:
        waiting = self._pending.get(device_id)
        if waiting is not None and waiting.request.asked < number:
            del self._pending[device_id]
            self.look_again(device_id)

    @callback
    def note_change(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Decide again about a display when something happened to its picture."""
        device_id = delivery.device_id
        self._forget_what_a_person_sent(delivery)
        if (
            # `open` gives a display its time when Studio is back.
            not self.is_closed
            and delivery.reason == "lost"
            and device_id in self._pending
            and loaded_display(self._hass, device_id) is None
        ):
            self._allow_reload(device_id)
        self.look_again(device_id)

    def _forget_what_a_person_sent(self, delivery: Delivery) -> None:
        """
        Drop what waits if a person has sent the same dashboard since.

        That counts once the picture is there, or was accepted and nobody can say more.
        One that waits for its display may never arrive.
        """
        waiting = self._pending.get(delivery.device_id)
        if waiting is not None and _has_a_person_sent(delivery, waiting):
            self._forget_older(delivery.device_id, delivery.request)

    def _allow_reload(self, device_id: str) -> None:
        """Send nothing for a while: OpenDisplay is perhaps only loaded again."""

        @callback
        def is_over(_now: datetime) -> None:
            del self._reloads[device_id]
            self.look_again(device_id)

        if cancel_timer := self._reloads.pop(device_id, None):
            cancel_timer()
        self._reloads[device_id] = async_call_later(self._hass, RELOAD_TIME, is_over)

    @callback
    def look_again(self, device_id: str) -> None:
        """Send what waits for a display if it may go now, else wait for its time."""
        self._stop_timer(device_id)
        self._drop_if_paused(device_id)
        pending = self.get(device_id)
        if pending is not None and is_overridden(
            self._hass, device_id, pending.dashboard_id, pending.request
        ):
            del self._pending[device_id]
        elif pending is not None:
            self._send_or_wait(device_id, pending)
        self._listeners.tell(device_id)

    def _drop_if_paused(self, device_id: str) -> None:
        """
        Forget what waits for a display that was paused, and log that.

        Also while Studio is unloaded: the pause may be over when it is loaded again.
        """
        pending = self._pending.get(device_id)
        paused = self._studio.pauses.current(device_id)
        if pending is None or paused is None:
            return
        del self._pending[device_id]
        dashboard = self._saved(pending.dashboard_id)
        log_refused(self._hass, device_id, paused, dashboard, pending.request.why)

    @callback
    def look_at_all(self) -> None:
        """Do the same for each display for which something waits."""
        for device_id in list(self._pending):
            self.look_again(device_id)

    def _send_or_wait(self, device_id: str, pending: PendingSend) -> None:
        if device_id in self._reloads:
            pending.reason = "display_unavailable"
            pending.send_at = dt_util.utcnow() + RELOAD_TIME
            return
        decision = decision_for(self._hass, device_id, "automation")
        if isinstance(decision, Wait):
            pending.reason = decision.reason
            pending.send_at = decision.until
            self._look_again_at(device_id, decision.until)
        elif (turn := self.turns.taken_until()) is not None:
            pending.reason = "other_display"
            self._look_again_at(device_id, turn)
        else:
            self._begin(device_id, pending)

    def _stop_timer(self, device_id: str) -> None:
        if cancel_timer := self._timers.pop(device_id, None):
            cancel_timer()

    def _look_again_at(self, device_id: str, moment: datetime) -> None:
        self._stop_timer(device_id)

        @callback
        def is_due(_now: datetime) -> None:
            self._timers.pop(device_id, None)
            self.look_again(device_id)

        wait = moment - dt_util.utcnow()
        self._timers[device_id] = async_call_later(self._hass, wait, is_due)

    def _begin(self, device_id: str, pending: PendingSend) -> None:
        del self._pending[device_id]
        # It starts in this step, so that a request that comes next has a higher number.
        self.turns.begin(
            self._async_send(device_id, pending),
            f"Send an OpenDisplay Studio dashboard to {device_id} after its interval",
        )

    async def _async_send(self, device_id: str, pending: PendingSend) -> None:
        """
        Read the saved dashboard again, check it like the action does, and send it.

        The automation has ended long ago, so what goes wrong is only in the log.
        """
        name = display_name(self._hass, device_id) or device_id
        request = pending.request._replace(
            waits_again=lambda: self._waits_again(device_id, pending)
        )
        try:
            dashboard = self._checked_dashboard(device_id, pending.dashboard_id)
            sent = await async_send_dashboard(
                self._hass, dashboard, [device_id], request
            )
            sent.delivery_to(device_id)
        except (HomeAssistantError, DashboardCompileError, OdlRenderError) as err:
            LOGGER.warning(
                'Dashboard %s could not be sent to the display "%s" after the wait: %s',
                pending.dashboard_id,
                name,
                without_addresses(err),
            )
        except Exception as err:  # noqa: BLE001 - nobody else would hear of it
            LOGGER.error(
                'Dashboard %s for the display "%s" was lost after the wait:\n%s',
                pending.dashboard_id,
                name,
                traceback_without_addresses(err),
            )

    def _waits_again(self, device_id: str, stopped: PendingSend) -> bool:
        """
        Keep a send whose drawing was stopped by the unload of Studio.

        Returns whether it goes out later, perhaps as one with a request that waits.
        """
        is_over = self.is_closed and self._paused_at is None
        if is_over or self.is_outdated(device_id, stopped.request.asked):
            return False
        latest = self._studio.sent_pictures.latest(device_id)
        if latest is not None and _has_a_person_sent(latest, stopped):
            return False
        self.remember(device_id, stopped.dashboard_id, stopped.request)
        waiting = self._pending.get(device_id)
        return waiting is not None and waiting.dashboard_id == stopped.dashboard_id

    def _checked_dashboard(self, device_id: str, dashboard_id: str) -> Dashboard:
        """Return the dashboard as it is saved now, or raise why it cannot be sent."""
        try:
            dashboard = ready_dashboard(self._studio.dashboards, dashboard_id)
            check_display(self._hass, dashboard, device_id)
        except HomeAssistantError as err:
            log_refused(self._hass, device_id, err, self._saved(dashboard_id))
            raise
        return dashboard

    def _saved(self, dashboard_id: str) -> Dashboard:
        """Return the dashboard for the log, without a name if it was deleted."""
        deleted = {"id": dashboard_id, "name": ""}
        return self._studio.dashboards.get(dashboard_id) or deleted


async def async_pace_sends(hass: HomeAssistant) -> None:
    """Let deliveries decide when automations may send, from the stored ones on."""
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    await studio.delivery_times.async_load()
    studio.update_problems.watch()
    # What was sent, and when it arrived, has to be known before anything decides.
    studio.sent_pictures.async_listen(studio.send_log.note_change)
    studio.sent_pictures.async_listen(studio.delivery_times.note)
    studio.sent_pictures.async_listen(studio.pending_sends.note_change)
    studio.schedules.async_listen(lambda _: studio.pending_sends.look_at_all())
    # It tells the refreshing and the panel in turn.
    studio.pauses.async_listen(studio.pending_sends.look_again)

    @callback
    def note_device(event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        if event.data["action"] == "remove":
            studio.send_log.forget(event.data["device_id"])

    @callback
    def stop(_event: Event) -> None:
        studio.auto_refresh.stop()
        studio.pending_sends.close()
        studio.delivery_times.note_stop()

    hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, note_device)
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, stop)
