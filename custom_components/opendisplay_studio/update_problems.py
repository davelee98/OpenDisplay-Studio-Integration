"""
Tell the user in Home Assistant when a display could not be updated for a day.

It only listens to the sends of Studio and never changes one. There is no timer: Studio
tries again and again, and each failure is an occasion to look at the time.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, cast

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .devices import OPENDISPLAY_DOMAIN, display_name, list_known_displays
from .schedules import Schedule
from .send_failures import KINDS, DisplayFailures, Failing, longest_pause
from .send_log import harmless

if TYPE_CHECKING:
    from datetime import datetime, timedelta

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import Event, HomeAssistant

    from . import OpenDisplayStudioData
    from .delivery_record import Delivery
    from .send_history import LoggedSend


def _issue_id(device_id: str) -> str:
    return f"cannot_update_{device_id}"


class UpdateProblems:
    """
    Follows the failures of each display, and has an issue for those that last.

    What it knows is stored with the times of the deliveries, so a restart of Home
    Assistant does not begin the day again.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know of no problem."""
        self._hass = hass
        # What each display was meant to show, to notice another choice.
        self._schedules: dict[str, Schedule] = {}

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    @property
    def _failures(self) -> dict[str, DisplayFailures]:
        return self._studio.delivery_times.failures

    @callback
    def watch(self) -> None:
        """Begin with what was stored, once that was read."""
        studio = self._studio
        self._schedules = studio.schedules.all()
        studio.send_log.async_listen_to_ends(self._note_end)
        studio.sent_pictures.async_listen(self._note_delivery)
        studio.schedules.async_listen(self._note_choice)
        self._hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, self._note_device)
        async_dispatcher_connect(
            self._hass, SIGNAL_CONFIG_ENTRY_CHANGED, self._note_entry
        )
        now = dt_util.utcnow()
        for device_id, failures in list(self._failures.items()):
            failures.note_start(now, studio.delivery_times.stored_at)
            self._forget_lost(device_id)
            is_old = not self._is_automatic(device_id) and failures.is_over(
                now, self._pause(device_id)
            )
            if is_old:
                # Nobody asks for pictures any more, so nothing would ever end it.
                self._forget(device_id)
            else:
                # The display may have been removed meanwhile.
                self._look_again(device_id)

    def _is_automatic(self, device_id: str) -> bool:
        return device_id in self._studio.schedules.automatic()

    def _pause(self, device_id: str) -> timedelta:
        return longest_pause(is_automatic=self._is_automatic(device_id))

    @callback
    @harmless
    def note_failure(
        self,
        device_id: str,
        begun_at: datetime,
        reason: str,
        words: str | None = None,
    ) -> None:
        """Note that a display did not get a picture that it should have now."""
        if (
            reason not in KINDS
            or self._hass.is_stopping
            or not self._is_known(device_id)
        ):
            return
        arrived_at = self._studio.delivery_times.last(device_id)
        if arrived_at is not None and begun_at < arrived_at:
            # Something newer got there meanwhile.
            return
        failures = self._failures.setdefault(device_id, DisplayFailures())
        failures.note_failure(
            dt_util.utcnow(), begun_at, self._pause(device_id), reason, words
        )
        self._report(device_id, failures)

    def _report(self, device_id: str, failures: DisplayFailures) -> None:
        """Tell the user if it is time, and store what is new."""
        now = dt_util.utcnow()
        is_reported = failures.is_worth_telling(
            now, is_automatic=self._is_automatic(device_id)
        )
        if failures.failing is not None and is_reported:
            failures.failing = failures.failing._replace(is_reported=True)
        if failures.needs_storing(now):
            self._studio.delivery_times.plan_save()
        self._show(device_id)

    @callback
    def _note_end(self, send: LoggedSend) -> None:
        """Take in the result of a send, whoever asked for it."""
        if send.reason == "lost":
            self._forget_lost(send.device_id)
        elif send.result in ("failed", "dropped") and send.reason is not None:
            self.note_failure(send.device_id, send.at, send.reason, send.words)
        elif send.result == "unchanged" and send.reason is None:
            # The display shows just what it should.
            self._forget(send.device_id)

    @callback
    def _note_delivery(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Take in that a picture got there, or waits for the sleeping display."""
        device_id = delivery.device_id
        if delivery.counts_from is not None:
            self._forget(device_id)
        elif delivery.reason == "replaced":
            self._note_replaced(delivery)
        elif delivery.status == "queued" and delivery.expires_at is not None:
            failures = self._failures.setdefault(device_id, DisplayFailures())
            if failures.note_waiting(
                dt_util.utcnow(),
                delivery.started_at,
                self._pause(device_id),
                delivery.expires_at,
            ):
                self._report(device_id, failures)

    def _note_replaced(self, delivery: Delivery) -> None:
        """
        Do not count on a picture whose place was taken by another sender.

        Nobody tells Studio when the display wakes up for that one.
        """
        failures = self._failures.get(delivery.device_id)
        latest = self._studio.sent_pictures.latest(delivery.device_id)
        if failures is not None and latest is delivery:
            failures.first_waiting = None

    @callback
    def _note_choice(self) -> None:
        """Begin again for another dashboard, or with the refreshing or its end."""
        before, self._schedules = self._schedules, self._studio.schedules.all()
        for device_id in list(self._failures):
            old = before.get(device_id, Schedule())
            new = self._schedules.get(device_id, Schedule())
            was_switched = old.is_automatic != new.is_automatic
            if was_switched or old.dashboard_id != new.dashboard_id:
                self._forget(device_id)

    @callback
    def _note_device(self, event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        """Notice a display that was removed or has another name."""
        self._look_again(event.data["device_id"])

    @callback
    def _note_entry(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        """Notice a display or Studio itself that was removed, disabled or ignored."""
        if entry.domain in (DOMAIN, OPENDISPLAY_DOMAIN):
            for device_id in list(self._failures):
                self._look_again(device_id)

    def _look_again(self, device_id: str) -> None:
        if self._is_known(device_id):
            self._show(device_id)
        else:
            self._forget(device_id)

    def _is_known(self, device_id: str) -> bool:
        """Return whether the display is set up, and neither ignored nor disabled."""
        displays = list_known_displays(self._hass)
        return any(display["deviceId"] == device_id for display in displays)

    def _forget_lost(self, device_id: str) -> None:
        """
        Do not count on a picture that OpenDisplay forgot when it was loaded again.

        The refreshing always sends another one soon, and then the wait goes on.
        """
        failures = self._failures.get(device_id)
        if failures is not None and not self._is_automatic(device_id):
            failures.note_lost()

    def _forget(self, device_id: str) -> None:
        """Begin again: the display was updated, or that is no longer wanted."""
        if self._failures.pop(device_id, None) is not None:
            self._studio.delivery_times.plan_save()
        ir.async_delete_issue(self._hass, DOMAIN, _issue_id(device_id))

    def _show(self, device_id: str) -> None:
        """Have an issue for a display if there is something to tell, else none."""
        failures = self._failures.get(device_id)
        failing = failures and failures.failing
        entries = self._hass.config_entries.async_entries(
            DOMAIN, include_disabled=False
        )
        if not failing or not failing.is_reported or not entries:
            ir.async_delete_issue(self._hass, DOMAIN, _issue_id(device_id))
            return
        ir.async_create_issue(
            self._hass,
            DOMAIN,
            _issue_id(device_id),
            is_fixable=False,
            severity=ir.IssueSeverity.WARNING,
            **self._text(device_id, failing),
        )

    def _text(self, device_id: str, failing: Failing) -> dict[str, Any]:
        """Return which text the user gets, and what is filled in."""
        since = dt_util.as_local(failing.since)
        placeholders = {
            "display": display_name(self._hass, device_id) or device_id,
            "since": since.strftime("%Y-%m-%d %H:%M"),
            "page": f"/config/devices/device/{device_id}",
        }
        if failing.words:
            placeholders["words"] = failing.words
        kind = KINDS[failing.reason]
        if kind == "failed" and not failing.words:
            kind = "unknown"
        return {
            "translation_key": f"cannot_update_{kind}",
            "translation_placeholders": placeholders,
        }
