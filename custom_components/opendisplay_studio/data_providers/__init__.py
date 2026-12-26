"""Shared Home Assistant data providers that widgets read their data through."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.core import HomeAssistant

type ParamsKey = tuple[tuple[str, Any], ...]


def params_key(params: dict[str, Any]) -> ParamsKey:
    """Return hashable parameters, so identical requests can be shared."""
    return tuple(sorted(params.items()))


def missing_source(source_id: str) -> dict[str, Any]:
    """Return what a widget sees for a source that could not be read."""
    return {"id": source_id, "missing": True}


def response_items(response: object, source_id: str, key: str) -> list[dict[str, Any]]:
    """Return the list under `key` in a service response for one entity."""
    if not isinstance(response, dict):
        return []
    entity = response.get(source_id)
    items = entity.get(key) if isinstance(entity, dict) else None
    if not isinstance(items, list):
        return []
    return [item for item in items if isinstance(item, dict)]


@dataclass(frozen=True, slots=True)
class IncompleteData:
    """
    What a provider returns when it could read a source except for a part.

    `value` is shown, with `missing_key` from the last data of the source if there is
    any. A tuple names keys that belong together, such as values and their unit.
    Without a `missing_key` nothing old is used. The editor shows `error` as for a
    source that failed. With `is_required` the placeholder is shown when there is no
    last data for the key.
    """

    value: dict[str, Any]
    missing_key: str | tuple[str, ...] | None
    error: Exception
    is_required: bool = False

    def __post_init__(self) -> None:
        """Refuse a wrong value here, where it counts as a failure of the provider."""
        if not isinstance(self.value, dict):
            raise TypeError("IncompleteData: value must be a dictionary")
        if not all(isinstance(key, str) for key in self.missing_keys):
            raise TypeError(
                "IncompleteData: missing_key must be a text, a tuple or None"
            )
        if not isinstance(self.error, Exception):
            raise TypeError("IncompleteData: error must be an exception")

    @property
    def missing_keys(self) -> tuple[str, ...]:
        """Return the keys to take from the last data."""
        if self.missing_key is None:
            return ()
        if isinstance(self.missing_key, tuple):
            return self.missing_key
        return (self.missing_key,)


class DataProvider(ABC):
    """
    Fetch and normalize the data of one source (an entity, a calendar, ...).

    A provider returns plain, localized data and never anything Home Assistant
    specific. The resolver asks it once per distinct source and parameters,
    however many widget instances need that.
    """

    name: str

    @abstractmethod
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> Any:
        """Return the normalized data of one source, or `IncompleteData`."""

    async def async_fetch_for_display(
        self,
        hass: HomeAssistant,
        device_id: str,
        params: dict[str, Any],
        language: str,
        now: datetime,
    ) -> Any:
        """
        Return the data about the display that a picture is for.

        `device_id` is empty when there is none. `now` is the time of the picture, which
        is the same for all displays of one send.
        """
        del now
        return await self.async_fetch(hass, device_id, params, language)

    def entities_read(self, source_id: str, value: Any) -> set[str]:
        """Return the states whose changes should refresh this preview."""
        del value
        return {source_id}

    def next_change(self, source_id: str, value: Any) -> datetime | None:
        """
        Return when `value` goes out of date by itself, with a time zone.

        This is for content with a known end, such as the picture of the day. None says
        that the time is not known.
        """
        del source_id, value
        return None

    def placeholder(self, source_id: str) -> Any:
        """Return what a widget sees for a source that could not be read."""
        return missing_source(source_id)


def built_in_providers() -> dict[str, DataProvider]:
    """Return the shared providers by name."""
    from .calendar_events import CalendarEventsProvider  # noqa: PLC0415
    from .device_entities import DeviceEntitiesProvider  # noqa: PLC0415
    from .display_status import DisplayStatusProvider  # noqa: PLC0415
    from .entity_history import EntityHistoryProvider  # noqa: PLC0415
    from .entity_state import EntityStateProvider  # noqa: PLC0415
    from .entity_status import EntityStatusProvider  # noqa: PLC0415
    from .home_energy import HomeEnergyProvider  # noqa: PLC0415
    from .todo_items import TodoItemsProvider  # noqa: PLC0415
    from .weather_forecast import WeatherForecastProvider  # noqa: PLC0415

    providers: list[DataProvider] = [
        DeviceEntitiesProvider(),
        EntityStateProvider(),
        EntityStatusProvider(),
        EntityHistoryProvider(),
        CalendarEventsProvider(),
        TodoItemsProvider(),
        HomeEnergyProvider(),
        DisplayStatusProvider(),
        WeatherForecastProvider(),
    ]
    return {provider.name: provider for provider in providers}
