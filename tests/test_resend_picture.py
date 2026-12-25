"""A picture from the last sends of a display can be seen, and sent to it again."""

from __future__ import annotations

import asyncio
import json
from base64 import b64decode, b64encode
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.helpers import device_registry as dr
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.opendisplay_studio import compiler, kept_pictures
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery_times import (
    DELIVERIES_KEY,
    DeliveryTimes,
)
from custom_components.opendisplay_studio.devices import png_digest
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.rendering import OdlRenderService

from . import test_auto_refresh as refreshing
from . import test_paced_sends as paced
from . import test_send_log as logged
from .test_orientation_card import SEND_CARD, picture
from .test_paced_sends import at, by_hand, is_waiting
from .test_send_dashboard import (
    LANDSCAPE,
    PORTRAIT,
    SMALL,
    HacsUploadError,
    LatestWins,
    Uploads,
    add_display,
    entry_of,
    upload_error,
)
from .test_unchanged_pictures import HacsLatestWins, HacsUploads
from .test_upload_settings import HACS_FIELDS, offer, select

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from .test_auto_refresh import Kept
    from .test_delivery_status import SleepingDisplays
    from .test_paced_sends import Call, Home
    from .test_send_log import Log

home = paced.home
call = paced.call
kept = refreshing.kept
log = logged.log
sleeping = logged.sleeping

RESEND = "resend_picture"
SHOW = "sent_picture"
PREFIX = "data:image/png;base64,"


class History:
    """The last sends to the hall display, as the panel uses them."""

    def __init__(self, home: Home, log: Log, call: Call) -> None:
        self.home = home
        self.log = log
        self.call = call

    async def entry(self, place: int = 0, device_id: str = "") -> dict[str, Any]:
        return (await self.log.sends(device_id))[place]

    async def look(self, send_id: str) -> dict[str, Any]:
        """Open the picture of a send, as the panel does before it can be sent."""
        answer = await self.call(SHOW, device_id=self.home.hall, send_id=send_id)
        assert answer["success"], answer
        result: dict[str, Any] = answer["result"]
        return result

    async def picture(self, send_id: str) -> bytes:
        text: str = (await self.look(send_id))["picture"]
        assert text.startswith(PREFIX)
        return b64decode(text.removeprefix(PREFIX))

    async def resend(self, send_id: str, digest: str = "") -> dict[str, Any]:
        digest = digest or (await self.look(send_id))["digest"]
        answer = await self.call(
            RESEND, device_id=self.home.hall, send_id=send_id, digest=digest
        )
        assert answer["success"], answer
        result: dict[str, Any] = answer["result"]
        return result

    async def refused(
        self, send_id: str, device_id: str = "", digest: str = ""
    ) -> tuple[str, str]:
        display = {"device_id": device_id or self.home.hall, "send_id": send_id}
        if not digest:
            shown = await self.call(SHOW, **display)
            digest = shown["result"]["digest"] if shown["success"] else "unknown"
        answer = await self.call(RESEND, **display, digest=digest)
        assert not answer["success"], answer
        return answer["error"]["code"], answer["error"]["message"]


@pytest.fixture
def history(home: Home, log: Log, call: Call) -> History:
    return History(home, log, call)


@pytest.fixture
def forbid_drawing(monkeypatch: pytest.MonkeyPatch) -> Callable[[], None]:
    """From the call on, no dashboard may be compiled and nothing drawn."""

    def forbid() -> None:
        async def fail(*_arguments: Any, **_options: Any) -> Any:
            pytest.fail("Something was drawn")

        for name in ("async_render", "async_run_job", "async_run_limited"):
            monkeypatch.setattr(OdlRenderService, name, fail)
        monkeypatch.setattr(compiler, "async_compile_dashboard", fail)

    return forbid


