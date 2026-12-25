"""The sends of automations that came too early, one for each display."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, cast

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later
from homeassistant.util import dt as dt_util

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER
from .rendering import OdlRenderError
from .send_checks import check_display, ready_dashboard
from .send_rules import Wait
from .sending import SendRequest, async_send_dashboard, decision_for, without_addresses

if TYPE_CHECKING:
    import asyncio
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant

    from . import OpenDisplayStudioData
    from .delivery_record import Delivery


@dataclass(slots=True)
class PendingSend:
    """What an automation asked for. The dashboard is read when its time has come."""

    dashboard_id: str
    request: SendRequest
    # The earliest time as far as anybody knows now.
    send_at: datetime = field(default_factory=dt_util.utcnow)


class PendingSends:
    """
    Sends the latest request of an automation once its display may be updated.

    This is lost on a restart on purpose: a send that was missed is never made up for.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Wait for nothing."""
        self._hass = hass
        self._pending: dict[str, PendingSend] = {}
        self._timers: dict[str, CALLBACK_TYPE] = {}
        self._running: dict[str, asyncio.Task[None]] = {}
        # Whether nothing can wait, because Studio is unloaded or Home Assistant stops.
        self.is_closed = False

    @callback
    def open(self) -> None:
        """Accept sends again after Studio was loaded."""
        self.is_closed = False

    @callback
    def close(self) -> None:
        """Forget what waits, and stop what is being drawn. An upload goes on."""
        self.is_closed = True
        self._pending.clear()
        for cancel_timer in self._timers.values():
            cancel_timer()
        self._timers.clear()
        for task in self._running.values():
            task.cancel()

    def get(self, device_id: str) -> PendingSend | None:
        """Return what waits for a display."""
        return self._pending.get(device_id)

    @callback
    def remember(
        self, device_id: str, dashboard_id: str, request: SendRequest
    ) -> datetime | None:
        """
        Keep a send for later and return when, or None if a later one waits already.

        Only the latest request of an automation is kept. If one for the same dashboard
        had `force`, the picture is sent even if it is unchanged.
        """
        waiting = self._pending.get(device_id)
        if waiting is not None and waiting.dashboard_id == dashboard_id:
            force = waiting.request.force or request.force
            waiting.request = waiting.request._replace(force=force)
            request = request._replace(force=force)
        if waiting is not None and waiting.request.asked > request.asked:
            return None
        pending = self._pending[device_id] = PendingSend(dashboard_id, request)
        self.look_again(device_id)
        return pending.send_at

    @callback
    def forget_older(self, device_id: str, dashboard_id: str, number: int) -> None:
        """Drop what waits if a person has sent the same dashboard since."""
        waiting = self._pending.get(device_id)
        if (
            waiting is not None
            and waiting.dashboard_id == dashboard_id
            and waiting.request.asked < number
        ):
            del self._pending[device_id]
            self.look_again(device_id)

    @callback
    def note_change(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Decide again about a display when something happened to its picture."""
        self.look_again(delivery.device_id)

    @callback
    def look_again(self, device_id: str) -> None:
        """Send what waits for a display if it may go now, else wait for its time."""
        if cancel_timer := self._timers.pop(device_id, None):
            cancel_timer()
        pending = self._pending.get(device_id)
        if pending is None:
            return
        decision = decision_for(self._hass, device_id, "automation")
        if isinstance(decision, Wait):
            pending.send_at = decision.until
        # Whatever came while the one before is drawn has its turn after that.
        if device_id in self._running:
            return
        if not isinstance(decision, Wait):
            self._begin(device_id, pending)
            return

        @callback
        def is_due(_now: datetime) -> None:
            self._timers.pop(device_id, None)
            self.look_again(device_id)

        wait = decision.until - dt_util.utcnow()
        self._timers[device_id] = async_call_later(self._hass, wait, is_due)

    def _begin(self, device_id: str, pending: PendingSend) -> None:
        del self._pending[device_id]
        task = self._running[device_id] = self._hass.async_create_background_task(
            self._async_send(device_id, pending),
            f"Send an OpenDisplay Studio dashboard to {device_id} after its interval",
            eager_start=False,
        )

        @callback
        def note_end(_task: asyncio.Task[None]) -> None:
            del self._running[device_id]
            self.look_again(device_id)

        task.add_done_callback(note_end)

    async def _async_send(self, device_id: str, pending: PendingSend) -> None:
        """
        Read the saved dashboard again, check it like the action does, and send it.

        The automation has ended long ago, so what goes wrong is only in the log.
        """
        studio = cast("OpenDisplayStudioData", self._hass.data[DOMAIN])
        try:
            dashboard = ready_dashboard(studio.dashboards, pending.dashboard_id)
            check_display(self._hass, dashboard, device_id)
            sent = await async_send_dashboard(
                self._hass, dashboard, [device_id], pending.request
            )
            sent.delivery_to(device_id)
        except (HomeAssistantError, DashboardCompileError, OdlRenderError) as err:
            LOGGER.warning(
                "A dashboard that an automation sent could not be sent after the wait: "
                "%s",
                without_addresses(err),
            )
        except Exception:  # noqa: BLE001 - nobody else would hear of it
            LOGGER.exception("A dashboard that an automation sent was lost")


async def async_pace_sends(hass: HomeAssistant) -> None:
    """Let deliveries decide when automations may send, from the stored ones on."""
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    await studio.delivery_times.async_load()
    # The time of a delivery has to be known before anything decides about it.
    studio.sent_pictures.async_listen(studio.delivery_times.note)
    studio.sent_pictures.async_listen(studio.pending_sends.note_change)

    @callback
    def stop(_event: Event) -> None:
        studio.pending_sends.close()

    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, stop)
