"""Solar, grid, battery and home, from the sources of the energy dashboard."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from math import isfinite
from typing import TYPE_CHECKING, Any, Final, override

from astral.sun import elevation  # type: ignore[import-untyped]
from homeassistant.const import (
    ATTR_UNIT_OF_MEASUREMENT,
    UnitOfEnergy,
    UnitOfPower,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.sun import get_astral_observer
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_conversion import EnergyConverter, PowerConverter

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read_part,
    read_error,
)
from custom_components.opendisplay_studio.long_term_statistics import (
    StatisticsQuery,
    async_read_statistics,
)

from . import DataProvider, IncompleteData

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

    from homeassistant.core import HomeAssistant
    from homeassistant.util.unit_conversion import BaseUnitConverter

    from custom_components.opendisplay_studio.long_term_statistics import (
        EntityStatistics,
    )

type Source = Mapping[str, Any]
# The meters of one flow of energy, such as what all solar roofs made.
type Meters = tuple[str, ...]

SOLAR: Final = "solar"
GRID: Final = "grid"
BATTERY: Final = "battery"
HOME: Final = "home"
# Sources of other types, such as gas, are left out.
KINDS: Final = (SOLAR, GRID, BATTERY)

ONE_HOUR: Final = timedelta(hours=1)
# Home Assistant writes the statistics of an hour just after it ends, and Studio keeps
# an answer for 5 minutes. After this time every reader gets the new hour.
WRITTEN_AFTER: Final = timedelta(minutes=6)


@dataclass(frozen=True, slots=True)
class Flow:
    """One way in which energy goes into the home or out of it."""

    kind: str
    # In which keys of a source its meters are. The first group that has any counts.
    keys: tuple[tuple[str, ...], ...]
    is_into_home: bool


# A battery is measured in total, or for each of up to four directions.
FLOWS: Final = {
    SOLAR: Flow(SOLAR, (("stat_energy_from",),), is_into_home=True),
    "used": Flow(GRID, (("stat_energy_from",),), is_into_home=True),
    "returned": Flow(GRID, (("stat_energy_to",),), is_into_home=False),
    "charged": Flow(
        BATTERY,
        (("stat_energy_to",), ("stat_energy_from_grid", "stat_energy_from_solar")),
        is_into_home=False,
    ),
    "discharged": Flow(
        BATTERY,
        (("stat_energy_from",), ("stat_energy_to_home", "stat_energy_to_grid")),
        is_into_home=True,
    ),
}


def _finite(value: object) -> float | None:
    """Return `value` as a number, or None when it is not one."""
    try:
        number = float(value)  # type: ignore[arg-type]
    except TypeError, ValueError:
        return None
    return number if isfinite(number) else None


def _state(
    hass: HomeAssistant,
    entity_id: str,
    converter: type[BaseUnitConverter],
    unit: str,
) -> float | None:
    """Return the state of an entity in `unit`, or None when it is not known."""
    state = hass.states.get(entity_id)
    if state is None or (number := _finite(state.state)) is None:
        return None
    own_unit = state.attributes.get(ATTR_UNIT_OF_MEASUREMENT)
    if own_unit not in converter.VALID_UNITS:
        return None
    return converter.convert(number, own_unit, unit)


def _sum(values: Iterable[float | None]) -> float | None:
    """Add up, or return None when one is not known: half a sum is a wrong number."""
    total = 0.0
    for value in values:
        if value is None:
            return None
        total += value
    return total


def _is_dark(hass: HomeAssistant, moment: datetime) -> bool:
    """
    Tell whether the sun is below the horizon, so that no solar roof makes anything.

    Many inverters switch off at night. They have no power and no statistics then.
    """
    # Home Assistant has no other sign of a home without a place.
    has_place = bool(hass.config.latitude or hass.config.longitude)
    return has_place and elevation(get_astral_observer(hass), moment) < 0


def _power_now(hass: HomeAssistant, sources: list[Source]) -> dict[str, float | None]:
    """
    Return the power of each kind in watts, and of the home.

    A kind without a power sensor is left out. The home is known only when each kind
    is. Power into the home is positive: used from the grid, or out of the battery.
    """
    power: dict[str, float | None] = {}
    kinds = _kinds(sources)
    for kind in kinds:
        sensors = [
            source.get("stat_rate") for source in sources if source["type"] == kind
        ]
        if kind == GRID:
            # One sensor often measures all tariffs, and Home Assistant gives it to the
            # first of them. A roof or battery without a sensor would be missing.
            sensors = [sensor for sensor in sensors if sensor]
        if any(sensors):
            power[kind] = _sum(_source_power(hass, kind, sensor) for sensor in sensors)
    if power and power.keys() == set(kinds):
        home = _sum(power.values())
        power[HOME] = None if home is None else max(home, 0.0)
    return power


def _source_power(hass: HomeAssistant, kind: str, sensor: str | None) -> float | None:
    if sensor is None:
        return None
    value = _state(hass, sensor, PowerConverter, UnitOfPower.WATT)
    if kind != SOLAR:
        return value
    if value is None:
        return 0.0 if _is_dark(hass, dt_util.utcnow()) else None
    # An inverter that uses a little itself does not make less than nothing.
    return max(value, 0.0)


def _battery_level(hass: HomeAssistant, sources: list[Source]) -> float | None:
    """
    Return the charge of all batteries in percent, or None when no one says it.

    As in the energy dashboard, a larger battery counts more. One without a capacity
    counts as much as the average of the others.
    """
    levels: list[tuple[float, float | None]] = []
    for source in sources:
        sensor = source.get("stat_soc")
        state = hass.states.get(sensor) if sensor else None
        level = _finite(state.state) if state else None
        if level is not None:
            levels.append((level, _capacity(hass, source)))
    if not levels:
        return None
    capacities = [capacity for _, capacity in levels if capacity is not None]
    average = sum(capacities) / len(capacities) if capacities else 1.0
    weights = [average if capacity is None else capacity for _, capacity in levels]
    weighted = (
        level * weight for (level, _), weight in zip(levels, weights, strict=True)
    )
    return sum(weighted) / sum(weights)


def _capacity(hass: HomeAssistant, source: Source) -> float | None:
    """Return what a battery holds in kWh, or None when it is not known."""
    capacity = _finite(source.get("capacity"))
    if capacity is None and (sensor := source.get("entity_capacity")):
        capacity = _state(hass, sensor, EnergyConverter, UnitOfEnergy.KILO_WATT_HOUR)
    return capacity if capacity is not None and capacity > 0 else None


def _meters(sources: list[Source]) -> dict[str, Meters]:
    """Return the meters of each flow; a flow that nobody measures is left out."""
    found: dict[str, list[str]] = {}
    for name, flow in FLOWS.items():
        for source in sources:
            if source["type"] != flow.kind:
                continue
            groups = (
                [source[key] for key in group if source.get(key)] for group in flow.keys
            )
            if meters := next(filter(None, groups), None):
                found.setdefault(name, []).extend(meters)
    return {name: tuple(meters) for name, meters in found.items()}


def _first_full_hour(start: datetime) -> datetime:
    """Return the first full hour in UTC, as statistics have it, from `start` on."""
    in_utc = start.astimezone(UTC)
    hour = in_utc.replace(minute=0, second=0, microsecond=0)
    return hour if hour == in_utc else hour + ONE_HOUR


class NoStatisticsError(HomeAssistantError):
    """A meter of the energy dashboard has no statistics for today."""


type Hours = dict[datetime, float]


def _hours(statistics: EntityStatistics | None) -> Hours | None:
    """Return what a meter counted in each hour in kWh, or None when it did not."""
    if statistics is None or statistics.unit not in EnergyConverter.VALID_UNITS:
        return None
    return {
        period.start: EnergyConverter.convert(
            period.values["change"], statistics.unit, UnitOfEnergy.KILO_WATT_HOUR
        )
        for period in statistics.periods
        if "change" in period.values
    } or None


def _total(meters: Meters, counted: dict[str, Hours | None]) -> Hours | None:
    """Add up several meters hour by hour, or return None when one has nothing."""
    total: Hours = {}
    for meter in meters:
        hours = counted[meter]
        if hours is None:
            return None
        for start, value in hours.items():
            total[start] = total.get(start, 0.0) + value
    return total


def _home_today(flows: dict[str, Hours | None]) -> float | None:
    """
    Return what the home used, as the energy dashboard works it out.

    It takes a flow that goes back within an hour, such as a corrected meter, as 0.
    """
    total = 0.0
    for name, hours in flows.items():
        if hours is None:
            return None
        amount = sum(max(value, 0.0) for value in hours.values())
        total += amount if FLOWS[name].is_into_home else -amount
    return max(total, 0.0)


def _kinds(sources: list[Source]) -> list[str]:
    present = {source["type"] for source in sources}
    return [kind for kind in KINDS if kind in present]


class HomeEnergyProvider(DataProvider):
    """
    The power now and the energy today of what the energy dashboard has as sources.

    It is data about the home, so there is nothing to pick.
    """

    name = "home_energy"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any] | IncompleteData:
        del source_id, params, language
        sources = await _async_sources(hass)
        meters = _meters(sources) if "recorder" in hass.config.components else {}
        today = self._unknown_today(sources, meters) if meters else None
        data = {
            "configured": bool(sources),
            "kinds": _kinds(sources),
            "now": _power_now(hass, sources),
            "battery_level": _battery_level(hass, sources),
            "today": today,
        }
        if today is None or not self._has_ended_hour():
            return data
        counted = await async_read_part(lambda: self._counted(hass, meters))
        if isinstance(counted, ReadError):
            return IncompleteData(data, "today", counted)
        flows = {name: _total(found, counted) for name, found in meters.items()}
        today |= {
            name: None if hours is None else sum(hours.values())
            for name, hours in flows.items()
        }
        if HOME in today:
            today[HOME] = _home_today(flows)
        if unknown := [name for name, hours in flows.items() if hours is None]:
            message = f"no statistics for today: {', '.join(unknown)}"
            return IncompleteData(data, None, NoStatisticsError(message))
        return data

    @staticmethod
    def _unknown_today(
        sources: list[Source], meters: dict[str, Meters]
    ) -> dict[str, Any]:
        """Return the date and what will be known about it, all of it still None."""
        names = [*meters]
        # What the home uses is the rest, so every kind has to be measured.
        if {FLOWS[name].kind for name in meters} == set(_kinds(sources)):
            names.append(HOME)
        date = dt_util.start_of_local_day().date().isoformat()
        return {"date": date, **dict.fromkeys(names)}

    @staticmethod
    def _has_ended_hour() -> bool:
        """Tell whether an hour of today has ended and is in the statistics."""
        first_hour = _first_full_hour(dt_util.start_of_local_day())
        return dt_util.utcnow() >= first_hour + ONE_HOUR + WRITTEN_AFTER

    async def _counted(
        self, hass: HomeAssistant, meters: dict[str, Meters]
    ) -> dict[str, Hours | None]:
        """Return what each meter counted in the hours since midnight."""

        def log_late_failure(error: BaseException) -> None:
            log = hass.data[DOMAIN].widgets.failure_log
            read_error(error).log_source(log, self.name, "")

        midnight = dt_util.start_of_local_day()
        every_meter = frozenset(meter for found in meters.values() for meter in found)
        query = StatisticsQuery(every_meter, midnight, "hour", frozenset({"change"}))
        answer = await async_read_statistics(hass, query, log_late_failure)
        counted = {meter: _hours(answer.get(meter)) for meter in every_meter}
        first_hour = _first_full_hour(midnight)
        if SOLAR in meters and self._was_dark(hass, first_hour, dt_util.utcnow()):
            nothing = {first_hour: 0.0}
            counted |= {meter: counted[meter] or nothing for meter in meters[SOLAR]}
        return counted

    @staticmethod
    def _was_dark(hass: HomeAssistant, first_hour: datetime, now: datetime) -> bool:
        """Tell whether it was dark at each full hour of today."""
        hours = (now - first_hour) // ONE_HOUR + 1
        return all(
            _is_dark(hass, first_hour + index * ONE_HOUR) for index in range(hours)
        )

    @override
    def next_change(self, source_id: str, value: dict[str, Any]) -> datetime | None:
        """Return when the statistics of the hour that runs can be read."""
        del source_id
        if not value["configured"]:
            return None
        now = dt_util.utcnow()
        written = now.replace(minute=0, second=0, microsecond=0) + WRITTEN_AFTER
        return written if written > now else written + ONE_HOUR


async def _async_sources(hass: HomeAssistant) -> list[Source]:
    """Return the sources of the energy dashboard that Studio can show."""
    if "energy" not in hass.config.components:
        return []
    # Imported here: the energy dashboard is an optional part of Home Assistant.
    from homeassistant.components.energy.data import (  # noqa: PLC0415
        async_get_manager,
    )

    manager = await async_get_manager(hass)
    if manager.data is None:
        return []
    # A later Home Assistant can have other keys and types than the installed one.
    sources: list[Source] = list(manager.data["energy_sources"])
    return [source for source in sources if source.get("type") in KINDS]
