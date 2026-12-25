"""When a picture last got to each display, and its last sends, after a restart too."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Final

from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER
from .delivery_record import as_moment
from .send_failures import DisplayFailures, restored_failures
from .send_history import restored
from .send_log import SendLog

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .delivery_record import Delivery

DELIVERIES_KEY: Final = f"{DOMAIN}.deliveries"
DELIVERIES_VERSION: Final = 1
# A change is written soon, but the next ones only after a while: a display on USB can
# be updated each minute, and the file may be on an SD card. Home Assistant also writes
# what is left when it stops, so only a crash loses something. It must not leave
# anything wrong behind: a send that still goes on then, or waits for its display, may
# have got there meanwhile. So the file has a send only once it has its result.
SAVE_DELAY: Final = timedelta(seconds=10)
SAVE_INTERVAL: Final = timedelta(minutes=15)


def _stored_time(entry: object) -> datetime | None:
    """Return the time in a stored entry, or None if it has none that can be read."""
    text = entry.get("lastDeliveredAt") if isinstance(entry, dict) else None
    return as_moment(text) if isinstance(text, str) else None


def _stored_at(data: object) -> datetime | None:
    """Return when the file was written, or None if it does not say so."""
    text = data.get("storedAt") if isinstance(data, dict) else None
    return as_moment(text) if isinstance(text, str) else None


def _stored_sends(entry: object) -> list[Any]:
    """Return the last sends in a stored entry. Before 15.5 there were none."""
    sends = entry.get("sends", []) if isinstance(entry, dict) else []
    # Something else is one send that cannot be read.
    return sends if isinstance(sends, list) else [sends]


class DeliveryTimes:
    """
    Remembers the times from which the minimum interval of each display counts.

    Without the file every restart would shorten the interval. It is only a help: what
    cannot be read counts as if nothing was ever delivered. The log says so then, and
    the next save leaves it out.

    The log of the last sends is in the same file, so that one write is enough.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know of no delivery."""
        self._hass = hass
        self._store = Store[dict[str, Any]](hass, DELIVERIES_VERSION, DELIVERIES_KEY)
        self._times: dict[str, datetime] = {}
        self._is_save_planned = False
        self._saved_at: datetime | None = None
        self.send_log = SendLog(self.plan_save)
        # When the file was written that was read at the start. Home Assistant ran
        # until then at least.
        self.stored_at: datetime | None = None
        # Kept by `UpdateProblems`.
        self.failures: dict[str, DisplayFailures] = {}

    async def async_load(self) -> None:
        """Read what was stored."""
        try:
            data = await self._store.async_load()
        except Exception as err:  # noqa: BLE001 - whatever is wrong with the file
            LOGGER.warning(
                "Could not read when displays were last updated. Studio begins anew, "
                "also with the last sends of each display: %s",
                err,
            )
            return
        if data is None:
            return
        self.stored_at = _stored_at(data)
        displays = data.get("displays") if isinstance(data, dict) else None
        entries = displays if isinstance(displays, dict) else {}
        times = {device_id: _stored_time(entry) for device_id, entry in entries.items()}
        self._times = {
            device_id: moment for device_id, moment in times.items() if moment
        }
        self._load_sends(entries)
        self._load_failures(entries)
        # A display that never got a picture has no time.
        unreadable = [
            device_id
            for device_id, entry in entries.items()
            if device_id not in self._times
            and not (
                isinstance(entry, dict)
                and "sends" in entry
                and "lastDeliveredAt" not in entry
            )
        ]
        if displays is not entries or unreadable:
            LOGGER.warning(
                "Not every time at which a display was last updated could be read. "
                "Those displays can be updated at once, and their last sends may be "
                "gone too"
            )

    def _load_sends(self, entries: dict[str, Any]) -> None:
        """Read the last sends, and leave out what is damaged."""
        now = dt_util.utcnow()
        damaged = 0
        for device_id, entry in entries.items():
            stored = _stored_sends(entry)
            sends = [restored(value, device_id, now) for value in stored]
            readable = [send for send in sends if send is not None]
            damaged += len(sends) - len(readable)
            if readable:
                self.send_log.restore(device_id, readable)
            if any(send.as_dict() not in stored for send in readable):
                # The restart ended it, and that has a time now.
                self.plan_save()
        if damaged:
            LOGGER.warning(
                "%d of the last sends to displays could not be read. Studio no longer "
                "shows them",
                damaged,
            )

    def _load_failures(self, entries: dict[str, Any]) -> None:
        """Read since when displays could not be updated, and leave out the damaged."""
        damaged = 0
        for device_id, entry in entries.items():
            failures = restored_failures(entry if isinstance(entry, dict) else {})
            if failures is None:
                damaged += 1
            elif failures != DisplayFailures():
                self.failures[device_id] = failures
        if damaged:
            LOGGER.warning(
                "The failures of %d displays could not be read. Studio counts anew",
                damaged,
            )

    def last(self, device_id: str) -> datetime | None:
        """
        Return when a picture last got to a display.

        A time that lies ahead becomes the present once and for all: the clock went
        back, and the display must not wait until it has caught up.
        """
        moment = self._times.get(device_id)
        now = dt_util.utcnow()
        if moment is not None and moment > now:
            moment = self._times[device_id] = now
        return moment

    @callback
    def note(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Take in what became of a picture."""
        if delivery.counts_from is None:
            return
        last = self.last(delivery.device_id)
        if last is None or delivery.counts_from > last:
            self._times[delivery.device_id] = delivery.counts_from
            self.plan_save()

    @callback
    def note_stop(self) -> None:
        """Let Home Assistant write the sends without a result too, when it stops."""
        self.plan_save()

    @callback
    def plan_save(self) -> None:
        """Write the file soon, or later if that was done a short time ago."""
        if self._is_save_planned:
            return
        self._is_save_planned = True
        delay = SAVE_DELAY
        if self._saved_at is not None:
            # The clock may have gone back meanwhile.
            passed = abs(dt_util.utcnow() - self._saved_at)
            delay = max(delay, SAVE_INTERVAL - passed)
        self._store.async_delay_save(self._data, delay.total_seconds())

    def _data(self) -> dict[str, Any]:
        """Return what is written now, without displays that were removed."""
        self._is_save_planned = False
        now = self._saved_at = dt_util.utcnow()
        devices = dr.async_get(self._hass)
        device_ids = dict.fromkeys(
            [*self._times, *self.send_log.displays(), *self.failures]
        )
        return {
            "storedAt": now.isoformat(),
            "displays": {
                device_id: self._entry(device_id)
                for device_id in device_ids
                if devices.async_get(device_id) is not None
            },
        }

    def _entry(self, device_id: str) -> dict[str, Any]:
        moment = self._times.get(device_id)
        # A stop ends those that are open, see `restored`. A crash does so unseen.
        sends = [
            send
            for send in self.send_log.sends(device_id)
            if self._hass.is_stopping or not send.is_open
        ]
        failures = self.failures.get(device_id, DisplayFailures())
        return {
            **({"lastDeliveredAt": moment.isoformat()} if moment else {}),
            # In the order in which they began.
            "sends": [send.as_dict() for send in reversed(sends)],
            **failures.as_dict(),
        }
