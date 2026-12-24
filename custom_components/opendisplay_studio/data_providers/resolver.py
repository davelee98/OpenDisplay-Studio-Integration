"""Collect what every widget instance needs and fetch each distinct source once."""

from __future__ import annotations

import asyncio
from contextlib import suppress
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read,
    read_error,
)
from custom_components.opendisplay_studio.render_warnings import (
    RenderWarning,
    WarningCode,
)

from . import DataProvider, IncompleteData, ParamsKey, params_key

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio.item_failures import FailureLog

    from .last_data import DataKey, LastData, OldData

type RequestKey = tuple[str, str, ParamsKey]

OPTION_REFERENCE_PREFIX = "@options."
# The source id of data about the home itself, which is not an entity.
HOME = ""


def provider_params(
    manifest: dict[str, Any], provider_name: str, options: dict[str, Any]
) -> dict[str, Any]:
    """Return a provider's parameters, with `@options.<key>` replaced by the option."""
    params = manifest["data"].get(provider_name, {})
    return {
        name: options[value.removeprefix(OPTION_REFERENCE_PREFIX)]
        if isinstance(value, str) and value.startswith(OPTION_REFERENCE_PREFIX)
        else value
        for name, value in params.items()
    }


@dataclass(frozen=True, slots=True)
class _Reading:
    """What a render gets for one request."""

    value: Any
    # When the data was read, if it is not from this render.
    old_since: datetime | None = None
    warning: RenderWarning | None = None


def _placeholder(provider: DataProvider, source_id: str) -> Any:
    """Return the placeholder of a provider, or the common one if that fails too."""
    try:
        return provider.placeholder(source_id)
    # The provider of a package can raise anything.
    except BaseException:  # noqa: BLE001
        return DataProvider.placeholder(provider, source_id)


def _is_missing(value: Any) -> bool:
    """Return whether a provider found no such source."""
    return isinstance(value, dict) and value.get("missing") is True


def _part_of(old: OldData | None, keys: tuple[str, ...]) -> dict[str, Any]:
    """Return the entries `keys` of the last data, or nothing when it lacks one."""
    if old is None or not isinstance(old.value, dict):
        return {}
    if any(key not in old.value for key in keys):
        return {}
    return {key: old.value[key] for key in keys}


class DataResolver:
    """Deduplicates the requests of all widget instances in one render."""

    def __init__(
        self,
        providers: dict[str, DataProvider],
        last_data: LastData,
        log: FailureLog,
    ) -> None:
        """Resolve requests through `providers`, keyed by name."""
        self._providers = providers
        self._last_data = last_data
        self._log = log
        self._keys: set[RequestKey] = set()
        self._readings: dict[RequestKey, _Reading] = {}

    def request(
        self, provider_name: str, source_id: str, params: dict[str, Any]
    ) -> RequestKey:
        """Register a need; the returned key reads the value after `async_resolve`."""
        key = (provider_name, source_id, params_key(params))
        self._keys.add(key)
        return key

    async def async_resolve(self, hass: HomeAssistant, language: str) -> None:
        """Fetch every distinct request once, concurrently."""
        keys = sorted(self._keys, key=repr)
        readings = await asyncio.gather(
            *(self._read(hass, key, language) for key in keys)
        )
        self._readings = dict(zip(keys, readings, strict=True))

    async def _read(
        self, hass: HomeAssistant, key: RequestKey, language: str
    ) -> _Reading:
        """Read one source; when it fails, use its last data or the placeholder."""
        try:
            return await async_read(lambda: self._fetch(hass, key, language))
        except ReadError as err:
            old = self._old_data(hass, (*key, language))
            if old is None:
                shown = _placeholder(self._providers[key[0]], key[1])
                return self._failed(key, err, shown, None)
            return self._failed(key, err, old.value, old)

    async def _fetch(
        self, hass: HomeAssistant, key: RequestKey, language: str
    ) -> _Reading:
        """Ask the provider; what it returned is only looked at in here."""
        provider_name, source_id, params = key
        provider = self._providers[provider_name]
        value = await provider.async_fetch(hass, source_id, dict(params), language)
        if isinstance(value, IncompleteData):
            old = self._old_data(hass, (*key, language))
            part = _part_of(old, value.missing_keys)
            shown = {**value.value, **part}
            if value.is_required and not part:
                shown = _placeholder(provider, source_id)
            error = read_error(value.error)
            return self._failed(key, error, shown, old if part else None)
        if not _is_missing(value):
            is_entity = hass.states.get(source_id) is not None
            self._last_data.keep((*key, language), value, is_entity=is_entity)
        return _Reading(value)

    def _old_data(self, hass: HomeAssistant, key: DataKey) -> OldData | None:
        """Return the last data of a source; an entity that is gone has none."""
        old = self._last_data.read(key)
        if old is not None and old.is_entity and hass.states.get(key[1]) is None:
            return None
        return old

    def _failed(
        self, key: RequestKey, error: ReadError, value: Any, old: OldData | None
    ) -> _Reading:
        """Return `value` with a warning that says how old it is."""
        provider_name, source_id, _ = key
        what = f"read {source_id or 'the home'} with {provider_name}"
        error.log(self._log, ("source", provider_name, source_id), what)
        source = {"source": source_id or provider_name, "message": str(error)}
        age = {} if old is None else {"age": round(old.age)}
        old_since = None if old is None else dt_util.now() - timedelta(seconds=old.age)
        warning = RenderWarning(WarningCode.SOURCE_FAILED, details=source | age)
        return _Reading(value, old_since, warning)

    @property
    def warnings(self) -> list[RenderWarning]:
        """Return the warnings in the order of the requests, not of the failures."""
        found = (reading.warning for reading in self._readings.values())
        return [warning for warning in found if warning is not None]

    def value(self, key: RequestKey) -> Any:
        """Return what was fetched for a registered request."""
        return self._readings[key].value

    def old_since(self, key: RequestKey) -> datetime | None:
        """Return when the value of a request was read, or None when it is fresh."""
        return self._readings[key].old_since

    @property
    def source_ids(self) -> set[str]:
        """Return every source read, so the preview can refresh when one changes."""
        entities: set[str] = set()
        for (provider, source_id, _), reading in self._readings.items():
            if source_id == HOME:
                continue
            # A package with a broken hook still refreshes on its own source.
            with suppress(BaseException):
                ids = self._providers[provider].entities_read(source_id, reading.value)
                if isinstance(ids, set) and all(isinstance(item, str) for item in ids):
                    entities.update(ids)
                    continue
            entities.add(source_id)
        return entities
