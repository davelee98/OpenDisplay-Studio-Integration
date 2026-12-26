"""A display stays up to date with the dashboard that the user chose for it."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_HOMEASSISTANT_STOP
from homeassistant.core import CoreState
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery_news import async_watch_deliveries
from custom_components.opendisplay_studio.sent_pictures import async_watch_other_senders
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from . import test_paced_sends as paced
from .test_delivery_status import SleepingDisplays
from .test_items import text
from .test_long_term_statistics import ENTITY as METER_ID
from .test_long_term_statistics import METER, import_amounts
from .test_paced_sends import at, by_hand, is_waiting
from .test_send_dashboard import (
    SMALL,
    LatestWins,
    Uploads,
    add_display,
    break_dashboard,
    design,
    entry_of,
)
from .test_unchanged_pictures import HacsLatestWins, media, outside
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

    from homeassistant.components.recorder import Recorder
    from homeassistant.core import Event, HomeAssistant

    from .test_paced_sends import Call, Home

home = paced.home
call = paced.call

TEMPERATURE = "sensor.temperature"
SHOWS_IT = "{{ states('sensor.temperature') }}"
A_DAY = 24 * 60


def live(name: str, template: str = SHOWS_IT, **display: Any) -> dict[str, Any]:
    """Return a dashboard that shows its name and a template."""
    value = design(name, **display)
    value["items"].append(text(value=name))
    if template:
        shown = {**text("live", value="?", y=200), "expressions": {"value": template}}
        value["items"].append(shown)
    return value


class Kept:
    """The hall display, which may be updated once a minute."""

    def __init__(self, home: Home) -> None:
        self.home = home
        self.hass = home.hass
        self.studio = home.studio
        self.minute = 0.0

    async def save(self, name: str = "X", template: str = SHOWS_IT) -> dict[str, Any]:
        value = live(name, template, deviceId=self.home.hall)
        return await self.studio.dashboards.async_create(value)

    async def change(self, dashboard: dict[str, Any], **fields: Any) -> dict[str, Any]:
        changed = {**dashboard, **fields}
        store = self.studio.dashboards
        return (await store.async_update(dashboard["id"], changed)).dashboard

    async def show(
        self, dashboard: dict[str, Any], device_id: str = "", **changes: Any
    ) -> None:
        """Choose what a display shows by itself, and let that begin."""
        device_id = device_id or self.home.hall
        await self.studio.schedules.async_change(
            device_id,
            "Hall",
            {"dashboardId": dashboard["id"], "minimumMinutes": 1, **changes},
        )
        await self.settle()

    async def settle(self) -> None:
        """Let the five seconds pass in which more may change."""
        await self.until(self.minute + 0.1)

    async def until(self, minute: float) -> None:
        self.minute = minute
        await self.home.until(minute)
        # The end of one drawing may have begun the next one.
        await self.home.settle()

    async def every_half_minute_until(self, minute: float) -> None:
        while self.minute + 0.5 < minute:
            await self.until(self.minute + 0.5)
        await self.until(minute)

    def measure(self, value: object, entity_id: str = TEMPERATURE) -> None:
        self.hass.states.async_set(entity_id, str(value))

    @property
    def drawn(self) -> list[str]:
        return self.home.drawn

    def waits(self, device_id: str = "") -> tuple[str, Any] | None:
        waiting = self.studio.auto_refresh.waiting_for(device_id or self.home.hall)
        return waiting and (waiting.reason, waiting.send_at)


@pytest.fixture
async def kept(hass: HomeAssistant, home: Home) -> AsyncIterator[Kept]:
    async_watch_other_senders(hass)
    async_watch_deliveries(hass)
    home.studio.auto_refresh.start()
    value = Kept(home)
    value.measure(20)
    yield value
    home.studio.auto_refresh.stop()
    home.studio.pending_sends.close()


@pytest.fixture
def uploads(hass: HomeAssistant, kept: Kept) -> Uploads:
    return Uploads(hass)


async def test_nothing_begins_by_itself(kept: Kept, uploads: Uploads) -> None:
    dashboard = await kept.save()
    await kept.home.ask(dashboard)

    for value in range(4):
        kept.measure(value)
        await kept.until(60 * (value + 1))

    assert len(uploads.displays) == 1
    assert kept.waits() is None


@pytest.mark.usefixtures("uploads")
class TestWhenItIsDrawn:
    async def test_at_once_and_when_what_it_shows_changes(self, kept: Kept) -> None:
        await kept.show(await kept.save())
        assert kept.drawn == ["X"]
        await kept.until(20)
        assert kept.drawn == ["X"]

        # A scene changes it a few times. That is one picture.
        for value in range(5):
            kept.measure(value)
        kept.measure(5, "sensor.another")
        await kept.settle()

        assert kept.drawn == ["X", "X"]

    async def test_the_shortest_interval_lies_between_two(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        await kept.show(await kept.save(), minimumMinutes=None)
        kept.measure(21)
        await kept.until(2)
        assert kept.waits() == ("minimum_interval", at(15.1))
        kept.measure(22)

        await kept.until(15)
        assert len(uploads.displays) == 1
        await kept.until(15.2)

        assert len(uploads.displays) == 2
        assert kept.waits() is None

    @pytest.mark.parametrize("longest", [None, 5, 7 * A_DAY])
    async def test_at_the_latest_after_the_longest_interval(
        self, kept: Kept, longest: int | None
    ) -> None:
        await kept.show(await kept.save(), longestMinutes=longest)

        minutes = longest or 60
        # A timer is never set for longer than a quarter of an hour.
        while kept.minute + 15 < minutes:
            await kept.until(kept.minute + 15)
        await kept.until(minutes)
        assert kept.drawn == ["X"]
        await kept.until(minutes + 0.2)

        assert kept.drawn == ["X", "X"]

    async def test_when_an_inklet_said_so(self, kept: Kept) -> None:
        """The countdown shows another number from midnight on."""
        options = {"date": "2026-12-30"}
        value = design("Days", deviceId=kept.home.hall)
        value["items"] = [widget_item("countdown", options=options)]
        dashboard = await kept.studio.dashboards.async_create(value)
        zone = kept.hass.config.time_zone
        await kept.hass.config.async_set_time_zone("UTC")
        await kept.show(dashboard, longestMinutes=7 * A_DAY)

        midnight = 14 * 60
        while kept.minute + 10 < midnight:
            await kept.until(kept.minute + 10)
        await kept.until(midnight - 0.1)
        assert kept.drawn == ["Days"]
        await kept.until(midnight + 0.1)

        assert kept.drawn == ["Days", "Days"]
        await kept.hass.config.async_set_time_zone(zone)

    async def test_when_the_attribute_that_it_shows_changes(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        def heat(target: float, current: float) -> None:
            values = {"temperature": target, "current_temperature": current}
            kept.hass.states.async_set("climate.hall", "heat", values)

        heat(20, 18)
        value = design("Target", deviceId=kept.home.hall)
        picks = [{"id": "climate.hall", "attribute": "temperature"}]
        value["items"] = [widget_item("sensor-card", sources={"entities": picks})]
        await kept.show(await kept.studio.dashboards.async_create(value))
        assert len(uploads.displays) == 1

        heat(20, 19)
        await kept.until(5)
        assert len(uploads.displays) == 1

        heat(21.5, 19)
        await kept.until(10)
        assert len(uploads.displays) == 2

    async def test_when_the_second_line_of_a_card_changes(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        kept.hass.states.async_set("sensor.power", "400")
        kept.hass.states.async_set("sensor.today", "8.42")
        value = design("Energy", deviceId=kept.home.hall)
        sources = {
            "entities": [{"id": "sensor.power"}],
            "secondary": [{"id": "sensor.today"}],
        }
        value["items"] = [widget_item("sensor-card", sources=sources)]
        await kept.show(await kept.studio.dashboards.async_create(value))
        assert len(uploads.displays) == 1

        kept.hass.states.async_set("sensor.today", "8.56")
        await kept.until(10)

        assert len(uploads.displays) == 2

    async def test_a_busy_sensor_that_changes_no_pixel(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        """A picture that is not sent does not begin the shortest interval."""
        await kept.show(await kept.save(template="{{ states('sensor.power')[:0] }}"))

        for step in range(100):
            kept.measure(step, "sensor.power")
            await kept.until(kept.minute + 0.1)

        assert len(uploads.displays) == 1
        assert len(kept.drawn) <= 11

    async def test_a_change_while_it_is_drawn(self, kept: Kept) -> None:
        dashboard = await kept.save()
        kept.home.held["X"] = asyncio.Event()
        await kept.studio.schedules.async_change(
            kept.home.hall, "Hall", {"dashboardId": dashboard["id"]}
        )
        kept.home.clock.move_to(at(0.2))
        async_fire_time_changed(kept.hass, at(0.2))
        await kept.home.begun.get()

        # Nobody listens to the sensor yet: what a picture needs is known at its end.
        kept.measure(21)
        kept.home.held["X"].set()
        await kept.until(1)
        await kept.until(16)

        assert kept.drawn == ["X", "X"]

    async def test_after_it_was_saved(self, kept: Kept) -> None:
        dashboard = await kept.save()
        await kept.show(dashboard)
        await kept.until(5)

        await kept.change(dashboard, name="New")
        await kept.settle()

        assert kept.drawn == ["X", "New"]

    async def test_after_it_was_saved_while_it_was_drawn(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        dashboard = await kept.save()
        kept.home.held["X"] = asyncio.Event()
        await kept.studio.schedules.async_change(
            kept.home.hall,
            "Hall",
            {"dashboardId": dashboard["id"], "minimumMinutes": 1},
        )
        kept.home.clock.move_to(at(0.2))
        async_fire_time_changed(kept.hass, at(0.2))
        await kept.home.begun.get()

        await kept.change(dashboard, name="New")
        await kept.until(2)

        assert kept.drawn == ["X", "New"]
        assert len(uploads.displays) == 1

    async def test_an_entity_that_is_away_for_a_moment(self, kept: Kept) -> None:
        await kept.show(await kept.save())
        kept.measure("unavailable")
        await kept.until(3)
        kept.measure(20)
        await kept.until(4)
        # It is back, and may have changed meanwhile.
        assert kept.drawn == ["X", "X"]

        kept.measure("unavailable")
        await kept.until(8.9)
        assert kept.drawn == ["X", "X"]
        await kept.until(9.1)
        await kept.settle()

        assert kept.drawn == ["X", "X", "X"]

    async def test_the_token_of_a_camera_changes_all_the_time(self, kept: Kept) -> None:
        await kept.show(await kept.save(template="{{ states('camera.door') }}"))
        for minute in range(1, 40):
            attributes = {"access_token": str(minute)}
            kept.hass.states.async_set("camera.door", "idle", attributes)
            await kept.until(minute)
        # The first one is a new entity.
        assert len(kept.drawn) == 2

        kept.hass.states.async_set("camera.door", "recording")
        await kept.settle()
        assert len(kept.drawn) == 3

    @pytest.mark.parametrize("entity_id", ["camera.door", "image.map"])
    async def test_an_attribute_of_a_picture_that_is_shown(
        self, kept: Kept, uploads: Uploads, entity_id: str
    ) -> None:
        def set_battery(level: str, token: int) -> None:
            values = {
                "battery": level,
                "access_token": str(token),
                "entity_picture": f"/api/camera_proxy/x?token={token}",
                "video_url": f"https://ring.example/{token}",
                "vpn_urls": [f"https://vpn.example/{token}"],
                "streams": {"live": f"/api/hls/{token}/master_playlist.m3u8"},
            }
            kept.hass.states.async_set(entity_id, "idle", values)

        set_battery("ok", 0)
        value = design("Door", deviceId=kept.home.hall)
        picks = [{"id": entity_id, "attribute": "battery"}]
        value["items"] = [widget_item("sensor-card", sources={"entities": picks})]
        await kept.show(await kept.studio.dashboards.async_create(value))

        for minute in range(1, 20):
            set_battery("ok", minute)
            await kept.until(minute)
        assert kept.drawn == ["Door"]

        set_battery("low", 20)
        await kept.until(30)
        assert kept.drawn == ["Door", "Door"]
        assert len(uploads.displays) == 2

    async def test_an_address_that_a_template_reads(self, kept: Kept) -> None:
        """Only for cameras and images is a changed address nothing to draw."""
        template = "{{ state_attr('sensor.photo', 'address') }}"
        states = kept.hass.states
        states.async_set("sensor.photo", "on", {"address": "https://a.example/1"})
        await kept.show(await kept.save(template=template))
        await kept.until(2)

        states.async_set("sensor.photo", "on", {"address": "https://a.example/2"})
        await kept.settle()

        assert kept.drawn == ["X", "X"]

    async def test_an_attribute_that_no_picture_shows(self, kept: Kept) -> None:
        template = "{{ states('media_player.radio') }}"
        states = kept.hass.states
        states.async_set("media_player.radio", "on", {"entity_picture": "1"})
        await kept.show(await kept.save(template=template))
        states.async_set("media_player.radio", "on", {"entity_picture": "2"})
        await kept.until(5)
        assert len(kept.drawn) == 1

        states.async_set("media_player.radio", "on", {"media_title": "Song"})
        await kept.settle()
        assert len(kept.drawn) == 2


async def test_the_amount_of_an_hour_that_is_written_later(
    recorder_mock: Recorder, home: Home, uploads: Uploads
) -> None:
    """
    The meter stopped, so its state tells of nothing.

    The recorder has to run before anything else begins, so it comes first.
    """
    assert recorder_mock
    hass = home.hass
    hass.states.async_set(METER_ID, "3", METER)
    amounts = {at(-60 * hour): 1.0 for hour in (4, 3, 2)}
    await import_amounts(hass, amounts)
    value = design("Bars", deviceId=home.hall)
    chart = widget_item(
        "history-chart",
        sources={"entities": [{"id": METER_ID}]},
        options={"bars": True},
    )
    value["items"] = [chart]
    kept = Kept(home)
    await kept.show(await home.studio.dashboards.async_create(value))

    await import_amounts(hass, {**amounts, at(-60): 5.0})
    await kept.until(30)
    assert kept.drawn == ["Bars"]
    await kept.until(45)
    await kept.until(60.2)

    assert kept.drawn == ["Bars", "Bars"]
    assert len(uploads.displays) == 2


# The unique IDs of both OpenDisplay integrations, and whether a send can change them.
OWN_ENTITIES = {
    "sensor-temperature": True,
    "sensor-battery": True,
    "sensor-battery_voltage": True,
    "sensor-rssi": True,
    "sensor-last_seen": True,
    "binary_sensor-connectivity": True,
    "binary_sensor-update_pending": True,
    "binary_sensor-wifi": True,
    "image-display_content": True,
    "update-firmware": True,
    "sensor-sht40_0_temperature": False,
    "sensor-sht40_0_humidity": False,
    "event-button_0_1": False,
    "event-touch_0": False,
}


def add_own_entities(hass: HomeAssistant, device_id: str) -> dict[str, str]:
    registry = er.async_get(hass)
    entity_ids = {}
    for key in OWN_ENTITIES:
        domain, _, name = key.partition("-")
        entry = registry.async_get_or_create(
            domain,
            "opendisplay",
            f"AA:BB:CC:DD:EE:FF-{name}",
            device_id=device_id,
            config_entry=entry_of(hass, device_id),
        )
        hass.states.async_set(entry.entity_id, "0")
        entity_ids[key] = entry.entity_id
    return entity_ids


class TestItNeverRunsInCircles:
    @pytest.mark.parametrize(
        "template",
        [
            "{{ states | map(attribute='state') | join }}",
            "{{ states.sensor | map(attribute='state') | join }}",
            "{{ states.image | map(attribute='last_changed') | join }}",
            "device-card",
        ],
    )
    async def test_with_what_its_own_pictures_change(
        self, hass: HomeAssistant, kept: Kept, uploads: Uploads, template: str
    ) -> None:
        entity_ids = add_own_entities(hass, kept.home.hall)
        changed = [entity_ids[key] for key, follows in OWN_ENTITIES.items() if follows]

        def note(event: Event) -> None:
            if event.data["service"] == "upload_image":
                for entity_id in changed:
                    kept.measure(len(uploads.displays) + kept.minute, entity_id)

        hass.bus.async_listen("call_service", note)
        value = live("Own", template, deviceId=kept.home.hall)
        if template == "device-card":
            sources = {"device": [{"id": kept.home.hall}]}
            value["items"] = [widget_item("device-card", sources=sources)]
        await kept.show(await kept.studio.dashboards.async_create(value))
        assert kept.drawn == ["Own"]

        await kept.every_half_minute_until(59)
        assert kept.drawn == ["Own"]
        await kept.every_half_minute_until(119)

        assert kept.drawn == ["Own", "Own"]

    async def test_an_entity_of_studio_does_not_count(
        self, hass: HomeAssistant, kept: Kept, uploads: Uploads
    ) -> None:
        """Studio will have one with the time of the last update."""
        entry = er.async_get(hass).async_get_or_create("sensor", DOMAIN, "last")
        kept.measure(1, entry.entity_id)
        template = f"{{{{ states('{entry.entity_id}') }}}}"
        await kept.show(await kept.save(template=template))
        kept.measure(2, entry.entity_id)
        await kept.until(5)

        assert len(uploads.displays) == 1

    @pytest.mark.parametrize("key", OWN_ENTITIES)
    async def test_only_what_no_send_can_change_counts(
        self, hass: HomeAssistant, kept: Kept, uploads: Uploads, key: str
    ) -> None:
        assert not uploads.displays
        entity_id = add_own_entities(hass, kept.home.hall)[key]
        await kept.show(await kept.save(template=f"{{{{ states('{entity_id}') }}}}"))

        kept.measure(7, entity_id)
        await kept.until(5)

        assert len(kept.drawn) == (1 if OWN_ENTITIES[key] else 2)


class TestAFailure:
    async def test_is_tried_again_with_the_latest_data(
        self, kept: Kept, uploads: Uploads, caplog: pytest.LogCaptureFixture
    ) -> None:
        uploads.errors[kept.home.hall] = HomeAssistantError("too far away")
        await kept.show(await kept.save())
        assert kept.waits() == ("retry", at(1.1))

        for minute in (1.2, 6.3, 21.4, 51.5, 111.6, 171.7):
            await kept.until(minute - 0.2)
            before = len(uploads.calls)
            kept.measure(minute)
            await kept.until(minute)
            assert len(uploads.calls) == before + 1
        warnings = [one for one in caplog.records if "kept up to date" in one.message]
        assert [one.levelname for one in warnings].count("WARNING") == 1

        uploads.errors.clear()
        await kept.until(232)
        assert kept.home.hall in uploads.pictures
        assert kept.waits() is None

    async def test_ends_when_the_display_is_back(
        self, hass: HomeAssistant, kept: Kept, uploads: Uploads
    ) -> None:
        displays = SleepingDisplays(hass, kept.home.clock)
        hass.config.components.remove("opendisplay")
        with paced.mock_config_flow("opendisplay", paced.NoFlow):
            await displays.load(kept.home.hall)
            displays.error = HomeAssistantError("too far away")
            await kept.show(await kept.save())
            await kept.until(2)
            entry_id = entry_of(hass, kept.home.hall).entry_id
            assert len(displays.uploads) == 2
            # One that is only loaded again may do so because of the picture.
            assert await hass.config_entries.async_reload(entry_id)
            await kept.until(3.5)
            assert len(displays.uploads) == 2

            assert await hass.config_entries.async_unload(entry_id)
            await kept.until(4.6)
            assert kept.waits() == ("display_unavailable", None)
            displays.error = None
            assert await hass.config_entries.async_setup(entry_id)
            await kept.settle()

        assert len(displays.uploads) == 3
        assert kept.waits() is None
        assert not uploads.calls


class TestOthersThatSend:
    async def test_the_usual_one_returns_when_something_changed(
        self, kept: Kept, call: Call, uploads: Uploads
    ) -> None:
        x, y = await kept.save("X"), await kept.save("Y", "")
        await kept.show(x, minimumMinutes=None)
        await kept.until(20)

        await by_hand(call, y)
        await kept.until(34)
        assert kept.drawn == ["X", "Y"]
        kept.measure(21)
        await kept.until(34.9)
        assert kept.drawn == ["X", "Y"]
        await kept.until(35.1)

        assert kept.drawn == ["X", "Y", "X"]
        assert len(uploads.displays) == 3

    async def test_and_after_the_longest_interval_if_nothing_did(
        self, kept: Kept, call: Call, uploads: Uploads
    ) -> None:
        x, y = await kept.save("X"), await kept.save("Y", "")
        await kept.show(x)
        await kept.until(20)
        await by_hand(call, y)

        await kept.until(35)
        await kept.until(50)
        await kept.until(60)
        assert kept.drawn == ["X", "Y"]
        await kept.until(60.2)

        assert kept.drawn == ["X", "Y", "X"]
        assert len(uploads.displays) == 3

    @pytest.mark.parametrize("origin", ["person", "automation"])
    async def test_the_same_dashboard_is_one_send(
        self, kept: Kept, call: Call, uploads: Uploads, origin: str
    ) -> None:
        x = await kept.save()
        await kept.show(x)
        await kept.until(5)
        kept.measure(21)
        await kept.until(5.01)

        # The change is in this picture already.
        if origin == "person":
            await by_hand(call, x)
        else:
            await kept.home.ask(x)
        await kept.until(30)

        assert len(uploads.displays) == 2
        assert kept.drawn == ["X", "X"]
        # An hour is counted from there.
        await kept.until(45)
        await kept.until(60.5)
        assert kept.drawn == ["X", "X"]

    async def test_edits_that_are_not_saved_are_another_picture(
        self, kept: Kept, call: Call, uploads: Uploads
    ) -> None:
        x = await kept.save()
        await kept.show(x)
        await kept.until(5)
        kept.measure(21)
        await kept.until(5.01)

        await by_hand(call, {**x, "name": "Edited"})
        await kept.until(7)

        assert kept.drawn == ["X", "Edited", "X"]
        assert len(uploads.displays) == 2

    async def test_the_request_of_an_automation_goes_first(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        x, y = await kept.save("X"), await kept.save("Y", "")
        await kept.show(x, minimumMinutes=None)
        kept.measure(21)
        await kept.until(5)
        assert is_waiting(await kept.home.ask(y), kept.home.hall) == at(15.1)
        assert kept.waits() == ("automation", at(30.1))

        await kept.until(15.2)
        assert kept.drawn == ["X", "Y"]
        await kept.until(30.1)
        await kept.until(30.4)

        assert kept.drawn == ["X", "Y", "X"]
        assert len(uploads.displays) == 3

    @pytest.mark.parametrize("stand_in", [LatestWins, HacsLatestWins])
    async def test_a_person_is_never_replaced_by_it(
        self, kept: Kept, call: Call, stand_in: type[LatestWins]
    ) -> None:
        uploads = stand_in(kept.hass)
        x, y = await kept.save("X"), await kept.save("Y", "")
        kept.home.held["X"] = asyncio.Event()
        await kept.studio.schedules.async_change(
            kept.home.hall, "Hall", {"dashboardId": x["id"], "minimumMinutes": 1}
        )
        kept.home.clock.move_to(at(0.2))
        async_fire_time_changed(kept.hass, at(0.2))
        await kept.home.begun.get()

        # The person asks while the refresh is drawn, and is faster.
        uploads.finish(kept.home.hall)
        await by_hand(call, y)
        kept.home.held["X"].set()
        await kept.until(1.1)
        assert len(uploads.started) == 1
        await kept.until(2.5)

        assert kept.drawn == ["X", "Y", "X"]
        assert len(uploads.started) == 2
        assert len(uploads.arrived) == 2


async def test_one_that_was_replaced_stays_due(kept: Kept, call: Call) -> None:
    """Nothing changed, so else the next one would come much later."""
    uploads = Uploads(kept.hass)
    x, y = await kept.save("X"), await kept.save("Y", "")
    await kept.show(x, longestMinutes=15)
    kept.home.held["X"] = asyncio.Event()
    kept.home.clock.move_to(at(15.2))
    async_fire_time_changed(kept.hass, at(15.2))
    while kept.drawn != ["X", "X"]:
        await kept.home.begun.get()

    await by_hand(call, y)
    kept.home.held.pop("X").set()
    await kept.home.settle()
    # Nobody has to keep a refresh for later.
    assert kept.studio.pending_sends.get(kept.home.hall) is None
    await kept.until(16.3)
    await kept.until(17.5)

    assert kept.drawn == ["X", "X", "Y", "X"]
    assert len(uploads.displays) == 3


class TestARefreshThatNeverEnds:
    async def later(self, kept: Kept, minute: float) -> None:
        """Let time pass without waiting for what hangs."""
        kept.home.clock.move_to(at(minute))
        async_fire_time_changed(kept.hass, at(minute))

    async def test_an_upload(self, kept: Kept) -> None:
        uploads = LatestWins(kept.hass)
        hall = kept.home.hall
        await kept.studio.schedules.async_change(
            hall, "Hall", {"dashboardId": (await kept.save())["id"]}
        )
        await self.later(kept, 0.2)
        await kept.home.wait_for(lambda: uploads.started)
        await self.later(kept, 15.1)
        assert kept.drawn == ["X"]

        await self.later(kept, 15.3)
        assert kept.waits() == ("retry", at(16.3))
        await self.later(kept, 16.4)
        await kept.home.wait_for(lambda: len(uploads.started) == 2)
        uploads.finish(hall)
        await kept.until(17)

        assert uploads.arrived == [hall]

    async def test_it_leaves_time_for_the_others(self, kept: Kept) -> None:
        uploads = LatestWins(kept.hass)
        hall, kitchen = kept.home.hall, add_display(kept.hass, "Kitchen")
        uploads.finish(kitchen)
        chosen = {"dashboardId": (await kept.save())["id"], "minimumMinutes": 1}
        await kept.studio.schedules.async_change(hall, "Hall", chosen)
        await kept.studio.schedules.async_change(kitchen, "Kitchen", chosen)

        turns = kept.studio.pending_sends.turns

        def rests() -> bool:
            """Return whether only the upload that hangs goes on."""
            return len(uploads.started) == len(kept.drawn) and (
                turns.taken_until() is None or uploads.started[-1] == hall
            )

        for minute in range(1, 181):
            kept.measure(minute)
            await self.later(kept, minute)
            await kept.home.wait_for(rests)

        # It hangs for 15 minutes each time, with 1, 5, 15, 30 and 60 between.
        assert uploads.started.count(hall) == 5
        assert uploads.started.count(kitchen) > 100
        uploads.finish(hall)

    async def test_a_drawing_that_was_due_without_a_change(
        self, kept: Kept, uploads: Uploads
    ) -> None:
        await kept.show(await kept.save(), longestMinutes=20)
        kept.home.held["X"] = asyncio.Event()
        await self.later(kept, 20.2)
        await kept.home.wait_for(lambda: len(kept.drawn) == 2)
        await self.later(kept, 35.1)
        assert kept.drawn == ["X", "X"]

        kept.home.held.clear()
        await self.later(kept, 35.3)
        await self.later(kept, 36.4)
        await kept.home.wait_for(lambda: len(kept.drawn) == 3)
        await kept.home.settle()

        assert len(uploads.displays) == 1


async def test_the_display_that_waited_longest_goes_first(
    kept: Kept, call: Call
) -> None:
    hass = kept.hass
    uploads = LatestWins(hass)
    hall = kept.home.hall
    kitchen, attic = add_display(hass, "Kitchen"), add_display(hass, "Attic")
    uploads.finish(hall)
    uploads.finish(kitchen)
    x = await kept.save()
    await kept.show(x)
    await kept.show(x, kitchen)
    await kept.until(5)
    await by_hand(call, x)
    assert uploads.started == [hall, kitchen, hall]

    # The attic has its turn while both others become due.
    await kept.studio.schedules.async_change(attic, "A", {"dashboardId": x["id"]})
    kept.home.clock.move_to(at(5.2))
    async_fire_time_changed(hass, at(5.2))
    await kept.home.wait_for(lambda: attic in uploads.started)
    kept.measure(21)
    kept.home.clock.move_to(at(7))
    async_fire_time_changed(hass, at(7))
    uploads.finish(attic)
    await kept.until(8)

    assert uploads.started[3:] == [attic, kitchen, hall]


async def test_a_clock_that_jumps_ahead(
    kept: Kept, uploads: Uploads, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The timers do not notice it, so Studio looks at the clock now and then."""
    await kept.show(await kept.save())
    monkeypatch.setattr(dt_util, "utcnow", lambda: at(180))

    async_fire_time_changed(kept.hass, at(15.2))
    await kept.home.settle()

    assert kept.drawn == ["X", "X"]
    assert len(uploads.displays) == 1


