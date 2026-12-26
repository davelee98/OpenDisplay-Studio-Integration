"""One attribute of an entity, shown in the place of its state."""

from __future__ import annotations

from datetime import date, datetime, time
from math import isfinite
from typing import TYPE_CHECKING, Any, Final

from homeassistant.const import PERCENTAGE, STATE_UNAVAILABLE, UnitOfTemperature
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read_part,
)
from custom_components.opendisplay_studio.private_attributes import (
    HIDDEN_ATTRIBUTES,
    is_address,
)
from custom_components.opendisplay_studio.sdk.formatting import format_time
from custom_components.opendisplay_studio.sdk.locale import locale, short_date
from custom_components.opendisplay_studio.sdk.readings import number_of, number_text

from . import IncompleteData
from .entity_words import async_word

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, State

# Home Assistant limits states to this length, but not attributes.
MAX_LENGTH: Final = 255
# More entries than this never fit into that length.
MAX_ENTRIES: Final = MAX_LENGTH // 3

# Home Assistant shows these with the degrees that it is set to, for every entity.
_TEMPERATURES: Final = frozenset(
    {
        "temperature",
        "current_temperature",
        "target_temperature",
        "target_temp_high",
        "target_temp_low",
        "target_temp_step",
        "min_temp",
        "max_temp",
    }
)
_HUMIDITIES: Final = (
    "humidity",
    "current_humidity",
    "target_humidity_low",
    "target_humidity_high",
    "target_humidity_step",
    "min_humidity",
    "max_humidity",
)
# The units that Home Assistant shows, by the kind of entity. An attribute does not say
# its unit, so one that is not here has none.
_UNITS: Final[dict[str, dict[str, str]]] = {
    "climate": dict.fromkeys(_HUMIDITIES, PERCENTAGE),
    "cover": {"current_position": PERCENTAGE, "current_tilt_position": PERCENTAGE},
    "fan": {"percentage": PERCENTAGE},
    "humidifier": dict.fromkeys(_HUMIDITIES, PERCENTAGE),
    "light": {
        "brightness": PERCENTAGE,
        "color_temp_kelvin": UnitOfTemperature.KELVIN,
        "min_color_temp_kelvin": UnitOfTemperature.KELVIN,
        "max_color_temp_kelvin": UnitOfTemperature.KELVIN,
    },
    "media_player": {"volume_level": PERCENTAGE},
    "sun": {"azimuth": "°", "elevation": "°"},
    "valve": {"current_position": PERCENTAGE},
    "weather": {"humidity": PERCENTAGE, "cloud_coverage": PERCENTAGE},
}
_BATTERY_LEVEL: Final = "battery_level"
# A weather entity has the unit of these in another attribute.
_WEATHER_UNITS: Final = {
    "temperature": "temperature_unit",
    "apparent_temperature": "temperature_unit",
    "dew_point": "temperature_unit",
    "pressure": "pressure_unit",
    "wind_speed": "wind_speed_unit",
    "wind_gust_speed": "wind_speed_unit",
    "visibility": "visibility_unit",
}
# What Home Assistant shows as a share of the whole, and what the whole is.
_SHARES: Final = {
    ("light", "brightness"): 255,
    ("media_player", "volume_level"): 1,
}


def _unit(hass: HomeAssistant, state: State, attribute: str) -> str:
    """Return the usual unit of a number in an attribute, or "" for an unknown one."""
    if state.domain == "weather" and attribute in _WEATHER_UNITS:
        own = state.attributes.get(_WEATHER_UNITS[attribute])
        if own:
            return str(own)
    if attribute in _TEMPERATURES or (
        state.domain == "weather"
        and _WEATHER_UNITS.get(attribute) == "temperature_unit"
    ):
        return str(hass.config.units.temperature_unit)
    if attribute == _BATTERY_LEVEL:
        return PERCENTAGE
    return _UNITS.get(state.domain, {}).get(attribute, "")


