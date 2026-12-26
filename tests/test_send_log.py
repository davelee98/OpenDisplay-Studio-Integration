"""Studio remembers the last sends to each display: why, and what became of them."""

from __future__ import annotations

import asyncio
import json
import re
from contextlib import suppress
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.const import (
    EVENT_HOMEASSISTANT_FINAL_WRITE,
    EVENT_HOMEASSISTANT_STOP,
)
from homeassistant.core import CoreState
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util
from homeassistant.util.file import WriteError
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.opendisplay_studio import send_log, sending
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery_news import async_watch_deliveries
from custom_components.opendisplay_studio.delivery_times import (
    DELIVERIES_KEY,
    DeliveryTimes,
)
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.send_history import (
    CAUSES,
    PICTURES,
    REASONS,
    RESULTS,
)
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)
from custom_components.opendisplay_studio.sent_pictures import async_watch_other_senders

from . import test_auto_refresh as refreshing
from . import test_paced_sends as paced
from .test_auto_refresh import Kept
from .test_delivery_status import SleepingDisplays
from .test_orientation_card import SEND_CARD
from .test_paced_sends import at, by_hand
from .test_send_dashboard import (
    DOWNLOAD,
    SMALL,
    HacsUploadError,
    LatestWins,
    Uploads,
    add_display,
    design,
    download_error,
    entry_of,
    upload_error,
)
from .test_unchanged_pictures import HacsLatestWins, media, outside
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from .test_paced_sends import Call, Home

    type Sends = list[dict[str, Any]]

TYPES = Path(__file__).parents[1] / "frontend-src" / "src" / "types.ts"
home = paced.home
call = paced.call
kept = refreshing.kept

A_DAY = 24 * 60
SAID = "Failed to upload to the display: "


class Log:
    """What the panel shows of the last sends."""

    def __init__(self, home: Home) -> None:
        self.home = home

    async def sends(self, device_id: str = "") -> Sends:
        """
        Return what a page hears that is opened now, the newest first.

        It calls the command without a connection, because Home Assistant ends one when
        the time jumps.
        """
        messages: list[dict[str, Any]] = []
        connection: Any = SimpleNamespace(
            user=SimpleNamespace(is_admin=True),
            subscriptions={},
            send_result=lambda _number: None,
            send_message=messages.append,
        )
        command = "opendisplay_studio/subscribe_sends"
        handler, _schema = self.home.hass.data["websocket_api"][command]
        message = {"id": 1, "device_id": device_id or self.home.hall}
        handler(self.home.hass, connection, message)
        connection.subscriptions[1]()
        [told] = messages
        assert told["event"].keys() == {"sends"}
        sends: Sends = json.loads(json.dumps(told["event"]["sends"]))
        return sends

    async def results(self, device_id: str = "") -> list[tuple[str, str | None]]:
        return [(s["result"], s["reason"]) for s in await self.sends(device_id)]

    async def causes(self) -> list[tuple[str, str | None]]:
        return [(s["cause"], s["detail"]) for s in await self.sends()]


@pytest.fixture
def log(home: Home) -> Log:
    return Log(home)


@pytest.fixture
def sleeping(hass: HomeAssistant, home: Home) -> SleepingDisplays:
    """OpenDisplay from HACS, with the hall display asleep."""
    stand_in = SleepingDisplays(hass, home.clock)
    stand_in.add_entities(home.hall)
    stand_in.asleep.add(home.hall)
    async_watch_other_senders(hass)
    async_watch_deliveries(hass)
    return stand_in


async def test_all_that_is_known_of_a_send(
    hass: HomeAssistant, home: Home, log: Log
) -> None:
    Uploads(hass, "delivered")
    x = await home.save("X")
    assert await log.sends() == []

    await home.ask(x)

    [send] = await log.sends()
    assert send.pop("id")
    assert send == {
        "at": at(0).isoformat(),
        "dashboardId": x["id"],
        "dashboardName": "X",
        "cause": "automation",
        "detail": None,
        "result": "delivered",
        "reason": None,
        "words": None,
        "endedAt": at(0).isoformat(),
        "count": 1,
        "picture": "kept",
    }


