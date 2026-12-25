"""Solar, grid, battery and home, from the sources of the energy dashboard."""

from __future__ import annotations

import copy
from datetime import UTC, date, datetime, timedelta
from typing import TYPE_CHECKING, Any
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pytest
from homeassistant.components.energy.data import async_get_manager
from homeassistant.components.recorder import statistics
from homeassistant.components.recorder.models import (
    StatisticData,
    StatisticMeanType,
    StatisticMetaData,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.components.recorder.common import (
    async_wait_recording_done,
)

from custom_components.opendisplay_studio import long_term_statistics
from custom_components.opendisplay_studio.data_providers import IncompleteData
from custom_components.opendisplay_studio.data_providers.home_energy import (
    HomeEnergyProvider,
)

from .test_widgets import compile_widget, widget_item

if TYPE_CHECKING:
    from collections.abc import Iterable

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.components.recorder import Recorder
    from homeassistant.core import HomeAssistant

WARSAW = ZoneInfo("Europe/Warsaw")
MIDNIGHT = datetime(2026, 6, 21, tzinfo=WARSAW)
NOW = datetime(2026, 6, 21, 13, 20, tzinfo=WARSAW)
HOUR = timedelta(hours=1)
READ = "homeassistant.components.recorder.statistics.statistics_during_period"

SOLAR = {
    "type": "solar",
    "stat_energy_from": "sensor.solar_energy",
    "stat_rate": "sensor.solar_power",
}
GRID = {
    "type": "grid",
    "stat_energy_from": "sensor.grid_used",
    "stat_energy_to": "sensor.grid_returned",
    "stat_rate": "sensor.grid_power",
}
BATTERY = {
    "type": "battery",
    "stat_energy_from": "sensor.battery_out",
    "stat_energy_to": "sensor.battery_in",
    "stat_rate": "sensor.battery_power",
    "stat_soc": "sensor.battery_level",
}
ALL = (SOLAR, GRID, BATTERY)


@pytest.fixture
async def home(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> FrozenDateTimeFactory:
    """A home in Warsaw on a day in summer, with an empty energy dashboard."""
    await hass.config.async_set_time_zone("Europe/Warsaw")
    hass.config.latitude, hass.config.longitude = 52.23, 21.01
    hass.config.components.add("energy")
    freezer.move_to(NOW)
    return freezer


@pytest.fixture
async def recorded(
    recorder_mock: Recorder,
    home: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> FrozenDateTimeFactory:
    """The same home with a recorder."""
    del recorder_mock
    # Only some callers would get the stopped clock from `freezer`.
    monkeypatch.setattr(long_term_statistics, "monotonic", lambda: 1000.0)
    return home


async def set_sources(hass: HomeAssistant, *sources: dict[str, Any]) -> None:
    manager = await async_get_manager(hass)
    # Not saved: the sources can be those of a later Home Assistant.
    manager.data = {  # type: ignore[assignment]
        "energy_sources": copy.deepcopy(list(sources)),
        "device_consumption": [],
    }


def set_power(hass: HomeAssistant, entity_id: str, value: Any, unit: str = "W") -> None:
    hass.states.async_set(entity_id, str(value), {"unit_of_measurement": unit})


async def fetch(hass: HomeAssistant) -> dict[str, Any]:
    """Return what the provider read, without looking at what it could not read."""
    result = await HomeEnergyProvider().async_fetch(hass, "", {}, "en")
    return result.value if isinstance(result, IncompleteData) else result


async def import_hours(
    hass: HomeAssistant,
    meter: str,
    amounts: Iterable[float],
    *,
    first: datetime = MIDNIGHT,
    unit: str = "kWh",
) -> None:
    """Store what a meter counted in each hour from `first` on, after 1000 before."""
    is_external = ":" in meter
    metadata: StatisticMetaData = {
        "has_sum": True,
        "mean_type": StatisticMeanType.NONE,
        "name": None,
        "source": meter.split(":", maxsplit=1)[0] if is_external else "recorder",
        "statistic_id": meter,
        "unit_class": "energy",
        "unit_of_measurement": unit,
    }
    total = 1000.0
    start = first.astimezone(UTC)
    rows = [StatisticData(start=start - HOUR, state=total, sum=total)]
    for index, amount in enumerate(amounts):
        total += amount
        rows.append(StatisticData(start=start + index * HOUR, state=total, sum=total))
    if is_external:
        statistics.async_add_external_statistics(hass, metadata, rows)
    else:
        statistics.async_import_statistics(hass, metadata, rows)
    await async_wait_recording_done(hass)


async def import_day(hass: HomeAssistant) -> None:
    """Store 13 hours of a sunny day for every meter of `ALL`."""
    await import_hours(hass, "sensor.solar_energy", [0] * 6 + [2] * 7)
    await import_hours(hass, "sensor.grid_used", [0.5] * 6 + [0] * 7)
    await import_hours(hass, "sensor.grid_returned", [0] * 9 + [1] * 4)
    await import_hours(hass, "sensor.battery_in", [0] * 6 + [1] * 3 + [0] * 4)
    await import_hours(hass, "sensor.battery_out", [0.25] * 4 + [0] * 9)


def rounded(amounts: dict[str, Any]) -> dict[str, Any]:
    return {
        key: round(value, 6) if isinstance(value, float) else value
        for key, value in amounts.items()
    }


class TestNow:
    @pytest.mark.usefixtures("home")
    async def test_the_home_is_the_sum_of_what_flows_into_it(
        self, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, *ALL)
        set_power(hass, "sensor.solar_power", 2.4, "kW")
        set_power(hass, "sensor.grid_power", -300)
        set_power(hass, "sensor.battery_power", -1100)
        set_power(hass, "sensor.battery_level", 64, "%")

        data = await fetch(hass)

        assert data["configured"] is True
        assert data["kinds"] == ["solar", "grid", "battery"]
        assert data["now"] == {
            "solar": 2400,
            "grid": -300,
            "battery": -1100,
            "home": 1000,
        }
        assert data["battery_level"] == 64
        assert data["today"] is None

    @pytest.mark.usefixtures("home")
    async def test_several_of_a_kind_are_added_up(self, hass: HomeAssistant) -> None:
        roof = {**SOLAR, "stat_rate": "sensor.garage_power"}
        await set_sources(hass, SOLAR, roof)
        set_power(hass, "sensor.solar_power", 1200)
        set_power(hass, "sensor.garage_power", 0.8, "kW")

        assert (await fetch(hass))["now"] == {"solar": 2000, "home": 2000}

    @pytest.mark.parametrize("state", ["unavailable", "unknown", "nan", "inf", "", "x"])
    @pytest.mark.usefixtures("home")
    async def test_half_a_sum_is_not_shown(
        self, hass: HomeAssistant, state: str
    ) -> None:
        await set_sources(hass, SOLAR, {**SOLAR, "stat_rate": "sensor.garage"}, GRID)
        set_power(hass, "sensor.solar_power", 1200)
        set_power(hass, "sensor.garage", state)
        set_power(hass, "sensor.grid_power", 100)

        now = (await fetch(hass))["now"]

        assert now == {"solar": None, "grid": 100, "home": None}

    @pytest.mark.parametrize(
        ("state", "grid", "used"), [("-300", -300, 700), ("unavailable", None, None)]
    )
    @pytest.mark.usefixtures("home")
    async def test_a_grid_with_two_tariffs_has_one_power(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        state: str,
        grid: float | None,
        used: float | None,
    ) -> None:
        """Home Assistant makes it two sources, and only the first has a sensor."""
        two_tariffs = {
            "type": "grid",
            "flow_from": [
                {"stat_energy_from": "sensor.used_by_day"},
                {"stat_energy_from": "sensor.used_at_night"},
            ],
            "flow_to": [
                {"stat_energy_to": "sensor.returned_by_day"},
                {"stat_energy_to": "sensor.returned_at_night"},
            ],
            "power": [{"stat_rate": "sensor.grid_power"}],
            "cost_adjustment_day": 0.0,
        }
        hass_storage["energy"] = {
            "key": "energy",
            "version": 1,
            "minor_version": 2,
            "data": {"energy_sources": [SOLAR, two_tariffs], "device_consumption": []},
        }
        set_power(hass, "sensor.solar_power", 1000)
        set_power(hass, "sensor.grid_power", state)

        now = (await fetch(hass))["now"]

        manager = await async_get_manager(hass)
        assert manager.data is not None
        assert len(manager.data["energy_sources"]) == 3
        assert now == {"solar": 1000, "grid": grid, "home": used}

    @pytest.mark.parametrize(
        ("source", "kind"), [(SOLAR, "solar"), (BATTERY, "battery")]
    )
    @pytest.mark.usefixtures("home")
    async def test_a_roof_or_battery_without_a_sensor_is_missing_in_the_sum(
        self, hass: HomeAssistant, source: dict[str, Any], kind: str
    ) -> None:
        second = {**source, "stat_rate": None}
        await set_sources(hass, source, second, GRID)
        set_power(hass, source["stat_rate"], 500)
        set_power(hass, "sensor.grid_power", 100)

        now = (await fetch(hass))["now"]

        assert now == {kind: None, "grid": 100, "home": None}

    @pytest.mark.parametrize("unit", ["kWh", "°C", None])
    @pytest.mark.usefixtures("home")
    async def test_a_sensor_without_a_unit_of_power_is_not_a_power(
        self, hass: HomeAssistant, unit: str | None
    ) -> None:
        await set_sources(hass, GRID)
        hass.states.async_set("sensor.grid_power", "5", {"unit_of_measurement": unit})

        assert (await fetch(hass))["now"] == {"grid": None, "home": None}

    @pytest.mark.usefixtures("home")
    async def test_a_kind_without_a_power_sensor_is_left_out(
        self, hass: HomeAssistant
    ) -> None:
        solar = {"type": "solar", "stat_energy_from": "sensor.solar_energy"}
        await set_sources(hass, solar, GRID)
        set_power(hass, "sensor.grid_power", 250)

        data = await fetch(hass)

        assert data["kinds"] == ["solar", "grid"]
        # Without the sun, nobody knows what the home uses.
        assert data["now"] == {"grid": 250}

    @pytest.mark.usefixtures("home")
    async def test_an_inverter_that_uses_a_little_makes_nothing(
        self, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, SOLAR, GRID)
        set_power(hass, "sensor.solar_power", -6)
        set_power(hass, "sensor.grid_power", 200)

        assert (await fetch(hass))["now"] == {"solar": 0, "grid": 200, "home": 200}

    async def test_an_inverter_that_sleeps_at_night_makes_nothing(
        self, hass: HomeAssistant, home: FrozenDateTimeFactory
    ) -> None:
        await set_sources(hass, SOLAR, GRID)
        set_power(hass, "sensor.solar_power", "unavailable")
        set_power(hass, "sensor.grid_power", 200)
        assert (await fetch(hass))["now"]["home"] is None

        home.move_to(NOW.replace(hour=23))
        assert (await fetch(hass))["now"] == {"solar": 0, "grid": 200, "home": 200}

        # Without a place nobody knows when it is night.
        hass.config.latitude = hass.config.longitude = 0
        assert (await fetch(hass))["now"]["solar"] is None

    @pytest.mark.usefixtures("home")
    async def test_the_home_never_uses_less_than_nothing(
        self, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, SOLAR, GRID)
        set_power(hass, "sensor.solar_power", 1000)
        set_power(hass, "sensor.grid_power", -1040)

        assert (await fetch(hass))["now"]["home"] == 0

    @pytest.mark.parametrize(
        ("batteries", "level"),
        [
            ([("80", None), ("20", None)], 50),
            ([("80", 10.0), ("20", 5.0)], 60),
            # One without a capacity counts as the average of the others.
            ([("80", 10.0), ("20", None)], 50),
            ([("80", None), ("unavailable", None)], 80),
            ([("unavailable", 10.0)], None),
            ([], None),
        ],
    )
    @pytest.mark.usefixtures("home")
    async def test_a_larger_battery_counts_more(
        self,
        hass: HomeAssistant,
        batteries: list[tuple[str, float | None]],
        level: float | None,
    ) -> None:
        sources: list[dict[str, Any]] = [GRID]
        for index, (state, capacity) in enumerate(batteries):
            sensor = f"sensor.level_{index}"
            set_power(hass, sensor, state, "%")
            source = {**BATTERY, "stat_soc": sensor}
            sources.append(source | ({"capacity": capacity} if capacity else {}))
        await set_sources(hass, *sources)

        assert (await fetch(hass))["battery_level"] == level

    @pytest.mark.usefixtures("home")
    async def test_a_sensor_can_tell_the_capacity(self, hass: HomeAssistant) -> None:
        """Home Assistant 2026.12 has the key `entity_capacity`."""
        first = {**BATTERY, "entity_capacity": "sensor.capacity"}
        second = {**BATTERY, "stat_soc": "sensor.other", "capacity": 5.0}
        await set_sources(hass, first, second)
        set_power(hass, "sensor.capacity", 15000, "Wh")
        set_power(hass, "sensor.battery_level", 80, "%")
        set_power(hass, "sensor.other", 20, "%")

        assert (await fetch(hass))["battery_level"] == 65

    async def test_home_assistant_turns_other_sensors_into_the_same_power(
        self, recorder_mock: Recorder, hass: HomeAssistant
    ) -> None:
        """An inverted sensor and two sensors, through the real energy dashboard."""
        del recorder_mock
        assert await async_setup_component(hass, "energy", {})
        await hass.async_block_till_done()
        set_power(hass, "sensor.export", 300)
        set_power(hass, "sensor.discharge", 0)
        set_power(hass, "sensor.charge", 1.1, "kW")
        grid = {
            "type": "grid",
            "stat_energy_from": "sensor.grid_used",
            "stat_energy_to": None,
            "stat_cost": None,
            "entity_energy_price": None,
            "number_energy_price": None,
            "stat_compensation": None,
            "entity_energy_price_export": None,
            "number_energy_price_export": None,
            "power_config": {"stat_rate_inverted": "sensor.export"},
            "cost_adjustment_day": 0.0,
        }
        battery = {
            "type": "battery",
            "stat_energy_from": "sensor.battery_out",
            "stat_energy_to": "sensor.battery_in",
            "power_config": {
                "stat_rate_from": "sensor.discharge",
                "stat_rate_to": "sensor.charge",
            },
        }
        manager = await async_get_manager(hass)
        await manager.async_update(
            {"energy_sources": [grid, battery], "device_consumption": []}  # type: ignore[list-item]
        )
        await hass.async_block_till_done()

        now = (await fetch(hass))["now"]

        assert now["grid"] == -300
        assert now["battery"] == -1100


class TestToday:
    @pytest.mark.usefixtures("recorded")
    async def test_the_day_is_added_up_from_midnight(self, hass: HomeAssistant) -> None:
        await set_sources(hass, *ALL)
        await import_day(hass)

        assert rounded((await fetch(hass))["today"]) == {
            "date": "2026-06-21",
            "solar": 14,
            "used": 3,
            "returned": 4,
            "charged": 3,
            "discharged": 1,
            "home": 11,
        }

    @pytest.mark.usefixtures("recorded")
    async def test_wh_and_mwh_become_kwh(self, hass: HomeAssistant) -> None:
        roof = {"type": "solar", "stat_energy_from": "sensor.garage_energy"}
        await set_sources(hass, SOLAR, roof)
        await import_hours(hass, "sensor.solar_energy", [1500], unit="Wh")
        await import_hours(hass, "sensor.garage_energy", [0.002], unit="MWh")

        today = rounded((await fetch(hass))["today"])

        assert today == {"date": "2026-06-21", "solar": 3.5, "home": 3.5}

    @pytest.mark.usefixtures("recorded")
    async def test_a_meter_need_not_be_an_entity(self, hass: HomeAssistant) -> None:
        await set_sources(hass, {"type": "grid", "stat_energy_from": "tibber:used"})
        await import_hours(hass, "tibber:used", [1, 2])

        data = await fetch(hass)

        assert rounded(data["today"]) == {"date": "2026-06-21", "used": 3, "home": 3}
        assert data["now"] == {}

    @pytest.mark.usefixtures("recorded")
    async def test_each_direction_of_a_battery_and_unknown_sources(
        self, hass: HomeAssistant
    ) -> None:
        """Home Assistant 2026.12 measures a battery also by direction."""
        battery = {
            "type": "battery",
            "stat_energy_from_grid": "sensor.from_grid",
            "stat_energy_from_solar": "sensor.from_solar",
            "stat_energy_to_home": "sensor.to_home",
        }
        meter = {"type": "home", "stat_energy_to": "sensor.whole_home"}
        await set_sources(hass, battery, meter, {"type": "gas"}, {"type": "wind"}, {})
        await import_hours(hass, "sensor.from_grid", [1, 1])
        await import_hours(hass, "sensor.from_solar", [0, 3])
        await import_hours(hass, "sensor.to_home", [9, 0])

        data = await fetch(hass)

        assert data["kinds"] == ["battery"]
        today = rounded(data["today"])
        assert today["charged"] == 5
        assert today["discharged"] == 9

    @pytest.mark.usefixtures("recorded")
    async def test_a_meter_that_goes_back_counts_as_in_the_energy_dashboard(
        self, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, {**GRID, "stat_energy_to": None})
        await import_hours(hass, "sensor.grid_used", [2, -1, 3])

        today = rounded((await fetch(hass))["today"])

        assert today == {"date": "2026-06-21", "used": 4, "home": 5}

    @pytest.mark.usefixtures("recorded")
    async def test_a_home_never_uses_less_than_nothing(
        self, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, GRID)
        await import_hours(hass, "sensor.grid_used", [1])
        await import_hours(hass, "sensor.grid_returned", [3])

        today = rounded((await fetch(hass))["today"])

        assert today == {"date": "2026-06-21", "used": 1, "returned": 3, "home": 0}

    @pytest.mark.usefixtures("recorded")
    async def test_the_home_needs_a_meter_for_each_kind(
        self, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, SOLAR, {"type": "grid", "stat_rate": "sensor.x"})
        await import_hours(hass, "sensor.solar_energy", [1])

        today = rounded((await fetch(hass))["today"])

        assert today == {"date": "2026-06-21", "solar": 1}

    @pytest.mark.usefixtures("recorded")
    async def test_a_meter_without_statistics_is_not_zero(
        self, hass: HomeAssistant
    ) -> None:
        second = {"type": "grid", "stat_energy_from": "sensor.private_name"}
        await set_sources(hass, SOLAR, GRID, second)
        await import_hours(hass, "sensor.solar_energy", [1])
        await import_hours(hass, "sensor.grid_used", [1])
        await import_hours(hass, "sensor.grid_returned", [0])

        result = await HomeEnergyProvider().async_fetch(hass, "", {}, "en")

        assert isinstance(result, IncompleteData)
        # Nothing old takes its place, and the warning keeps the meter private.
        assert result.missing_keys == ()
        assert str(result.error) == "no statistics for today: used"
        assert rounded(result.value["today"]) == {
            "date": "2026-06-21",
            "solar": 1,
            "used": None,
            "returned": 0,
            "home": None,
        }

    async def test_a_sleeping_inverter_made_nothing_before_sunrise(
        self, recorded: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, SOLAR, {**GRID, "stat_energy_to": None})
        await import_hours(hass, "sensor.grid_used", [1] * 3)
        await import_hours(hass, "sensor.solar_energy", [])
        recorded.move_to(MIDNIGHT + 3 * HOUR + timedelta(minutes=10))

        today = rounded((await fetch(hass))["today"])
        assert today == {"date": "2026-06-21", "solar": 0, "used": 3, "home": 3}

        # The sun rises at 4:14, and then the meter has to say it.
        recorded.move_to(MIDNIGHT + 5 * HOUR + timedelta(minutes=10))
        today = (await fetch(hass))["today"]
        assert today["solar"] is None
        assert today["home"] is None

    async def test_after_midnight_there_is_nothing_yet(
        self, recorded: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        await set_sources(hass, *ALL)
        await import_day(hass)
        tomorrow = MIDNIGHT + 24 * HOUR
        for minutes in (0, 30, 65):
            recorded.move_to(tomorrow + timedelta(minutes=minutes))
            result = await HomeEnergyProvider().async_fetch(hass, "", {}, "en")
            assert isinstance(result, dict)
            # It says what will be known, so that the picture keeps its layout.
            assert result["today"] == {
                "date": "2026-06-22",
                "solar": None,
                "used": None,
                "returned": None,
                "charged": None,
                "discharged": None,
                "home": None,
            }

        recorded.move_to(tomorrow + timedelta(minutes=66))
        assert (await fetch(hass))["today"]["date"] == "2026-06-22"

    @pytest.mark.parametrize(
        ("day", "length"), [(date(2026, 3, 29), 23), (date(2026, 10, 25), 25)]
    )
    async def test_a_day_of_a_clock_change_has_all_its_hours(
        self,
        recorded: FrozenDateTimeFactory,
        hass: HomeAssistant,
        day: date,
        length: int,
    ) -> None:
        midnight = datetime(day.year, day.month, day.day, tzinfo=WARSAW)
        await set_sources(hass, {**GRID, "stat_energy_to": None})
        # The hour before midnight is not a part of the day.
        await import_hours(
            hass, "sensor.grid_used", [50] + [1] * (length - 1), first=midnight - HOUR
        )
        recorded.move_to(midnight.astimezone(UTC) + length * HOUR - HOUR / 2)

        today = rounded((await fetch(hass))["today"])

        assert today == {"date": str(day), "used": length - 1, "home": length - 1}

    async def test_a_midnight_between_two_full_hours(
        self, recorded: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        zone = ZoneInfo("Asia/Kathmandu")
        await hass.config.async_set_time_zone("Asia/Kathmandu")
        # 18:15 in UTC. Statistics have only full hours there.
        midnight = datetime(2026, 6, 21, tzinfo=zone).astimezone(UTC)
        full_hour = midnight + timedelta(minutes=45)
        await set_sources(hass, {**GRID, "stat_energy_to": None})
        await import_hours(hass, "sensor.grid_used", [50, 1, 2], first=full_hour - HOUR)

        recorded.move_to(full_hour + HOUR)
        assert (await fetch(hass))["today"]["used"] is None
        recorded.move_to(full_hour + 2 * HOUR + timedelta(minutes=10))
        assert rounded((await fetch(hass))["today"])["used"] == 3


def texts(rendered: Any) -> list[str]:
    return [one["value"] for one in rendered.elements if one["type"] == "text"]


class TestOnADashboard:
    async def test_a_new_inklet_shows_the_home_without_any_setting(
        self, recorded: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        del recorded
        await set_sources(hass, *ALL)
        await import_day(hass)
        set_power(hass, "sensor.solar_power", 2400)
        set_power(hass, "sensor.grid_power", -300)
        set_power(hass, "sensor.battery_power", -1100)

        rendered = await compile_widget(hass, widget_item("energy-overview"))

        assert rendered.warnings == []
        shown = texts(rendered)
        assert {"2.4 kW", "300 W", "to grid", "1.1 kW", "charging", "1.0 kW"} <= {
            *shown
        }
        assert {"14.0 kWh", "3.0 kWh used", "4.0 kWh returned", "11.0 kWh"} <= {*shown}
        # Its power changes all the time, so only the hour lets it be drawn again.
        assert rendered.next_change_at == NOW.replace(minute=0) + timedelta(minutes=66)
        assert "sensor.solar_power" not in rendered.dependencies.entities

    async def test_old_energy_is_shown_only_on_its_own_day(
        self, recorded: FrozenDateTimeFactory, hass: HomeAssistant
    ) -> None:
        item = widget_item("energy-overview", options={"showNow": False})
        await set_sources(hass, {**GRID, "stat_energy_to": None})
        await import_hours(hass, "sensor.grid_used", [1] * 13)
        assert "13.0 kWh" in texts(await compile_widget(hass, item))

        recorded.move_to(NOW + HOUR)
        # The answer is not kept for an hour.
        del hass.data[long_term_statistics.ANSWERS]
        with patch(READ, side_effect=HomeAssistantError("busy")):
            old = await compile_widget(hass, item)
            assert "13.0 kWh" in texts(old)
            assert old.warnings

            recorded.move_to(NOW + 12 * HOUR)
            tomorrow = texts(await compile_widget(hass, item))
        assert "13.0 kWh" not in tomorrow
        assert "—" in tomorrow

    @pytest.mark.usefixtures("home")
    async def test_a_home_without_the_energy_dashboard_is_told_what_to_do(
        self, hass: HomeAssistant
    ) -> None:
        rendered = await compile_widget(hass, widget_item("energy-overview"))

        assert " ".join(texts(rendered)) == (
            "Set up the energy dashboard in Home Assistant"
        )


class TestWithoutData:
    @pytest.mark.usefixtures("home")
    async def test_not_set_up(self, hass: HomeAssistant) -> None:
        nothing = {
            "configured": False,
            "kinds": [],
            "now": {},
            "battery_level": None,
            "today": None,
        }
        assert await fetch(hass) == nothing

        await set_sources(hass)
        assert await fetch(hass) == nothing
        await set_sources(hass, {"type": "gas", "stat_energy_from": "sensor.gas"})
        assert await fetch(hass) == nothing

        await set_sources(hass, *ALL)
        hass.config.components.remove("energy")
        assert await fetch(hass) == nothing

    @pytest.mark.parametrize("error", [HomeAssistantError("busy"), RuntimeError("x")])
    @pytest.mark.usefixtures("recorded")
    async def test_a_failing_recorder_leaves_the_power(
        self, hass: HomeAssistant, error: Exception
    ) -> None:
        await set_sources(hass, GRID)
        set_power(hass, "sensor.grid_power", 250)

        with patch(READ, side_effect=error):
            result = await HomeEnergyProvider().async_fetch(hass, "", {}, "en")

        assert isinstance(result, IncompleteData)
        assert result.missing_keys == ("today",)
        assert result.value["now"] == {"grid": 250, "home": 250}
        unknown = {"used": None, "returned": None, "home": None}
        assert result.value["today"] == {"date": "2026-06-21", **unknown}

    async def test_it_changes_when_the_next_hour_is_written(
        self, hass: HomeAssistant, home: FrozenDateTimeFactory
    ) -> None:
        provider = HomeEnergyProvider()
        nothing = await fetch(hass)
        assert provider.next_change("", nothing) is None

        await set_sources(hass, *ALL)
        data = await fetch(hass)
        full_hour = NOW.replace(minute=0)
        assert provider.next_change("", data) == full_hour + timedelta(minutes=66)
        home.move_to(full_hour + timedelta(minutes=5))
        assert provider.next_change("", data) == full_hour + timedelta(minutes=6)
        home.move_to(full_hour + timedelta(minutes=6))
        assert provider.next_change("", data) == full_hour + timedelta(minutes=66)
