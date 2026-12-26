"""Sensor Inklets can show an attribute of an entity in place of its state."""

from __future__ import annotations

import json
import re
from datetime import date, datetime, time, timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import homeassistant.components as home_assistant_components
import pytest
import yaml
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.data_providers import IncompleteData
from custom_components.opendisplay_studio.data_providers.entity_state import (
    EntityStateProvider,
)
from custom_components.opendisplay_studio.private_attributes import HIDDEN_ATTRIBUTES
from custom_components.opendisplay_studio.sdk import CUT_MARK
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import (
    ManifestError,
    parse_manifest,
)

from .test_items import dashboard
from .test_widgets import HELLO_MANIFEST, compile_widget, package, texts, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

THERMOSTAT = "climate.hall"
HEATING = {
    "friendly_name": "Hall",
    "temperature": 21.5,
    "current_temperature": 19,
    "hvac_action": "heating",
}
PRIVATE = "do-not-show"
SHOW_ONE = ("sensor-card", "sensor-list", "gauge", "thermometer")


async def attribute_of(
    hass: HomeAssistant,
    value: object,
    attribute: str = "thing",
    entity_id: str = "sensor.one",
    language: str = "en",
    **others: object,
) -> dict[str, Any]:
    """Return what the provider makes of one attribute."""
    hass.states.async_set(entity_id, "on", {attribute: value, **others})
    return await read(hass, entity_id, attribute, language)


async def read(
    hass: HomeAssistant, entity_id: str, attribute: str | None, language: str = "en"
) -> dict[str, Any]:
    data = await EntityStateProvider().async_fetch(
        hass, entity_id, {"attribute": attribute}, language
    )
    assert isinstance(data, dict)
    return data


def shown(data: dict[str, Any]) -> tuple[str, str, bool]:
    return data["display_state"], data["unit"], data["available"]


NOTHING = ("—", "", False)


def translated(language: str, domain: str, attribute: str, value: str) -> str:
    """Return the word of the installed Home Assistant, whose wording changes."""
    folder = Path(home_assistant_components.__file__).parent / domain
    file = folder / "translations" / f"{language}.json"
    words = json.loads(file.read_text(encoding="utf-8"))["entity_component"]["_"]
    word: str = words["state_attributes"][attribute]["state"][value]
    return word[0].upper() + word[1:]


class TestTheState:
    @pytest.mark.parametrize("params", [{}, {"attribute": None}, {"attribute": ""}])
    async def test_is_the_same_without_an_attribute(
        self, hass: HomeAssistant, params: dict[str, Any]
    ) -> None:
        hass.states.async_set(
            "sensor.one",
            "20.5",
            {
                "friendly_name": "One",
                "unit_of_measurement": "°C",
                "device_class": "temperature",
            },
        )

        data = await EntityStateProvider().async_fetch(hass, "sensor.one", params, "en")

        state = hass.states.get("sensor.one")
        assert state is not None
        assert data == {
            "id": "sensor.one",
            "missing": False,
            "name": "One",
            "state": "20.5",
            "display_state": "20.5",
            "unit": "°C",
            "icon": "thermometer",
            "device_class": "temperature",
            "available": True,
            "last_changed": state.last_changed.isoformat(),
        }


