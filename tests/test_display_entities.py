"""Each display has entities that show and change what it shows by itself."""

from __future__ import annotations

import asyncio
import json
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.auth.const import GROUP_ID_READ_ONLY, GROUP_ID_USER
from homeassistant.config_entries import (
    SOURCE_IGNORE,
    ConfigEntryDisabler,
    ConfigEntryState,
)
from homeassistant.const import EntityCategory
from homeassistant.core import Context, callback
from homeassistant.exceptions import (
    HomeAssistantError,
    ServiceValidationError,
    Unauthorized,
)
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.setup import async_setup_component
from homeassistant.util.async_ import get_scheduled_timer_handles
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.opendisplay_studio.const import DOMAIN, STORAGE_KEY
from custom_components.opendisplay_studio.dashboard_names import (
    DashboardSummary,
    unique_names,
)
from custom_components.opendisplay_studio.delivery_news import async_watch_deliveries
from custom_components.opendisplay_studio.delivery_times import DELIVERIES_KEY
from custom_components.opendisplay_studio.schedule_changes import async_change_schedule
from custom_components.opendisplay_studio.schedule_store import SCHEDULES_KEY
from custom_components.opendisplay_studio.send_action import SERVICES_FILE
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)
from custom_components.opendisplay_studio.sent_pictures import async_watch_other_senders

from . import test_paced_sends as paced
from .test_auto_refresh import Kept, live
from .test_delivery_status import SleepingDisplays
from .test_paced_sends import at
from .test_send_dashboard import (
    SMALL,
    Uploads,
    add_display,
    break_dashboard,
    design,
    entry_of,
    upload_error,
)
from .test_send_log import Log
from .test_widgets import compile_widget, texts, widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine

    from homeassistant.core import Event, HomeAssistant, ServiceCall, State

    from .test_paced_sends import Home

home = paced.home

ENTITIES = {
    "dashboard": "select",
    "send_now": "button",
    "automatic_refreshing": "switch",
    "paused": "switch",
    "last_update": "sensor",
}
DOMAINS = tuple(ENTITIES.values())
PERSON = "person"
AUTOMATION = "automation"


class Controls:
    """The entities of Studio, as a person or an automation uses them."""

    def __init__(self, home: Home) -> None:
        self.home = home
        self.hass = home.hass
        self.studio = home.studio
        self.person = Context()
        self.entry = MockConfigEntry(domain=DOMAIN, version=2)

    async def start(self) -> None:
        # Nobody has to be an administrator.
        auth = self.hass.auth
        user = await auth.async_create_user("Somebody", group_ids=[GROUP_ID_USER])
        self.person = Context(user_id=user.id)
        self.entry.add_to_hass(self.hass)
        assert await self.hass.config_entries.async_setup(self.entry.entry_id)
        await self.hass.async_block_till_done()

    async def stop(self) -> None:
        assert await self.hass.config_entries.async_unload(self.entry.entry_id)
        await self.hass.async_block_till_done()

    def entity_id(self, key: str, device_id: str = "") -> str | None:
        unique_id = f"{device_id or self.home.hall}-{key}"
        registry = er.async_get(self.hass)
        return registry.async_get_entity_id(ENTITIES[key], DOMAIN, unique_id)

    def entity(self, key: str, device_id: str = "") -> State:
        entity_id = self.entity_id(key, device_id)
        assert entity_id is not None, f"no {key}"
        state = self.hass.states.get(entity_id)
        assert state is not None, f"no state of {key}"
        return state

    def state(self, key: str, device_id: str = "") -> str:
        return self.entity(key, device_id).state

    def options(self, device_id: str = "") -> list[str]:
        options: list[str] = self.entity("dashboard", device_id).attributes["options"]
        return options

    def count(self) -> int:
        registry = er.async_get(self.hass)
        return sum(entry.platform == DOMAIN for entry in registry.entities.values())

    def context(self, who: str) -> Context:
        # Home Assistant makes such a context for what an automation does.
        return self.person if who == PERSON else Context(parent_id=self.person.id)

    async def act(
        self, key: str, service: str, who: str, device_id: str = "", **data: Any
    ) -> None:
        await self.hass.services.async_call(
            ENTITIES[key],
            service,
            {"entity_id": self.entity_id(key, device_id), **data},
            blocking=True,
            context=self.context(who),
        )

    async def choose(self, option: str, who: str = PERSON, device_id: str = "") -> None:
        await self.act("dashboard", "select_option", who, device_id, option=option)

    def let_time_pass(self) -> None:
        """Let a moment pass after each choice, as it does while it is stored."""
        self.studio.schedules.async_listen(lambda _: self.home.clock.tick(0.01))

    async def choose_quietly(self, name: str) -> None:
        """Choose a dashboard without sending it, as the panel does."""
        [chosen] = [d for d in self.studio.dashboards.list() if d["name"] == name]
        changes = {"dashboardId": chosen["id"]}
        await self.studio.schedules.async_change(self.home.hall, "Hall", changes)

    async def press(self, who: str = PERSON) -> None:
        await self.act("send_now", "press", who)

    async def switch(self, to: str, who: str = PERSON) -> None:
        await self.act("automatic_refreshing", f"turn_{to}", who)

    async def remove_display(self, device_id: str) -> None:
        entry = entry_of(self.hass, device_id)
        await self.hass.config_entries.async_remove(entry.entry_id)
        await self.hass.async_block_till_done()


@pytest.fixture
async def controls(hass: HomeAssistant, home: Home) -> AsyncIterator[Controls]:
    async_watch_other_senders(hass)
    async_watch_deliveries(hass)
    value = Controls(home)
    await value.start()
    yield value
    if value.entry.state is ConfigEntryState.LOADED:
        await value.stop()


@pytest.fixture
def uploads(hass: HomeAssistant, controls: Controls) -> Uploads:
    return Uploads(hass)


@pytest.fixture
def kept(controls: Controls) -> Kept:
    value = Kept(controls.home)
    value.measure(20)
    return value


