"""The panel is told the condition of each display, as far as Home Assistant knows."""

from __future__ import annotations

import sys
from datetime import UTC, datetime, timedelta
from time import monotonic
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import (
    SOURCE_IGNORE,
    ConfigEntryDisabler,
    ConfigEntryState,
)
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.opendisplay_studio import display_contacts
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.display_readings import capabilities

from .test_display_battery import Unusable, add_entity
from .test_send_dashboard import add_display, entry_of

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Connect = Callable[..., Coroutine[Any, Any, Any]]

COMMAND = f"{DOMAIN}/subscribe_display_health"
A_MINUTE = timedelta(seconds=61)
NOTHING_KNOWN = {
    "battery": None,
    "isReachable": None,
    "signal": None,
    "lastContactAt": None,
    "firmware": None,
    "model": '7.5" BWR',
}
# See `test_last_deliveries.py`.
NOTHING_SENT = {
    "lastConfirmed": None,
    "lastHandedOver": None,
    "lastProblem": None,
    "waiting": None,
}


class Page:
    """A page that shows the condition of the displays."""

    def __init__(self, hass: HomeAssistant, client: Any) -> None:
        self.hass = hass
        self.client = client

    async def open(self) -> dict[str, Any]:
        await self.client.send_json_auto_id({"type": COMMAND})
        assert (await self.client.receive_json())["success"]
        [health] = await self.news()
        return health

    async def news(self) -> list[dict[str, Any]]:
        """Return what was told since the last look."""
        await self.client.send_json_auto_id({"type": "ping"})
        told = []
        while (message := await self.client.receive_json())["type"] == "event":
            told.append(message["event"])
        return told

    async def a_minute_later(self) -> list[dict[str, Any]]:
        async_fire_time_changed(self.hass, dt_util.utcnow() + A_MINUTE)
        return await self.news()


@pytest.fixture
async def page(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hass_ws_client: Connect
) -> Page:
    assert studio
    return Page(hass, await hass_ws_client())


def advertisement(seconds_ago: float = 0, signal: int = -67) -> Any:
    """Return what Bluetooth keeps of the last thing that a display sent."""
    return SimpleNamespace(rssi=signal, time=monotonic() - seconds_ago)