def _number(state: State, attribute: str, value: float) -> tuple[str, str]:
    """Return a number as it is and as Home Assistant shows it: with two decimals."""
    whole = _SHARES.get((state.domain, attribute))
    if whole is not None:
        value = round(value / whole * 100)
    if isinstance(value, int):
        return str(value), str(value)
    shown = f"{value:.2f}".rstrip("0").rstrip(".")
    return str(value), "0" if shown == "-0" else shown


def _moment(value: date | time, language: str) -> str:
    """Return a date, a time of day or both, in the time zone of Home Assistant."""
    if isinstance(value, time):
        return f"{value:%H:%M}"
    if isinstance(value, datetime):
        moment = dt_util.as_local(value)
        return f"{_moment(moment.date(), language)}, {format_time(moment)}"
    day = short_date(value, language)
    # A date without its year would look recent.
    return day if value.year == dt_util.now().year else f"{day} {value.year}"


class _AttributeReader:
    """Reads one attribute of an entity as texts."""

    def __init__(
        self, hass: HomeAssistant, state: State, attribute: str, language: str
    ) -> None:
        self._hass = hass
        self._state = state
        self._attribute = attribute
        self._language = language
        # Why Home Assistant's words could not be read. The plain text is used then.
        self.error: ReadError | None = None

    async def texts(self, value: object) -> tuple[str, str] | None:
        """Return a value as it is and as it is shown; None if no text can tell it."""
        if not isinstance(value, list | tuple):
            return await self._entry(value)
        entries = [await self._entry(entry) for entry in value[:MAX_ENTRIES]]
        known = [entry for entry in entries if entry is not None]
        if not known or len(known) < len(entries):
            return None
        raw = ", ".join(entry for entry, _ in known)
        # A number has the decimal sign of the language only as a part of a text.
        shown = ", ".join(
            word if number_of(entry) is None else number_text(word, self._language)
            for entry, word in known
        )
        return raw, shown if len(known) > 1 else known[0][1]

    async def _entry(self, value: object) -> tuple[str, str] | None:
        if isinstance(value, date | time):
            return value.isoformat(), _moment(value, self._language)
        if isinstance(value, bool):
            raw = str(value).lower()
            word = await self._word(raw)
            return raw, word or locale(self._language)["switch"][raw]
        if isinstance(value, int | float):
            if not isfinite(value):
                return None
            return _number(self._state, self._attribute, value)
        if not isinstance(value, str) or not value.strip() or is_address(value):
            return None
        raw = " ".join(value.split())
        return raw, await self._word(raw) or raw

    async def _word(self, raw: str) -> str | None:
        """Return Home Assistant's own word for a value of the attribute."""
        if self.error is not None:
            # The other entries of a list would fail or wait in the same way.
            return None
        place = f"state_attributes.{self._attribute}.state.{raw}"
        word = await async_read_part(
            lambda: async_word(self._hass, self._state, place, self._language)
        )
        if isinstance(word, ReadError):
            self.error = word
            return None
        return word


async def async_with_attribute(
    hass: HomeAssistant,
    state: State,
    attribute: str,
    language: str,
    entity: dict[str, Any],
) -> dict[str, Any] | IncompleteData:
    """
    Return the data of an entity with one of its attributes in the place of the state.

    An attribute that the entity lacks, that holds a secret or that no short text can
    tell is not available, whatever the state is.
    """
    value = state.attributes.get(attribute)
    if attribute in HIDDEN_ATTRIBUTES:
        value = None
    reader = _AttributeReader(hass, state, attribute, language)
    texts = await reader.texts(value)
    raw, shown = texts or (STATE_UNAVAILABLE, "—")
    is_number = isinstance(value, int | float) and not isinstance(value, bool)
    data = {
        **entity,
        "attribute": attribute,
        "state": raw[:MAX_LENGTH],
        "display_state": shown[:MAX_LENGTH],
        "unit": _unit(hass, state, attribute) if texts and is_number else "",
        # It tells about the state, such as that it is a time or a temperature.
        "device_class": None,
        "available": texts is not None,
    }
    if reader.error is not None:
        # An old word could be the one of another value, so none is used.
        return IncompleteData(data, None, reader.error)
    return data