class TestTheValue:
    async def test_replaces_the_state_and_keeps_what_the_entity_is(
        self, hass: HomeAssistant
    ) -> None:
        hass.states.async_set(THERMOSTAT, "heat", HEATING)
        entity = await read(hass, THERMOSTAT, None)

        data = await read(hass, THERMOSTAT, "temperature")

        assert data == {
            **entity,
            "attribute": "temperature",
            "state": "21.5",
            "display_state": "21.5",
            "unit": "°C",
            "device_class": None,
            "available": True,
        }

    @pytest.mark.parametrize(
        ("value", "text"),
        [
            (7, "7"),
            (-0.5, "-0.5"),
            ("plain", "plain"),
            ("  two\nlines ", "two lines"),
            ("2026-05-04T10:00:00+00:00", "2026-05-04T10:00:00+00:00"),
            (["a", "b", 3], "a, b, 3"),
            ((255, 0, 10), "255, 0, 10"),
            ("tokens and a/b: c", "tokens and a/b: c"),
            (["one"], "one"),
        ],
    )
    async def test_is_written_as_text(
        self, hass: HomeAssistant, value: object, text: str
    ) -> None:
        data = await attribute_of(hass, value)

        assert (data["state"], *shown(data)) == (text, text, "", True)

    @pytest.mark.parametrize(
        "value",
        [
            None,
            "",
            " ",
            [],
            {},
            {"a": 1},
            [{"a": 1}],
            [1, None],
            float("nan"),
            float("inf"),
            timedelta(1),
            object(),
        ],
    )
    async def test_is_missing_when_no_text_can_tell_it(
        self, hass: HomeAssistant, value: object
    ) -> None:
        data = await attribute_of(hass, value)

        assert shown(data) == NOTHING
        assert data["missing"] is False
        assert data["state"] == "unavailable"

    @pytest.mark.parametrize(
        ("value", "text"),
        [
            (21.0, "21"),
            (0.1 + 0.2, "0.3"),
            (21.299999999999997, "21.3"),
            (52.12345, "52.12"),
            (-0.001, "0"),
            (1e-7, "0"),
            (1e16, "10000000000000000"),
        ],
    )
    async def test_a_fraction_is_rounded_as_in_home_assistant(
        self, hass: HomeAssistant, value: float, text: str
    ) -> None:
        data = await attribute_of(hass, value)

        assert (data["state"], data["display_state"]) == (str(value), text)

    async def test_fractions_in_a_list_have_the_sign_of_the_language(
        self, hass: HomeAssistant
    ) -> None:
        data = await attribute_of(hass, [0.1 + 0.2, 1], language="de")

        assert data["display_state"] == "0,3, 1"

    async def test_has_a_limit_like_a_state(self, hass: HomeAssistant) -> None:
        text = await attribute_of(hass, "x" * 5000)
        listed = await attribute_of(hass, ["effect"] * 5000)

        assert len(text["state"]) == len(text["display_state"]) == 255
        assert len(listed["display_state"]) == 255

    async def test_an_attribute_the_entity_lacks_is_missing(
        self, hass: HomeAssistant
    ) -> None:
        hass.states.async_set(THERMOSTAT, "heat", HEATING)

        assert shown(await read(hass, THERMOSTAT, "humidity")) == NOTHING

    async def test_is_judged_and_not_the_state(self, hass: HomeAssistant) -> None:
        hass.states.async_set(THERMOSTAT, "unknown", HEATING)
        assert shown(await read(hass, THERMOSTAT, "temperature")) == (
            "21.5",
            "°C",
            True,
        )

        hass.states.async_set(THERMOSTAT, "unavailable", {"friendly_name": "Hall"})
        assert shown(await read(hass, THERMOSTAT, "temperature")) == NOTHING

    async def test_a_removed_entity_is_missing(self, hass: HomeAssistant) -> None:
        data = await read(hass, "climate.gone", "temperature")

        assert data == EntityStateProvider().placeholder("climate.gone")

    @pytest.mark.parametrize(
        "attribute", ["access_token", "entity_picture", "entity_picture_local"]
    )
    async def test_a_secret_is_missing(
        self, hass: HomeAssistant, attribute: str
    ) -> None:
        data = await attribute_of(hass, PRIVATE, attribute, "camera.door")

        assert shown(data) == NOTHING
        assert PRIVATE not in str(data)

    @pytest.mark.parametrize(
        "address",
        [
            f"http://192.168.1.10:8123/api/hls/{PRIVATE}/master_playlist.m3u8",
            f"/api/hls/{PRIVATE}/master_playlist.m3u8",
            f"/media/local/a.mp3?authSig={PRIVATE}",
            f"/local/door.jpg?TOKEN={PRIVATE}",
            f"rtsp://user:{PRIVATE}@camera/live",
            f"https://prodvpn-eu-1.netatmo.net/{PRIVATE}/a/b,,",
            f"https://ring.example/video.mp4?X-Amz-Signature={PRIVATE}",
        ],
    )
    @pytest.mark.parametrize(
        "attribute", ["media_content_id", "vpn_url", "local_url", "video_url"]
    )
    async def test_an_address_is_missing(
        self, hass: HomeAssistant, address: str, attribute: str
    ) -> None:
        for value in (address, ["harmless", address], [[address]], {"a": address}):
            data = await attribute_of(hass, value, attribute, "camera.door")

            assert shown(data) == NOTHING
            assert PRIVATE not in str(data)

    def test_the_panel_offers_none_that_is_never_shown(self) -> None:
        source = Path(__file__).parents[1] / "frontend-src/src/widget-fields.ts"
        text = source.read_text(encoding="utf-8")
        names = text.split("const HIDDEN_ATTRIBUTES = [", 1)[1].split("]", 1)[0]

        assert set(re.findall(r'"(\w+)"', names)) >= HIDDEN_ATTRIBUTES


