"""The page of the displays is told what arrived last, what waits and what failed."""

from __future__ import annotations

import json
from base64 import b64decode
from io import BytesIO
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.core import CoreState
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util
from PIL import Image

from custom_components.opendisplay_studio import devices, kept_pictures
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery_news import async_watch_deliveries
from custom_components.opendisplay_studio.delivery_times import DeliveryTimes
from custom_components.opendisplay_studio.devices import (
    list_display_devices,
    list_known_displays,
    power_source,
)
from custom_components.opendisplay_studio.pending_sends import (
    PendingSends,
    async_pace_sends,
)
from custom_components.opendisplay_studio.send_history import Cause
from custom_components.opendisplay_studio.sent_pictures import (
    SentPictures,
    async_watch_other_senders,
)
from custom_components.opendisplay_studio.thumbnails import THUMBNAIL_SIZE

from . import test_auto_refresh as refreshing
from . import test_paced_sends as paced
from . import test_send_log as logged
from .test_display_battery import Unusable
from .test_paced_sends import at, by_hand
from .test_send_dashboard import Uploads, add_display, entry_of, upload_error
from .test_unchanged_pictures import media, outside

if TYPE_CHECKING:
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

PREFIX = "data:image/png;base64,"
CAT = media("local/cat.png")
# What the page says about a display to which nothing was ever sent.
NOTHING = {
    "lastConfirmed": None,
    "lastHandedOver": None,
    "lastProblem": None,
    "waiting": None,
}


