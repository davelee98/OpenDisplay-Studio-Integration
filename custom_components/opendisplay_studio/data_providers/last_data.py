"""The last data of each source, for a render in which the source fails."""

from __future__ import annotations

from collections import OrderedDict
from copy import deepcopy
from dataclasses import dataclass
from time import monotonic
from typing import Any, Final

from . import ParamsKey

MAX_ENTRIES: Final = 256
MAX_AGE_SECONDS: Final = 24 * 60 * 60

# The provider, the source id, the parameters and the language: values are translated.
type DataKey = tuple[str, str, ParamsKey, str]


@dataclass(frozen=True, slots=True)
class OldData:
    """Data a source returned earlier, and how many seconds ago."""

    value: Any
    age: float
    # Whether the source was an entity: `example.com` only looks like the id of one.
    is_entity: bool


@dataclass(frozen=True, slots=True)
class _Entry:
    value: Any
    # Not the time of day: Home Assistant can start with a clock that is wrong by years.
    read_at: float
    is_entity: bool


class LastData:
    """
    Keeps the last data of the latest requests in memory.

    Data is copied on its way in and out, because an Inklet can change what it is given.
    It belongs to a registry: after a reload a package can return another shape.
    """

    def __init__(self) -> None:
        """Start empty."""
        self._entries: OrderedDict[DataKey, _Entry] = OrderedDict()

    def keep(self, key: DataKey, value: Any, *, is_entity: bool) -> None:
        """Remember what a source returned, in place of what it returned before."""
        self._entries.pop(key, None)
        try:
            copy = deepcopy(value)
        # A package can return anything, also what cannot be copied.
        except BaseException:  # noqa: BLE001
            return
        self._entries[key] = _Entry(copy, monotonic(), is_entity)
        if len(self._entries) > MAX_ENTRIES:
            self._entries.popitem(last=False)

    def read(self, key: DataKey) -> OldData | None:
        """Return what a source returned last, if that is recent enough to show."""
        entry = self._entries.get(key)
        if entry is None:
            return None
        age = monotonic() - entry.read_at
        if age > MAX_AGE_SECONDS:
            del self._entries[key]
            return None
        self._entries.move_to_end(key)
        try:
            return OldData(deepcopy(entry.value), age, entry.is_entity)
        except BaseException:  # noqa: BLE001 - as in `keep`
            return None
