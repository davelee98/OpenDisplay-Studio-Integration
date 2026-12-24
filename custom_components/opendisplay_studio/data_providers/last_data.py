"""The last data of each source, for a render in which the source fails."""

from __future__ import annotations

from collections import OrderedDict
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Final

from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey

from custom_components.opendisplay_studio.const import DOMAIN

from . import ParamsKey

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

MAX_ENTRIES: Final = 256
MAX_AGE: Final = timedelta(hours=24)

# The provider, the source id, the parameters and the language: values are translated.
type DataKey = tuple[str, str, ParamsKey, str]


@dataclass(frozen=True, slots=True)
class OldData:
    """Data a source returned earlier, and when that was."""

    value: Any
    read_at: datetime

    @property
    def age(self) -> timedelta:
        """Return how old the data is; the clock can have been set back since."""
        return max(dt_util.utcnow() - self.read_at, timedelta())


class LastData:
    """
    Keeps the last data of the latest requests in memory.

    Data is copied on its way in and out, because an Inklet can change what it is given.
    """

    def __init__(self) -> None:
        """Start empty."""
        self._entries: OrderedDict[DataKey, OldData] = OrderedDict()

    def keep(self, key: DataKey, value: Any) -> None:
        """Remember what a source returned, in place of what it returned before."""
        self._entries.pop(key, None)
        try:
            copy = deepcopy(value)
        # A package can return anything, also what cannot be copied.
        except Exception:  # noqa: BLE001
            return
        self._entries[key] = OldData(copy, dt_util.utcnow())
        if len(self._entries) > MAX_ENTRIES:
            self._entries.popitem(last=False)

    def read(self, key: DataKey) -> OldData | None:
        """Return what a source returned last, if that is recent enough to show."""
        entry = self._entries.get(key)
        if entry is None:
            return None
        if entry.age > MAX_AGE:
            del self._entries[key]
            return None
        self._entries.move_to_end(key)
        return OldData(deepcopy(entry.value), entry.read_at)


LAST_DATA: HassKey[LastData] = HassKey(f"{DOMAIN}_last_data")


def last_data(hass: HomeAssistant) -> LastData:
    """Return the last data of this Home Assistant."""
    return hass.data.setdefault(LAST_DATA, LastData())


def forget_last_data(hass: HomeAssistant) -> None:
    """Drop all data, also what a render that is still reading will keep."""
    hass.data.pop(LAST_DATA, None)