async def test_it_ends_when_home_assistant_stops(kept: Kept, uploads: Uploads) -> None:
    await kept.show(await kept.save())
    kept.hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await kept.home.settle()

    kept.measure(21)
    await kept.until(5)

    assert len(uploads.displays) == 1
    assert kept.drawn == ["X"]


async def test_two_displays_take_turns_and_a_person_does_not_wait(
    kept: Kept, call: Call
) -> None:
    """A Bluetooth adapter has few connections."""
    hass = kept.hass
    uploads = LatestWins(hass)
    hall, kitchen = kept.home.hall, add_display(hass, "Kitchen")
    x = await kept.save("X")
    y = await kept.save("Y", "")
    for device_id in (hall, kitchen):
        await kept.studio.schedules.async_change(
            device_id, "A", {"dashboardId": x["id"], "minimumMinutes": 1}
        )
    kept.home.clock.move_to(at(0.2))
    async_fire_time_changed(hass, at(0.2))
    await uploads.next_start()
    assert uploads.started == [hall]
    assert kept.waits(kitchen) == ("other_display", None)

    uploads.finish(kitchen)
    await by_hand(call, {**y, "display": {**y["display"], "deviceId": kitchen}})
    assert uploads.arrived == [kitchen]

    uploads.finish(hall)
    await kept.until(2)
    assert uploads.started == [hall, kitchen, kitchen]


