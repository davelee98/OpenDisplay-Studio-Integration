"""Current conditions and the forecast of a weather entity."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.components.weather.const import WeatherEntityFeature
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.const import DATA_TIMEOUT_SECONDS
from custom_components.opendisplay_studio.contained_reading import ReadError, async_read

from . import DataProvider, IncompleteData, response_items

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, State

# Less than the source as a whole has, so that the current conditions are not lost.
OPTIONAL_FORECAST_SECONDS: Final = DATA_TIMEOUT_SECONDS - 2
FORECAST_FEATURES: Final = {
    "daily": WeatherEntityFeature.FORECAST_DAILY,
    "hourly": WeatherEntityFeature.FORECAST_HOURLY,
    "twice_daily": WeatherEntityFeature.FORECAST_TWICE_DAILY,
}


def _forecast_item(raw: dict[str, Any]) -> dict[str, Any]:
    moment = dt_util.parse_datetime(str(raw.get("datetime", "")))
    return {
        "datetime": dt_util.as_local(moment) if moment else None,
        "condition": raw.get("condition"),
        "temperature": raw.get("temperature"),
        "templow": raw.get("templow"),
        "precipitation": raw.get("precipitation"),
        "precipitation_probability": raw.get("precipitation_probability"),
    }


async def _forecast(
    hass: HomeAssistant, source_id: str, params: dict[str, Any]
) -> list[dict[str, Any]]:
    """Return the forecast of the type that `params` ask for."""
    response = await hass.services.async_call(
        "weather",
        "get_forecasts",
        {"entity_id": source_id, "type": params.get("type", "daily")},
        blocking=True,
        return_response=True,
    )
    return [
        _forecast_item(item) for item in response_items(response, source_id, "forecast")
    ]


def _offers_forecast(state: State, params: dict[str, Any]) -> bool:
    """Return whether the entity says that it has the forecast `params` ask for."""
    features = state.attributes.get("supported_features")
    wanted = FORECAST_FEATURES.get(params.get("type", "daily"))
    return isinstance(features, int) and wanted is not None and bool(features & wanted)


class WeatherForecastProvider(DataProvider):
    """A weather entity's current conditions plus its daily or hourly forecast."""

    name = "weather_forecast"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any] | IncompleteData:
        del language
        state = hass.states.get(source_id)
        if state is None:
            return self.placeholder(source_id)
        if not params.get("optional", False):
            forecast = await _forecast(hass, source_id, params)
            return self._conditions(state) | {"forecast": forecast}
        try:
            forecast = await async_read(
                lambda: _forecast(hass, source_id, params), OPTIONAL_FORECAST_SECONDS
            )
        except ReadError as err:
            without = {**self._conditions(state), "forecast": []}
            if not _offers_forecast(state, params):
                return without
            if state.state == STATE_UNAVAILABLE:
                raise
            return IncompleteData(without, "forecast", err)
        return self._conditions(state) | {"forecast": forecast}

    @staticmethod
    def _conditions(state: State) -> dict[str, Any]:
        """Return the current conditions, which a state always has."""
        source_id, attributes = state.entity_id, state.attributes
        return {
            "id": source_id,
            "missing": False,
            "name": str(attributes.get("friendly_name", source_id)),
            "condition": state.state,
            "temperature": attributes.get("temperature"),
            "apparent_temperature": attributes.get("apparent_temperature"),
            "humidity": attributes.get("humidity"),
            "wind_speed": attributes.get("wind_speed"),
            "temperature_unit": str(attributes.get("temperature_unit", "°C")),
            "wind_speed_unit": str(attributes.get("wind_speed_unit", "")),
            "precipitation_unit": str(attributes.get("precipitation_unit", "")),
        }

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {
            "id": source_id,
            "missing": True,
            "name": source_id,
            "condition": "unknown",
            "temperature": None,
            "apparent_temperature": None,
            "humidity": None,
            "wind_speed": None,
            "temperature_unit": "°C",
            "wind_speed_unit": "",
            "precipitation_unit": "",
            "forecast": [],
        }