class TestTheSamePicture:
    @pytest.mark.parametrize("stand_in", [Uploads, HacsUploads])
    async def test_after_the_data_and_the_dashboard_changed(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        kept: Kept,
        history: History,
        call: Call,
        forbid_drawing: Callable[[], None],
        stand_in: type[Uploads],
    ) -> None:
        uploads = stand_in(hass)
        offer(hass, HACS_FIELDS)
        dashboard = await kept.save()
        settings = {"ditherMode": "atkinson", "refreshMode": "fast"}
        display = {**dashboard["display"], **settings}
        dashboard = await kept.change(dashboard, display=display)
        await by_hand(call, dashboard)
        original = uploads.pictures[kept.home.hall]
        first = await history.entry()
        assert first["picture"] == "kept"

        await kept.until(10)
        kept.measure(21)
        plain = {k: v for k, v in display.items() if k not in settings}
        dashboard = await kept.change(dashboard, name="New", display=plain)
        await by_hand(call, dashboard)
        assert uploads.pictures[kept.home.hall] != original
        forbid_drawing()

        answer = await history.resend(first["id"])

        assert uploads.pictures[kept.home.hall] == original
        assert await history.picture(first["id"]) == original
        before, _, again = uploads.calls
        assert again.data["dither_mode"] == "atkinson"
        assert again.data["refresh_mode"] == "fast"
        assert {**again.data, "image": None} == {**before.data, "image": None}
        told = "unconfirmed" if stand_in is Uploads else "delivered"
        assert answer.keys() == {"delivery", "isReplaced"}
        assert (answer["delivery"]["status"], answer["isReplaced"]) == (told, False)
        assert answer["delivery"]["dashboardName"] == "X"

        newest = await history.entry()
        assert newest.pop("id") != first["id"]
        assert newest == {
            "at": at(10).isoformat(),
            "endedAt": at(10).isoformat(),
            "dashboardId": dashboard["id"],
            "dashboardName": "X",
            "cause": "resent",
            "detail": first["at"],
            "result": told,
            "reason": None,
            "words": None,
            "count": 1,
            "picture": "kept",
        }
        assert await history.entry(2) == first

    async def test_the_normal_dashboard_comes_back(
        self, hass: HomeAssistant, kept: Kept, history: History
    ) -> None:
        uploads = Uploads(hass)
        await kept.show(await kept.save())
        old = await history.entry()
        kept.measure(21)
        await kept.until(5)
        normal = uploads.pictures[kept.home.hall]
        await history.resend(old["id"])
        assert uploads.pictures[kept.home.hall] != normal
        await kept.until(6)
        assert uploads.pictures[kept.home.hall] != normal

        while kept.minute < 70:
            await kept.until(kept.minute + 10)

        assert uploads.pictures[kept.home.hall] == normal
        assert [cause for cause, _ in await history.log.causes()] == [
            "returned",
            "resent",
            "entity",
            "chosen",
        ]

    async def test_the_card_with_the_numbers(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        assert (await call(SEND_CARD, device_id=home.hall))["success"]
        card = uploads.pictures[home.hall]
        uploads.pictures.clear()

        await history.resend((await history.entry())["id"])

        assert uploads.pictures[home.hall] == card
        entry = await history.entry()
        assert (entry["dashboardId"], entry["dashboardName"]) == ("", "")
        assert picture(card).size == LANDSCAPE

    @pytest.mark.parametrize("rotation", [0, 90, 180, 270])
    async def test_how_far_it_is_turned(
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        rotation: int,
    ) -> None:
        uploads = Uploads(hass)
        width, height = PORTRAIT if rotation in (90, 270) else LANDSCAPE
        x = await home.save("X", rotation=rotation, width=width, height=height)
        await by_hand(call, x)
        entry = await history.entry()

        answer = await call(SHOW, device_id=home.hall, send_id=entry["id"])

        png = uploads.pictures[home.hall]
        assert picture(png).size == LANDSCAPE
        assert answer["result"] == {
            "picture": PREFIX + b64encode(png).decode(),
            "rotation": rotation,
            "digest": png_digest(png),
            "at": at(0).isoformat(),
        }

    async def test_a_setting_that_is_no_longer_offered(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        offer(hass, HACS_FIELDS)
        await by_hand(call, await home.save("X", ditherMode="dizzy"))
        assert uploads.calls[-1].data["dither_mode"] == "dizzy"
        entry = await history.entry()
        offer(hass, {"dither_mode": select(["burkes"])})

        await history.resend(entry["id"])
        assert "dither_mode" not in uploads.calls[-1].data

        # The choice of then is not lost with that.
        offer(hass, HACS_FIELDS)
        await history.resend((await history.entry())["id"])
        assert uploads.calls[-1].data["dither_mode"] == "dizzy"


class TestSeveralTimes:
    async def test_twice_in_a_row(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        first = await history.entry()

        await home.until(1)
        await history.resend(first["id"])
        await home.until(2)
        await history.resend((await history.entry())["id"])

        assert uploads.displays == [home.hall] * 3
        # Each says of when the picture is, not when it was last sent.
        assert await history.log.causes() == [
            ("resent", at(0).isoformat()),
            ("resent", at(0).isoformat()),
            ("person", None),
        ]
        assert await history.entry(2) == first

    @pytest.mark.parametrize("stand_in", [LatestWins, HacsLatestWins])
    async def test_two_at_once(
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        stand_in: type[LatestWins],
    ) -> None:
        displays = stand_in(hass)
        sent = hass.async_create_task(by_hand(call, await home.save("X")))
        await displays.next_start()
        displays.finish(home.hall)
        await sent
        entry = await history.entry()
        displays._finished.clear()

        first = hass.async_create_task(history.resend(entry["id"]))
        await displays.next_start()
        second = hass.async_create_task(history.resend(entry["id"]))
        await displays.next_start()
        await first
        displays.finish(home.hall)
        answer = await second

        told = "unconfirmed" if stand_in is LatestWins else "delivered"
        assert answer["delivery"]["status"] == told
        results = [result for result, _ in await history.log.results()]
        assert results == [told, "unconfirmed", told]
        assert await history.entry(2) == entry

    async def test_one_that_failed(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        uploads.errors[home.hall] = HacsUploadError("too far")
        x = await home.save("X")
        assert not (await call("send_to_device", dashboard=x))["success"]
        failed = await history.entry()
        assert (failed["result"], failed["picture"]) == ("failed", "kept")

        code, message = await history.refused(failed["id"])
        assert code == "send_failed"
        assert "too far" in message
        uploads.errors.clear()
        await history.resend(failed["id"])

        assert uploads.pictures[home.hall] == await history.picture(failed["id"])
        sends = await history.log.sends()
        assert [(s["cause"], s["result"], s["count"]) for s in sends] == [
            ("resent", "unconfirmed", 1),
            ("resent", "failed", 1),
            ("person", "failed", 1),
        ]
        assert sends[2] == failed


class TestAnEntryForSeveralFailures:
    """The entry has the time of the first attempt, and the picture is of the last."""

    async def test_another_picture_than_the_one_that_was_looked_at(
        self, hass: HomeAssistant, kept: Kept, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        uploads.errors[kept.home.hall] = HacsUploadError("too far")
        x = await kept.save()
        await call("send_to_device", dashboard=x)
        entry = await history.entry()
        seen = await history.look(entry["id"])
        await kept.until(3)
        kept.measure(21)
        await call("send_to_device", dashboard=x)
        joined = await history.entry()
        assert (joined["id"], joined["count"]) == (entry["id"], 2)
        uploads.errors.clear()

        code, _ = await history.refused(entry["id"], digest=seen["digest"])

        assert code == "picture_changed"
        assert uploads.pictures == {}
        assert await history.log.sends() == [joined]

        now = await history.look(entry["id"])
        assert now["picture"] != seen["picture"]
        assert (seen["at"], now["at"]) == (at(0).isoformat(), at(3).isoformat())
        assert joined["at"] == at(0).isoformat()
        await history.resend(entry["id"], now["digest"])
        assert png_digest(uploads.pictures[kept.home.hall]) == now["digest"]
        newest = await history.entry()
        assert (newest["cause"], newest["detail"]) == ("resent", at(3).isoformat())

    async def test_the_same_pixels_of_a_later_attempt(
        self, hass: HomeAssistant, kept: Kept, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        uploads.errors[kept.home.hall] = HacsUploadError("too far")
        x = await kept.save()
        await call("send_to_device", dashboard=x)
        entry = await history.entry()
        seen = await history.look(entry["id"])
        await kept.until(3)
        await call("send_to_device", dashboard=x)
        assert (await history.entry())["count"] == 2
        uploads.errors.clear()

        await history.resend(entry["id"], seen["digest"])

        assert png_digest(uploads.pictures[kept.home.hall]) == seen["digest"]
        assert (await history.entry())["detail"] == at(3).isoformat()


class TestASleepingDisplay:
    async def test_it_arrives_later(
        self,
        home: Home,
        history: History,
        call: Call,
        sleeping: SleepingDisplays,
    ) -> None:
        await by_hand(call, await home.save("X"))
        await by_hand(call, await home.save("Y"))
        old = await history.entry(1)
        assert (old["result"], old["picture"]) == ("dropped", "kept")

        await home.until(1)
        answer = await history.resend(old["id"])
        assert answer["delivery"]["status"] == "queued"
        assert await history.log.results() == [
            ("queued", None),
            ("dropped", "replaced"),
            ("dropped", "replaced"),
        ]
        await home.until(30)
        sleeping.wake(home.hall)

        assert sleeping.shown[home.hall] == await history.picture(old["id"])
        newest = await history.entry()
        assert (newest["result"], newest["cause"]) == ("delivered", "resent")
        assert await history.entry(2) == old
        confirmed = home.studio.kept_pictures.last_confirmed(home.hall)
        assert confirmed
        assert confirmed.id == newest["id"]

    async def test_it_never_arrives(
        self,
        home: Home,
        history: History,
        call: Call,
        sleeping: SleepingDisplays,
    ) -> None:
        await by_hand(call, await home.save("X"))
        sleeping.wake(home.hall)
        old = await history.entry()
        sleeping.asleep.add(home.hall)
        await history.resend(old["id"])
        home.clock.move_to(at(24 * 60))
        sleeping.drop(home.hall)

        assert await history.log.results() == [
            ("dropped", "expired"),
            ("delivered", None),
        ]
        assert await history.entry(1) == old


class TestOtherSends:
    @pytest.mark.parametrize("stand_in", [Uploads, HacsUploads])
    async def test_an_automation_that_waits_with_the_same_dashboard(
        self,
        hass: HomeAssistant,
        kept: Kept,
        history: History,
        stand_in: type[Uploads],
    ) -> None:
        """An old picture is no reason to drop its request, which has new data."""
        uploads = stand_in(hass)
        hall = kept.home.hall
        x = await kept.save()
        await kept.home.ask(x)
        old = uploads.pictures[hall]
        kept.measure(21)
        is_waiting(await kept.home.ask(x), hall)
        await kept.until(5)

        await history.resend((await history.entry())["id"])

        assert uploads.pictures[hall] == old
        assert kept.studio.pending_sends.get(hall)
        await kept.until(30)
        assert uploads.pictures[hall] != old
        assert (await history.entry())["cause"] == "automation"

    async def test_an_automation_that_draws_the_same_dashboard(
        self, hass: HomeAssistant, kept: Kept, history: History
    ) -> None:
        uploads = Uploads(hass)
        hall = kept.home.hall
        x = await kept.save()
        await kept.home.ask(x)
        old = await history.entry()
        await kept.until(20)
        kept.measure(21)
        kept.home.held["X"] = asyncio.Event()
        while not kept.home.begun.empty():
            kept.home.begun.get_nowait()
        asked = hass.async_create_task(kept.home.ask(x))
        await kept.home.begun.get()
        await history.resend(old["id"])
        shown = uploads.pictures[hall]
        kept.home.held["X"].set()

        is_waiting(await asked, hall)
        assert uploads.pictures[hall] == shown
        await kept.until(40)
        assert uploads.pictures[hall] != shown

    async def test_an_automatic_refresh_that_draws_the_same_dashboard(
        self, hass: HomeAssistant, kept: Kept, history: History
    ) -> None:
        uploads = Uploads(hass)
        hall = kept.home.hall
        await kept.show(await kept.save(), minimumMinutes=15)
        old = await history.entry()
        digest = png_digest(uploads.pictures[hall])
        await kept.until(20)
        while not kept.home.begun.empty():
            kept.home.begun.get_nowait()
        kept.home.held["X"] = asyncio.Event()
        kept.measure(21)
        kept.home.clock.move_to(at(21))
        async_fire_time_changed(hass, at(21))
        await kept.home.begun.get()
        await history.resend(old["id"], digest)
        shown = uploads.pictures[hall]
        kept.home.held["X"].set()
        await kept.home.settle()

        assert uploads.pictures[hall] == shown
        assert await history.log.results() == [
            ("unconfirmed", None),
            ("replaced", None),
            ("unconfirmed", None),
        ]

        await kept.until(35.5)
        assert uploads.pictures[hall] == shown
        await kept.until(36.5)
        assert uploads.pictures[hall] != shown
        assert (await history.entry())["result"] == "unconfirmed"

    async def test_the_problem_of_a_display_that_cannot_be_updated(
        self, hass: HomeAssistant, kept: Kept, history: History, call: Call
    ) -> None:
        uploads = HacsUploads(hass)
        hall = kept.home.hall
        x = await kept.save()
        await by_hand(call, x)
        old = await history.entry()
        uploads.errors[hall] = HacsUploadError("too far")
        await kept.show(x)
        kept.measure(21)
        await kept.until(30)
        failures = kept.studio.delivery_times.failures
        before = failures[hall].failing
        assert before

        await kept.until(40)
        assert (await history.refused(old["id"]))[0] == "send_failed"
        after = failures[hall].failing
        assert after
        assert after.since == before.since

        uploads.errors.clear()
        await history.resend(old["id"])
        assert hall not in failures

    @pytest.mark.parametrize("minutes", [None, 60])
    async def test_a_pause_goes_on(
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        minutes: int | None,
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        await home.studio.pauses.async_pause(home.hall, "Hall", minutes)
        pause = home.studio.pauses.current(home.hall)
        assert pause

        await history.resend((await history.entry())["id"])

        assert uploads.displays == [home.hall] * 2
        assert home.studio.pauses.current(home.hall) == pause

    async def test_nothing_of_it_is_stored(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        await by_hand(call, x)
        # Nobody looks at it here: the log of a test has all answers of Home Assistant.
        digest = png_digest(uploads.pictures[home.hall])
        await history.resend((await history.entry())["id"], digest)
        await home.until(1)

        assert home.studio.dashboards.get(x["id"]) == x
        assert home.studio.schedules.get(home.hall) is None
        sends = hass_storage[DELIVERIES_KEY]["data"]["displays"][home.hall]["sends"]
        assert [send["cause"] for send in sends] == ["person", "resent"]
        assert all("picture" not in send for send in sends)
        png = b64encode(uploads.pictures[home.hall]).decode()
        assert png[:40] not in json.dumps(hass_storage) + caplog.text


class TestRefusals:
    async def test_a_display_that_is_not_loaded(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        entry = await history.entry()
        await hass.config_entries.async_unload(entry_of(hass, home.hall).entry_id)

        code, message = await history.refused(entry["id"])

        assert (code, "Hall" in message) == ("send_failed", True)
        assert uploads.displays == [home.hall]
        refused, original = await history.log.sends()
        assert (refused["result"], refused["reason"]) == (
            "failed",
            "display_unavailable",
        )
        assert (refused["cause"], refused["detail"]) == ("resent", entry["at"])
        assert (refused["dashboardName"], refused["picture"]) == ("X", None)
        assert original == entry
        # It can still be seen.
        assert await history.picture(entry["id"]) == uploads.pictures[home.hall]

    async def test_a_display_that_was_removed(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        entry = await history.entry()
        dr.async_get(hass).async_remove_device(home.hall)

        assert (await history.refused(entry["id"]))[0] == "not_found"
        assert len(uploads.calls) == 1

    async def test_a_display_that_has_another_size(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        entry = await history.entry()
        [panel] = entry_of(hass, home.hall).runtime_data.device_config.displays
        panel.rotation_enum = 90

        code, message = await history.refused(entry["id"])

        assert code == "send_failed"
        assert "Hall" in message
        assert "size" in message
        assert len(uploads.calls) == 1
        assert (await history.log.results())[0] == ("failed", "display_changed")

        # Upside down it has the same size, and OpenDisplay turns every picture.
        panel.rotation_enum = 180
        await history.resend(entry["id"])
        assert len(uploads.calls) == 2

    async def test_other_margins_change_nothing(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        original = uploads.pictures[home.hall]
        margins = {"top": 10, "right": 10, "bottom": 10, "left": 10}
        answer = await call("set_display_margins", device_id=home.hall, margins=margins)
        assert answer["success"], answer

        await history.resend((await history.entry())["id"])

        assert uploads.pictures[home.hall] == original

    async def test_an_entry_of_another_display_or_none(
        self, hass: HomeAssistant, home: Home, history: History, call: Call
    ) -> None:
        Uploads(hass)
        kitchen = add_display(hass, "Kitchen", SMALL)
        await by_hand(call, await home.save("X"))
        send_id = (await history.entry())["id"]

        for device_id, wrong in ((kitchen, send_id), (home.hall, "no such entry")):
            assert (await history.refused(wrong, device_id))[0] == "not_found"
            shown = await call(SHOW, device_id=device_id, send_id=wrong)
            assert shown["error"]["code"] == "not_found"

    async def test_an_entry_without_a_picture(
        self, hass: HomeAssistant, home: Home, history: History
    ) -> None:
        Uploads(hass)
        await home.studio.pauses.async_pause(home.hall, "Hall", None)
        await home.ask(await home.save("X"))
        entry = await history.entry()
        assert (entry["result"], entry["picture"]) == ("paused", None)

        assert (await history.refused(entry["id"]))[0] == "not_found"

    async def test_a_picture_that_had_no_room(
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        size = len(uploads.pictures[home.hall])
        monkeypatch.setattr(kept_pictures, "MAX_BYTES", size + 500)
        old = await history.entry()
        await home.until(1)
        await by_hand(call, await home.save("Y"))

        assert await history.entry(1) == {**old, "picture": "no_room"}
        assert await history.refused(old["id"]) == ("picture_gone", "no_room")
        shown = await call(SHOW, device_id=home.hall, send_id=old["id"])
        assert shown["error"]["code"] == "picture_gone"
        assert shown["error"]["message"] == "no_room"
        assert len(uploads.calls) == 2

    async def test_after_a_restart(
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        uploads = HacsUploads(hass)
        await by_hand(call, await home.save("X"))
        before = await history.entry()
        await home.until(1)
        times = DeliveryTimes(hass)
        await times.async_load()
        monkeypatch.setattr(home.studio, "delivery_times", times)

        assert await history.entry() == {**before, "picture": "restarted"}
        assert await history.refused(before["id"]) == ("picture_gone", "restarted")
        assert len(uploads.calls) == 1
        confirmed = home.studio.kept_pictures.last_confirmed(home.hall)
        assert confirmed
        assert confirmed.id == before["id"]

    @pytest.mark.parametrize("command", [SHOW, RESEND])
    async def test_only_administrators(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        history: History,
        call: Call,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
        command: str,
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("X"))
        entry = await history.entry()
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        digest = {"digest": "any"} if command == RESEND else {}

        await client.send_json_auto_id(
            {
                "type": f"opendisplay_studio/{command}",
                "device_id": home.hall,
                "send_id": entry["id"],
                **digest,
            }
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
        assert len(uploads.calls) == 1


async def test_which_sends_have_a_picture(
    hass: HomeAssistant, home: Home, history: History
) -> None:
    uploads = Uploads(hass)
    x = await home.save("X")
    await home.ask(x)
    await home.until(20)
    await home.ask(x)
    uploads.errors[home.hall] = upload_error()
    with pytest.raises(paced.HomeAssistantError):
        await home.ask(await home.save("Y"))

    sends = await history.log.sends()
    assert [(send["result"], send["picture"]) for send in sends] == [
        ("failed", "kept"),
        ("unchanged", "kept"),
        ("unconfirmed", "kept"),
    ]
    # The first two are the same picture.
    assert home.studio.kept_pictures.usage()[0] == 2


async def test_the_problem_report_has_only_their_number(
    hass: HomeAssistant, home: Home
) -> None:
    uploads = Uploads(hass)
    entry = MockConfigEntry(domain=DOMAIN, version=2)
    entry.add_to_hass(hass)
    await home.ask(await home.save("X"))

    report = await async_get_config_entry_diagnostics(hass, entry)

    size = len(uploads.pictures[home.hall])
    assert report["keptPictures"] == {"count": 1, "bytes": size}
    assert "png" not in json.dumps(report).lower()