class TestWhichDisplaysHaveThem:
    async def test_all_on_the_device_of_opendisplay(
        self, hass: HomeAssistant, controls: Controls, caplog: pytest.LogCaptureFixture
    ) -> None:
        hall = controls.home.hall
        own_entry = controls.entry.entry_id
        registry = er.async_get(hass)

        entries = {
            key: registry.async_get(controls.entity_id(key) or "") for key in ENTITIES
        }

        assert {entry and entry.device_id for entry in entries.values()} == {hall}
        names = {key: controls.entity(key).name for key in ENTITIES}
        assert names == {
            "dashboard": "Hall Dashboard",
            "send_now": "Hall Send now",
            "automatic_refreshing": "Hall Automatic refreshing",
            "paused": "Hall Pause Studio updates",
            "last_update": "Hall Last update",
        }
        switch = entries["automatic_refreshing"]
        assert switch is not None
        assert switch.entity_category is EntityCategory.CONFIG
        # The device still belongs to OpenDisplay alone.
        devices = dr.async_get(hass)
        for entry_id, count in ((entry_of(hass, hall).entry_id, 1), (own_entry, 0)):
            found = dr.async_entries_for_config_entry(devices, entry_id)
            assert len(found) == count
        said = [*caplog.get_records("setup"), *caplog.records]
        assert not any("deprecated" in record.getMessage() for record in said)

    async def test_a_new_one_and_one_that_is_not_loaded(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        attic = add_display(hass, "Attic", SMALL, loaded=False)
        await hass.async_block_till_done()

        assert controls.state("dashboard", attic) == "unknown"
        assert controls.state("send_now", attic) == "unavailable"
        assert controls.state("automatic_refreshing", attic) == "off"
        assert controls.state("last_update", attic) == "unknown"
        assert controls.count() == 10

    async def test_one_that_is_removed_and_comes_back(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        hall = controls.home.hall
        select = controls.entity_id("dashboard")
        assert select is not None
        er.async_get(hass).async_update_entity(select, new_entity_id="select.mine")
        await hass.async_block_till_done()
        await controls.home.save("X")
        await controls.choose_quietly("X")

        await controls.remove_display(hall)

        assert controls.count() == 0
        assert hass.states.async_all(DOMAINS) == []

        assert add_display(hass, "Hall") == hall
        await hass.async_block_till_done()
        assert controls.entity_id("dashboard") == "select.mine"
        assert controls.state("dashboard") == "X"
        assert controls.count() == 5

    async def test_one_that_went_while_studio_was_not_running(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        attic = add_display(hass, "Attic")
        await hass.async_block_till_done()
        assert controls.count() == 10
        await controls.stop()
        await controls.remove_display(attic)
        assert controls.count() == 10

        assert await hass.config_entries.async_setup(controls.entry.entry_id)
        await hass.async_block_till_done()

        assert controls.count() == 5
        assert controls.state("dashboard") == "unknown"

    async def test_an_ignored_one_has_none(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        entry = MockConfigEntry(domain="opendisplay", source=SOURCE_IGNORE)
        entry.add_to_hass(hass)
        dr.async_get(hass).async_get_or_create(
            config_entry_id=entry.entry_id, identifiers={("opendisplay", "ignored")}
        )
        await hass.async_block_till_done()

        assert controls.count() == 5

    @pytest.mark.usefixtures("loadable")
    async def test_a_disabled_one_has_none_until_it_is_enabled(
        self, hass: HomeAssistant, controls: Controls, freezer: Any
    ) -> None:
        hall = controls.home.hall
        await SleepingDisplays(hass, freezer).load(hall)
        entry_id = entry_of(hass, hall).entry_id
        disable = hass.config_entries.async_set_disabled_by

        await disable(entry_id, ConfigEntryDisabler.USER)
        await hass.async_block_till_done()
        assert controls.count() == 0

        await disable(entry_id, None)
        await hass.async_block_till_done()
        assert controls.count() == 5
        assert controls.state("dashboard") == "unknown"
        assert controls.state("automatic_refreshing") == "off"

    async def test_a_disabled_device(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        """Home Assistant disables its entities, and loads Studio again after that."""
        devices = dr.async_get(hass)
        hall = controls.home.hall
        devices.async_update_device(hall, disabled_by=dr.DeviceEntryDisabler.USER)
        await hass.async_block_till_done()
        assert hass.states.async_all(DOMAINS) == []

        devices.async_update_device(hall, disabled_by=None)
        await controls.home.until(1)

        assert controls.state("automatic_refreshing") == "off"

    async def test_a_renamed_one(self, hass: HomeAssistant, controls: Controls) -> None:
        devices = dr.async_get(hass)
        devices.async_update_device(controls.home.hall, name_by_user="Corridor")
        await hass.async_block_till_done()

        assert controls.entity("dashboard").name == "Corridor Dashboard"

    @pytest.mark.usefixtures("loadable")
    async def test_one_that_opendisplay_loads_again(
        self, hass: HomeAssistant, controls: Controls, freezer: Any
    ) -> None:
        hall = controls.home.hall
        await SleepingDisplays(hass, freezer).load(hall)
        for name in "XY":
            await controls.home.save(name, deviceId=None)
        await controls.choose_quietly("X")
        assert controls.state("send_now") == "unknown"
        entry_id = entry_of(hass, hall).entry_id

        await hass.config_entries.async_unload(entry_id)
        await hass.async_block_till_done()
        assert controls.state("send_now") == "unavailable"
        assert controls.state("dashboard") == "X"
        # An option does not come and go with each reload.
        assert controls.options() == ["X", "Y"]
        assert controls.state("automatic_refreshing") == "on"

        await hass.config_entries.async_setup(entry_id)
        await hass.async_block_till_done()
        assert controls.state("send_now") == "unknown"


class TestStudioEnds:
    async def test_when_it_is_unloaded(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        await controls.stop()
        assert {controls.state(key) for key in ENTITIES} == {"unavailable"}
        # Nobody listens any more.
        add_display(hass, "Attic")
        await controls.home.save("X")
        await hass.async_block_till_done()
        assert controls.count() == 5

        assert await hass.config_entries.async_setup(controls.entry.entry_id)
        await hass.async_block_till_done()
        assert controls.options() == ["X"]
        assert controls.count() == 10

    async def test_when_it_is_removed(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        await hass.config_entries.async_remove(controls.entry.entry_id)
        await hass.async_block_till_done()

        assert controls.count() == 0
        assert hass.states.async_all(DOMAINS) == []


class TestTheOptions:
    async def test_ready_dashboards_that_fit(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        home = controls.home
        attic = add_display(hass, "Attic", SMALL)
        width, height = SMALL
        await home.save("Zoo", deviceId=None)
        await home.save("another", deviceId=attic)
        await home.save("Small", deviceId=None, width=width, height=height)
        draft = await home.save("Draft")
        await home.studio.dashboards.async_update(
            draft["id"], {**draft, "status": "draft"}
        )
        await hass.async_block_till_done()

        assert controls.options() == ["another", "Zoo"]
        # The one made for it fits always, as in the editor.
        assert controls.options(attic) == ["another", "Small"]
        ids = [entry["id"] for entry in home.studio.dashboards.list()]
        attributes = json.dumps(controls.entity("dashboard").attributes, default=str)
        assert not any(dashboard_id in attributes for dashboard_id in ids)

    @pytest.mark.usefixtures("uploads")
    async def test_equal_names_get_a_number_that_a_save_does_not_change(
        self, controls: Controls
    ) -> None:
        home, store = controls.home, controls.studio.dashboards
        first = await home.save("Weather")
        home.clock.move_to(at(1))
        second = await home.save("Weather")
        home.clock.move_to(at(2))
        await home.save("Weather (2)")
        assert controls.options() == ["Weather", "Weather (2)", "Weather (3)"]
        await controls.choose("Weather (3)")
        assert controls.studio.schedules.get(home.hall).dashboard_id == second["id"]

        home.clock.move_to(at(3))
        await store.async_update(first["id"], {**first, "status": "draft"})
        assert controls.options() == ["Weather (2)", "Weather (3)"]
        assert controls.state("dashboard") == "Weather (3)"
        await store.async_delete(first["id"])
        assert controls.options() == ["Weather", "Weather (2)"]
        assert controls.state("dashboard") == "Weather"

    async def test_a_chosen_one_that_is_renamed(self, controls: Controls) -> None:
        x = await controls.home.save("X")
        await controls.choose_quietly("X")

        await controls.studio.dashboards.async_update(x["id"], {**x, "name": "New"})

        assert controls.state("dashboard") == "New"
        assert controls.options() == ["New"]

    async def test_a_chosen_one_that_is_a_draft_now(
        self, controls: Controls, uploads: Uploads
    ) -> None:
        x = await controls.home.save("X")
        await controls.choose_quietly("X")
        await controls.studio.dashboards.async_update(x["id"], {**x, "status": "draft"})

        assert controls.state("dashboard") == "X"
        assert controls.options() == ["X"]
        for act in (controls.choose("X"), controls.press()):
            with pytest.raises(ServiceValidationError, match="is a Draft"):
                await act
        assert uploads.displays == []

    async def test_a_chosen_one_that_is_broken_now(
        self, controls: Controls, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await controls.home.save("X")
        await controls.choose_quietly("X")
        break_dashboard(controls.studio, monkeypatch)

        assert controls.state("dashboard") == "X"
        with pytest.raises(ServiceValidationError, match="is broken"):
            await controls.choose("X")

    async def test_a_chosen_one_that_is_deleted(self, controls: Controls) -> None:
        x = await controls.home.save("X")
        await controls.choose_quietly("X")
        await controls.studio.dashboards.async_delete(x["id"])

        assert controls.state("dashboard") == "unknown"
        assert controls.options() == []
        assert controls.state("send_now") == "unavailable"

    async def test_only_a_change_that_is_seen_makes_a_new_state(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        x = await controls.home.save("X")
        await hass.async_block_till_done()
        told: list[str] = []

        def note(event: Event[Any]) -> None:
            told.append(event.data["entity_id"])

        @callback
        def everything(_data: object) -> bool:
            return True

        hass.bus.async_listen("state_changed", note)
        hass.bus.async_listen("state_reported", note, event_filter=everything)
        store = controls.studio.dashboards
        x = (await store.async_update(x["id"], {**x, "language": "de"})).dashboard
        await hass.async_block_till_done()
        assert told == []

        await store.async_update(x["id"], {**x, "name": "New"})
        await hass.async_block_till_done()
        assert set(told) == {controls.entity_id("dashboard")}


class TestChoosingAndPressing:
    async def test_a_person_changes_it_at_once(
        self, controls: Controls, uploads: Uploads
    ) -> None:
        home = controls.home
        for name in "XY":
            await home.save(name)

        await controls.choose("X")
        assert controls.state("dashboard") == "X"
        assert controls.state("automatic_refreshing") == "on"
        assert controls.state("last_update") == at(0).isoformat()
        await controls.switch("off")
        home.clock.move_to(at(0.5))
        await controls.choose("Y")

        assert home.drawn == ["X", "Y"]
        assert uploads.displays == [home.hall, home.hall]
        assert controls.state("dashboard") == "Y"
        # Only the first choice turns it on.
        assert controls.state("automatic_refreshing") == "off"
        assert uploads.calls[1].context is controls.person

    @pytest.mark.usefixtures("uploads")
    async def test_an_automation_chooses_at_once_and_sends_when_it_may(
        self, controls: Controls
    ) -> None:
        home = controls.home
        for name in "XY":
            await home.save(name)
        await controls.choose("X", AUTOMATION)
        assert home.drawn == ["X"]

        await controls.choose("Y", AUTOMATION)

        assert controls.state("dashboard") == "Y"
        assert home.drawn == ["X"]
        pending = controls.studio.pending_sends.get(home.hall)
        assert pending is not None
        assert pending.send_at == at(15)
        await home.until(15)
        assert home.drawn == ["X", "Y"]
        # That was the refresh too.
        await home.until(20)
        assert home.drawn == ["X", "Y"]

    @pytest.mark.usefixtures("uploads")
    async def test_the_refresh_does_not_send_a_choice_again(
        self, controls: Controls
    ) -> None:
        controls.let_time_pass()
        await controls.home.save("X")
        await controls.choose("X")

        await controls.home.until(20)

        assert controls.home.drawn == ["X"]

    @pytest.mark.usefixtures("uploads")
    async def test_a_person_and_an_automation_choose_at_the_same_time(
        self, controls: Controls, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        for name in "XY":
            await controls.home.save(name)
        z = await controls.home.save("Z")
        await controls.choose("X")
        schedules = controls.studio.schedules
        store = schedules.async_change
        both = asyncio.Barrier(2)

        async def store_together(device_id: str, name: str, changes: Any) -> None:
            await both.wait()
            if changes["dashboardId"] == z["id"]:
                # The automation comes a moment later.
                await asyncio.sleep(0)
            await store(device_id, name, changes)

        monkeypatch.setattr(schedules, "async_change", store_together)

        await asyncio.gather(controls.choose("Y"), controls.choose("Z", AUTOMATION))

        assert controls.home.drawn == ["X", "Y"]
        await controls.home.until(15)
        assert controls.home.drawn == ["X", "Y", "Z"]

    async def test_a_press_sends_even_what_is_there_already(
        self, controls: Controls, uploads: Uploads
    ) -> None:
        await controls.home.save("X")
        await controls.choose("X")
        await controls.choose("X")
        assert len(uploads.displays) == 1

        await controls.press()
        assert len(uploads.displays) == 2
        await controls.press(AUTOMATION)
        assert len(uploads.displays) == 2
        await controls.home.until(15)
        assert len(uploads.displays) == 3

    @pytest.mark.parametrize("act", ["choose", "press"])
    async def test_a_failure_is_told(
        self, controls: Controls, uploads: Uploads, act: str
    ) -> None:
        home = controls.home
        await home.save("X")
        await controls.choose_quietly("X")
        uploads.errors[home.hall] = upload_error()

        with pytest.raises(HomeAssistantError, match='display "Hall" failed'):
            await (controls.choose("X") if act == "choose" else controls.press())

        assert controls.state("dashboard") == "X"

    async def test_somebody_who_may_only_look(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        await controls.home.save("X")
        groups = [GROUP_ID_READ_ONLY]
        guest = await hass.auth.async_create_user("Guest", group_ids=groups)
        controls.person = Context(user_id=guest.id)

        with pytest.raises(Unauthorized):
            await controls.choose("X")

        assert controls.state("dashboard") == "unknown"

    async def test_a_drawing_that_fails(
        self, controls: Controls, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await controls.home.save("X")
        await controls.choose_quietly("X")

        async def fail(*_: Any, **__: Any) -> None:
            raise paced.OdlRenderError("no")

        monkeypatch.setattr(controls.studio.renderer, "async_render", fail)

        with pytest.raises(HomeAssistantError, match="could not generate"):
            await controls.press()

    async def test_its_own_dashboard_while_it_is_not_loaded(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        """The choice counts. Studio sends it when the display is there."""
        attic = add_display(hass, "Attic", loaded=False)
        await controls.home.save("X", deviceId=attic)
        await hass.async_block_till_done()

        with pytest.raises(HomeAssistantError, match='"Attic" is not available'):
            await controls.choose("X", device_id=attic)

        assert controls.state("dashboard", attic) == "X"
        assert controls.state("automatic_refreshing", attic) == "on"

    @pytest.mark.parametrize("entity_is", ["there", "loaded again"])
    async def test_one_of_its_last_size_while_it_is_not_loaded(
        self,
        hass: HomeAssistant,
        controls: Controls,
        uploads: Uploads,
        entity_is: str,
    ) -> None:
        """What the list offers can be chosen."""
        controls.let_time_pass()
        home = controls.home
        await home.save("X", deviceId=None)
        display = entry_of(hass, home.hall)
        display.mock_state(hass, ConfigEntryState.SETUP_RETRY)
        await hass.async_block_till_done()
        if entity_is == "loaded again":
            assert await hass.config_entries.async_reload(controls.entry.entry_id)
            await hass.async_block_till_done()
        assert controls.options() == ["X"]

        with pytest.raises(HomeAssistantError, match='"Hall" is not available'):
            await controls.choose("X")

        assert controls.state("dashboard") == "X"
        assert controls.state("automatic_refreshing") == "on"
        display.mock_state(hass, ConfigEntryState.LOADED)
        await home.until(20)
        assert uploads.displays == [home.hall]

    @pytest.mark.parametrize("who", [PERSON, AUTOMATION])
    async def test_a_script_acts_for_whoever_started_it(
        self, hass: HomeAssistant, controls: Controls, uploads: Uploads, who: str
    ) -> None:
        await controls.home.save("X")
        await controls.choose("X")
        press = {"action": "button.press", "target": {}}
        press["target"] = {"entity_id": controls.entity_id("send_now")}
        config = {"script": {"send": {"sequence": [press]}}}
        assert await async_setup_component(hass, "script", config)

        context = controls.context(who)
        await hass.services.async_call("script", "send", blocking=True, context=context)

        assert len(uploads.displays) == (2 if who == PERSON else 1)

    @pytest.mark.usefixtures("uploads")
    async def test_an_automation_of_home_assistant(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        for name in "XY":
            await controls.home.save(name)
        await controls.choose("X")
        choose = {
            "action": "select.select_option",
            "target": {"entity_id": controls.entity_id("dashboard")},
            "data": {"option": "Y"},
        }
        trigger = {"trigger": "event", "event_type": "bell"}
        config = {"automation": {"triggers": [trigger], "actions": [choose]}}
        assert await async_setup_component(hass, "automation", config)

        # A person rang, but the automation acts.
        hass.bus.async_fire("bell", context=controls.person)
        await hass.async_block_till_done()

        assert controls.state("dashboard") == "Y"
        assert controls.home.drawn == ["X"]


class TestARequestThatWaitsForTheUsualDashboard:
    """It means the dashboard of the display, so another choice makes it void."""

    @pytest.fixture
    async def names(self, controls: Controls) -> dict[str, str]:
        Uploads(controls.hass)
        controls.let_time_pass()
        names = {n: (await controls.home.save(n))["id"] for n in "XYZ"}
        await controls.choose("X")
        controls.home.clock.move_to(at(2))
        return names

    async def change_in_the_panel(self, controls: Controls, dashboard_id: str) -> None:
        """Do what the command `set_display_schedule` does."""
        await async_change_schedule(
            controls.hass, controls.home.hall, {"dashboardId": dashboard_id}
        )

    @pytest.mark.usefixtures("names")
    @pytest.mark.parametrize("refreshing", ["on", "off"])
    @pytest.mark.parametrize("act", ["choose", "press"])
    async def test_a_person_chooses_another_one(
        self, controls: Controls, refreshing: str, act: str
    ) -> None:
        home = controls.home
        await controls.switch(refreshing)
        if act == "choose":
            await controls.choose("Y", AUTOMATION)
        else:
            await controls.press(AUTOMATION)
        assert controls.studio.pending_sends.get(home.hall) is not None
        home.clock.move_to(at(5))

        await controls.choose("Z")

        assert controls.studio.pending_sends.get(home.hall) is None
        for minute in (15, 20, 21, 36, 50):
            await home.until(minute)
        assert home.drawn == ["X", "Z"]
        assert controls.state("dashboard") == "Z"

    @pytest.mark.parametrize(
        ("refreshing", "drawn"), [("on", ["X", "Z"]), ("off", ["X"])]
    )
    @pytest.mark.parametrize("act", ["choose", "press"])
    async def test_the_panel_chooses_another_one(
        self,
        controls: Controls,
        names: dict[str, str],
        refreshing: str,
        drawn: list[str],
        act: str,
    ) -> None:
        home = controls.home
        await controls.switch(refreshing)
        if act == "choose":
            await controls.choose("Y", AUTOMATION)
        else:
            await controls.press(AUTOMATION)
        home.clock.move_to(at(5))

        await self.change_in_the_panel(controls, names["Z"])

        assert controls.studio.pending_sends.get(home.hall) is None
        for minute in (15, 16, 31, 50):
            await home.until(minute)
        assert home.drawn == drawn

    async def test_the_panel_chooses_while_it_is_drawn(
        self, controls: Controls, names: dict[str, str]
    ) -> None:
        home = controls.home
        await controls.switch("off")
        await controls.choose("Y", AUTOMATION)
        home.held["Y"] = asyncio.Event()
        home.clock.move_to(at(16))
        async_fire_time_changed(controls.hass, at(16))
        while await home.begun.get() != "Y":
            pass

        await self.change_in_the_panel(controls, names["Z"])
        home.held["Y"].set()
        await home.settle()

        assert (
            controls.studio.sent_pictures.latest(home.hall).dashboard_id == names["X"]
        )
        assert controls.studio.pending_sends.get(home.hall) is None

    async def test_the_choice_changes_before_the_request_is_made(
        self, controls: Controls, names: dict[str, str], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        schedules = controls.studio.schedules
        store = schedules.async_change

        async def store_and_lose(*change: Any) -> None:
            await store(*change)
            await store(controls.home.hall, "Hall", {"dashboardId": names["Z"]})

        await controls.switch("off")
        await controls.home.ask({"id": names["X"]}, force=True)
        monkeypatch.setattr(schedules, "async_change", store_and_lose)

        await controls.choose("Y", AUTOMATION)

        # It does not take the place of what waits already.
        waiting = controls.studio.pending_sends.get(controls.home.hall)
        assert waiting is not None
        assert waiting.dashboard_id == names["X"]
        await controls.home.until(20)
        assert controls.home.drawn == ["X", "X"]

    @pytest.mark.parametrize("is_also_chosen", ["no", "before", "after"])
    async def test_the_action_names_a_dashboard_and_keeps_it(
        self, controls: Controls, names: dict[str, str], is_also_chosen: str
    ) -> None:
        home = controls.home
        await controls.switch("off")
        if is_also_chosen == "before":
            await controls.choose("Y", AUTOMATION)
        await home.ask({"id": names["Y"]})
        if is_also_chosen == "after":
            await controls.choose("Y", AUTOMATION)
        home.clock.move_to(at(5))

        await controls.choose("Z")
        await home.until(21)

        assert home.drawn == ["X", "Z", "Y"]


class TestAReloadOfStudio:
    """Home Assistant does that by itself, such as after an entity was enabled."""

    @pytest.fixture(name="uploads", autouse=True)
    async def waiting(self, controls: Controls) -> Uploads:
        uploads = Uploads(controls.hass)
        for name in "XY":
            await controls.home.save(name)
        await controls.choose("X")
        await controls.switch("off")
        await controls.choose("Y", AUTOMATION)
        return uploads

    async def drawing(self, controls: Controls, name: str = "Y") -> asyncio.Event:
        """Wait until what waits is drawn, and return what ends that."""
        home = controls.home
        held = home.held[name] = asyncio.Event()
        while not home.begun.empty():
            home.begun.get_nowait()
        home.clock.move_to(at(15))
        async_fire_time_changed(controls.hass, at(15))
        assert await home.begun.get() == name
        return held

    async def test_what_waits_goes_out_after_an_entity_was_enabled(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        registry = er.async_get(hass)
        entity_id = controls.entity_id("last_update") or ""
        off = er.RegistryEntryDisabler.USER
        registry.async_update_entity(entity_id, disabled_by=off)
        await hass.async_block_till_done()
        registry.async_update_entity(entity_id, disabled_by=None)
        loaded: list[str] = []
        controls.entry.async_on_unload(lambda: loaded.append("again"))

        await controls.home.until(1)

        assert loaded == ["again"]
        assert controls.entry.state is ConfigEntryState.LOADED
        await controls.home.until(14.9)
        assert controls.home.drawn == ["X"]
        await controls.home.until(15)
        assert controls.home.drawn == ["X", "Y"]

    async def test_not_if_another_dashboard_was_chosen(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        await controls.stop()
        await controls.choose_quietly("X")
        await hass.config_entries.async_setup(controls.entry.entry_id)
        await controls.home.until(20)

        assert controls.home.drawn == ["X"]

    @pytest.mark.parametrize(("minutes", "is_sent"), [(0.5, True), (2, False)])
    async def test_not_if_studio_was_away_for_longer(
        self, hass: HomeAssistant, controls: Controls, minutes: float, *, is_sent: bool
    ) -> None:
        await controls.stop()
        assert controls.studio.pending_sends.get(controls.home.hall) is None
        await controls.home.until(minutes)
        await hass.config_entries.async_setup(controls.entry.entry_id)
        await controls.home.until(20)

        assert controls.home.drawn == ["X", "Y"][: 1 + is_sent]

    async def test_a_drawing_that_it_stops_begins_again(
        self, hass: HomeAssistant, controls: Controls, uploads: Uploads
    ) -> None:
        home = controls.home
        held = await self.drawing(controls)

        assert await hass.config_entries.async_reload(controls.entry.entry_id)
        held.set()
        await home.wait_for(lambda: len(uploads.displays) == 2)
        await home.settle()

        assert controls.studio.pending_sends.get(home.hall) is None
        # It was one send, so the log has nothing of the drawing that was stopped.
        sent = [(s["dashboardName"], s["result"]) for s in await Log(home).sends()]
        assert sent == [("Y", "unconfirmed"), ("X", "unconfirmed")]

    async def test_not_a_drawing_whose_dashboard_a_person_sent_meanwhile(
        self, hass: HomeAssistant, controls: Controls, uploads: Uploads
    ) -> None:
        await controls.press(AUTOMATION)
        held = await self.drawing(controls)
        del controls.home.held["Y"]
        await controls.press()
        assert len(uploads.displays) == 2

        assert await hass.config_entries.async_reload(controls.entry.entry_id)
        held.set()
        await controls.home.settle()
        await controls.home.until(31)

        assert len(uploads.displays) == 2
        results = [result for result, _ in await Log(controls.home).results()]
        assert results == ["unconfirmed", "cancelled", "unconfirmed"]

    async def test_not_a_drawing_that_a_later_call_made_superfluous(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        home = controls.home
        z = await home.save("Z")
        held = await self.drawing(controls)
        await home.ask(z)

        assert await hass.config_entries.async_reload(controls.entry.entry_id)
        held.set()
        await home.settle()
        await home.until(31)

        # It is not drawn again only to find that out.
        assert home.drawn == ["X", "Y", "Z"]

    async def test_a_stopped_drawing_and_a_later_call_become_one(
        self, hass: HomeAssistant, controls: Controls, uploads: Uploads
    ) -> None:
        """Neither its `force` nor that the action named the dashboard is lost."""
        home = controls.home
        [x] = [d for d in controls.studio.dashboards.list() if d["name"] == "X"]
        await home.ask(x, force=True)
        held = await self.drawing(controls, "X")
        # A person sends something else, so the next call has to wait.
        del home.held["X"]
        await controls.choose("Y")
        await controls.choose("X", AUTOMATION)

        assert await hass.config_entries.async_reload(controls.entry.entry_id)
        held.set()
        await home.settle()
        await controls.choose_quietly("Y")

        pending = controls.studio.pending_sends.get(home.hall)
        assert pending is not None
        assert pending.request.force
        await home.until(31)
        assert home.drawn == ["X", "X", "Y", "X"]
        assert len(uploads.displays) == 3

    async def test_an_upload_is_not_repeated_if_another_one_followed_it(
        self, hass: HomeAssistant, controls: Controls, uploads: Uploads
    ) -> None:
        home = controls.home
        ends: list[asyncio.Event] = []

        async def take_long(call: ServiceCall) -> None:
            uploads.calls.append(call)
            ends.append(asyncio.Event())
            await ends[-1].wait()

        hass.services.async_register("opendisplay", "upload_image", take_long)
        await controls.press(AUTOMATION)
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))
        await home.wait_for(lambda: len(ends) == 1)
        [x] = [d for d in controls.studio.dashboards.list() if d["name"] == "X"]
        request = SendRequest("person", force=True, context=controls.person)
        person = hass.async_create_task(
            async_send_dashboard(hass, x, [home.hall], request)
        )
        await home.wait_for(lambda: len(ends) == 2)

        assert await hass.config_entries.async_reload(controls.entry.entry_id)
        for end in ends:
            end.set()
        await person
        await home.settle()

        assert controls.studio.pending_sends.get(home.hall) is None
        assert home.drawn == ["X", "Y", "X"]

    @pytest.mark.usefixtures("loadable")
    async def test_no_timer_begins_while_it_is_unloaded(
        self, hass: HomeAssistant, controls: Controls, freezer: Any
    ) -> None:
        """OpenDisplay loses the picture of a sleeping display meanwhile."""
        home = controls.home
        displays = SleepingDisplays(hass, freezer)
        await displays.load(home.hall)
        displays.asleep.add(home.hall)
        await controls.press()
        await controls.choose("X", AUTOMATION)
        await controls.stop()

        await hass.config_entries.async_unload(entry_of(hass, home.hall).entry_id)
        await home.settle()

        timers = get_scheduled_timer_handles(hass.loop)
        now = hass.loop.time()
        waits = [t.when() - now for t in timers if not t.cancelled()]
        assert not [wait for wait in waits if 55 < wait <= 61]

    async def test_an_upload_that_goes_on_is_not_repeated(
        self, hass: HomeAssistant, controls: Controls, uploads: Uploads
    ) -> None:
        home = controls.home
        await controls.press(AUTOMATION)
        begun, end = asyncio.Event(), asyncio.Event()

        async def take_long(call: ServiceCall) -> None:
            uploads.calls.append(call)
            begun.set()
            await end.wait()

        hass.services.async_register("opendisplay", "upload_image", take_long)
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))
        await begun.wait()

        assert await hass.config_entries.async_reload(controls.entry.entry_id)
        end.set()
        await home.settle()
        await home.until(60)

        assert len(uploads.displays) == 2

    async def test_a_display_that_is_not_loaded_yet_gets_time(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        home = controls.home
        display = entry_of(hass, home.hall)
        home.clock.move_to(at(14.8))
        await controls.stop()
        display.mock_state(hass, ConfigEntryState.SETUP_IN_PROGRESS)
        home.clock.move_to(at(15.1))
        await hass.config_entries.async_setup(controls.entry.entry_id)
        await home.settle()
        display.mock_state(hass, ConfigEntryState.LOADED)

        await home.until(17)

        assert home.drawn == ["X", "Y"]


class TestTheSwitch:
    @pytest.mark.usefixtures("uploads")
    async def test_it_turns_the_refreshing_on_and_off(
        self, controls: Controls, kept: Kept
    ) -> None:
        controls.let_time_pass()
        await kept.save()
        await controls.choose("X")
        await controls.switch("off")
        kept.measure(21)
        await kept.until(20)
        assert kept.drawn == ["X"]

        await controls.switch("on", AUTOMATION)
        await kept.settle()

        assert kept.drawn == ["X", "X"]

    async def test_without_a_dashboard(self, controls: Controls) -> None:
        with pytest.raises(ServiceValidationError, match="Choose a dashboard"):
            await controls.switch("on")
        await controls.switch("off")
        assert controls.state("automatic_refreshing") == "off"

    @pytest.mark.usefixtures("uploads")
    async def test_damaged_settings_start_from_the_defaults(
        self,
        controls: Controls,
        hass_storage: dict[str, Any],
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    ) -> None:
        hall = controls.home.hall
        damaged = {"automatic": False, "longestMinutes": 2, "quietHours": 3}
        hass_storage[SCHEDULES_KEY] = {
            "version": 1,
            "data": {"displays": {hall: damaged}},
        }
        schedules = controls.studio.schedules
        await schedules.async_load()
        x = await controls.home.save("X")
        client = await hass_ws_client()
        await client.send_json_auto_id({"type": f"{DOMAIN}/subscribe_displays"})
        assert (await client.receive_json())["success"]
        [told] = (await client.receive_json())["event"]["displays"]
        assert (told["schedule"], told["dashboard"]) == (None, None)
        assert "longestMinutes" in told["error"]

        with pytest.raises(ServiceValidationError, match="Choose a dashboard"):
            await controls.switch("on")
        assert schedules.error(hall)
        await controls.choose("X")

        assert schedules.error(hall) is None
        assert controls.state("automatic_refreshing") == "on"
        # A card in the panel follows the entities.
        [told] = (await client.receive_json())["event"]["displays"]
        assert told["schedule"] == {
            "dashboardId": x["id"],
            "automatic": True,
            "minimumMinutes": None,
            "longestMinutes": None,
            "quietHours": None,
        }
        assert told["dashboard"] == {"id": x["id"], "name": "X", "state": "ready"}
        assert "error" not in told
        await controls.switch("off")
        await client.send_json_auto_id({"type": "ping"})
        while (message := await client.receive_json())["type"] == "event":
            [told] = message["event"]["displays"]
        assert told["schedule"]["automatic"] is False

    async def test_it_follows_the_panel(self, controls: Controls) -> None:
        x = await controls.home.save("X")
        change = controls.studio.schedules.async_change
        await change(controls.home.hall, "Hall", {"dashboardId": x["id"]})

        assert controls.state("dashboard") == "X"
        assert controls.state("automatic_refreshing") == "on"
        assert controls.state("send_now") == "unknown"

    async def test_a_file_that_cannot_be_written(
        self, controls: Controls, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        await controls.home.save("X")
        await controls.choose_quietly("X")
        save = Store.async_save

        async def fail(store: Store[Any], data: Any) -> None:
            if store.key == SCHEDULES_KEY:
                raise OSError("the disk is full")
            await save(store, data)

        monkeypatch.setattr(Store, "async_save", fail)

        with pytest.raises(HomeAssistantError, match='display "Hall" could not be sav'):
            await controls.switch("off")
        assert controls.state("automatic_refreshing") == "on"


class TestTheLastUpdate:
    async def test_it_is_the_time_of_the_last_arrival(
        self, controls: Controls, uploads: Uploads
    ) -> None:
        home = controls.home
        await home.save("X")
        assert controls.state("last_update") == "unknown"
        await controls.choose("X")
        uploads.errors[home.hall] = upload_error()
        home.clock.move_to(at(3))
        with pytest.raises(HomeAssistantError):
            await controls.press()
        state = controls.entity("last_update")
        assert state.state == at(0).isoformat()
        assert state.attributes["device_class"] == "timestamp"

        uploads.errors.clear()
        home.clock.move_to(at(4))
        await controls.press()

        assert controls.state("last_update") == at(4).isoformat()

    @pytest.mark.usefixtures("loadable")
    async def test_a_sleeping_display(
        self, hass: HomeAssistant, controls: Controls, freezer: Any
    ) -> None:
        home = controls.home
        displays = SleepingDisplays(hass, freezer)
        await displays.load(home.hall)
        displays.asleep.add(home.hall)
        await home.save("X")
        await controls.choose("X")
        assert controls.state("last_update") == "unknown"

        home.clock.move_to(at(30))
        displays.wake(home.hall)
        await home.settle()

        assert controls.state("last_update") == at(30).isoformat()


class TestTheLogOfTheSends:
    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("act", ["choose", "press"])
    async def test_it_names_who_used_an_entity(
        self, controls: Controls, act: str
    ) -> None:
        home, log = controls.home, Log(controls.home)
        for name in "XY":
            await home.save(name)
        await controls.choose("X")
        await controls.switch("off")

        async def use(option: str, who: str) -> None:
            await (
                controls.choose(option, who) if act == "choose" else controls.press(who)
            )

        await use("Y", AUTOMATION)
        # What waits is in the log only once it is drawn.
        assert await log.causes() == [("person", None)]
        await home.until(15)
        await use("X", PERSON)

        assert await log.causes() == [
            ("person", None),
            ("automation", None),
            ("person", None),
        ]
        names = [send["dashboardName"] for send in await log.sends()]
        assert names == (["X", "Y", "X"] if act == "choose" else ["X"] * 3)

    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize("who", [PERSON, AUTOMATION])
    async def test_a_choice_for_a_display_that_is_not_loaded(
        self, hass: HomeAssistant, controls: Controls, who: str
    ) -> None:
        home, log = controls.home, Log(controls.home)
        await home.save("X")
        entry_of(hass, home.hall).mock_state(hass, ConfigEntryState.SETUP_RETRY)

        with pytest.raises(HomeAssistantError, match="not available"):
            await controls.choose("X", who)

        [send] = await log.sends()
        assert (send["cause"], send["dashboardName"]) == (who, "X")
        assert (send["result"], send["reason"]) == ("failed", "display_unavailable")


class TestTheyNeverMakeADisplayDue:
    @pytest.mark.usefixtures("uploads")
    @pytest.mark.parametrize(
        "template",
        [
            "{{ states | map(attribute='state') | join }}",
            "{{ states.select | map(attribute='state') | join }}",
            "{{ states.sensor | map(attribute='state') | join }}",
            "{{ expand('sensor.hall_last_update', 'select.hall_dashboard') }}",
            "device-card",
        ],
    )
    async def test_a_dashboard_that_shows_them(
        self, controls: Controls, kept: Kept, template: str
    ) -> None:
        hall = controls.home.hall
        value = live("Own", template, deviceId=hall)
        if template == "device-card":
            value["items"] = [
                widget_item("device-card", sources={"device": [{"id": hall}]})
            ]
        await controls.studio.dashboards.async_create(value)
        await controls.studio.schedules.async_change(
            hall, "Hall", {"minimumMinutes": 1}
        )
        controls.let_time_pass()
        await controls.choose("Own")
        assert kept.drawn == ["Own"]

        await kept.every_half_minute_until(59)
        assert kept.drawn == ["Own"]
        await kept.every_half_minute_until(119)

        assert kept.drawn == ["Own", "Own"]

    @pytest.mark.usefixtures("uploads")
    async def test_a_device_card_does_not_show_them(
        self, hass: HomeAssistant, controls: Controls
    ) -> None:
        hall = controls.home.hall
        entry = er.async_get(hass).async_get_or_create(
            "sensor", "opendisplay", "hall-sht40_temperature", device_id=hall
        )
        hass.states.async_set(entry.entity_id, "21")
        await controls.home.save("X")
        await controls.choose("X")
        item = widget_item("device-card", sources={"device": [{"id": hall}]})

        shown = await compile_widget(hass, item, "en")
        assert shown.dependencies.entities == {entry.entity_id}
        await controls.stop()
        await hass.config_entries.async_remove(controls.entry.entry_id)

        assert texts(shown) == texts(await compile_widget(hass, item, "en"))


def test_names_go_by_age_and_a_damaged_dashboard_changes_none() -> None:
    dashboards = [
        DashboardSummary("new", "Weather", at(1).isoformat(), "ready"),
        DashboardSummary("damaged", "Weather", "", "broken"),
        DashboardSummary("nameless", "", at(0).isoformat(), "broken"),
        DashboardSummary("old", "Weather", at(0).isoformat(), "draft"),
    ]

    assert unique_names(dashboards) == {
        "old": "Weather",
        "new": "Weather (2)",
        "damaged": "Weather (3)",
    }


async def test_after_a_restart(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    enable_custom_integrations: None,
) -> None:
    """They need no state of their own: Studio stores what they show."""
    hall = add_display(hass, "Hall")
    dashboard = {
        **design("X", deviceId=hall),
        "id": "x",
        "createdAt": at(0).isoformat(),
        "updatedAt": at(0).isoformat(),
    }
    for key, data in {
        STORAGE_KEY: {"dashboards": [dashboard]},
        SCHEDULES_KEY: {"displays": {hall: {"dashboardId": "x", "automatic": True}}},
        DELIVERIES_KEY: {"displays": {hall: {"lastDeliveredAt": at(1).isoformat()}}},
    }.items():
        hass_storage[key] = {"version": 1, "data": data}
    entry = MockConfigEntry(domain=DOMAIN, version=2)
    entry.add_to_hass(hass)

    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()

    states = {state.entity_id: state.state for state in hass.states.async_all(DOMAINS)}
    assert states == {
        "select.hall_dashboard": "X",
        "button.hall_send_now": "unknown",
        "switch.hall_automatic_refreshing": "on",
        "switch.hall_pause_studio_updates": "off",
        "sensor.hall_last_update": at(1).isoformat(),
    }
    assert await hass.config_entries.async_unload(entry.entry_id)


def test_every_language_and_an_icon_for_each_of_them() -> None:
    folder = SERVICES_FILE.parent
    keys = {(domain, key) for key, domain in ENTITIES.items()}
    icons = json.loads((folder / "icons.json").read_text("utf-8"))["entity"]
    assert {(domain, key) for domain in icons for key in icons[domain]} == keys
    for language in ("en", "de", "pl"):
        file = folder / f"translations/{language}.json"
        names = json.loads(file.read_text("utf-8"))["entity"]
        assert {(domain, key) for domain in names for key in names[domain]} == keys
        assert all(names[domain][key]["name"] for domain, key in keys)