class TestTheWords:
    @pytest.mark.parametrize("language", ["en", "de", "pl"])
    async def test_are_those_of_home_assistant(
        self, hass: HomeAssistant, language: str
    ) -> None:
        hass.states.async_set(THERMOSTAT, "heat", HEATING)

        data = await read(hass, THERMOSTAT, "hvac_action", language)

        word = translated(language, "climate", "hvac_action", "heating")
        assert shown(data) == (word, "", True)
        assert data["state"] == "heating"

    async def test_each_entry_of_a_list_has_its_own(self, hass: HomeAssistant) -> None:
        data = await attribute_of(
            hass, ["heating", "own"], "hvac_action", THERMOSTAT, "de"
        )

        word = translated("de", "climate", "hvac_action", "heating")
        assert data["display_state"] == f"{word}, own"

    @pytest.mark.parametrize(
        ("language", "yes", "no"),
        [("en", "Yes", "No"), ("de", "Ja", "Nein"), ("pl", "Tak", "Nie")],
    )
    async def test_a_switch_is_yes_or_no(
        self, hass: HomeAssistant, language: str, yes: str, no: str
    ) -> None:
        on = await attribute_of(hass, value=True, language=language)
        off = await attribute_of(hass, value=False, language=language)

        assert (on["state"], *shown(on)) == ("true", yes, "", True)
        assert (off["state"], *shown(off)) == ("false", no, "", True)

    async def test_a_switch_home_assistant_has_words_for(
        self, hass: HomeAssistant
    ) -> None:
        data = await attribute_of(
            hass, value=True, attribute="editable", entity_id="counter.visits"
        )

        assert data["display_state"] == translated("en", "counter", "editable", "true")

    async def test_the_own_words_of_an_integration_go_first(
        self, hass: HomeAssistant
    ) -> None:
        registry = er.async_get(hass)
        entry = registry.async_get_or_create(
            "climate", "netatmo", "1", translation_key="thermostat"
        )
        path = "component.netatmo.entity.climate.thermostat.state_attributes"

        async def words(
            _hass: object, _language: str, category: str, _integrations: object
        ) -> dict[str, str]:
            own = {f"{path}.preset_mode.state.frost_guard": "Frost guard"}
            return own if category == "entity" else {}

        module = "custom_components.opendisplay_studio.data_providers.entity_words"
        with patch(f"{module}.async_get_translations", words):
            data = await attribute_of(
                hass, "frost_guard", "preset_mode", entry.entity_id
            )

        assert data["display_state"] == "Frost guard"

    async def test_that_cannot_be_read_give_way_to_the_text(
        self, hass: HomeAssistant
    ) -> None:
        hass.states.async_set(THERMOSTAT, "heat", HEATING)
        module = "custom_components.opendisplay_studio.data_providers.entity_words"

        with patch(
            f"{module}.async_get_translations", side_effect=HomeAssistantError("no")
        ):
            data = await EntityStateProvider().async_fetch(
                hass, THERMOSTAT, {"attribute": "hvac_action"}, "en"
            )

        assert isinstance(data, IncompleteData)
        assert shown(data.value) == ("heating", "", True)