class TestTheCause:
    async def test_a_person_and_an_automation(
        self, hass: HomeAssistant, home: Home, log: Log, call: Call
    ) -> None:
        Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await by_hand(call, y)
        assert (await call(SEND_CARD, device_id=home.hall))["success"]
        await home.ask(x)
        await home.until(15)

        assert await log.causes() == [
            ("automation", None),
            ("orientation_card", None),
            ("person", None),
            ("automation", None),
        ]
        names = [send["dashboardName"] for send in await log.sends()]
        assert names == ["X", "", "Y", "X"]

    async def test_a_dashboard_that_was_chosen_and_an_entity(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        Uploads(hass)
        await kept.show(await kept.save(), minimumMinutes=None)
        kept.measure(21)
        await kept.until(5)
        # The first one made it due, and the next ones only wait with it.
        kept.measure("7", "sensor.another")
        await kept.change(kept.studio.dashboards.list()[0], name="New")
        await kept.until(15.2)

        assert await log.causes() == [
            ("entity", refreshing.TEMPERATURE),
            ("chosen", None),
        ]
        kept.measure(22)
        await kept.until(30.4)
        assert (await log.causes())[0] == ("entity", refreshing.TEMPERATURE)

    async def test_an_entity_that_is_gone_for_some_minutes(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        Uploads(hass)
        await kept.show(await kept.save())
        kept.measure("unavailable")
        await kept.until(6)
        await kept.settle()

        assert (await log.causes())[0] == ("entity", refreshing.TEMPERATURE)

    async def test_an_entity_that_changed_while_it_was_drawn(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        Uploads(hass)
        dashboard = await kept.save()
        kept.home.held["X"] = asyncio.Event()
        chosen = {"dashboardId": dashboard["id"], "minimumMinutes": 1}
        await kept.studio.schedules.async_change(kept.home.hall, "Hall", chosen)
        kept.home.clock.move_to(at(0.2))
        async_fire_time_changed(hass, at(0.2))
        await kept.home.begun.get()
        kept.measure(21)
        kept.home.held["X"].set()
        await kept.until(1)
        await kept.until(3)

        assert await log.causes() == [
            ("entity", refreshing.TEMPERATURE),
            ("chosen", None),
        ]

    async def test_the_content_that_goes_out_of_date(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        Uploads(hass)
        value = design("Days", deviceId=kept.home.hall)
        value["items"] = [widget_item("countdown", options={"date": "2026-12-30"})]
        dashboard = await kept.studio.dashboards.async_create(value)
        zone = hass.config.time_zone
        await hass.config.async_set_time_zone("UTC")
        await kept.show(dashboard, longestMinutes=7 * A_DAY)
        while kept.minute < 14 * 60:
            await kept.until(kept.minute + 10)
        await kept.settle()
        await hass.config.async_set_time_zone(zone)

        assert (await log.causes())[0] == ("content_time", None)

    async def test_the_longest_interval_a_save_and_a_reload(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        Uploads(hass)
        dashboard = await kept.save()
        await kept.show(dashboard)
        while kept.minute < 61:
            await kept.until(kept.minute + 10)
        assert await log.causes() == [("longest_interval", None), ("chosen", None)]
        await kept.change(dashboard, name="New")
        await kept.until(75)
        assert (await log.causes())[0] == ("saved", None)
        kept.studio.widgets = type(kept.studio.widgets)()
        kept.studio.auto_refresh._note_dashboards()
        await kept.until(80)

        # The picture was the same each time. The last cause is told.
        assert await log.causes() == [("reloaded", None), ("chosen", None)]
        assert (await log.sends())[0]["count"] == 3

    async def test_the_start_of_home_assistant(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        kept = Kept(home)
        await kept.show(await kept.save())
        home.studio.auto_refresh.start()
        await kept.until(1)

        assert await log.causes() == [("start", None)]
        home.studio.auto_refresh.stop()

    async def test_the_usual_dashboard_that_returns(
        self, hass: HomeAssistant, kept: Kept, log: Log, call: Call
    ) -> None:
        Uploads(hass)
        await kept.show(await kept.save())
        y = await kept.save("Y", "")
        await by_hand(call, y)
        kept.measure(21)
        await kept.until(5)

        assert [cause for cause, _ in await log.causes()] == [
            "returned",
            "person",
            "chosen",
        ]
        # A new choice is a choice, whatever was there before.
        await kept.show(y)
        await kept.until(10)
        assert (await log.causes())[0] == ("chosen", None)

    async def test_another_dashboard_that_never_got_there(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        uploads = Uploads(hass)
        await kept.show(await kept.save())
        await kept.until(5)
        uploads.errors[kept.home.hall] = upload_error()
        with pytest.raises(HomeAssistantError):
            await kept.home.ask(await kept.save("Y", ""))
        uploads.errors.clear()
        kept.measure(21)
        await kept.until(10)

        assert (await log.causes())[0] == ("entity", refreshing.TEMPERATURE)

    async def test_another_attempt_after_a_failure(
        self, hass: HomeAssistant, kept: Kept, log: Log
    ) -> None:
        uploads = Uploads(hass)
        uploads.errors[kept.home.hall] = upload_error()
        await kept.show(await kept.save())
        uploads.errors.clear()
        kept.measure(21)
        await kept.until(2)

        assert await log.causes() == [("retry", None), ("chosen", None)]
        assert await log.results() == [
            ("unconfirmed", None),
            ("failed", "display_failed"),
        ]


class TestTheResult:
    async def test_the_same_picture(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.until(20)
        await home.ask(x)

        assert await log.results() == [("unchanged", None), ("unconfirmed", None)]

    @pytest.mark.parametrize(
        ("error", "reason", "words"),
        [
            (HacsUploadError("BLE timeout"), "display_failed", f"{SAID}BLE timeout"),
            (
                HacsUploadError("no " * 200),
                "display_failed",
                f"{SAID}{'no ' * 200}"[:200],
            ),
            (
                HacsUploadError("AA:BB:CC:DD:EE:FF is away"),
                "display_failed",
                f"{SAID}<address> is away",
            ),
            (HacsUploadError(DOWNLOAD), "upload_failed", None),
            (download_error(), "picture_not_read", None),
            (ValueError("odd reason"), "upload_failed", None),
        ],
    )
    async def test_an_upload_that_fails(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        error: Exception,
        reason: str,
        words: str | None,
    ) -> None:
        uploads = Uploads(hass)
        uploads.errors[home.hall] = error
        with pytest.raises(HomeAssistantError):
            await home.ask(await home.save("X"))

        [send] = await log.sends()
        assert (send["result"], send["reason"]) == ("failed", reason)
        assert send["words"] == words
        assert send["endedAt"]

    async def test_a_drawing_that_fails_on_each_display_of_a_call(
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        Uploads(hass)
        kitchen = add_display(hass, "Kitchen")
        x = await home.save("X")

        async def fail(*_arguments: Any, **_options: Any) -> Any:
            raise OdlRenderError("no picture of the private garden")

        monkeypatch.setattr(sending, "async_render_for_displays", fail)
        with pytest.raises(HomeAssistantError):
            await home.ask(x, home.hall, kitchen)

        for device_id in (home.hall, kitchen):
            [send] = await log.sends(device_id)
            assert (send["result"], send["reason"]) == ("failed", "render_failed")
            assert "garden" not in json.dumps(send)

    async def test_a_display_that_cannot_get_it(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        small = add_display(hass, "Small", SMALL)
        away = add_display(hass, "Away", loaded=False)
        with pytest.raises(HomeAssistantError):
            await home.ask(await home.save("X"), home.hall, small, away, "nobody")

        assert await log.results() == [("unconfirmed", None)]
        assert await log.results(small) == [("failed", "display_size")]
        assert await log.results(away) == [("failed", "display_unavailable")]
        assert await log.results("nobody") == []

    @pytest.mark.parametrize("change", ["draft", "deleted", "unloaded"])
    async def test_one_that_waited_and_cannot_be_sent_any_more(
        self, hass: HomeAssistant, home: Home, log: Log, change: str
    ) -> None:
        Uploads(hass)
        x = await home.save("X", deviceId=None)
        await home.ask(x, home.hall)
        await home.ask(x, home.hall)
        if change == "draft":
            await home.studio.dashboards.async_update(x["id"], {**x, "status": "draft"})
        elif change == "deleted":
            await home.studio.dashboards.async_delete(x["id"])
        else:
            entry = entry_of(hass, home.hall)
            await hass.config_entries.async_unload(entry.entry_id)
        await home.until(15)

        reason = {
            "draft": "dashboard_draft",
            "deleted": "dashboard_unknown",
            "unloaded": "display_unavailable",
        }[change]
        last = (await log.sends())[0]
        assert (last["result"], last["reason"]) == ("failed", reason)
        assert last["dashboardId"] == x["id"]
        assert last["dashboardName"] == ("" if change == "deleted" else "X")

    async def test_a_send_that_waits_is_one_entry_once_it_goes(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        for minute in range(1, 10):
            await home.until(minute)
            await home.ask(y)
        assert len(await log.sends()) == 1

        await home.until(15)

        first, _ = await log.sends()
        assert (first["dashboardName"], first["at"]) == ("Y", at(15).isoformat())
        assert first["count"] == 1

    async def test_one_that_has_to_wait_after_the_drawing(
        self, hass: HomeAssistant, home: Home, log: Log, call: Call
    ) -> None:
        """A person was faster, so it begins again after the interval."""
        Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        home.held["X"] = asyncio.Event()
        automation = hass.async_create_task(home.ask(x))
        assert await home.begun.get() == "X"
        await by_hand(call, y)
        home.held["X"].set()
        assert paced.is_waiting(await automation, home.hall)
        assert [s["dashboardName"] for s in await log.sends()] == ["Y"]

        await home.until(15)

        names = [s["dashboardName"] for s in await log.sends()]
        assert names == ["X", "Y"]

    @pytest.mark.parametrize("stand_in", [LatestWins, HacsLatestWins])
    async def test_two_at_once_to_one_display(
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        call: Call,
        stand_in: type[LatestWins],
    ) -> None:
        """The older one ends last, and does not touch the result of the newer one."""
        displays = stand_in(hass)
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.ask(x))
        await displays.next_start()
        assert await log.results() == [("sending", None)]
        second = hass.async_create_task(by_hand(call, y))
        await displays.next_start()
        await first
        assert await log.results() == [("sending", None), ("unconfirmed", None)]
        displays.finish(home.hall)
        await second

        told = "unconfirmed" if stand_in is LatestWins else "delivered"
        assert await log.results() == [(told, None), ("unconfirmed", None)]

    async def test_an_older_drawing_that_comes_too_late(
        self, hass: HomeAssistant, home: Home, log: Log, call: Call
    ) -> None:
        Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        home.held["X"] = asyncio.Event()
        slow = hass.async_create_task(by_hand(call, x))
        assert await home.begun.get() == "X"
        await by_hand(call, y)
        home.held["X"].set()
        await slow

        assert await log.results() == [("unconfirmed", None), ("replaced", None)]

    async def test_an_automation_that_is_stopped_while_it_draws(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        home.held["X"] = asyncio.Event()
        automation = hass.async_create_task(home.ask(await home.save("X")))
        await home.begun.get()
        automation.cancel()
        with suppress(asyncio.CancelledError):
            await automation

        assert await log.results() == [("cancelled", None)]

    async def test_an_automation_that_is_stopped_during_the_upload(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        """That upload goes on, and the display after it gets nothing."""
        displays = LatestWins(hass)
        kitchen = add_display(hass, "Kitchen")
        x = await home.save("X")
        automation = hass.async_create_task(home.ask(x, home.hall, kitchen))
        await displays.next_start()
        automation.cancel()
        with suppress(asyncio.CancelledError):
            await automation
        assert await log.results() == [("sending", None)]
        assert await log.results(kitchen) == [("cancelled", None)]

        displays.finish(home.hall)
        await home.settle()

        assert await log.results() == [("unconfirmed", None)]
        assert displays.started == [home.hall]

    async def test_an_upload_that_hangs_and_ends_much_later(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        displays = LatestWins(hass)
        x = await home.save("X")
        hangs = hass.async_create_task(home.ask(x))
        await displays.next_start()
        home.clock.move_to(at(50))
        async_fire_time_changed(hass, at(50))
        assert await log.results() == [("sending", None)]

        displays.finish(home.hall)
        await hangs

        [send] = await log.sends()
        assert (send["result"], send["endedAt"]) == ("unconfirmed", at(50).isoformat())
        assert send["at"] == at(0).isoformat()

    async def test_studio_is_not_loaded(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        home.studio.pending_sends.close()
        with pytest.raises(HomeAssistantError):
            await home.ask(x)

        assert (await log.results())[0] == ("failed", "not_loaded")

    async def test_an_outside_sender_is_no_entry(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        async_watch_other_senders(hass)
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=home.hall, image=cat)

        assert await log.sends() == []


class TestASleepingDisplay:
    async def test_the_picture_that_arrives_later(
        self, home: Home, log: Log, sleeping: SleepingDisplays
    ) -> None:
        await home.ask(await home.save("X"))
        [waits] = await log.sends()
        assert (waits["result"], waits["endedAt"]) == ("queued", None)
        await home.until(30)
        sleeping.wake(home.hall)

        [arrived] = await log.sends()
        assert arrived["id"] == waits["id"]
        assert arrived["result"] == "delivered"
        assert arrived["endedAt"] == at(30).isoformat()

    async def test_one_that_never_arrives(
        self, home: Home, log: Log, sleeping: SleepingDisplays
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        sleeping.drop(home.hall)
        assert await log.results() == [("dropped", "not_delivered")]
        await home.ask(x)
        await home.ask(y)
        assert await log.results() == [
            ("queued", None),
            ("dropped", "replaced"),
            ("dropped", "not_delivered"),
        ]
        home.clock.move_to(at(A_DAY))
        sleeping.drop(home.hall)
        assert (await log.results())[0] == ("dropped", "expired")

    async def test_nobody_tells_what_became_of_it(
        self, home: Home, log: Log, sleeping: SleepingDisplays
    ) -> None:
        await home.ask(await home.save("X"))
        assert sleeping.waiting
        await home.until(A_DAY + 1.1)

        assert await log.results() == [("unconfirmed", None)]

    async def test_the_same_picture_while_it_waits(
        self, home: Home, log: Log, sleeping: SleepingDisplays
    ) -> None:
        x = await home.save("X")
        for _ in range(30):
            await home.ask(x)
        again, first = await log.sends()
        assert (again["result"], again["reason"]) == ("unchanged", "already_waiting")
        assert again["count"] == 29
        assert first["result"] == "queued"

        sleeping.wake(home.hall)

        assert (await log.results())[1] == ("delivered", None)

    async def test_a_reload_of_open_display(
        self, hass: HomeAssistant, home: Home, log: Log, sleeping: SleepingDisplays
    ) -> None:
        hass.config.components.remove("opendisplay")
        with paced.mock_config_flow("opendisplay", paced.NoFlow):
            await sleeping.load(home.hall)
            await home.ask(await home.save("X"))
            entry_id = entry_of(hass, home.hall).entry_id
            assert await hass.config_entries.async_reload(entry_id)

            assert await log.results() == [("dropped", "lost")]


class TestTheList:
    async def test_a_sensor_that_changes_nothing_one_can_see(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.until(20)
        await home.ask(x)
        began = (await log.sends())[0]["id"]
        for minute in range(21, 120):
            await home.until(minute)
            await home.ask(x)

        same, first = await log.sends()
        assert same["id"] == began
        assert (same["result"], same["count"]) == ("unchanged", 100)
        assert same["at"] == at(20).isoformat()
        assert same["endedAt"] == at(119).isoformat()
        assert first["count"] == 1

    async def test_what_went_out_is_never_put_together(
        self, hass: HomeAssistant, home: Home, log: Log, call: Call
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        for minute in range(25):
            await home.until(minute)
            await by_hand(call, x)

        sends = await log.sends()
        assert len(sends) == 20
        assert [send["at"] for send in sends] == [
            at(minute).isoformat() for minute in range(24, 4, -1)
        ]
        assert len({send["id"] for send in sends}) == 20

    async def test_other_words_are_another_failure(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        for words in ("too far", "too far", "battery empty"):
            uploads.errors[home.hall] = HacsUploadError(words)
            with pytest.raises(HomeAssistantError):
                await home.ask(x)

        assert [send["count"] for send in await log.sends()] == [1, 2]

    async def test_what_has_no_id_is_told_apart(
        self, hass: HomeAssistant, home: Home, log: Log, call: Call
    ) -> None:
        """The card with the four numbers and unsaved dashboards all have none."""
        Uploads(hass).errors[home.hall] = upload_error()

        await call(SEND_CARD, device_id=home.hall)
        for name in ("One", "One", "Two"):
            unsaved = design(name, deviceId=home.hall)
            await call("send_to_device", dashboard=unsaved)

        sends = await log.sends()
        assert {send["dashboardId"] for send in sends} == {""}
        assert [
            (send["cause"], send["dashboardName"], send["count"]) for send in sends
        ] == [
            ("person", "Two", 1),
            ("person", "One", 2),
            ("orientation_card", "", 1),
        ]

    async def test_a_display_that_was_removed(
        self, hass: HomeAssistant, home: Home, log: Log
    ) -> None:
        displays = LatestWins(hass)
        sent = hass.async_create_task(home.ask(await home.save("X")))
        await displays.next_start()
        dr.async_get(hass).async_remove_device(home.hall)
        displays.finish(home.hall)
        with suppress(HomeAssistantError):
            await sent
        await home.settle()

        assert await log.sends() == []

    async def test_an_error_of_the_log_changes_no_send(
        self,
        hass: HomeAssistant,
        home: Home,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        uploads = Uploads(hass)

        def fail(*_arguments: Any) -> None:
            raise ValueError("broken")

        for name in ("add", "tidy", "remove"):
            monkeypatch.setattr(send_log.SendHistory, name, fail)

        answer = await home.ask(await home.save("X"))

        assert answer["results"][home.hall] == {"status": "unconfirmed"}
        assert uploads.displays == [home.hall]
        assert "Could not note what was sent" in caplog.text


class TestTheCommand:
    async def test_it_tells_each_change_until_the_panel_is_closed(
        self,
        hass: HomeAssistant,
        home: Home,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    ) -> None:
        Uploads(hass)
        kitchen = add_display(hass, "Kitchen")
        x = await home.save("X")
        client = await hass_ws_client()
        command = {"type": "opendisplay_studio/subscribe_sends"}
        await client.send_json_auto_id({**command, "device_id": home.hall})
        assert (await client.receive_json())["success"]
        assert (await client.receive_json())["event"] == {"sends": []}

        await home.ask(x, home.hall, kitchen)

        told = [(await client.receive_json())["event"]["sends"] for _ in range(2)]
        assert [sends[0]["result"] for sends in told] == ["sending", "unconfirmed"]
        assert told[0][0]["id"] == told[1][0]["id"]
        unsubscribe = {"type": "unsubscribe_events", "subscription": 1}
        await client.send_json_auto_id(unsubscribe)
        assert (await client.receive_json())["success"]
        await home.ask(x, force=True)
        await client.send_json_auto_id({"type": "ping"})
        assert (await client.receive_json())["type"] == "pong"

    async def test_only_for_administrators(
        self,
        home: Home,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
    ) -> None:
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        await client.send_json_auto_id(
            {"type": "opendisplay_studio/subscribe_sends", "device_id": home.hall}
        )
        assert (await client.receive_json())["error"]["code"] == "unauthorized"


GOOD: dict[str, Any] = {
    "id": "one",
    "at": at(-10).isoformat(),
    "dashboardId": "x",
    "dashboardName": "X",
    "cause": "entity",
    "detail": "sensor.outside",
    "result": "failed",
    "reason": "display_failed",
    "words": "too far",
    "endedAt": at(-9).isoformat(),
    "count": 3,
}


class TestAfterARestart:
    async def start(self, hass: HomeAssistant) -> DeliveryTimes:
        """Read the file as the next start of Home Assistant does."""
        times = DeliveryTimes(hass)
        await times.async_load()
        return times

    async def test_the_last_sends_are_still_there(
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        hass_storage: dict[str, Any],
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.until(1)
        before = await log.sends()
        assert before[0].pop("picture") == "kept"

        times = await self.start(hass)

        assert [s.as_dict() for s in times.send_log.sends(home.hall)] == before
        assert times.last(home.hall) == at(0)
        stored = json.dumps(hass_storage[DELIVERIES_KEY])
        assert "sent-" not in stored
        assert "media-source" not in stored

    async def test_what_had_not_ended_is_lost(
        self,
        hass: HomeAssistant,
        home: Home,
        sleeping: SleepingDisplays,
        hass_storage: dict[str, Any],
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        sleeping.add_entities(kitchen)
        x = await home.save("X")
        await home.ask(x)
        sleeping.gate = asyncio.Event()
        hangs = hass.async_create_task(home.ask(x, kitchen))
        await home.wait_for(lambda: len(sleeping.uploads) == 2)
        home.clock.move_to(at(20))
        async_fire_time_changed(hass, at(20))
        # A crash now loses both, because nobody can tell then what became of them.
        assert DELIVERIES_KEY not in hass_storage

        for state, event in (
            (CoreState.stopping, EVENT_HOMEASSISTANT_STOP),
            (CoreState.final_write, EVENT_HOMEASSISTANT_FINAL_WRITE),
        ):
            hass.set_state(state)
            hass.bus.async_fire(event)
        await home.wait_for(lambda: "sending" in json.dumps(hass_storage))

        log = (await self.start(hass)).send_log
        [queued], [sending] = log.sends(home.hall), log.sends(kitchen)
        assert (queued.result, queued.reason) == ("dropped", "lost")
        assert queued.ended_at == at(20)
        assert (sending.result, sending.reason) == ("failed", "home_assistant_stopped")
        sleeping.gate.set()
        with suppress(HomeAssistantError):
            await hangs

    async def test_a_crash_after_an_upload_that_took_long(
        self, hass: HomeAssistant, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        displays = LatestWins(hass)
        sent = hass.async_create_task(home.ask(await home.save("X")))
        await displays.next_start()
        home.clock.move_to(at(0.5))
        async_fire_time_changed(hass, at(0.5))
        for _ in range(50):
            await asyncio.sleep(0)
        assert DELIVERIES_KEY not in hass_storage
        displays.finish(home.hall)
        await sent

        await home.until(1)
        times = await self.start(hass)

        [send] = times.send_log.sends(home.hall)
        assert (send.result, send.ended_at) == ("unconfirmed", at(0.5))
        assert times.last(home.hall) is not None

    async def test_a_crash_after_a_picture_that_waited(
        self, hass: HomeAssistant, home: Home, sleeping: SleepingDisplays
    ) -> None:
        await home.ask(await home.save("X"))
        # The file is written for another display.
        await home.ask(await home.save("Y"), add_display(hass, "Kitchen"))
        await home.until(1)
        assert not (await self.start(hass)).send_log.sends(home.hall)

        home.clock.move_to(at(2))
        sleeping.wake(home.hall)
        await home.until(16)

        times = await self.start(hass)
        [send] = times.send_log.sends(home.hall)
        assert (send.result, send.ended_at) == ("delivered", at(2))
        assert times.last(home.hall) == at(2)

    async def test_a_stop_of_home_assistant_ends_a_drawing(
        self, hass: HomeAssistant, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        Uploads(hass)
        kept = Kept(home)
        home.studio.auto_refresh.start()
        home.held["X"] = asyncio.Event()
        chosen = {"dashboardId": (await kept.save())["id"]}
        await kept.studio.schedules.async_change(home.hall, "Hall", chosen)
        home.clock.move_to(at(0.2))
        async_fire_time_changed(hass, at(0.2))
        await home.begun.get()

        await hass.async_stop(force=True)

        [send] = hass_storage[DELIVERIES_KEY]["data"]["displays"][home.hall]["sends"]
        assert send["result"] == "cancelled"
        assert send["reason"] == "home_assistant_stopped"

    @pytest.mark.parametrize(
        "damaged",
        [
            1,
            [],
            {},
            {**GOOD, "at": "soon"},
            {**GOOD, "at": "2026-12-24T10:00:00"},
            {**GOOD, "cause": "magic"},
            {**GOOD, "cause": []},
            {**GOOD, "detail": 5},
            {**GOOD, "result": "fine"},
            {**GOOD, "reason": "private words"},
            {**GOOD, "endedAt": None},
            {**GOOD, "result": "queued"},
            {**GOOD, "count": 0},
            {**GOOD, "count": True},
            {**GOOD, "dashboardName": None},
        ],
    )
    async def test_a_damaged_entry_costs_only_itself(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        damaged: Any,
    ) -> None:
        delivered = {"lastDeliveredAt": at(0).isoformat()}
        displays = {"hall": {**delivered, "sends": [damaged, GOOD]}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": {"displays": displays}}

        times = await self.start(hass)

        assert [send.as_dict() for send in times.send_log.sends("hall")] == [GOOD]
        assert times.last("hall") == at(0)
        assert caplog.text.count("1 of the last sends to displays could not be") == 1

    @pytest.mark.parametrize("sends", [None, "text", {"a": 1}])
    async def test_something_else_than_a_list(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        sends: Any,
    ) -> None:
        displays = {"hall": {"lastDeliveredAt": at(0).isoformat(), "sends": sends}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": {"displays": displays}}

        times = await self.start(hass)

        assert times.send_log.sends("hall") == []
        assert "of the last sends to displays could not be read" in caplog.text

    @pytest.mark.parametrize("entry", [{"sends": [GOOD]}, {"sends": []}])
    async def test_a_display_that_never_got_a_picture(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        entry: dict[str, Any],
    ) -> None:
        data = {"displays": {"hall": entry}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": data}

        times = await self.start(hass)

        assert len(times.send_log.sends("hall")) == len(entry["sends"])
        assert "could" not in caplog.text


class TestTheFile:
    async def test_a_busy_display_does_not_wear_out_the_card(
        self, hass: HomeAssistant, home: Home, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        Uploads(hass)
        times = home.studio.delivery_times
        written: list[datetime] = []

        async def note(data: dict[str, Any]) -> None:
            data["data_func"]()
            written.append(dt_util.utcnow())

        monkeypatch.setattr(times._store, "_async_write_data", note)
        x = await home.save("X")
        for minute in range(121):
            await home.until(minute)
            person = SendRequest("person", force=True, context=None)
            await async_send_dashboard(hass, x, [home.hall], person)
            await home.ask(x)

        # The first change soon, and the others together.
        assert written == [at(1 + 15 * step) for step in range(8)]

    async def test_a_display_that_sleeps_and_wakes_all_the_time(
        self,
        hass: HomeAssistant,
        home: Home,
        sleeping: SleepingDisplays,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        times = home.studio.delivery_times
        written: list[datetime] = []

        async def note(data: dict[str, Any]) -> None:
            data["data_func"]()
            written.append(dt_util.utcnow())

        monkeypatch.setattr(times._store, "_async_write_data", note)
        x = await home.save("X")
        for minute in range(121):
            await home.until(minute)
            if minute:
                sleeping.wake(home.hall)
            sleeping.asleep.add(home.hall)
            person = SendRequest("person", force=True, context=None)
            await async_send_dashboard(hass, x, [home.hall], person)
            await home.until(minute + 0.5)

        assert len(sleeping.uploads) == 121
        assert written == [at(1.5 + 15 * step) for step in range(8)]

    async def test_changes_without_a_pause_do_not_put_it_off(
        self, hass: HomeAssistant, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        for step in range(5):
            await home.until(step / 10)
            person = SendRequest("person", force=True, context=None)
            await async_send_dashboard(hass, x, [home.hall], person)

        assert DELIVERIES_KEY in hass_storage

    async def test_a_disk_that_is_full(
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        uploads = Uploads(hass)
        store = home.studio.delivery_times._store
        x, y = await home.save("X"), await home.save("Y")

        async def fail(data: dict[str, Any]) -> None:
            data["data_func"]()
            raise WriteError("no space")

        with monkeypatch.context() as full:
            full.setattr(store, "_async_write_data", fail)
            await home.ask(x)
            await home.until(20)
            assert "no space" in caplog.text
            await home.ask(y)

        assert uploads.displays == [home.hall] * 2
        assert len(await log.sends()) == 2
        # The next change is written with all that is missing.
        assert len(home.studio.delivery_times._data()["displays"]) == 1


async def test_the_problem_report_only_counts(hass: HomeAssistant, home: Home) -> None:
    uploads = Uploads(hass)
    entry = MockConfigEntry(domain=DOMAIN, version=2)
    entry.add_to_hass(hass)
    x = await home.save("Private garden")
    await home.ask(x)
    uploads.errors[home.hall] = HacsUploadError("private words")
    for _ in range(2):
        await home.until(20)
        with pytest.raises(HomeAssistantError):
            await home.ask(x, force=True)

    report = await async_get_config_entry_diagnostics(hass, entry)

    assert report["sends"] == [
        {"result": "failed", "reason": "display_failed", "count": 2},
        {"result": "unconfirmed", "reason": None, "count": 1},
    ]
    told = json.dumps(report)
    assert "rivate" not in told
    assert x["id"] not in told


def test_the_panel_knows_every_word() -> None:
    source = TYPES.read_text("utf-8")

    def words_of(*names: str) -> set[str]:
        unions = [re.search(rf"export type {name} =([^;]+);", source) for name in names]
        return {
            word
            for union in unions
            if union
            for word in re.findall(r'"(\w+)"', union[1])
        }

    assert words_of("SendCause") == CAUSES
    assert words_of("SendResult") == RESULTS
    assert words_of("SentPictureState") == PICTURES
    assert words_of("SendFailure", "DropReason", "SendUnchangedReason") == REASONS
