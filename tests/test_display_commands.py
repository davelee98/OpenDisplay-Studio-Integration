"""The panel can read and change what each display shows by itself."""

from __future__ import annotations

from copy import deepcopy
from datetime import timedelta
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.storage import Store

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.display_settings import SETTINGS_KEY
from custom_components.opendisplay_studio.schedule_store import (
    SCHEDULES_KEY,
    ScheduleStore,
)
from custom_components.opendisplay_studio.stored_file import SaveUnconfirmedError
from custom_components.opendisplay_studio.validation import DashboardValidationError

from . import test_paced_sends as paced
from .test_paced_sends import at
from .test_send_dashboard import SMALL, Uploads, add_display, break_dashboard

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    from .test_paced_sends import Call, Home

home = paced.home
call = paced.call

SET = "set_display_schedule"
CHOSEN = {
    "automatic": True,
    "minimumMinutes": None,
    "longestMinutes": None,
    "quietHours": None,
}


class Panel:
    """A panel that listens to the displays."""

    def __init__(self, client: Any) -> None:
        self.client = client

    async def subscribe(self) -> list[dict[str, Any]]:
        command = {"type": "opendisplay_studio/subscribe_displays"}
        await self.client.send_json_auto_id(command)
        assert (await self.client.receive_json())["success"]
        return await self.next()

    async def next(self) -> list[dict[str, Any]]:
        event = (await self.client.receive_json())["event"]
        assert event.keys() == {"displays"}
        displays: list[dict[str, Any]] = event["displays"]
        return displays

    async def newest(self) -> list[dict[str, Any]]:
        """Return the last of the messages that came since."""
        await self.client.send_json_auto_id({"type": "ping"})
        newest: list[dict[str, Any]] = []
        while (message := await self.client.receive_json())["type"] == "event":
            newest = message["event"]["displays"]
        return newest


@pytest.fixture
async def panel(
    home: Home, hass_ws_client: Callable[..., Coroutine[Any, Any, Any]]
) -> Panel:
    assert home.hall
    return Panel(await hass_ws_client())


async def test_every_display_and_each_change(
    hass: HomeAssistant, home: Home, panel: Panel, call: Call
) -> None:
    add_display(hass, "Attic", SMALL, loaded=False)
    home.studio.auto_refresh.start()
    Uploads(hass)
    attic, hall = await panel.subscribe()
    assert (attic["name"], attic["isLoaded"]) == ("Attic", False)
    assert (attic["width"], attic["height"]) == (None, None)
    assert hall == {
        "deviceId": home.hall,
        "name": "Hall",
        "isLoaded": True,
        "width": 800,
        "height": 480,
        "power": "unknown",
        "battery": None,
        "schedule": None,
        "dashboard": None,
        "defaults": {"minimumMinutes": 15, "longestMinutes": 60},
        "limits": {
            "minimumMinutes": [1, 1440],
            "longestMinutes": [5, 10080],
            "batteryMinutes": 15,
            "hiddenShare": 0.5,
        },
        "pending": None,
        "running": None,
        "pause": None,
        "rules": [],
        "margins": {"top": 0, "right": 0, "bottom": 0, "left": 0},
    }

    x = await home.save("X")
    answer = await call(SET, device_id=home.hall, dashboardId=x["id"])
    assert answer["result"] == {"schedule": {**CHOSEN, "dashboardId": x["id"]}}
    _, hall = await panel.next()
    assert hall["schedule"] == answer["result"]["schedule"]
    assert "lastDeliveredAt" not in hall
    assert "lastDashboardId" not in hall

    home.clock.move_to(at(0.2))
    home.studio.auto_refresh._look_at_all()
    await home.settle()
    _, hall = await panel.newest()
    assert hall["lastDeliveredAt"] == at(0.2).isoformat()
    assert hall["lastDashboardId"] == x["id"]
    home.studio.auto_refresh.stop()