class TestDates:
    """Home Assistant keeps some attributes as objects, such as `last_triggered`."""

    @pytest.fixture(autouse=True)
    async def in_warsaw(self, hass: HomeAssistant, freezer: Any) -> Any:
        zone = hass.config.time_zone
        await hass.config.async_set_time_zone("Europe/Warsaw")
        freezer.move_to("2026-05-04T10:00:00+00:00")
        yield
        await hass.config.async_set_time_zone(zone)

    @pytest.mark.parametrize(
        ("language", "text"),
        [("en", "May 5, 00:30"), ("de", "5. Mai, 00:30"), ("pl", "5 maj, 00:30")],
    )
    async def test_are_in_the_language_and_time_zone(
        self, hass: HomeAssistant, language: str, text: str
    ) -> None:
        moment = datetime.fromisoformat("2026-05-04T22:30:00+00:00")

        data = await attribute_of(hass, moment, "last_triggered", language=language)

        assert shown(data) == (text, "", True)

    @pytest.mark.parametrize(
        ("value", "text"),
        [
            (date(2026, 12, 24), "Dec 24"),
            (date(2024, 12, 24), "Dec 24 2024"),
            (time(7, 5, 30), "07:05"),
        ],
    )
    async def test_say_the_year_only_when_it_is_another_one(
        self, hass: HomeAssistant, value: object, text: str
    ) -> None:
        assert dt_util.now().year == 2026

        assert (await attribute_of(hass, value))["display_state"] == text


class TestUnits:
    @pytest.mark.parametrize(
        ("place", "value", "shown_as"),
        [
            ("climate.hall.temperature", 21.5, "21.5 °C"),
            ("climate.hall.current_temperature", 19, "19 °C"),
            ("climate.hall.target_temp_high", 24, "24 °C"),
            ("climate.hall.current_humidity", 45, "45 %"),
            ("climate.hall.target_humidity_low", 40, "40 %"),
            ("climate.hall.target_humidity_high", 60, "60 %"),
            ("climate.hall.hvac_action", "own", "own"),
            ("water_heater.tank.current_temperature", 48, "48 °C"),
            ("humidifier.bedroom.humidity", 50, "50 %"),
            ("cover.blind.current_position", 30, "30 %"),
            ("cover.blind.current_tilt_position", 30, "30 %"),
            ("valve.garden.current_position", 100, "100 %"),
            ("fan.ceiling.percentage", 66, "66 %"),
            ("light.desk.brightness", 128, "50 %"),
            ("light.desk.brightness", 255, "100 %"),
            ("light.desk.color_temp_kelvin", 2700, "2700 K"),
            ("media_player.den.volume_level", 0.35, "35 %"),
            ("sun.sun.elevation", 12.5, "12.5 °"),
            ("vacuum.robot.battery_level", 80, "80 %"),
            ("device_tracker.phone.battery_level", 80, "80 %"),
            ("weather.home.humidity", 70, "70 %"),
            ("sensor.one.temperature", 21.5, "21.5 °C"),
            ("fan.purifier.current_temperature", 21, "21 °C"),
            ("media_player.den.media_duration", 3725, "3725"),
            ("sensor.one.voltage", 3, "3"),
        ],
    )
    async def test_are_the_usual_ones(
        self, hass: HomeAssistant, place: str, value: object, shown_as: str
    ) -> None:
        entity_id, attribute = place.rsplit(".", 1)

        data = await attribute_of(hass, value, attribute, entity_id)

        assert f"{data['display_state']} {data['unit']}".strip() == shown_as
        assert data["state"] == data["display_state"]

    async def test_the_unit_of_the_entity_is_not_that_of_an_attribute(
        self, hass: HomeAssistant
    ) -> None:
        data = await attribute_of(hass, 3, unit_of_measurement="kWh")

        assert data["unit"] == ""

    async def test_a_thermostat_has_the_degrees_of_the_system(
        self, hass: HomeAssistant
    ) -> None:
        hass.config.units = US_CUSTOMARY_SYSTEM

        data = await attribute_of(hass, 70, "temperature", THERMOSTAT)

        assert shown(data) == ("70", "°F", True)

    @pytest.mark.parametrize(
        ("attribute", "names", "unit"),
        [
            ("temperature", "temperature_unit", "°F"),
            ("apparent_temperature", "temperature_unit", "°F"),
            ("dew_point", "temperature_unit", "°F"),
            ("pressure", "pressure_unit", "inHg"),
            ("wind_speed", "wind_speed_unit", "mph"),
            ("wind_gust_speed", "wind_speed_unit", "mph"),
            ("visibility", "visibility_unit", "mi"),
        ],
    )
    async def test_the_weather_names_its_own(
        self, hass: HomeAssistant, attribute: str, names: str, unit: str
    ) -> None:
        data = await attribute_of(hass, 8, attribute, "weather.home", **{names: unit})
        without = await attribute_of(hass, 8, attribute, "weather.home")

        assert shown(data) == ("8", unit, True)
        usual = "°C" if names == "temperature_unit" else ""
        assert shown(without) == ("8", usual, True)

    async def test_a_word_has_no_unit(self, hass: HomeAssistant) -> None:
        data = await attribute_of(hass, "auto", "temperature", THERMOSTAT)

        assert shown(data) == ("auto", "", True)