class TestASleepingDisplay:
    @pytest.fixture
    def displays(self, hass: HomeAssistant, kept: Kept) -> SleepingDisplays:
        stand_in = SleepingDisplays(hass, kept.home.clock)
        stand_in.add_entities(kept.home.hall)
        stand_in.asleep.add(kept.home.hall)
        return stand_in

    async def test_newer_data_replaces_its_own_picture_only(
        self, kept: Kept, displays: SleepingDisplays
    ) -> None:
        await kept.show(await kept.save(), minimumMinutes=None)
        first = displays.waiting[kept.home.hall]
        kept.measure(21)
        await kept.until(10)
        kept.measure(22)
        await kept.until(15)
        assert len(displays.uploads) == 1
        await kept.until(15.2)
        assert len(displays.uploads) == 2

        latest = displays.waiting[kept.home.hall]
        displays.wake(kept.home.hall)
        await kept.until(40)

        assert latest.picture != first.picture
        assert displays.shown[kept.home.hall] == latest.picture
        assert len(displays.uploads) == 2

    @pytest.mark.parametrize("origin", ["person", "automation"])
    async def test_it_waits_for_the_picture_of_somebody_else(
        self, kept: Kept, call: Call, displays: SleepingDisplays, origin: str
    ) -> None:
        x, y = await kept.save("X"), await kept.save("Y", "")
        if origin == "person":
            await by_hand(call, y)
        else:
            await kept.home.ask(y)
        picture = displays.waiting[kept.home.hall].picture
        await kept.show(x)
        for value in range(20):
            kept.measure(value)
            await kept.until(kept.minute + 15)
        assert (kept.waits() or ("",))[0] == "queued_picture"
        assert displays.waiting[kept.home.hall].picture == picture

        displays.wake(kept.home.hall)
        await kept.until(kept.minute + 2)

        assert displays.shown[kept.home.hall] != picture
        assert len(displays.uploads) == 2

    async def test_a_picture_that_was_dropped_is_a_failure(
        self, kept: Kept, displays: SleepingDisplays
    ) -> None:
        await kept.show(await kept.save())
        displays.drop(kept.home.hall)
        await kept.settle()
        assert (kept.waits() or ("",))[0] == "retry"
        assert len(displays.uploads) == 1

        await kept.until(1.3)
        assert len(displays.uploads) == 2

    @pytest.mark.parametrize("what", ["choice", "switch"])
    async def test_a_choice_does_not_wait_for_an_earlier_failure(
        self, kept: Kept, displays: SleepingDisplays, what: str
    ) -> None:
        """All dashboards of a display share its failures, but the user wants it now."""
        first, second = await kept.save(), await kept.save("Y")
        displays.error = HomeAssistantError("BLE timeout")
        await kept.show(first)
        await kept.every_half_minute_until(30)
        assert (kept.waits() or ("",))[0] == "retry"
        displays.error = None
        tries = len(displays.uploads)

        if what == "choice":
            await kept.show(second)
        else:
            await kept.show(first, automatic=False)
            await kept.show(first, automatic=True)

        assert kept.drawn[-1] == ("Y" if what == "choice" else "X")
        assert len(displays.uploads) == tries + 1
        assert kept.waits() is None

    async def test_the_picture_of_a_person_is_no_reason_to_try_earlier(
        self, kept: Kept, displays: SleepingDisplays, call: Call
    ) -> None:
        """That is only so for a list. Here no turn could be lost."""
        x, y = await kept.save(), await kept.save("Y")
        displays.error = HomeAssistantError("BLE timeout")
        await kept.show(x)
        await kept.every_half_minute_until(30)
        waits = kept.waits()
        assert waits is not None
        displays.error = None

        assert (await call("send_to_device", dashboard=y))["success"]
        displays.wake(kept.home.hall)
        await kept.settle()

        assert kept.waits() == waits

    async def test_the_picture_of_another_sender_stays(
        self, hass: HomeAssistant, kept: Kept, displays: SleepingDisplays
    ) -> None:
        """It replaced the one of Studio, which is no failure."""
        await kept.show(await kept.save())
        cat = media("local/cat.png")
        await kept.until(2)
        await outside(hass, "upload_image", device_id=kept.home.hall, image=cat)
        picture = displays.waiting[kept.home.hall].picture
        await kept.settle()
        assert kept.waits() is None

        for minute in (15, 30, 45, 60):
            await kept.until(minute)
        assert displays.waiting[kept.home.hall].picture == picture
        await kept.until(60.2)

        assert len(displays.uploads) == 3
        assert displays.waiting[kept.home.hall].picture != picture

    @pytest.mark.parametrize("is_awake", [False, True])
    async def test_an_older_one_that_ends_after_a_send_of_a_person(
        self, kept: Kept, call: Call, displays: SleepingDisplays, *, is_awake: bool
    ) -> None:
        """The next one replaces it, or it expires after that one got through."""
        await kept.show(await kept.save("X"))
        if is_awake:
            displays.asleep.clear()
        await kept.until(2)
        await by_hand(call, await kept.save("Y", ""))
        if is_awake:
            displays.drop(kept.home.hall)

        await kept.until(10)

        assert kept.drawn == ["X", "Y"]