class Page:
    """The page of the displays, without a connection, which ends when time jumps."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.told: list[dict[str, Any]] = []
        self.connection: Any = SimpleNamespace(
            user=SimpleNamespace(is_admin=True),
            subscriptions={},
            send_result=lambda _number: None,
            send_message=self.told.append,
        )

    def open(self) -> None:
        command = f"{DOMAIN}/subscribe_display_health"
        handler, _schema = self.hass.data["websocket_api"][command]
        handler(self.hass, self.connection, {"id": 1})

    def close(self) -> None:
        self.connection.subscriptions.pop(1)()

    def newest(self, device_id: str) -> dict[str, Any]:
        """Return what was told last about the sends to a display."""
        displays = json.loads(json.dumps(self.told[-1]["event"]["displays"]))
        [display] = [told for told in displays if told["deviceId"] == device_id]
        return {key: display[key] for key in NOTHING}

    def now(self, device_id: str) -> dict[str, Any]:
        """Return what a page hears that is opened now."""
        page = Page(self.hass)
        page.open()
        page.close()
        return page.newest(device_id)


@pytest.fixture
def page(hass: HomeAssistant) -> Page:
    return Page(hass)


async def restart(hass: HomeAssistant, home: Home, sleeping: SleepingDisplays) -> None:
    """Let Home Assistant stop and start again."""
    studio = home.studio
    studio.pending_sends.close()
    hass.set_state(CoreState.stopping)
    stored = json.loads(json.dumps(studio.delivery_times._data()))
    hass.set_state(CoreState.running)
    await studio.delivery_times._store.async_save(stored)
    for delivery in studio.sent_pictures.all_waiting():
        delivery.settle("dropped", dt_util.utcnow())
    # OpenDisplay has them in memory only.
    sleeping.waiting.clear()
    sleeping.tell_waiting(home.hall)
    studio.delivery_times = DeliveryTimes(hass)
    studio.sent_pictures = SentPictures()
    studio.pending_sends = PendingSends(hass)
    await async_pace_sends(hass)
    async_watch_deliveries(hass)
    async_watch_other_senders(hass)


async def confirm(
    home: Home, sleeping: SleepingDisplays, call: Call, name: str
) -> dict[str, Any]:
    """Send a dashboard to the hall display while it is awake."""
    dashboard = await home.save(name)
    sleeping.asleep.discard(home.hall)
    await by_hand(call, dashboard)
    sleeping.asleep.add(home.hall)
    return dashboard


async def test_a_display_that_never_got_anything(home: Home, page: Page) -> None:
    assert page.now(home.hall) == NOTHING


class TestAPictureThatNeverArrives:
    """The test of the roadmap: the last confirmed picture stays what it is."""

    @pytest.mark.parametrize("restarts", ["", "confirmed", "queued", "dropped"])
    async def test_the_last_confirmed_one_stays(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
        restarts: str,
    ) -> None:
        a = await confirm(home, sleeping, call, "A")
        [first] = await log.sends()
        confirmed = {
            "sendId": first["id"],
            "at": at(0).isoformat(),
            "dashboardId": a["id"],
            "dashboardName": "A",
            "picture": "restarted" if restarts == "confirmed" else "kept",
        }
        if restarts == "confirmed":
            await restart(hass, home, sleeping)
        assert page.now(home.hall) == {**NOTHING, "lastConfirmed": confirmed}

        await home.until(5)
        await by_hand(call, await home.save("B"))
        waiting = (await log.sends())[0]
        assert (waiting["dashboardName"], waiting["result"]) == ("B", "queued")
        assert page.now(home.hall) == {
            **NOTHING,
            "lastConfirmed": confirmed,
            "waiting": waiting,
        }

        await home.until(10)
        reason = "not_delivered"
        if restarts == "queued":
            await restart(hass, home, sleeping)
            confirmed["picture"] = "restarted"
            reason = "lost"
        else:
            sleeping.drop(home.hall)
        if restarts == "dropped":
            await restart(hass, home, sleeping)
            confirmed["picture"] = "restarted"

        told = page.now(home.hall)
        assert told["lastConfirmed"] == confirmed
        assert told["waiting"] is None
        problem = told["lastProblem"]
        assert problem == (await log.sends())[0]
        assert (problem["dashboardName"], problem["reason"]) == ("B", reason)
        assert problem["endedAt"] == at(10).isoformat()

    async def test_until_something_arrives(
        self,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        await by_hand(call, await home.save("A"))
        await home.until(5)
        sleeping.drop(home.hall)
        assert page.now(home.hall)["lastProblem"]

        await home.until(6)
        c = await confirm(home, sleeping, call, "C")

        told = page.now(home.hall)
        assert told["lastConfirmed"]["dashboardId"] == c["id"]
        assert told["lastProblem"] is None


async def test_one_that_arrives_late(
    home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    """It waited while a later one failed, and the page was open all the time."""
    await confirm(home, sleeping, call, "A")
    await home.until(5)
    b = await home.save("B")
    await by_hand(call, b)
    page.open()
    await home.until(6)
    sleeping.error = upload_error()
    with pytest.raises(AssertionError, match="send_failed"):
        await by_hand(call, await home.save("C"))
    told = page.newest(home.hall)
    assert told["lastConfirmed"]["dashboardName"] == "A"
    assert told["lastProblem"]["dashboardName"] == "C"
    assert told["waiting"]["dashboardName"] == "B"

    await home.until(20)
    sleeping.wake(home.hall)

    # When it arrived, and not when it was sent.
    confirmed = page.newest(home.hall)["lastConfirmed"]
    assert confirmed["at"] == at(20).isoformat()
    assert confirmed["dashboardId"] == b["id"]
    assert page.newest(home.hall) == {**NOTHING, "lastConfirmed": confirmed}
    page.close()


async def test_an_older_picture_that_is_given_up_after_a_newer_one_arrived(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    """OpenDisplay 4.3 keeps the older one, which then expires for nothing."""
    await by_hand(call, await home.save("A"))
    await home.until(5)
    await confirm(home, sleeping, call, "B")

    await home.until(10)
    sleeping.drop(home.hall)

    for _ in range(2):
        told = page.now(home.hall)
        assert told["lastConfirmed"]["dashboardName"] == "B"
        assert (told["lastProblem"], told["waiting"]) == (None, None)
        await restart(hass, home, sleeping)


async def test_what_is_no_problem(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    await by_hand(call, await home.save("A"))
    await home.until(1)
    # The newer one takes the place of the older one.
    await by_hand(call, await home.save("B"))
    told = page.now(home.hall)
    assert told["lastProblem"] is None
    assert told["waiting"]["dashboardName"] == "B"

    sleeping.wake(home.hall)
    await home.studio.pauses.async_pause(home.hall, "Hall", None)
    await home.ask(await home.save("C"))
    results = await logged.Log(home).results()
    assert results[0][0] == "paused"

    assert page.now(home.hall)["lastProblem"] is None


async def test_the_picture_that_the_display_shows_already_ends_a_problem(
    home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    """The next dashboard could not be drawn, and the old one is wanted again."""
    a = await confirm(home, sleeping, call, "A")
    await home.until(20)
    small = await home.save("B", width=100, height=100, deviceId="another")
    with pytest.raises(HomeAssistantError):
        await home.ask(small, home.hall)
    assert page.now(home.hall)["lastProblem"]["reason"] == "display_size"

    await home.ask(a)

    assert (await logged.Log(home).results())[0] == ("unchanged", None)
    assert page.now(home.hall)["lastProblem"] is None


async def fail(
    home: Home, sleeping: SleepingDisplays, call: Call, name: str
) -> dict[str, Any]:
    """Send a dashboard to the hall display, whose upload fails."""
    dashboard = await home.save(name)
    sleeping.error = upload_error()
    with pytest.raises(AssertionError, match="send_failed"):
        await by_hand(call, dashboard)
    sleeping.error = None
    return dashboard


async def ask_in_a_pause(home: Home, times: int = 22) -> None:
    """Fill the list with sends that did nothing, and never two alike in a row."""
    await home.studio.pauses.async_pause(home.hall, "Hall", None)
    dashboards = [await home.save("X"), await home.save("Y")]
    for number in range(times):
        await home.ask(dashboards[number % 2])


class TestAProblemIsNotForgotten:
    """An automation goes on while the display is paused, and fills the list."""

    async def test_after_a_failure(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        a = await confirm(home, sleeping, call, "A")
        await home.until(5)
        await fail(home, sleeping, call, "B")
        problem = page.now(home.hall)["lastProblem"]
        assert problem["dashboardName"] == "B"

        await ask_in_a_pause(home)

        told = page.now(home.hall)
        assert told["lastProblem"] == problem
        assert told["lastConfirmed"]["dashboardId"] == a["id"]
        names = [send["dashboardName"] for send in await log.sends()]
        assert len(names) == 20
        assert names[-2:] == ["B", "A"]

        await restart(hass, home, sleeping)
        restored = {**problem, "picture": "restarted"}
        assert page.now(home.hall)["lastProblem"] == restored
        # The next picture still ends it.
        await confirm(home, sleeping, call, "C")
        assert page.now(home.hall)["lastProblem"] is None
        assert "B" not in [send["dashboardName"] for send in await log.sends()][:19]

    async def test_after_a_picture_that_waited(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        await by_hand(call, await home.save("A"))
        await ask_in_a_pause(home)
        page.open()
        await home.until(3)

        sleeping.drop(home.hall)

        told = page.newest(home.hall)
        page.close()
        assert (told["lastProblem"]["dashboardName"], told["waiting"]) == ("A", None)
        assert told["lastProblem"]["endedAt"] == at(3).isoformat()
        await restart(hass, home, sleeping)
        assert page.now(home.hall)["lastProblem"]["dashboardName"] == "A"

    async def test_when_it_fails_once_more_afterwards(
        self, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
    ) -> None:
        """Both are one entry then, which must not be lost either."""
        b = await fail(home, sleeping, call, "B")
        sleeping.error = upload_error()
        for _ in range(2):
            with pytest.raises(AssertionError, match="send_failed"):
                await by_hand(call, b)
        sleeping.error = None

        await ask_in_a_pause(home)

        problem = page.now(home.hall)["lastProblem"]
        assert (problem["dashboardName"], problem["count"]) == ("B", 3)


async def test_a_clock_that_goes_back_hides_no_problem(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    await home.until(60)
    await confirm(home, sleeping, call, "A")
    home.clock.move_to(at(10))

    await fail(home, sleeping, call, "B")

    assert page.now(home.hall)["lastProblem"]["dashboardName"] == "B"
    await restart(hass, home, sleeping)
    assert page.now(home.hall)["lastProblem"]["dashboardName"] == "B"


async def test_the_problem_that_ended_last(
    home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    """A waited all the time while B was refused, and is given up now."""
    a = await home.save("A")
    await by_hand(call, a)
    await home.until(5)
    small = await home.save("B", width=100, height=100, deviceId="another")
    with pytest.raises(HomeAssistantError):
        await home.ask(small, home.hall)
    await home.until(30)
    await home.ask(a)
    assert page.now(home.hall)["lastProblem"]["dashboardName"] == "B"

    await home.until(40)
    sleeping.drop(home.hall)

    problem = page.now(home.hall)["lastProblem"]
    assert (problem["dashboardName"], problem["result"]) == ("A", "dropped")


async def test_a_late_arrival_ends_a_problem_after_a_restart_too(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    await by_hand(call, await home.save("A"))
    await home.until(5)
    await fail(home, sleeping, call, "B")
    await home.until(20)
    sleeping.wake(home.hall)
    assert page.now(home.hall)["lastProblem"] is None

    await restart(hass, home, sleeping)

    assert page.now(home.hall)["lastProblem"] is None


class TestOnlyHandedOver:
    """The OpenDisplay of Home Assistant never says whether a picture arrived."""

    async def test_it_is_never_called_confirmed(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        log: Log,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        hass.services.async_remove("opendisplay", "upload_image")
        uploads = Uploads(hass)
        x = await home.save("X")
        await by_hand(call, x)
        [send] = await log.sends()
        handed_over = {
            "sendId": send["id"],
            "at": at(0).isoformat(),
            "dashboardId": x["id"],
            "dashboardName": "X",
            "picture": "kept",
        }
        assert page.now(home.hall) == {**NOTHING, "lastHandedOver": handed_over}

        await home.until(1)
        await outside(hass, "upload_image", device_id=home.hall, image=CAT)
        uploads.errors[home.hall] = upload_error()
        with pytest.raises(AssertionError, match="send_failed"):
            await by_hand(call, x)
        told = page.now(home.hall)
        assert told["lastProblem"]["result"] == "failed"
        changed = {**handed_over, "changedByOthersAt": at(1).isoformat()}
        assert told["lastHandedOver"] == changed

        # It was handed over again, so there is nothing to complain about any more.
        await home.until(2)
        uploads.errors.clear()
        await by_hand(call, x)
        told = page.now(home.hall)
        assert told["lastProblem"] is None
        assert told["lastHandedOver"]["at"] == at(2).isoformat()
        assert "changedByOthersAt" not in told["lastHandedOver"]

        # The picture is gone, and nobody knows any more which send it was.
        await restart(hass, home, sleeping)
        assert page.now(home.hall) == NOTHING

    async def test_a_problem_before_it_is_over_after_a_restart_too(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        await fail(home, sleeping, call, "B")
        await home.until(5)
        hass.services.async_remove("opendisplay", "upload_image")
        Uploads(hass)
        await by_hand(call, await home.save("X"))

        await restart(hass, home, sleeping)

        assert page.now(home.hall)["lastProblem"] is None

    async def test_only_if_it_is_newer_than_the_confirmed_one(
        self,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        await confirm(home, sleeping, call, "A")
        sleeping.asleep.clear()
        sleeping.answer = {"status": "something new"}
        await home.until(1)
        await by_hand(call, await home.save("B"))
        told = page.now(home.hall)
        assert told["lastConfirmed"]["dashboardName"] == "A"
        assert told["lastHandedOver"]["dashboardName"] == "B"

        sleeping.answer = None
        await home.until(2)
        await confirm(home, sleeping, call, "C")

        told = page.now(home.hall)
        assert told["lastConfirmed"]["dashboardName"] == "C"
        assert told["lastHandedOver"] is None

    async def test_one_that_another_took_the_place_of(
        self, home: Home, log: Log, call: Call, sleeping: SleepingDisplays, page: Page
    ) -> None:
        await fail(home, sleeping, call, "A")
        sleeping.answer = {"status": "superseded"}
        await by_hand(call, await home.save("B"))

        assert (await log.results())[0] == ("unconfirmed", None)
        told = page.now(home.hall)
        assert told["lastHandedOver"] is None
        assert told["lastProblem"]["dashboardName"] == "A"

    async def test_one_that_waited_until_nobody_knew_any_more(
        self, home: Home, log: Log, call: Call, sleeping: SleepingDisplays, page: Page
    ) -> None:
        assert home.hall in sleeping.asleep
        await by_hand(call, await home.save("A"))
        await home.until(25 * 60)

        assert await log.results() == [("unconfirmed", None)]
        assert page.now(home.hall) == NOTHING

    async def test_it_and_its_picture_stay_as_long_as_the_confirmed_one(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        page: Page,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        uploads = Uploads(hass)
        await by_hand(call, await home.save("Mine"))
        before = page.now(home.hall)["lastHandedOver"]
        # There is room for one of the two.
        room = len(uploads.pictures[home.hall]) * 3 // 2
        monkeypatch.setattr(kept_pictures, "MAX_BYTES", room)
        await home.until(1)
        uploads.errors[home.hall] = upload_error()

        with pytest.raises(AssertionError, match="send_failed"):
            await by_hand(call, await home.save("Next"))
        assert len(uploads.pictures[home.hall]) <= room
        await ask_in_a_pause(home)

        told = page.now(home.hall)
        assert told["lastHandedOver"] == before
        assert before["picture"] == "kept"
        assert told["lastProblem"]["picture"] == "no_room"
        fields = {"device_id": home.hall, "send_id": before["sendId"]}
        assert (await call("sent_picture", **fields))["success"]

    async def test_a_clock_that_goes_back_hides_no_problem_after_it(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        sleeping.asleep.clear()
        sleeping.answer = {"status": "something new"}
        await home.until(60)
        await by_hand(call, await home.save("A"))
        home.clock.move_to(at(10))
        # Nothing asks when the display was updated, which would correct that time.
        log = home.studio.send_log
        b = log.begin(home.hall, Cause("person"), "", "B")
        log.end(b, "failed", "display_changed")
        assert page.now(home.hall)["lastProblem"]["dashboardName"] == "B"

        await restart(hass, home, sleeping)

        assert page.now(home.hall)["lastProblem"]["dashboardName"] == "B"


async def test_twenty_failures_after_a_confirmed_one(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    a = await confirm(home, sleeping, call, "A")
    for number in range(22):
        send = home.studio.send_log.begin(home.hall, Cause("person"), "", f"D{number}")
        home.studio.send_log.end(send, "failed", "render_failed")

    for _ in range(2):
        told = page.now(home.hall)
        assert told["lastConfirmed"]["dashboardId"] == a["id"]
        assert told["lastProblem"]["dashboardName"] == "D21"
        await restart(hass, home, sleeping)


async def test_each_display_has_its_own(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    """One confirmed a picture and waits for the next, and the other is paused."""
    kitchen = add_display(hass, "Kitchen")
    await confirm(home, sleeping, call, "A")
    await home.until(5)
    await by_hand(call, await home.save("B"))
    await home.studio.pauses.async_pause(kitchen, "Kitchen", None)

    assert page.now(kitchen) == NOTHING
    told = page.now(home.hall)
    assert told["lastConfirmed"]["dashboardName"] == "A"
    assert told["waiting"]["dashboardName"] == "B"


async def test_a_picture_that_waits_longer_than_the_list(
    home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    """More sends came after it than the list has. It can still be looked at."""
    await by_hand(call, await home.save("A"))
    for number in range(22):
        send = home.studio.send_log.begin(home.hall, Cause("person"), "", f"D{number}")
        home.studio.send_log.end(send, "failed", "render_failed")

    waiting = page.now(home.hall)["waiting"]

    assert waiting["dashboardName"] == "A"
    shown = await call("sent_picture", device_id=home.hall, send_id=waiting["id"])
    assert shown["success"]


async def test_the_picture_stays_that_of_the_send(
    hass: HomeAssistant, kept: Kept, call: Call, page: Page
) -> None:
    uploads = Uploads(hass, "delivered")
    home = kept.home
    dashboard = await kept.save()
    await by_hand(call, dashboard)
    sent = uploads.pictures[home.hall]
    before = page.now(home.hall)
    await home.until(5)

    kept.measure(33)
    await kept.change(dashboard, name="New", items=[])

    assert page.now(home.hall) == before
    send_id = before["lastConfirmed"]["sendId"]
    shown = await call("sent_picture", device_id=home.hall, send_id=send_id)
    assert _png(shown) == sent


async def test_a_picture_that_gave_way_to_newer_ones(
    home: Home,
    call: Call,
    sleeping: SleepingDisplays,
    page: Page,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await confirm(home, sleeping, call, "A")
    monkeypatch.setattr(kept_pictures, "MAX_BYTES", 1)
    page.open()
    home.studio.kept_pictures._make_room(home.hall)

    assert page.newest(home.hall)["lastConfirmed"]["picture"] == "no_room"
    page.close()


class TestAnotherSender:
    async def test_since_the_last_confirmed_one(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        # What came before it does not matter.
        await outside(hass, "upload_image", device_id=home.hall, image=CAT)
        await home.until(1)
        await confirm(home, sleeping, call, "A")
        page.open()
        assert "changedByOthersAt" not in page.newest(home.hall)["lastConfirmed"]

        await home.until(7)
        await outside(hass, "upload_image", device_id=home.hall, image=CAT)

        told = page.newest(home.hall)["lastConfirmed"]
        assert told["dashboardName"] == "A"
        assert told["changedByOthersAt"] == at(7).isoformat()
        page.close()

        await home.until(8)
        await confirm(home, sleeping, call, "B")
        told = page.now(home.hall)["lastConfirmed"]
        assert (told["dashboardName"], told["at"]) == ("B", at(8).isoformat())
        assert "changedByOthersAt" not in told

    async def test_before_a_picture_that_waited_arrives(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        await by_hand(call, await home.save("A"))
        await home.until(5)
        hass.services.async_register("opendisplay", "drawcustom", lambda _call: None)
        await outside(hass, "drawcustom", device_id=home.hall)
        await home.until(7)

        sleeping.wake(home.hall)

        told = page.now(home.hall)["lastConfirmed"]
        assert told["dashboardName"] == "A"
        assert "changedByOthersAt" not in told

    async def test_only_if_that_is_known(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        """A call for a room may be for this display or not."""
        await confirm(home, sleeping, call, "A")
        await home.until(5)
        hass.services.async_register("opendisplay", "drawcustom", lambda _call: None)
        kitchen = add_display(hass, "Kitchen")
        await outside(hass, "drawcustom", area_id="hall")
        await outside(hass, "drawcustom", device_id=[kitchen])

        assert "changedByOthersAt" not in page.now(home.hall)["lastConfirmed"]

        await outside(hass, "drawcustom", device_id=[kitchen, home.hall])
        told = page.now(home.hall)["lastConfirmed"]
        assert told["changedByOthersAt"] == at(5).isoformat()

    async def test_nobody_knows_after_a_restart(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        sleeping: SleepingDisplays,
        page: Page,
    ) -> None:
        await confirm(home, sleeping, call, "A")
        await home.until(5)
        await outside(hass, "upload_image", device_id=home.hall, image=CAT)

        await restart(hass, home, sleeping)

        assert "changedByOthersAt" not in page.now(home.hall)["lastConfirmed"]


async def test_a_page_that_is_closed_hears_nothing_more(
    hass: HomeAssistant, home: Home, call: Call, sleeping: SleepingDisplays, page: Page
) -> None:
    page.open()
    page.close()
    told = len(page.told)

    await confirm(home, sleeping, call, "A")
    await outside(hass, "upload_image", device_id=home.hall, image=CAT)

    assert len(page.told) == told


def _png(answer: dict[str, Any]) -> bytes:
    assert answer["success"], answer
    text: str = answer["result"]["picture"]
    return b64decode(text.removeprefix(PREFIX))


async def test_a_small_picture_for_the_overview(
    home: Home,
    call: Call,
    sleeping: SleepingDisplays,
    page: Page,
) -> None:
    """It is made of the sent picture. Nothing is drawn anew."""
    await confirm(home, sleeping, call, "A")
    drawn = list(home.drawn)
    send_id = page.now(home.hall)["lastConfirmed"]["sendId"]
    fields = {"device_id": home.hall, "send_id": send_id}

    large = await call("sent_picture", **fields)
    small = await call("sent_picture", **fields, small=True)

    assert Image.open(BytesIO(_png(large))).size == (800, 480)
    size = Image.open(BytesIO(_png(small))).size
    assert size == (460, 276)
    assert size[1] == THUMBNAIL_SIZE[1]
    # It has the name of the picture that was sent.
    assert {**small["result"], "picture": ""} == {**large["result"], "picture": ""}
    assert home.drawn == drawn
    gone = await call("sent_picture", device_id=home.hall, send_id="x", small=True)
    assert gone["error"]["code"] == "not_found"


def _no_panel(hass: HomeAssistant, device_id: str) -> None:
    entry_of(hass, device_id).runtime_data.device_config.displays = []


def _nothing_readable(hass: HomeAssistant, device_id: str) -> None:
    entry_of(hass, device_id).runtime_data.device_config = Unusable()


def _no_size(hass: HomeAssistant, device_id: str) -> None:
    [panel] = entry_of(hass, device_id).runtime_data.device_config.displays
    panel.pixel_width = None


def _size_of_zero(hass: HomeAssistant, device_id: str) -> None:
    [panel] = entry_of(hass, device_id).runtime_data.device_config.displays
    panel.pixel_height = 0


def _secret_text(hass: HomeAssistant, device_id: str) -> None:
    [panel] = entry_of(hass, device_id).runtime_data.device_config.displays
    panel.pixel_width = "private"


@pytest.mark.parametrize(
    "damage", [_no_panel, _nothing_readable, _no_size, _size_of_zero, _secret_text]
)
@pytest.mark.parametrize("command", ["subscribe_displays", "subscribe_display_health"])
async def test_a_damaged_display_does_not_harm_the_others(  # noqa: PLR0913, PLR0917
    hass: HomeAssistant,
    home: Home,
    hass_ws_client: Any,
    page: Page,
    damage: Any,
    command: str,
) -> None:
    Uploads(hass)
    x = await home.save("X")
    chosen = {"dashboardId": x["id"], "automatic": False}
    attic = add_display(hass, "Attic")
    for device_id, name in ((attic, "Attic"), (home.hall, "Hall")):
        await home.studio.schedules.async_change(device_id, name, chosen)
    damage(hass, attic)
    client = await hass_ws_client()

    await client.send_json_auto_id({"type": f"{DOMAIN}/{command}"})
    assert (await client.receive_json())["success"]
    told = (await client.receive_json())["event"]["displays"]

    displays = {display["deviceId"]: display for display in told}
    assert displays.keys() == {attic, home.hall}
    if command == "subscribe_displays":
        # Nothing can be sent to it, like to one that is not loaded.
        assert (displays[attic]["isLoaded"], displays[attic]["width"]) == (False, None)
        assert (displays[home.hall]["isLoaded"], displays[home.hall]["width"]) == (
            True,
            800,
        )
        assert displays[home.hall]["dashboard"]["state"] == "ready"
    # The others still get their pictures.
    answer = await home.ask(x)
    assert answer["results"][home.hall] == {"status": "unconfirmed"}


async def test_a_damaged_display_is_told_once_in_the_log_and_gets_nothing(
    hass: HomeAssistant, home: Home, call: Call, caplog: pytest.LogCaptureFixture
) -> None:
    uploads = Uploads(hass)
    x = await home.save("X")
    _secret_text(hass, home.hall)
    caplog.clear()

    answer = await call("send_to_device", dashboard=x)

    assert answer["error"]["code"] == "send_failed"
    assert "Hall" in answer["error"]["message"]
    assert uploads.calls == []
    assert (await logged.Log(home).results())[0] == ("failed", "display_unavailable")
    for _ in range(3):
        assert not list_display_devices(hass)
        assert power_source(hass, home.hall) == "unknown"
    told = [r.getMessage() for r in caplog.records if r.levelname == "WARNING"]
    assert len([text for text in told if "configuration" in text]) == 1
    assert "ValueError" in caplog.text
    assert "private" not in caplog.text


@pytest.mark.parametrize("function", ["_palette", "_turned", "_entry_name"])
async def test_a_mistake_in_studio_does_not_look_like_a_damaged_display(
    hass: HomeAssistant, home: Home, monkeypatch: pytest.MonkeyPatch, function: str
) -> None:
    def broken(*_arguments: Any) -> Any:
        raise NameError("a typo")

    monkeypatch.setattr(devices, function, broken)

    with pytest.raises(NameError):
        list_known_displays(hass)
