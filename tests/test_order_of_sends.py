"""A send that came in earlier never replaces the picture of a later one."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.exceptions import HomeAssistantError

from custom_components.opendisplay_studio import (
    send_rules,
    sending,
    websocket_orientation,
)
from custom_components.opendisplay_studio.cache import RenderCache
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.sent_pictures import (
    SentPictures,
    async_watch_other_senders,
)

from .test_items import text
from .test_orientation_card import SEND_CARD
from .test_send_dashboard import (
    LatestWins,
    add_display,
    design,
    media_picture,
    send,
    upload_error,
)
from .test_unchanged_pictures import (
    UNCHANGED,
    HacsLatestWins,
    media,
    outside,
    without_confirmation,
)
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

# Which picture goes out is tested here, and not when.
pytestmark = pytest.mark.usefixtures("unpaced")

AGENDA_FRAME = {"x": 20, "y": 20, "width": 300, "height": 200}
REPLACED = {"status": "replaced"}
SENT = {"status": "unconfirmed"}
AGENDA_WITHOUT_SOURCE = {
    **widget_item("agenda", item_id="agenda", frame=AGENDA_FRAME),
    "name": "Agenda",
}


@dataclass
class Home:
    """Two displays whose uploads last, and drawings that can be held back."""

    hass: HomeAssistant
    studio: OpenDisplayStudioData
    displays: LatestWins
    hall: str
    kitchen: str
    # The picture of the last upload that arrived at each display.
    shown: dict[str, bytes | None] = field(default_factory=dict)
    held: dict[str, asyncio.Event] = field(default_factory=dict)
    failing: set[str] = field(default_factory=set)
    drawings: asyncio.Queue[str] = field(default_factory=asyncio.Queue)

    def __post_init__(self) -> None:
        """Note what arrives."""
        self.hass.services.async_register(
            "opendisplay",
            "upload_image",
            self._upload,
            supports_response=self.displays.supports_response,
        )

    async def _upload(self, call: ServiceCall) -> Any:
        token = call.data["image"]["media_content_id"].rpartition("sent-")[2]
        picture = self.studio.cache.get(token)
        arrived = len(self.displays.arrived)
        answer = await self.displays._upload(call)
        if len(self.displays.arrived) > arrived:
            self.shown[call.data["device_id"]] = picture
        return answer

    def hold(self, name: str) -> asyncio.Event:
        """Let the drawing of a dashboard, or of the card, wait for this."""
        self.held[name] = asyncio.Event()
        return self.held[name]

    async def begin_drawing(self, name: str) -> None:
        self.drawings.put_nowait(name)
        if name in self.held:
            await self.held[name].wait()
        if name in self.failing:
            raise OdlRenderError("no picture")

    async def save(self, name: str) -> str:
        """Save a dashboard that shows its own name, and return its ID."""
        value = design(name)
        value["items"].append(text(value=name))
        return str((await self.studio.dashboards.async_create(value))["id"])

    async def send(
        self, dashboard_id: str, *device_ids: str, force: bool = False
    ) -> dict[str, Any]:
        """Return what the action says about each display."""
        response = await send(self.hass, dashboard_id, *device_ids, force=force)
        return without_confirmation(response)

    async def begin_sending_to_both(
        self, *, force: bool = False
    ) -> asyncio.Task[dict[str, Any]]:
        """Send X, which still uploads to the hall and has the kitchen before it."""
        dashboard_id = await self.save("X")
        self.displays.finish(self.kitchen)
        task = self.hass.async_create_task(
            self.send(dashboard_id, self.hall, self.kitchen, force=force)
        )
        assert await self.displays.next_start() == self.hall
        return task

    async def begin_drawing_for_hall(
        self, dashboard_id: str, name: str
    ) -> tuple[asyncio.Task[dict[str, Any]], asyncio.Event]:
        """Send a dashboard, and return the event that its drawing waits for."""
        drawn = self.hold(name)
        task = self.hass.async_create_task(self.send(dashboard_id, self.hall))
        while await self.drawings.get() != name:
            pass
        return task, drawn

    async def begin_waiting(self, dashboard_id: str) -> asyncio.Task[dict[str, Any]]:
        """Send a picture that is on its way to the hall already."""
        async with self.one_waits():
            return self.hass.async_create_task(self.send(dashboard_id, self.hall))

    async def fail(self, sender: asyncio.Task[dict[str, Any]]) -> None:
        """Let the only upload to the hall fail, and the next ones arrive."""
        self.displays.error = upload_error()
        self.displays.finish(self.hall)
        with pytest.raises(HomeAssistantError):
            await sender

    @asynccontextmanager
    async def one_waits(self) -> AsyncIterator[None]:
        """End once a send has found the upload of its picture and waits for it."""
        found = asyncio.Event()
        running = SentPictures.running

        def note(sent_pictures: SentPictures, *arguments: str) -> Any:
            found.set()
            return running(sent_pictures, *arguments)

        with patch.object(SentPictures, "running", note):
            yield
            await found.wait()


async def stop(sender: asyncio.Task[dict[str, Any]]) -> None:
    """Stop the automation that sends."""
    sender.cancel()
    with pytest.raises(asyncio.CancelledError):
        await sender


@pytest.fixture(params=[LatestWins, HacsLatestWins], ids=["core", "hacs"])
def home(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    action: None,
    request: pytest.FixtureRequest,
    monkeypatch: pytest.MonkeyPatch,
) -> Home:
    async_watch_other_senders(hass)
    studio.cache = RenderCache(ttl_seconds=60, max_items=100)
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    value = Home(hass, studio, request.param(hass), hall, kitchen)
    draw_dashboard = sending.async_render_for_displays
    draw_card = websocket_orientation.async_draw_orientation_card

    async def dashboard(hass: HomeAssistant, stored: Any, **options: Any) -> Any:
        await value.begin_drawing(stored["name"])
        return await draw_dashboard(hass, stored, **options)

    async def card(*arguments: Any) -> bytes:
        await value.begin_drawing("card")
        return await draw_card(*arguments)

    monkeypatch.setattr(sending, "async_render_for_displays", dashboard)
    monkeypatch.setattr(websocket_orientation, "async_draw_orientation_card", card)
    return value


class TestAnUploadToAnotherDisplayTakesLong:
    @pytest.mark.parametrize("force", [False, True])
    async def test_a_later_picture_stays(
        self, hass: HomeAssistant, home: Home, *, force: bool
    ) -> None:
        older = await home.begin_sending_to_both(force=force)
        y = await home.save("Y")

        assert await home.send(y, home.kitchen) == {home.kitchen: SENT}
        home.displays.finish(home.hall)

        assert await older == {home.hall: SENT, home.kitchen: REPLACED}
        assert home.displays.started == [home.hall, home.kitchen]
        assert home.shown[home.kitchen] == await media_picture(hass, y)
        # Studio still knows that the display shows it.
        assert await home.send(y, home.kitchen) == {home.kitchen: UNCHANGED}

    async def test_a_later_one_that_cannot_be_drawn_loses_nothing(
        self, home: Home
    ) -> None:
        older = await home.begin_sending_to_both()
        home.failing.add("Y")
        with pytest.raises(HomeAssistantError):
            await home.send(await home.save("Y"), home.kitchen)
        home.displays.finish(home.hall)

        assert await older == {home.hall: SENT, home.kitchen: SENT}
        assert home.shown[home.kitchen] == home.shown[home.hall]

    async def test_a_later_one_that_failed_on_its_way_counts(self, home: Home) -> None:
        """It may have stopped halfway, and its sender was told."""
        older = await home.begin_sending_to_both()
        home.displays.error = upload_error()
        with pytest.raises(HomeAssistantError):
            await home.send(await home.save("Y"), home.kitchen)
        home.displays.finish(home.hall)

        assert await older == {home.hall: SENT, home.kitchen: REPLACED}
        assert home.displays.started == [home.hall, home.kitchen]

    async def test_another_sender_changes_no_order(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        older = await home.begin_sending_to_both()
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=home.kitchen, image=cat)
        home.displays.finish(home.hall)

        assert await older == {home.hall: SENT, home.kitchen: SENT}
        assert home.shown[home.kitchen] == home.shown[home.hall]


class TestADrawingTakesLong:
    async def test_the_editor_hears_of_the_newest_picture(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        hall = home.hall
        value = design("X", deviceId=hall)
        value["items"].append(AGENDA_WITHOUT_SOURCE)
        drawn = home.hold("X")
        home.displays.finish(hall)
        older = hass.async_create_task(call("send_to_device", dashboard=value))
        assert await home.drawings.get() == "X"
        y = await home.save("Y")
        await home.send(y, hall)
        drawn.set()
        response = await older

        assert response["success"]
        delivery = response["result"]["delivery"]
        assert (delivery["dashboardId"], delivery["dashboardName"]) == (y, "Y")
        # The display does not ask for a source: it never got that picture.
        assert response["result"]["sourcePrompts"] == []
        assert home.displays.started == [hall]
        assert home.shown[hall] == await media_picture(hass, y)

    async def test_the_editor_can_tell_two_sends_of_its_dashboard_apart(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        """The older one hears of an upload that is not its own, and still runs."""
        stored = await home.studio.dashboards.async_create(
            design("X", deviceId=home.hall)
        )
        value = {key: stored[key] for key in (*design("X"), "id")}
        drawn = home.hold("X")
        older = hass.async_create_task(call("send_to_device", dashboard=value))
        assert await home.drawings.get() == "X"
        del home.held["X"]
        newer = hass.async_create_task(home.send(stored["id"], home.hall))
        await home.displays.next_start()
        drawn.set()
        replaced = (await older)["result"]
        home.displays.finish(home.hall)
        await newer
        own = (await call("send_to_device", dashboard=value))["result"]

        assert replaced["isReplaced"] is True
        assert replaced["delivery"]["status"] == "sending"
        assert own["isReplaced"] is False
        assert own["delivery"]["status"] in {"unconfirmed", "delivered"}
        for answer in (replaced, own):
            assert answer["delivery"]["dashboardId"] == stored["id"]

    async def test_a_picture_that_the_display_has_is_unchanged(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        """The later dashboard has another name and the same pixels."""
        one, two = [
            (await home.studio.dashboards.async_create(design(name)))["id"]
            for name in ("One", "Two")
        ]
        drawn = home.hold("One")
        home.displays.finish(home.hall)
        older = hass.async_create_task(home.send(one, home.hall))
        assert await home.drawings.get() == "One"
        await home.send(two, home.hall)
        drawn.set()

        assert await older == {home.hall: UNCHANGED}
        assert home.displays.started == [home.hall]

    async def test_a_card_does_not_replace_a_later_dashboard(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        drawn = home.hold("card")
        home.displays.finish(home.hall)
        card = hass.async_create_task(call(SEND_CARD, device_id=home.hall))
        assert await home.drawings.get() == "card"
        x = await home.save("X")
        await home.send(x, home.hall)
        drawn.set()

        assert (await card)["success"]
        assert home.displays.started == [home.hall]
        assert home.shown[home.hall] == await media_picture(hass, x)

    async def test_a_dashboard_does_not_replace_a_later_card(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        # It goes out after the interval, so this test needs one.
        monkeypatch.setattr(sending, "decide", send_rules.decide)
        x = await home.save("X")
        drawn = home.hold("X")
        home.displays.finish(home.hall)
        older = hass.async_create_task(home.send(x, home.hall))
        assert await home.drawings.get() == "X"
        assert (await call(SEND_CARD, device_id=home.hall))["success"]
        drawn.set()

        assert (await older)[home.hall]["status"] == "waiting"
        assert home.displays.started == [home.hall]

    async def test_a_later_picture_that_was_there_already_stays(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        home.displays.finish(home.hall)
        await home.send(x, home.hall)
        older, drawn = await home.begin_drawing_for_hall(y, "Y")

        assert await home.send(x, home.hall) == {home.hall: UNCHANGED}
        drawn.set()

        assert await older == {home.hall: REPLACED}
        assert home.displays.started == [home.hall]
        assert home.shown[home.hall] == await media_picture(hass, x)

    async def test_a_later_send_that_waits_for_the_same_picture_keeps_it(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.send(x, home.hall))
        await home.displays.next_start()
        older, drawn = await home.begin_drawing_for_hall(y, "Y")
        async with home.one_waits():
            newest = hass.async_create_task(home.send(x, home.hall))
        drawn.set()

        async with asyncio.timeout(5):
            assert await older == {home.hall: REPLACED}
        home.displays.finish(home.hall)
        assert await first == {home.hall: SENT}
        assert await newest == {home.hall: UNCHANGED}
        assert home.displays.started == [home.hall]
        assert home.shown[home.hall] == await media_picture(hass, x)

    async def test_the_later_send_tries_again_if_that_picture_fails(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.send(x, home.hall))
        await home.displays.next_start()
        older, drawn = await home.begin_drawing_for_hall(y, "Y")
        async with home.one_waits():
            newest = hass.async_create_task(home.send(x, home.hall))
        drawn.set()
        async with asyncio.timeout(5):
            await older
        home.displays.error = upload_error()
        home.displays.finish(home.hall)

        with pytest.raises(HomeAssistantError):
            await first
        assert await newest == {home.hall: SENT}
        assert home.displays.started == [home.hall] * 2
        assert home.shown[home.hall] == await media_picture(hass, x)

    async def test_a_later_send_that_was_stopped_while_it_waited_does_not_count(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.send(x, home.hall))
        await home.displays.next_start()
        older, drawn = await home.begin_drawing_for_hall(y, "Y")
        await stop(await home.begin_waiting(x))
        await home.fail(first)
        drawn.set()

        assert await older == {home.hall: SENT}
        assert home.displays.started == [home.hall] * 2
        assert home.shown[home.hall] == await media_picture(hass, y)

    @pytest.mark.parametrize("sender", ["editor", "card", "action"])
    async def test_the_editor_hears_that_the_newest_picture_failed(
        self, hass: HomeAssistant, home: Home, call: Call, sender: str
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        drawn = home.hold("card" if sender == "card" else "X")
        dashboard = design("X", deviceId=home.hall)
        senders = {
            "editor": lambda: call("send_to_device", dashboard=dashboard),
            "card": lambda: call(SEND_CARD, device_id=home.hall),
            "action": lambda: home.send(x, home.hall),
        }
        older = hass.async_create_task(senders[sender]())
        await home.drawings.get()
        home.displays.error = upload_error()
        home.displays.finish(home.hall)
        with pytest.raises(HomeAssistantError) as failed:
            await home.send(y, home.hall)
        drawn.set()
        response = await older

        assert home.displays.started == [home.hall]
        if sender == "action":
            assert response == {home.hall: REPLACED}
        else:
            assert response["error"]["code"] == "send_failed"
            assert response["error"]["message"] == str(failed.value)


class TestSeveralWaitForTheSamePicture:
    async def test_only_the_latest_sends_if_that_picture_fails(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        x = await home.save("X")
        first = hass.async_create_task(home.send(x, home.hall))
        await home.displays.next_start()
        others = [await home.begin_waiting(x) for _ in range(3)]
        await home.fail(first)

        assert [(await other)[home.hall] for other in others] == [
            REPLACED,
            REPLACED,
            SENT,
        ]
        assert home.displays.started == [home.hall] * 2

    async def test_the_one_before_sends_if_the_latest_was_stopped(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        x = await home.save("X")
        first = hass.async_create_task(home.send(x, home.hall))
        await home.displays.next_start()
        second = await home.begin_waiting(x)
        await stop(await home.begin_waiting(x))
        await home.fail(first)

        assert await second == {home.hall: SENT}
        assert home.displays.started == [home.hall] * 2
        assert home.shown[home.hall] == await media_picture(hass, x)

    async def test_one_that_joins_the_new_attempt_is_unchanged(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        """The later send began to wait first, so it is also the first to go on."""
        x = await home.save("X")
        first = hass.async_create_task(home.send(x, home.hall))
        await home.displays.next_start()
        second, drawn = await home.begin_drawing_for_hall(x, "X")
        del home.held["X"]
        third = await home.begin_waiting(x)
        async with home.one_waits():
            drawn.set()
        await home.fail(first)

        assert await third == {home.hall: SENT}
        assert await second == {home.hall: UNCHANGED}
        assert home.displays.started == [home.hall] * 2