@pytest.mark.usefixtures("uploads")
class TestWhatKeepsItAway:
    async def test_quiet_hours(self, kept: Kept) -> None:
        # It is an hour later there.
        await kept.hass.config.async_set_time_zone("Europe/Warsaw")
        quiet = {"from": "12:00", "to": "14:00"}
        await kept.show(await kept.save(), quietHours=quiet)
        await kept.until(59)
        assert kept.drawn == ["X"]
        await kept.until(61)
        kept.measure(21)
        await kept.settle()
        assert kept.waits() == ("quiet_hours", at(180))

        while kept.minute + 10 < 180:
            await kept.until(kept.minute + 10)
        assert kept.drawn == ["X"]
        # An automation is not held.
        await kept.home.ask(await kept.save("Y", ""))
        assert kept.drawn == ["X", "Y"]
        await kept.until(180.1)
        assert kept.drawn == ["X", "Y", "X"]

    async def test_a_draft(self, kept: Kept) -> None:
        dashboard = await kept.save()
        await kept.show(dashboard)
        saved = await kept.change(dashboard, status="draft")
        await kept.until(70)
        assert kept.waits() == ("dashboard_draft", None)
        assert kept.drawn == ["X"]

        await kept.change(saved, status="ready")
        await kept.settle()
        assert kept.drawn == ["X", "X"]

    async def test_a_dashboard_that_is_broken(
        self, kept: Kept, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await kept.show(await kept.save())
        with monkeypatch.context() as patch:
            break_dashboard(kept.studio, patch)
        await kept.until(70)
        assert kept.waits() == ("dashboard_broken", None)

        kept.studio.dashboards.revalidate(DEFAULT_REGISTRY)
        await kept.settle()
        assert kept.drawn == ["X", "X"]

    async def test_a_dashboard_that_was_deleted(self, kept: Kept) -> None:
        dashboard = await kept.save()
        await kept.show(dashboard)
        await kept.studio.dashboards.async_delete(dashboard["id"])
        await kept.until(70)

        assert kept.waits() == ("dashboard_missing", None)
        assert kept.drawn == ["X"]

    async def test_a_display_of_another_size(self, kept: Kept) -> None:
        small = add_display(kept.hass, "Small", SMALL)
        await kept.show(await kept.save(), small)

        assert kept.waits(small) == ("display_size", None)
        assert kept.drawn == []

    async def test_a_display_that_was_removed(self, kept: Kept) -> None:
        await kept.show(await kept.save())
        dr.async_get(kept.hass).async_remove_device(kept.home.hall)
        kept.measure(21)
        await kept.until(70)

        assert kept.waits() is None
        assert kept.drawn == ["X"]
        assert kept.studio.schedules.get(kept.home.hall) is not None

    async def test_another_choice_and_the_switch(self, kept: Kept) -> None:
        await kept.show(await kept.save("X"))
        await kept.until(5)
        await kept.show(await kept.save("Y"))
        assert kept.drawn == ["X", "Y"]

        await kept.studio.schedules.async_change(
            kept.home.hall, "Hall", {"automatic": False}
        )
        kept.measure(21)
        await kept.until(70)
        assert kept.drawn == ["X", "Y"]

    async def test_the_switch_does_not_draw_more_often(self, kept: Kept) -> None:
        dashboard = await kept.save()
        await kept.show(dashboard)
        await kept.until(5)
        for _ in range(3):
            await kept.show(dashboard, automatic=False)
            await kept.show(dashboard, automatic=True)
        assert kept.drawn == ["X", "X"]

        await kept.until(6.3)
        assert kept.drawn == ["X", "X", "X"]


class TestTheStartOfHomeAssistant:
    async def test_it_waits_two_minutes_and_draws_once(self, home: Home) -> None:
        uploads = Uploads(home.hass)
        kept = Kept(home)
        await kept.show(await kept.save())
        home.hass.set_state(CoreState.starting)
        home.studio.auto_refresh.start()
        await kept.until(1)
        assert kept.waits() == ("starting", None)

        home.hass.set_state(CoreState.running)
        home.hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
        await home.settle()
        assert kept.waits() == ("starting", at(3))
        await kept.until(2.9)
        assert not uploads.displays
        await kept.until(3)
        await kept.until(30)

        assert uploads.displays == [home.hall]
        home.studio.auto_refresh.stop()

    async def test_the_choice_is_still_there(
        self, hass: HomeAssistant, kept: Kept
    ) -> None:
        await kept.show(await kept.save(), longestMinutes=120)

        schedules = type(kept.studio.schedules)(hass)
        await schedules.async_load()

        assert schedules.automatic() == kept.studio.schedules.automatic()
        assert schedules.longest_interval(kept.home.hall) == timedelta(hours=2)


async def test_nothing_is_left_when_it_stops(
    hass: HomeAssistant, kept: Kept, uploads: Uploads
) -> None:
    """The fixture of the test harness looks for timers that are left."""
    await kept.show(await kept.save())
    kept.measure("unavailable")
    before = hass.bus.async_listeners()
    kept.studio.auto_refresh.stop()

    kept.measure(21)
    await kept.until(200)

    assert len(uploads.displays) == 1
    assert kept.waits() is None
    after = hass.bus.async_listeners()
    assert after.get("device_registry_updated", 0) < before["device_registry_updated"]
    assert after.get("state_changed", 0) < before["state_changed"]


async def test_it_ends_with_the_integration(
    hass: HomeAssistant, home: Home, uploads: Uploads
) -> None:
    home.studio.auto_refresh.stop()
    entry = MockConfigEntry(domain=DOMAIN, version=2)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    kept = Kept(home)
    await kept.show(await kept.save())
    await kept.until(5)
    assert await hass.config_entries.async_unload(entry.entry_id)
    kept.measure(21)
    await kept.until(30)
    assert len(uploads.displays) == 1

    assert await hass.config_entries.async_setup(entry.entry_id)
    await kept.settle()

    assert len(uploads.displays) == 2


async def test_a_clock_that_goes_back_a_year(kept: Kept, uploads: Uploads) -> None:
    await kept.show(await kept.save())
    kept.home.clock.move_to(at(-365 * A_DAY))
    kept.measure(21)
    async_fire_time_changed(kept.hass, at(16))
    await kept.home.settle()
    for minute in (2, 4):
        kept.home.clock.move_to(at(-365 * A_DAY + minute))
        async_fire_time_changed(kept.hass, at(16 * minute))
        await kept.home.settle()

    assert len(uploads.displays) == 2


@pytest.mark.usefixtures("kept")
async def test_the_picture_of_another_sender_is_not_known_to_it(
    kept: Kept, uploads: Uploads
) -> None:
    """The same picture is sent again after a photo, at the next refresh."""
    await kept.show(await kept.save())
    cat = media("local/cat.png")
    await outside(kept.hass, "upload_image", device_id=kept.home.hall, image=cat)

    await kept.until(30)
    assert len(kept.drawn) == 1
    await kept.until(45)
    await kept.until(61)

    assert len(uploads.displays) == 3
    assert kept.studio.widgets is kept.hass.data[DOMAIN].widgets


async def test_the_picture_is_sent_again_when_the_frame_hides_something_else(
    kept: Kept, uploads: Uploads
) -> None:
    hall = kept.home.hall
    await kept.show(await kept.save())
    await kept.until(3)
    assert len(uploads.calls) == 1
    before = uploads.pictures[hall]
    margins = {"top": 7, "right": 13, "bottom": 21, "left": 2}

    await kept.studio.display_settings.async_set_margins(
        hall, "Hall", margins, (800, 480), 0
    )
    await kept.until(5)

    assert len(uploads.calls) == 2
    assert uploads.pictures[hall] != before
    [newest, *_] = kept.studio.send_log.sends(hall)
    assert newest.cause.kind == "margins"
