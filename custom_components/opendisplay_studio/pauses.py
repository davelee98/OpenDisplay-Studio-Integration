"""Which displays are paused, and until when, in a file beside the dashboards."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.core import HassJob, callback
from homeassistant.helpers.event import async_call_later
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LONGEST_TIMER
from .delivery_record import as_moment
from .display_entries import DisplayEntries, EntryKind
from .send_rules import Paused
from .validation import fail, integer

if TYPE_CHECKING:
    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

# How long a pause with an end can be, in minutes.
PAUSE_MINUTES: Final = (1, 30 * 24 * 60)


def parse_pause(display: str, value: object) -> Paused:
    """Return the pause in a stored entry, or raise what is wrong with it."""
    if not isinstance(value, dict) or "until" not in value:
        fail(f"{display}: the pause must be an object with until")
    until = value["until"]
    if until is None:
        return Paused(None)
    moment = as_moment(until) if isinstance(until, str) else None
    if moment is None:
        fail(f"{display}: until must be a time with a time zone, or null")
    return Paused(moment)


PAUSES: Final = EntryKind(
    name="pauses",
    parse=parse_pause,
    damaged_entry=(
        "A pause cannot be used. It is kept unchanged, and the display is not paused"
    ),
    damaged_file=(
        "Could not read which displays are paused. No display counts as paused"
    ),
)
PAUSES_KEY: Final = f"{DOMAIN}.{PAUSES.name}"


class Pauses(DisplayEntries[Paused]):
    """
    Keeps which displays only a person may update.

    A pause whose end has passed is over, but it stays in the file. So a clock that is
    wrong for a minute after the start does not end a pause for good.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no pause."""
        super().__init__(hass, PAUSES)
        # What the listeners know.
        self._told: dict[str, Paused] = {}
        self._cancel_timer: CALLBACK_TYPE | None = None
        # The first listener, so that the others find everything up to date.
        self.async_listen(self._note_change)

    @override
    async def async_load(self) -> None:
        """Read what was stored, and wait for the next end."""
        await super().async_load()
        for device_id in self._entries:
            self._note(device_id)
        self._plan_look()

    def current(self, device_id: str) -> Paused | None:
        """Return the pause of a display, or None if it has none now."""
        paused = self.get(device_id)
        if paused is None or paused.until is None:
            return paused
        return paused if paused.until > dt_util.utcnow() else None

    def describe(self, device_id: str) -> dict[str, Any]:
        """Return what the panel is told about the pause of a display."""
        paused = self.current(device_id)
        if paused is None:
            return {"pause": None}
        return {"pause": {"until": paused.until and paused.until.isoformat()}}

    async def async_pause(self, device_id: str, name: str, minutes: object) -> None:
        """
        Pause a display for some minutes, or until it is resumed if they are None.

        That takes the place of the pause it has. `name` is that of the display, for the
        error. Raises what is wrong with the minutes, or that it could not be stored.
        """
        length = (
            None
            if minutes is None
            else timedelta(minutes=integer(minutes, f"{name}: minutes", *PAUSE_MINUTES))
        )

        def change(_stored: object) -> dict[str, Any]:
            until = None if length is None else dt_util.utcnow() + length
            return {"until": until and until.isoformat()}

        await self._async_store(device_id, name, change)

    async def async_resume(self, device_id: str, name: str) -> None:
        """End the pause of a display, or raise that this could not be stored."""
        await self._async_store(device_id, name, lambda _stored: None)

    def _note_change(self, device_id: str) -> None:
        self._note(device_id)
        self._plan_look()

    def _note(self, device_id: str) -> bool:
        """Take in whether a display is paused now, and return whether that is new."""
        paused = self.current(device_id)
        if paused == self._told.get(device_id):
            return False
        if paused is None:
            del self._told[device_id]
        else:
            self._told[device_id] = paused
        return True

    def _plan_look(self) -> None:
        """
        Look at the next end again.

        The clock can jump, also back behind an end that has passed. So nothing waits
        for longer than `LONGEST_TIMER` as long as any end is stored.
        """
        if self._cancel_timer is not None:
            self._cancel_timer()
            self._cancel_timer = None
        ends = [paused.until for paused in self._entries.values() if paused.until]
        if not ends:
            return
        now = dt_util.utcnow()
        waits = [end - now for end in ends if end > now]
        self._cancel_timer = async_call_later(
            self._hass,
            min([*waits, LONGEST_TIMER]),
            HassJob(self._look, cancel_on_shutdown=True),
        )

    @callback
    def _look(self, _now: datetime) -> None:
        self._cancel_timer = None
        changed = [device_id for device_id in self._entries if self._note(device_id)]
        self._plan_look()
        for device_id in changed:
            self._listeners.tell(device_id)