@pytest.fixture
def heard(hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """
    The last advertisement of each address, in a home with Bluetooth.

    What Home Assistant's own integration needs for that is not installed for the tests,
    as in a home without it.
    """
    known: dict[str, Any] = {}

    def last(_hass: HomeAssistant, address: str, *, connectable: bool) -> Any:
        # Some proxies only listen, so nobody can connect through them.
        return None if connectable else known.get(address)

    bluetooth = SimpleNamespace(async_last_service_info=last)
    monkeypatch.setitem(sys.modules, "homeassistant.components.bluetooth", bluetooth)
    hass.config.components.add("bluetooth")
    return known


async def test_everything_that_is_known(
    hass: HomeAssistant, page: Page, heard: dict[str, Any]
) -> None:
    hall = add_display(hass, "Hall")
    dr.async_get(hass).async_update_device(hall, sw_version="2.7.1")
    add_entity(hass, hall, "Hall-battery", "12")
    add_entity(hass, hall, "Hall-connectivity", "on", domain="binary_sensor")
    heard["Hall"] = advertisement(seconds_ago=90)

    health = await page.open()

    [told] = health["displays"]
    at = datetime.fromisoformat(told.pop("lastContactAt"))
    assert abs(datetime.now(UTC) - timedelta(seconds=90) - at) < timedelta(seconds=20)
    assert told.pop("capabilities")["width"] == 800
    assert told == {
        "deviceId": hall,
        "battery": {"level": 12, "isLow": True},
        "isReachable": True,
        "signal": -67,
        "firmware": "2.7.1",
        "model": '7.5" BWR',
        **NOTHING_SENT,
    }
    assert health["neverReached"] == []


async def test_what_nobody_knows_is_told_as_unknown(
    hass: HomeAssistant, page: Page
) -> None:
    """There is no sensor of OpenDisplay and no Bluetooth."""
    hall = add_display(hass, "Hall")
    assert "bluetooth" not in hass.config.components

    [told] = (await page.open())["displays"]

    assert told.pop("capabilities")
    assert told == {"deviceId": hall, **NOTHING_KNOWN, **NOTHING_SENT}


async def test_a_display_that_bluetooth_never_heard(
    hass: HomeAssistant, page: Page, heard: dict[str, Any]
) -> None:
    add_display(hass, "Hall")
    assert not heard

    [told] = (await page.open())["displays"]

    assert (told["signal"], told["lastContactAt"]) == (None, None)


def seen_by_opendisplay(hass: HomeAssistant, device_id: str, seen: float) -> None:
    """Let OpenDisplay remember when it last heard a display, 0.0 for never."""
    coordinator = SimpleNamespace(last_seen=seen)
    entry_of(hass, device_id).runtime_data.coordinator = coordinator


class TestSilence:
    """Bluetooth forgets a display that it has not heard for some minutes."""

    async def test_the_last_contact_stays_after_a_display_falls_silent(
        self, hass: HomeAssistant, page: Page, heard: dict[str, Any]
    ) -> None:
        hall = add_display(hass, "Hall")
        heard["Hall"] = last = advertisement(seconds_ago=90)
        [told] = (await page.open())["displays"]
        assert told["signal"] == -67

        del heard["Hall"]
        seen_by_opendisplay(hass, hall, last.time)
        [health] = await page.a_minute_later()

        assert health["displays"] == [{**told, "signal": None}]
        # OpenDisplay loads the display again, and has forgotten it too.
        seen_by_opendisplay(hass, hall, 0.0)
        assert await page.a_minute_later() == []

    async def test_a_page_that_is_opened_afterwards(
        self, hass: HomeAssistant, page: Page, heard: dict[str, Any]
    ) -> None:
        hall = add_display(hass, "Hall")
        assert not heard
        seen_by_opendisplay(hass, hall, monotonic() - 3600)

        [told] = (await page.open())["displays"]

        at = datetime.fromisoformat(told["lastContactAt"])
        an_hour_ago = datetime.now(UTC) - timedelta(hours=1)
        assert abs(an_hour_ago - at) < timedelta(seconds=20)
        assert told["signal"] is None

    async def test_an_older_contact_never_takes_the_place_of_a_newer_one(
        self, hass: HomeAssistant, page: Page, heard: dict[str, Any]
    ) -> None:
        """OpenDisplay does not hear what a proxy hears that only listens."""
        hall = add_display(hass, "Hall")
        heard["Hall"] = advertisement(seconds_ago=90)
        [told] = (await page.open())["displays"]

        del heard["Hall"]
        seen_by_opendisplay(hass, hall, monotonic() - 3600)
        [health] = await page.a_minute_later()

        assert health["displays"][0]["lastContactAt"] == told["lastContactAt"]

    async def test_never(
        self, hass: HomeAssistant, page: Page, heard: dict[str, Any]
    ) -> None:
        hall = add_display(hass, "Hall")
        assert not heard
        seen_by_opendisplay(hass, hall, 0.0)

        [told] = (await page.open())["displays"]

        assert told["lastContactAt"] is None


async def test_what_the_adapter_only_remembers_is_no_contact(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    page: Page,
    heard: dict[str, Any],
) -> None:
    """After a restart it knows displays from before, as if heard just now."""
    hall = add_display(hass, "Hall")
    heard["Hall"] = remembered = advertisement(signal=-127)
    seen_by_opendisplay(hass, hall, remembered.time)
    # As at the start of Home Assistant.
    studio.bluetooth_contacts.start()

    # Bluetooth gives up, and OpenDisplay takes that for the last contact.
    del heard["Hall"]
    [told] = (await page.open())["displays"]
    assert (told["signal"], told["lastContactAt"]) == (None, None)

    # It is the same while Bluetooth still has it.
    heard["Hall"] = remembered
    assert await page.a_minute_later() == []

    heard["Hall"] = advertisement(signal=-70)
    [health] = await page.a_minute_later()
    assert health["displays"][0]["signal"] == -70
    assert health["displays"][0]["lastContactAt"]


async def test_a_display_that_is_not_loaded_keeps_what_is_still_known(
    hass: HomeAssistant, page: Page, heard: dict[str, Any]
) -> None:
    hall = add_display(hass, "Hall", loaded=False)
    dr.async_get(hass).async_update_device(hall, sw_version="2.7.1")
    add_entity(hass, hall, "Hall-battery", STATE_UNAVAILABLE)
    # The state of an entity whose integration was not loaded since the start.
    unavailable = STATE_UNAVAILABLE
    add_entity(hass, hall, "Hall-connectivity", unavailable, domain="binary_sensor")
    heard["Hall"] = advertisement()

    [told] = (await page.open())["displays"]

    assert told.pop("lastContactAt")
    assert told == {
        "deviceId": hall,
        "battery": {"level": None, "isLow": False},
        "isReachable": False,
        "signal": -67,
        "firmware": "2.7.1",
        "model": '7.5" BWR',
        "capabilities": None,
        **NOTHING_SENT,
    }


class TestReachable:
    @pytest.mark.parametrize(
        ("state", "expected"),
        [
            ("on", True),
            ("off", False),
            (STATE_UNKNOWN, None),
            (STATE_UNAVAILABLE, None),
            (None, None),
        ],
    )
    async def test_as_its_sensor_says(
        self, hass: HomeAssistant, page: Page, state: str | None, expected: object
    ) -> None:
        hall = add_display(hass, "Hall")
        add_entity(hass, hall, "Hall-connectivity", state, domain="binary_sensor")

        [told] = (await page.open())["displays"]

        assert told["isReachable"] is expected

    async def test_other_entities_do_not_tell(
        self, hass: HomeAssistant, page: Page
    ) -> None:
        hall = add_display(hass, "Hall")
        add_entity(hass, hall, "Hall-wifi", "off", domain="binary_sensor")
        add_entity(
            hass, hall, "x-connectivity", "off", domain="binary_sensor", platform="ping"
        )

        [told] = (await page.open())["displays"]

        assert told["isReachable"] is None

    async def test_a_sensor_that_is_renamed_and_turned_off(
        self, hass: HomeAssistant, page: Page
    ) -> None:
        hall = add_display(hass, "Hall")
        registry = er.async_get(hass)
        old = add_entity(hass, hall, "Hall-connectivity", "on", domain="binary_sensor")
        await page.open()
        new = "binary_sensor.hall_is_there"
        registry.async_update_entity(old, new_entity_id=new)
        hass.states.async_set(new, "off")

        assert (await page.news())[-1]["displays"][0]["isReachable"] is False

        disabled = er.RegistryEntryDisabler.USER
        registry.async_update_entity(new, disabled_by=disabled)
        hass.states.async_remove(new)
        assert (await page.news())[-1]["displays"][0]["isReachable"] is None


class TestCapabilities:
    async def test_what_the_configuration_says(self, hass: HomeAssistant) -> None:
        hall = add_display(hass, "Hall", turned_by=90)
        config = entry_of(hass, hall).runtime_data.device_config
        config.power = SimpleNamespace(power_mode_enum=SimpleNamespace(name="SOLAR"))
        config.binary_inputs = [
            SimpleNamespace(input_flags=0b101),
            SimpleNamespace(input_flags=0b1),
        ]
        config.touch_controllers = [object()]
        config.leds = [object()]
        config.buzzers = []
        config.nfc_configs = [SimpleNamespace(enabled=False)]
        config.wifi_config = None
        sht40 = SimpleNamespace(sensor_type_enum=SimpleNamespace(name="SHT40"))
        config.sensors = [SimpleNamespace(sensor_type_enum=99), sht40]

        told = capabilities(hass, hall)

        assert told == {
            "width": 480,
            "height": 800,
            "colors": ["black", "white", "red"],
            "power": "battery",
            "buttons": 3,
            "hasTouch": True,
            "hasLight": True,
            "hasBuzzer": False,
            "hasNfc": False,
            "hasWifi": False,
            "hasClimateSensor": True,
        }

    async def test_what_the_library_does_not_know_is_unknown(
        self, hass: HomeAssistant
    ) -> None:
        """Each OpenDisplay integration brings its own version of the library."""
        hall = add_display(hass, "Hall")
        display = entry_of(hass, hall).runtime_data.device_config.displays[0]
        display.color_scheme_enum = 250

        told = capabilities(hass, hall)

        assert told == {
            "width": 800,
            "height": 480,
            "colors": None,
            "power": "unknown",
            "buttons": None,
            "hasTouch": None,
            "hasLight": None,
            "hasBuzzer": None,
            "hasNfc": None,
            "hasWifi": None,
            "hasClimateSensor": None,
        }

    @pytest.mark.parametrize(
        ("sensors", "expected"),
        [
            ([], False),
            (["SHT40"], True),
            (["AHT20"], True),
            (["AXP2101_PMIC", "TEMPERATURE"], True),
            (["HUMIDITY"], True),
            (["AXP2101_PMIC", "BQ27220"], False),
            # A type that this version of the library has no name for.
            ([7, "BQ27220"], None),
            ([7, "SHT40"], True),
        ],
    )
    async def test_which_sensors_measure_the_climate(
        self, hass: HomeAssistant, sensors: list[Any], expected: object
    ) -> None:
        hall = add_display(hass, "Hall")
        entry_of(hass, hall).runtime_data.device_config.sensors = [
            SimpleNamespace(
                sensor_type_enum=SimpleNamespace(name=kind)
                if isinstance(kind, str)
                else kind
            )
            for kind in sensors
        ]

        told = capabilities(hass, hall)

        assert told is not None
        assert told["hasClimateSensor"] is expected

    async def test_a_configuration_without_a_panel(self, hass: HomeAssistant) -> None:
        hall = add_display(hass, "Hall")
        config = entry_of(hass, hall).runtime_data.device_config
        config.displays = []
        config.leds = [object()]

        told = capabilities(hass, hall)

        assert told is not None
        assert (told["width"], told["height"], told["colors"]) == (None, None, None)
        assert told["hasLight"] is True

    async def test_nobody_knows_them_while_it_is_not_loaded(
        self, hass: HomeAssistant
    ) -> None:
        hall = add_display(hass, "Hall", loaded=False)

        assert capabilities(hass, hall) is None
        assert capabilities(hass, "nowhere") is None


async def test_one_display_that_cannot_be_read_does_not_harm_the_others(
    hass: HomeAssistant, page: Page, caplog: pytest.LogCaptureFixture
) -> None:
    for name in ("Hall", "Den", "Attic"):
        device_id = add_display(hass, name)
        battery_of_attic = add_entity(hass, device_id, f"{name}-battery", "57")
        config = entry_of(hass, device_id).runtime_data.device_config
        if name == "Hall":
            config.displays = []
        elif name == "Den":
            entry_of(hass, device_id).runtime_data.device_config = Unusable()

    displays = (await page.open())["displays"]

    battery = {"level": 57, "isLow": False}
    assert [told["battery"] for told in displays] == [battery] * 3
    hall, den, attic = [told["capabilities"] for told in displays]
    assert (hall["width"], den, attic["width"]) == (None, None, 800)
    assert displays[1]["model"] == '7.5" BWR'
    logged = caplog.text.count("Could not read")
    assert logged
    # Not once more with each change.
    hass.states.async_set(battery_of_attic, "56")
    await page.a_minute_later()
    assert caplog.text.count("Could not read") == logged


async def test_displays_that_were_never_reached(
    hass: HomeAssistant, page: Page
) -> None:
    """They have no device. One that was reached once is a display like the others."""
    add_display(hass, "Attic", loaded=False)
    office = MockConfigEntry(domain="opendisplay", title="Office")
    ignored = MockConfigEntry(domain="opendisplay", source=SOURCE_IGNORE)
    disabled = MockConfigEntry(
        domain="opendisplay", disabled_by=ConfigEntryDisabler.USER
    )
    for entry in (office, ignored, disabled):
        entry.add_to_hass(hass)

    health = await page.open()

    assert len(health["displays"]) == 1
    assert health["neverReached"] == ["Office"]

    dr.async_get(hass).async_get_or_create(
        config_entry_id=office.entry_id, connections={("bluetooth", "Office")}
    )
    health = (await page.news())[-1]
    assert len(health["displays"]) == 2
    assert health["neverReached"] == []


async def test_each_change_is_told_at_once(hass: HomeAssistant, page: Page) -> None:
    hall = add_display(hass, "Hall")
    battery = add_entity(hass, hall, "Hall-battery", "57")
    place = add_entity(hass, hall, "Hall-connectivity", "on", domain="binary_sensor")
    await page.open()

    hass.states.async_set(battery, "56")
    [health] = await page.news()
    assert health["displays"][0]["battery"] == {"level": 56, "isLow": False}
    hass.states.async_set(place, "off")
    [health] = await page.news()
    assert health["displays"][0]["isReachable"] is False
    dr.async_get(hass).async_update_device(hall, sw_version="3.0")
    [health] = await page.news()
    assert health["displays"][0]["firmware"] == "3.0"
    entry_of(hass, hall).mock_state(hass, ConfigEntryState.SETUP_RETRY)
    [health] = await page.news()
    assert health["displays"][0]["capabilities"] is None
    dr.async_get(hass).async_remove_device(hall)
    assert (await page.news())[-1]["displays"] == []

    # Nothing of this is about the condition of a display.
    hass.states.async_set("sensor.outside", "12")
    MockConfigEntry(domain="other").add_to_hass(hass)
    assert await page.news() == []


async def test_a_hundred_advertisements_are_one_message(
    hass: HomeAssistant,
    page: Page,
    heard: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    hall = add_display(hass, "Hall")
    seen = add_entity(hass, hall, "Hall-last_seen")
    connectivity = "Hall-connectivity"
    place = add_entity(hass, hall, connectivity, "on", domain="binary_sensor")
    heard["Hall"] = advertisement(seconds_ago=200, signal=-90)
    await page.open()

    for number in range(100):
        heard["Hall"] = advertisement(seconds_ago=100 - number, signal=-80 + number % 9)
        hass.states.async_set(seen, str(number))
        # The state is written each time, but says the same.
        hass.states.async_set(place, "on", {"number": number})
    assert await page.news() == []

    [health] = await page.a_minute_later()
    assert health["displays"][0]["signal"] == -80
    # The same advertisement is no news, although the two clocks drift apart.
    drifted = f"{display_contacts.__name__}.monotonic"
    monkeypatch.setattr(drifted, lambda: monotonic() + 0.001)
    assert await page.a_minute_later() == []


async def test_closing_the_page_leaves_nothing(
    hass: HomeAssistant, page: Page, heard: dict[str, Any]
) -> None:
    hall = add_display(hass, "Hall")
    battery = add_entity(hass, hall, "Hall-battery", "57")
    place = add_entity(hass, hall, "Hall-connectivity", "on", domain="binary_sensor")
    before = hass.bus.async_listeners()
    await page.open()
    assert hass.bus.async_listeners() != before

    await page.client.send_json_auto_id(
        {"type": "unsubscribe_events", "subscription": 1}
    )
    assert (await page.client.receive_json())["success"]

    assert hass.bus.async_listeners() == before
    hass.states.async_set(battery, "3")
    hass.states.async_set(place, "off")
    heard["Hall"] = advertisement()
    assert await page.a_minute_later() == []


async def test_only_for_administrators(
    studio: OpenDisplayStudioData,
    hass_ws_client: Connect,
    hass_read_only_access_token: str,
) -> None:
    assert studio
    client = await hass_ws_client(access_token=hass_read_only_access_token)

    await client.send_json_auto_id({"type": COMMAND})

    assert (await client.receive_json())["error"]["code"] == "unauthorized"