def pick(entity_id: str = THERMOSTAT, **fields: Any) -> dict[str, Any]:
    return {"entities": [{"id": entity_id, **fields}]}


class TestInTheInklets:
    @pytest.fixture(autouse=True)
    def thermostat(self, hass: HomeAssistant) -> None:
        hass.states.async_set(THERMOSTAT, "heat", HEATING)

    @pytest.mark.parametrize("widget", SHOW_ONE)
    async def test_one_entity_can_show_two_attributes(
        self, hass: HomeAssistant, widget: str
    ) -> None:
        options = {"decimals": "1"}
        items = [
            widget_item(
                widget,
                sources=pick(attribute=attribute),
                options=options,
                item_id=attribute,
            )
            for attribute in ("temperature", "current_temperature")
        ]
        value = validate_dashboard(dashboard(items), DEFAULT_REGISTRY)

        result = await async_compile_dashboard(hass, value, DEFAULT_REGISTRY)

        drawn = " ".join(texts(result))
        assert "21.5" in drawn
        assert "19.0" in drawn
        assert drawn.count("°C") == 2
        assert drawn.count("Hall") == 2
        assert result.warnings == []

    async def test_a_list_shows_states_and_attributes_side_by_side(
        self, hass: HomeAssistant
    ) -> None:
        hass.states.async_set("sensor.one", "5", {"unit_of_measurement": "W"})
        sources = {
            "entities": [
                {"id": THERMOSTAT, "attribute": "temperature"},
                {"id": "sensor.one"},
            ]
        }

        result = await compile_widget(hass, widget_item("sensor-list", sources=sources))

        drawn = " ".join(texts(result))
        assert "21.5 °C" in drawn
        assert "5 W" in drawn

    @pytest.mark.parametrize("widget", ["sensor-card", "sensor-list"])
    async def test_a_long_list_stays_in_one_line(
        self, hass: HomeAssistant, widget: str
    ) -> None:
        effects = {"friendly_name": "Lamp", "effect_list": ["rainbow", "candle"] * 40}
        hass.states.async_set("light.desk", "on", effects)
        sources = pick("light.desk", attribute="effect_list")

        result = await compile_widget(hass, widget_item(widget, sources=sources))

        value = next(text for text in texts(result) if text.startswith("rainbow"))
        assert value.endswith(CUT_MARK)
        assert "\n" not in value
        assert any(text.startswith("Lamp") for text in texts(result))
        assert result.warnings == []

    @pytest.mark.parametrize("widget", SHOW_ONE)
    @pytest.mark.parametrize(
        ("decimals", "text"), [("auto", "0,3"), ("0", "0"), ("3", "0,300")]
    )
    async def test_a_fraction_has_no_long_tail(
        self, hass: HomeAssistant, widget: str, decimals: str, text: str
    ) -> None:
        hass.states.async_set("sensor.one", "1", {"share": 0.1 + 0.2})
        item = widget_item(
            widget,
            sources=pick("sensor.one", attribute="share"),
            options={"decimals": decimals},
        )

        assert text in texts(await compile_widget(hass, item, "de"))

    @pytest.mark.parametrize("widget", ["sensor-card", "sensor-list"])
    async def test_a_state_keeps_all_of_its_digits(
        self, hass: HomeAssistant, widget: str
    ) -> None:
        hass.states.async_set("sensor.one", "0.30000004")

        result = await compile_widget(
            hass, widget_item(widget, sources=pick("sensor.one"))
        )

        assert "0.30000004" in texts(result)

    async def test_a_limit_applies_to_what_is_shown(self, hass: HomeAssistant) -> None:
        item = widget_item(
            "sensor-card",
            sources=pick(attribute="temperature"),
            options={"alertAbove": "21", "alertColor": "red"},
        )

        result = await compile_widget(hass, item)

        colors = {str(e.get("value")): e.get("color") for e in result.elements}
        assert colors["21.5"] == "red"

    @pytest.mark.parametrize("widget", ["gauge", "thermometer"])
    @pytest.mark.parametrize(
        ("attribute", "state"),
        [(None, "heat"), (None, "unavailable"), ("hvac_action", "heat")],
    )
    async def test_a_dial_asks_for_a_number(
        self, hass: HomeAssistant, widget: str, attribute: str | None, state: str
    ) -> None:
        hass.states.async_set(THERMOSTAT, state, HEATING)
        fields = {} if attribute is None else {"attribute": attribute}

        result = await compile_widget(
            hass, widget_item(widget, sources=pick(**fields)), "en"
        )

        assert " ".join(texts(result)) == "Choose an attribute with a number"

    @pytest.mark.parametrize("widget", ["gauge", "thermometer"])
    async def test_a_dial_of_an_attribute_that_is_missing_has_no_value(
        self, hass: HomeAssistant, widget: str
    ) -> None:
        item = widget_item(widget, sources=pick(attribute="humidity"))

        assert "—" in texts(await compile_widget(hass, item))

    @pytest.mark.parametrize("widget", ["gauge", "thermometer"])
    async def test_the_dial_of_a_sensor_with_a_word_stays(
        self, hass: HomeAssistant, widget: str
    ) -> None:
        hass.states.async_set("sensor.one", "Working")

        result = await compile_widget(
            hass, widget_item(widget, sources=pick("sensor.one"))
        )

        assert "Working" in texts(result)

    async def test_an_old_attribute_is_never_that_of_another_one(
        self, hass: HomeAssistant
    ) -> None:
        # The common registry remembers what the other tests read.
        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY)

        async def drawn(attribute: str) -> list[str]:
            item = widget_item("sensor-card", sources=pick(attribute=attribute))
            value = validate_dashboard(dashboard([item]), registry)
            return texts(await async_compile_dashboard(hass, value, registry))

        await drawn("temperature")
        error = HomeAssistantError("broken")
        with patch.object(EntityStateProvider, "async_fetch", side_effect=error):
            old = await drawn("temperature")
            other = await drawn("current_temperature")

        assert "21.5" in old
        assert "—" in other
        assert "21.5" not in other

    @pytest.mark.parametrize("attribute", ["access_token", "entity_picture"])
    async def test_a_secret_typed_by_hand_is_not_drawn(
        self, hass: HomeAssistant, attribute: str
    ) -> None:
        hass.states.async_set("camera.door", "idle", {attribute: PRIVATE})
        item = widget_item(
            "sensor-card", sources=pick("camera.door", attribute=attribute)
        )

        result = await compile_widget(hass, item)

        assert PRIVATE not in str(result.elements)
        assert "—" in texts(result)

    async def test_the_second_line_has_another_attribute_of_the_same_entity(
        self, hass: HomeAssistant
    ) -> None:
        sources = {
            **pick(attribute="temperature"),
            "secondary": [{"id": THERMOSTAT, "attribute": "hvac_action"}],
        }
        item = widget_item(
            "sensor-card", sources=sources, options={"secondaryText": "Now:"}
        )

        result = await compile_widget(hass, item)

        assert {"21.5", "Now: Heating"} <= set(texts(result))

    @pytest.mark.parametrize("attribute", ["access_token", "entity_picture"])
    async def test_a_secret_is_not_drawn_in_the_second_line(
        self, hass: HomeAssistant, attribute: str
    ) -> None:
        hass.states.async_set("camera.door", "idle", {attribute: PRIVATE})
        second = [{"id": "camera.door", "attribute": attribute}]
        item = widget_item(
            "sensor-card",
            sources={**pick(), "secondary": second},
            options={"secondaryText": "Door"},
        )

        result = await compile_widget(hass, item)

        assert PRIVATE not in str(result.elements)
        assert "Door —" in texts(result)

    async def test_the_field_holds_one_name(self) -> None:
        item = widget_item("sensor-card", sources=pick(attribute=["temperature"]))

        with pytest.raises(ValueError, match=r"entities\[0\]\.attribute must be text"):
            validate_dashboard(dashboard([item]), DEFAULT_REGISTRY)