async def test_the_usual_dashboard_is_told_with_each_change_of_it(
    hass: HomeAssistant,
    home: Home,
    panel: Panel,
    call: Call,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def usual() -> Any:
        [hall] = await panel.next()
        return hall["dashboard"]

    dashboards = home.studio.dashboards
    x = await home.save("X")
    x_id = x["id"]
    await panel.subscribe()
    await call(SET, device_id=home.hall, dashboardId=x_id)
    assert await usual() == {"id": x_id, "name": "X", "state": "ready"}

    x = (await dashboards.async_update(x_id, {**x, "name": "Y"})).dashboard
    assert await usual() == {"id": x_id, "name": "Y", "state": "ready"}
    small = {**x["display"], "width": 296, "height": 128, "deviceId": None}
    x = (await dashboards.async_update(x_id, {**x, "display": small})).dashboard
    assert await usual() == {"id": x_id, "name": "Y", "state": "other_size"}
    x = (await dashboards.async_update(x_id, {**x, "status": "draft"})).dashboard
    assert await usual() == {"id": x_id, "name": "Y", "state": "draft"}
    with monkeypatch.context() as patch:
        break_dashboard(home.studio, patch)
        assert await usual() == {"id": x_id, "name": "Y", "state": "broken"}
    await dashboards.async_delete(x_id)
    [hall] = await panel.newest()
    assert hall["dashboard"] == {"id": x_id, "name": None, "state": "deleted"}


async def test_the_usual_dashboard_of_a_display_out_of_reach_is_not_called_unfit(
    hass: HomeAssistant, home: Home, panel: Panel
) -> None:
    attic = add_display(hass, "Attic", loaded=False)
    x = await home.save("X")
    changes = {"dashboardId": x["id"]}
    await home.studio.schedules.async_change(attic, "Attic", changes)

    told, _ = await panel.subscribe()

    assert told["dashboard"] == {"id": x["id"], "name": "X", "state": "ready"}


async def test_a_file_that_cannot_be_read_is_told_apart_from_no_schedule(
    home: Home, panel: Panel, hass_storage: dict[str, Any]
) -> None:
    hass_storage[SCHEDULES_KEY] = {"version": 1, "data": {"displays": 1}}
    await home.studio.schedules.async_load()
    client = panel.client

    await client.send_json_auto_id({"type": "opendisplay_studio/subscribe_displays"})
    assert (await client.receive_json())["success"]
    event = (await client.receive_json())["event"]

    assert event["error"] == "schedules_unreadable"
    assert [display["schedule"] for display in event["displays"]] == [None]


async def test_nothing_is_told_after_the_panel_was_closed(
    hass: HomeAssistant, home: Home, panel: Panel, call: Call
) -> None:
    event = dr.EVENT_DEVICE_REGISTRY_UPDATED
    listeners = hass.bus.async_listeners()[event]
    await panel.subscribe()
    assert hass.bus.async_listeners()[event] == listeners + 1
    await panel.client.send_json_auto_id(
        {"type": "unsubscribe_events", "subscription": 1}
    )
    assert (await panel.client.receive_json())["success"]

    assert (await call(SET, device_id=home.hall, minimumMinutes=5))["success"]

    assert await panel.newest() == []
    assert hass.bus.async_listeners()[event] == listeners


async def test_why_a_picture_waits(
    hass: HomeAssistant,
    home: Home,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
) -> None:
    Uploads(hass)
    x, y = await home.save("X"), await home.save("Y")
    await home.ask(x)
    await home.ask(y)

    async def pending() -> Any:
        [hall] = await Panel(await hass_ws_client()).subscribe()
        return hall["pending"]

    from_automation = {
        "reason": "minimum_interval",
        "dashboardId": y["id"],
        "sendAt": at(15).isoformat(),
    }
    assert await pending() == from_automation

    # The dashboard of the display is a draft, and nobody knows until when.
    studio = home.studio
    await studio.schedules.async_change(home.hall, "Hall", {"dashboardId": x["id"]})
    await studio.dashboards.async_update(x["id"], {**x, "status": "draft"})
    studio.auto_refresh.start()
    assert await pending() == from_automation
    studio.pending_sends.close()
    assert await pending() == {"reason": "dashboard_draft", "dashboardId": x["id"]}
    studio.auto_refresh.stop()


class TestAChange:
    async def test_what_is_left_out_stays(self, home: Home, call: Call) -> None:
        x = await home.save("X")
        hours = {"from": "22:00", "to": "06:00"}
        answer = await call(
            SET, device_id=home.hall, longestMinutes=120, quietHours=hours
        )
        intervals = {
            "dashboardId": None,
            "automatic": False,
            "minimumMinutes": None,
            "longestMinutes": 120,
            "quietHours": hours,
        }
        assert answer["result"]["schedule"] == intervals
        await call(SET, device_id=home.hall, dashboardId=x["id"])
        await call(SET, device_id=home.hall, automatic=False)
        answer = await call(SET, device_id=home.hall, quietHours=None)

        assert answer["result"]["schedule"] == {
            **intervals,
            "dashboardId": x["id"],
            "quietHours": None,
        }

    async def test_the_shortest_interval_counts_for_what_waits(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        uploads = Uploads(hass)
        await home.ask(await home.save("X"))
        await home.ask(await home.save("Y"))

        await call(SET, device_id=home.hall, minimumMinutes=5)
        await home.until(5)

        assert len(uploads.displays) == 2

    async def test_its_own_display_that_is_not_loaded(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        attic = add_display(hass, "Attic", loaded=False)
        x = await home.save("X", deviceId=attic)

        assert (await call(SET, device_id=attic, dashboardId=x["id"]))["success"]

    @pytest.mark.parametrize(
        ("case", "code"),
        [
            ("display", "display_unknown"),
            ("away", "display_unavailable"),
            ("size", "display_size"),
            ("missing", "dashboard_unknown"),
            ("draft", "dashboard_draft"),
            ("broken", "dashboard_broken"),
            ("value", "invalid_schedule"),
            ("nothing", "invalid_schedule"),
        ],
    )
    async def test_one_that_is_refused(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        case: str,
        code: str,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        x = await home.save("X")
        message: dict[str, Any] = {"device_id": home.hall, "dashboardId": x["id"]}
        if case == "display":
            message["device_id"] = "nowhere"
        elif case == "away":
            message["device_id"] = add_display(hass, "Attic", loaded=False)
        elif case == "size":
            message["device_id"] = add_display(hass, "Small", SMALL)
        elif case == "missing":
            message["dashboardId"] = "nothing"
        elif case == "draft":
            await home.studio.dashboards.async_update(x["id"], {**x, "status": "draft"})
        elif case == "broken":
            break_dashboard(home.studio, monkeypatch)
        elif case == "value":
            message["longestMinutes"] = 14
        else:
            message = {"device_id": home.hall, "automatic": True}

        answer = await call(SET, **message)

        assert answer["error"]["code"] == code
        assert answer["error"]["message"]
        assert home.studio.schedules.get(message["device_id"]) is None

    async def test_a_file_that_cannot_be_written(
        self, home: Home, call: Call, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        x = await home.save("X")

        save = Store.async_save

        async def fail(store: Store[Any], data: Any) -> None:
            if store.key == SCHEDULES_KEY:
                raise OSError("the disk is full")
            await save(store, data)

        monkeypatch.setattr(Store, "async_save", fail)

        answer = await call(SET, device_id=home.hall, dashboardId=x["id"])

        assert answer["error"]["code"] == "save_unconfirmed"
        assert home.studio.schedules.get(home.hall) is None


@pytest.mark.parametrize("command", ["subscribe_displays", SET])
async def test_only_for_administrators(
    studio: OpenDisplayStudioData,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    hass_read_only_access_token: str,
    command: str,
) -> None:
    assert studio
    client = await hass_ws_client(access_token=hass_read_only_access_token)
    fields = {"device_id": "hall"} if command == SET else {}

    await client.send_json_auto_id({"type": f"{DOMAIN}/{command}", **fields})

    assert (await client.receive_json())["error"]["code"] == "unauthorized"


class TestTheFile:
    GOOD: dict[str, Any] = {**CHOSEN, "dashboardId": "6f1c"}  # noqa: RUF012

    async def load(self, hass: HomeAssistant) -> ScheduleStore:
        store = ScheduleStore(hass)
        await store.async_load()
        return store

    async def test_a_damaged_entry_is_kept_and_does_nothing(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        damaged = {**self.GOOD, "longestMinutes": "often"}
        displays = {"hall": damaged, "kitchen": self.GOOD, "den": 3}
        hass_storage[SCHEDULES_KEY] = {"version": 1, "data": {"displays": displays}}

        store = await self.load(hass)

        assert list(store.automatic()) == ["kitchen"]
        assert "longestMinutes" in (store.error("hall") or "")
        assert caplog.text.count("is kept unchanged") == 2
        await store.async_change("kitchen", "Kitchen", {"automatic": False})
        stored = hass_storage[SCHEDULES_KEY]["data"]["displays"]
        assert (stored["hall"], stored["den"]) == (damaged, 3)

    @pytest.mark.parametrize(
        "damage",
        [
            {"longestMinutes": 2},
            {"quietHours": {"from": "late"}},
            {"quietHours": {"from": "0\u0669:00", "to": "22:00"}},
            {"automatic": "yes"},
            {"dashboardId": 3},
        ],
    )
    async def test_a_change_of_a_damaged_entry_starts_from_the_defaults(
        self, hass: HomeAssistant, hass_storage: dict[str, Any], damage: dict[str, Any]
    ) -> None:
        displays = {"hall": {**self.GOOD, "minimumMinutes": 5, **damage}}
        hass_storage[SCHEDULES_KEY] = {"version": 1, "data": {"displays": displays}}
        store = await self.load(hass)

        with pytest.raises(DashboardValidationError, match="automatic"):
            await store.async_change("hall", "Hall", {"automatic": True})
        assert store.error("hall")
        await store.async_change("hall", "Hall", {"dashboardId": "new"})

        assert store.error("hall") is None
        new = {**self.GOOD, "dashboardId": "new"}
        assert hass_storage[SCHEDULES_KEY]["data"]["displays"] == {"hall": new}
        # The next change is one like any other.
        await store.async_change("hall", "Hall", {"minimumMinutes": 30})
        schedule = store.get("hall")
        assert schedule is not None
        assert schedule.as_dict() == {**new, "minimumMinutes": 30}

    @pytest.mark.parametrize(
        "stored",
        [
            {"version": 9, "data": {"displays": {}}},
            {"version": 1, "data": []},
            {"version": 1, "data": {"displays": 1}},
        ],
    )
    async def test_one_that_cannot_be_read_is_never_written_over(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        stored: dict[str, Any],
    ) -> None:
        hass_storage[SCHEDULES_KEY] = deepcopy(stored)

        store = await self.load(hass)

        assert "No display is kept up to date" in caplog.text
        assert store.automatic() == {}
        with pytest.raises(SaveUnconfirmedError):
            await store.async_change("hall", "Hall", self.GOOD)
        assert hass_storage[SCHEDULES_KEY] == stored

    async def test_the_shortest_interval_is_never_longer_than_the_longest(
        self, hass: HomeAssistant, hass_storage: dict[str, Any]
    ) -> None:
        """The cable was unplugged, and the default is a quarter of an hour now."""
        displays = {"hall": {**self.GOOD, "longestMinutes": 5}}
        hass_storage[SCHEDULES_KEY] = {"version": 1, "data": {"displays": displays}}

        store = await self.load(hass)

        quarter = timedelta(minutes=15)
        assert store.minimum_interval("hall") == quarter
        assert store.longest_interval("hall") == quarter
        # So the user can still change something else, but not choose this one again.
        await store.async_change("hall", "Hall", {"automatic": False})
        await store.async_change("hall", "Hall", {"dashboardId": "another"})
        schedule = store.get("hall")
        assert schedule is not None
        assert (schedule.dashboard_id, schedule.is_automatic) == ("another", False)
        for changes in ({"longestMinutes": 5}, {"minimumMinutes": None}):
            with pytest.raises(DashboardValidationError, match=r"\(15\)"):
                await store.async_change("hall", "Hall", changes)


async def test_what_the_frame_hides_is_told_as_the_picture_is_sent(
    home: Home, panel: Panel, call: Call
) -> None:
    margins = {"top": 7, "right": 13, "bottom": 21, "left": 2}
    await panel.subscribe()

    answer = await call("set_display_margins", device_id=home.hall, margins=margins)

    assert answer["result"] == {"margins": margins}
    [hall] = await panel.next()
    assert hall["margins"] == margins
    [device] = (await call("list_devices"))["result"]["devices"]
    assert device["margins"] == margins


async def test_damaged_margins_are_told_beside_a_schedule_that_is_fine(
    hass_storage: dict[str, Any], home: Home, panel: Panel
) -> None:
    hass_storage[SETTINGS_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": SETTINGS_KEY,
        "data": {"displays": {home.hall: {"margins": {"top": -1}}}},
    }
    await home.studio.display_settings.async_load()

    [hall] = await panel.subscribe()

    assert "margins.top" in hall["marginsError"]
    assert "error" not in hall
