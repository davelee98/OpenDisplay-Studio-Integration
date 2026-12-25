"""What the user decided for each display, in a file beside the dashboards."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from homeassistant.helpers.storage import Store

from .const import DOMAIN, LOGGER
from .listeners import Listeners
from .stored_file import SaveUnconfirmedError, async_save_confirmed
from .validation import DashboardValidationError

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

ENTRIES_VERSION: Final = 1


class EntryKind[Entry](NamedTuple):
    """What one of these files holds."""

    # The name of the file, also in errors.
    name: str
    # Returns the entry of a display, given what to call it, or raises what is wrong.
    parse: Callable[[str, object], Entry]
    # What the log says when an entry or the whole file cannot be used.
    damaged_entry: str
    damaged_file: str


def _put[Value](values: dict[str, Value], key: str, value: Value | None) -> None:
    """Set a value, or take it out if it is None."""
    if value is None:
        values.pop(key, None)
    else:
        values[key] = value


class DisplayEntries[Entry]:
    """
    Keeps one entry for each display.

    An entry that cannot be used is kept as it is and does nothing until the user
    changes something for the display. That starts from nothing. A file that cannot be
    read is never written over.
    """

    def __init__(self, hass: HomeAssistant, kind: EntryKind[Entry]) -> None:
        """Know no entry."""
        self._hass = hass
        self._kind = kind
        self._store: Store[dict[str, Any]] = Store(
            hass, ENTRIES_VERSION, f"{DOMAIN}.{kind.name}", atomic_writes=True
        )
        self._data: dict[str, Any] = {"displays": {}}
        self._is_readable = True
        self._entries: dict[str, Entry] = {}
        self._errors: dict[str, str] = {}
        self._lock = asyncio.Lock()
        self._listeners = Listeners[str](f"Could not tell of a change of {kind.name}")

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """Call `listener` with the display after a change, and return what stops it."""
        return self._listeners.add(listener)

    @property
    def is_readable(self) -> bool:
        """Whether the file could be read. If not, no entry can be changed."""
        return self._is_readable

    async def async_load(self) -> None:
        """Read what was stored."""
        try:
            data = await self._store.async_load()
        except Exception as err:  # noqa: BLE001 - whatever is wrong with the file
            self._give_up(str(err))
            return
        if data is None:
            return
        if not isinstance(data, dict) or not isinstance(data.get("displays"), dict):
            self._give_up("it has no displays")
            return
        self._data = data
        for device_id, entry in data["displays"].items():
            self._check(device_id, entry)

    def _give_up(self, reason: str) -> None:
        self._is_readable = False
        LOGGER.error("%s: %s", self._kind.damaged_file, reason)

    def _check(self, device_id: str, entry: object) -> None:
        try:
            self._entries[device_id] = self._kind.parse(device_id, entry)
        except DashboardValidationError as err:
            self._errors[device_id] = str(err)
            LOGGER.warning("%s: %s", self._kind.damaged_entry, err)

    def get(self, device_id: str) -> Entry | None:
        """Return the entry of a display; None without one that can be used."""
        return self._entries.get(device_id)

    def error(self, device_id: str) -> str | None:
        """Return why the stored entry of a display cannot be used."""
        return self._errors.get(device_id)

    async def _async_store(
        self, device_id: str, name: str, change: Callable[[object], object | None]
    ) -> None:
        """
        Store what `change` makes of an entry, or raise what is wrong with it.

        `change` gets what is stored, None if nothing is or if that cannot be used. It
        returns what takes its place, None for nothing. `name` is that of the display,
        for the error.
        """
        async with self._lock:
            if not self._is_readable:
                message = f"the {self._kind.name} file could not be read"
                raise SaveUnconfirmedError(message)
            displays = dict(self._data["displays"])
            stored = None if device_id in self._errors else displays.get(device_id)
            changed = change(stored)
            entry = None if changed is None else self._kind.parse(name, changed)
            _put(displays, device_id, changed)
            data = {**self._data, "displays": displays}
            await async_save_confirmed(self._hass, self._store, data, self._kind.name)
            self._data = data
            _put(self._entries, device_id, entry)
            self._errors.pop(device_id, None)
            self._listeners.tell(device_id)