MANIFEST = """
sources:
  - key: rooms
    label: Rooms
    selector: { entity: { multiple: true } }
    data: entity_state
    perSource:
      - { key: shows, label: Attribute, selector: { attribute: {} } }
data:
  entity_state: { attribute: "@pick.shows" }
"""
RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    shown = [f"{room['display_state']}{room['unit']}" for room in context.data["rooms"]]
    return [text(" ".join(shown), x=context.box.x, y=context.box.y)]


RENDERER = render
"""


class TestAUserPackage:
    """A parameter of a provider can be a field of the pick."""

    async def test_reads_a_field_of_each_pick(
        self, hass: HomeAssistant, tmp_path: Path
    ) -> None:
        package(
            tmp_path,
            "rooms",
            HELLO_MANIFEST.format(widget_id="rooms") + MANIFEST,
            RENDERER,
        )
        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
        assert registry.errors == []
        hass.states.async_set(THERMOSTAT, "heat", HEATING)
        hass.states.async_set("sensor.one", "5")
        rooms = [{"id": THERMOSTAT, "shows": "temperature"}, {"id": "sensor.one"}]
        item = widget_item("rooms", sources={"rooms": rooms})

        result = await async_compile_dashboard(
            hass, validate_dashboard(dashboard([item]), registry), registry
        )

        assert texts(result) == ["21.5°C 5"]

    @pytest.mark.parametrize(
        ("changes", "place", "reason"),
        [
            (
                {"data": {"entity_state": {"attribute": "@pick.nothing"}}},
                "entity_state.attribute",
                "rooms has no field @pick.nothing",
            ),
            (
                {"data": {"entity_status": {"attribute": "@pick.shows"}}},
                "entity_status.attribute",
                "no source reads its picks with entity_status",
            ),
            (
                {"homeData": {"home": "entity_state"}},
                "entity_state.attribute",
                "homeData has no picks",
            ),
        ],
    )
    def test_a_field_that_does_not_exist_is_an_error(
        self, changes: dict[str, Any], place: str, reason: str
    ) -> None:
        manifest = yaml.safe_load(HELLO_MANIFEST.format(widget_id="rooms") + MANIFEST)

        with pytest.raises(ManifestError) as caught:
            parse_manifest({**manifest, **changes}, "rooms")

        assert str(caught.value) == f"rooms/widget.yml: data.{place}: {reason}"
        assert caught.value.field == "data"

    def test_every_source_of_the_provider_needs_the_field(self) -> None:
        manifest = yaml.safe_load(HELLO_MANIFEST.format(widget_id="rooms") + MANIFEST)
        more = {
            "key": "more",
            "label": "More",
            "selector": {"entity": {}},
            "data": "entity_state",
        }
        manifest["sources"].append(more)

        with pytest.raises(ManifestError, match=r"more has no field @pick\.shows"):
            parse_manifest(manifest, "rooms")
