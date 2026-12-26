"""Collect what every widget instance needs and fetch each distinct source once."""

from __future__ import annotations

import asyncio
from contextlib import suppress
from dataclasses import dataclass, replace
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, NamedTuple

from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read,
    read_error,
)
from custom_components.opendisplay_studio.item_failures import error_text
from custom_components.opendisplay_studio.next_change import ask_next_change
from custom_components.opendisplay_studio.render_warnings import (
    RenderWarning,
    WarningCode,
)

from . import DataProvider, IncompleteData, ParamsKey, params_key

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio.item_failures import FailureLog

    from .last_data import DataKey, LastData, OldData
    from .shared_readings import SharedReadings

OPTION_REFERENCE_PREFIX = "@options."
PICK_REFERENCE_PREFIX = "@pick."
# The source id of data about the home itself, which is not an entity.
HOME = ""
# The same for data about the display of a dashboard that is linked to none.
NO_DISPLAY = ""


class RequestKey(NamedTuple):
    """What one request reads."""

    provider_name: str
    source_id: str
    params: ParamsKey
    # Whether it is about the display that the picture is for. `HOME` and `NO_DISPLAY`
    # are the same text, so the source does not tell.
    is_about_display: bool = False


def provider_params(
    manifest: dict[str, Any],
    provider_name: str,
    options: dict[str, Any],
    pick: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Return a provider's parameters, with the references replaced by what they name.

    `@options.<key>` is an option, and `@pick.<key>` a field of the pick that is read,
    None when the pick does not have it.
    """

    def resolved(value: Any) -> Any:
        if not isinstance(value, str):
            return value
        if value.startswith(OPTION_REFERENCE_PREFIX):
            return options[value.removeprefix(OPTION_REFERENCE_PREFIX)]
        if value.startswith(PICK_REFERENCE_PREFIX):
            return (pick or {}).get(value.removeprefix(PICK_REFERENCE_PREFIX))
        return value

    params = manifest["data"].get(provider_name, {})
    return {name: resolved(value) for name, value in params.items()}


@dataclass(frozen=True, slots=True)
class _Reading:
    """What a render gets for one request."""

    value: Any
    # When the data was read, if it is not from this render.
    old_since: datetime | None = None
    warning: RenderWarning | None = None
    # Whether `value` only stands in for data that could not be read.
    is_placeholder: bool = False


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


def _data_key(key: RequestKey, language: str) -> DataKey:
    """Return under what the last data of a source is kept."""
    return key.provider_name, key.source_id, key.params, language


class DataResolver:
    """Deduplicates the requests of all widget instances in one render."""

    def __init__(
        self,
        providers: dict[str, DataProvider],
        last_data: LastData,
        log: FailureLog,
        shared: SharedReadings | None = None,
    ) -> None:
        """
        Resolve requests through `providers`, keyed by name.

        What is in `shared` is not read again, except data about the display.
        """
        self._providers = providers
        self._last_data = last_data
        self._log = log
        self._shared = shared
        self._keys: set[RequestKey] = set()
        self._readings: dict[RequestKey, _Reading] = {}
        # When the reading of the sources began.
        self.started_at = dt_util.utcnow()
        self._next_changes: dict[RequestKey, datetime | None] = {}

    def request(
        self, provider_name: str, source_id: str, params: dict[str, Any]
    ) -> RequestKey:
        """Register a need; the returned key reads the value after `async_resolve`."""
        key = RequestKey(provider_name, source_id, params_key(params))
        self._keys.add(key)
        return key

    def request_display(
        self, provider_name: str, device_id: str, params: dict[str, Any]
    ) -> RequestKey:
        """Register a need for data about the display that the picture is for."""
        key = RequestKey(
            provider_name, device_id, params_key(params), is_about_display=True
        )
        self._keys.add(key)
        return key

    async def async_resolve(self, hass: HomeAssistant, language: str) -> None:
        """Fetch every distinct request once, concurrently."""
        shared = self._shared
        self.started_at = dt_util.utcnow() if shared is None else shared.started_at
        keys = sorted(self._keys, key=repr)
        readings = await asyncio.gather(
            *(self._read_once(hass, key, language) for key in keys)
        )
        self._readings = dict(zip(keys, readings, strict=True))
        # Asked now, because an Inklet can change the value that it is given.
        self._next_changes = {key: self._ask_next_change(key) for key in keys}

    def _ask_next_change(self, key: RequestKey) -> datetime | None:
        """Ask the provider when the value of a request goes out of date."""
        provider_name, source_id = key.provider_name, key.source_id
        reading = self._readings[key]

        def ask() -> Any:
            # The value can be anything, so it is only looked at in here.
            if reading.is_placeholder or _is_missing(reading.value):
                return None
            provider = self._providers[provider_name]
            return provider.next_change(source_id, reading.value)

        def log_error(error: BaseException) -> None:
            self._log.write_once(
                ("next_change", provider_name, source_id),
                f"get the next change of {source_id or 'the home'}"
                f" from {provider_name}",
                error_text(error),
                error,
            )

        return ask_next_change(ask, log_error)

    async def _read_once(
        self, hass: HomeAssistant, key: RequestKey, language: str
    ) -> _Reading:
        """Read one source, unless that was done for the picture of another display."""
        if self._shared is None or key.is_about_display:
            return await self._read(hass, key, language)
        known: _Reading | None = self._shared.get(key)
        if known is None:
            known = await self._read(hass, key, language)
            self._shared.keep(key, known)
        return known

    async def _read(
        self, hass: HomeAssistant, key: RequestKey, language: str
    ) -> _Reading:
        """Read one source; when it fails, use its last data or the placeholder."""
        try:
            return await async_read(lambda: self._fetch(hass, key, language))
        except ReadError as err:
            old = self._old_data(hass, key, language)
            if old is None:
                return self._failed(key, err)
            return self._with_warning(key, err, old.value, old)

    async def _fetch(
        self, hass: HomeAssistant, key: RequestKey, language: str
    ) -> _Reading:
        """Ask the provider; what it returned is only looked at in here."""
        provider = self._providers[key.provider_name]
        source_id, params = key.source_id, dict(key.params)
        if key.is_about_display:
            now = dt_util.now() if self._shared is None else self._shared.now
            value = await provider.async_fetch_for_display(
                hass, source_id, params, language, now
            )
        else:
            value = await provider.async_fetch(hass, source_id, params, language)
        if isinstance(value, IncompleteData):
            old = self._old_data(hass, key, language)
            part = _part_of(old, value.missing_keys)
            error = read_error(value.error)
            if value.is_required and not part:
                return self._failed(key, error)
            shown = {**value.value, **part}
            return self._with_warning(key, error, shown, old if part else None)
        if not _is_missing(value) and not key.is_about_display:
            is_entity = hass.states.get(source_id) is not None
            self._last_data.keep(_data_key(key, language), value, is_entity=is_entity)
        return _Reading(value)

    def _old_data(
        self, hass: HomeAssistant, key: RequestKey, language: str
    ) -> OldData | None:
        """
        Return the last data of a source; an entity that is gone has none.

        Nor has a display. It would say when an earlier picture was drawn.
        """
        if key.is_about_display:
            return None
        old = self._last_data.read(_data_key(key, language))
        if old is not None and old.is_entity and hass.states.get(key.source_id) is None:
            return None
        return old

    def _failed(self, key: RequestKey, error: ReadError) -> _Reading:
        """Return the placeholder of a source without last data, with a warning."""
        shown = _placeholder(self._providers[key.provider_name], key.source_id)
        return replace(self._with_warning(key, error, shown), is_placeholder=True)

    def _with_warning(
        self, key: RequestKey, error: ReadError, value: Any, old: OldData | None = None
    ) -> _Reading:
        """Return `value` with a warning that says how old it is."""
        provider_name, source_id = key.provider_name, key.source_id
        error.log_source(self._log, provider_name, source_id)
        # The ID of a device says nothing to the user.
        name = provider_name if key.is_about_display else source_id
        source = {"source": name or provider_name, "message": str(error)}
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

    def is_missing(self, key: RequestKey) -> bool:
        """Return whether there is no such source, and not only no data of it now."""
        reading = self._readings[key]
        return not reading.is_placeholder and _is_missing(reading.value)

    def old_since(self, key: RequestKey) -> datetime | None:
        """Return when the value of a request was read, or None when it is fresh."""
        return self._readings[key].old_since

    def next_change(self, key: RequestKey) -> datetime | None:
        """Return when the value of a request goes out of date, or None if unknown."""
        return self._next_changes[key]

    @property
    def source_ids(self) -> set[str]:
        """Return every source read, so the preview can refresh when one changes."""
        entities: set[str] = set()
        for key, reading in self._readings.items():
            provider_name, source_id = key.provider_name, key.source_id
            if source_id == HOME:
                continue
            # A package with a broken hook still refreshes on its own source.
            with suppress(BaseException):
                provider = self._providers[provider_name]
                ids = provider.entities_read(source_id, reading.value)
                if isinstance(ids, set) and all(isinstance(item, str) for item in ids):
                    # A display is no entity, but there can be some about it.
                    entities.update(ids - {source_id} if key.is_about_display else ids)
                    continue
            if not key.is_about_display:
                entities.add(source_id)
        return entities
