"""A display that already shows a picture does not get it again."""

from __future__ import annotations

import asyncio
import logging
from copy import deepcopy
from typing import TYPE_CHECKING, Any, override

import pytest
from homeassistant.core import SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component

from custom_components.opendisplay_studio import devices, sending, sent_pictures
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.sent_pictures import (
    SentPictures,
    async_watch_other_senders,
)

from .test_items import text
from .test_send_dashboard import (
    PORTRAIT,
    SMALL,
    UNCONFIRMED,
    LatestWins,
    Uploads,
    add_display,
    design,
    entry_of,
    save,
    send,
    upload_error,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

# Which picture goes out is tested here, and not when.
pytestmark = pytest.mark.usefixtures("unpaced")

UNCHANGED = {"status": "unchanged"}
SENSOR = "sensor.hall"


class Clock:
    """The time by which Studio judges how long ago another sender called."""

    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture(autouse=True)
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    value = Clock()
    monkeypatch.setattr(sent_pictures, "monotonic", value, raising=False)
    return value


@pytest.fixture
def drawn(monkeypatch: pytest.MonkeyPatch) -> asyncio.Queue[None]:
    """
    Gets an entry for each dashboard that was drawn to be sent.

    Whoever reads it goes on after the send has uploaded or begun to wait, because the
    send does that in the same step.
    """
    queue: asyncio.Queue[None] = asyncio.Queue()
    draw = sending.async_render_for_displays

    async def tell(*arguments: Any, **options: Any) -> Any:
        rendered = await draw(*arguments, **options)
        queue.put_nowait(None)
        return rendered

    monkeypatch.setattr(sending, "async_render_for_displays", tell)
    return queue


@pytest.fixture
def watched(hass: HomeAssistant, action: None) -> None:
    """The action, and Studio noticing other senders, as after its setup."""
    async_watch_other_senders(hass)


class HacsUploads(Uploads):
    """OpenDisplay from HACS: it answers, and its image entity tells of each picture."""

    def __init__(self, hass: HomeAssistant) -> None:
        super().__init__(hass, "delivered")
        # Whether the image entities are enabled and available.
        self.has_image_entities = True
        # Whether a picture that was queued before still waits for a display.
        self.has_queued_picture = False

    @override
    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        answer = await super()._upload(call)
        if self.has_image_entities:
            tell_of_picture(
                call, f"picture {len(self.calls)}", pending=self.has_queued_picture
            )
        return answer


class HacsLatestWins(LatestWins):
    """The same for uploads that take time: a replaced one says so."""

    supports_response = SupportsResponse.OPTIONAL

    @override
    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        if not await super()._upload(call):
            return {"status": "superseded"}
        tell_of_picture(call, f"picture {len(self.arrived)}")
        return {"status": "delivered"}


@pytest.fixture(params=[Uploads, HacsUploads], ids=["core", "hacs"])
def uploads(
    hass: HomeAssistant, watched: None, request: pytest.FixtureRequest
) -> Uploads:
    """Both OpenDisplay integrations. Home Assistant's own one says nothing."""
    stand_in: Uploads = request.param(hass)
    return stand_in


@pytest.fixture
def hacs(hass: HomeAssistant, watched: None) -> HacsUploads:
    return HacsUploads(hass)


@pytest.fixture
def hall(hass: HomeAssistant) -> str:
    return add_display(hass, "Hall")


async def save_reading(studio: OpenDisplayStudioData, **display: Any) -> str:
    """Save a dashboard that shows the state of an entity and return its ID."""
    value = design(**display)
    value["items"].append(
        {**text(), "expressions": {"value": f"{{{{ states('{SENSOR}') }}}}"}}
    )
    return str((await studio.dashboards.async_create(value))["id"])


async def status(
    hass: HomeAssistant, dashboard_id: str, *device_ids: str, **options: Any
) -> str:
    """
    Send to one display and return whether the action sent or skipped the picture.

    That OpenDisplay from HACS confirms one is tested in `test_delivery_status.py`.
    """
    response = await send(hass, dashboard_id, *device_ids, **options)
    [result] = without_confirmation(response).values()
    assert result.keys() == {"status"}
    return str(result["status"])


def without_confirmation(response: dict[str, Any]) -> dict[str, Any]:
    """Return what the action says about each display, alike for both integrations."""
    return {
        device_id: UNCONFIRMED if result == {"status": "delivered"} else result
        for device_id, result in response["results"].items()
    }


async def outside(hass: HomeAssistant, action: str, **data: Any) -> None:
    """Call an action of OpenDisplay as an automation of the user does."""
    await hass.services.async_call("opendisplay", action, data, blocking=True)


def add_image_entity(hass: HomeAssistant, device_id: str) -> str:
    """Add the entity that OpenDisplay from HACS has for the last picture."""
    return (
        er.async_get(hass)
        .async_get_or_create(
            "image", "opendisplay", f"{device_id}-content", device_id=device_id
        )
        .entity_id
    )


def tell_of_picture(call: ServiceCall, state: str, *, pending: bool = False) -> None:
    """Change the image entity as OpenDisplay from HACS does for each picture."""
    entity_id = add_image_entity(call.hass, call.data["device_id"])
    call.hass.states.async_set(entity_id, state, {"pending": pending})


def fail(*_arguments: Any) -> Any:
    raise ValueError("broken http://homeassistant.local/?authSig=t0ken")


def media(identifier: str) -> dict[str, str]:
    return {
        "media_content_id": f"media-source://{identifier}",
        "media_content_type": "image/png",
    }


class TestTheSamePicture:
    async def test_it_is_sent_once(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        uploads: Uploads,
        hall: str,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        dashboard = await save(hass.data[DOMAIN], deviceId=hall)
        stored = deepcopy(hass_storage)
        response = await send(hass, dashboard["id"])
        assert without_confirmation(response) == {hall: UNCONFIRMED}

        caplog.clear()
        assert (await send(hass, dashboard["id"]))["results"] == {hall: UNCHANGED}

        assert uploads.displays == [hall]
        assert hass_storage == stored
        assert not [r for r in caplog.records if r.levelno > logging.INFO]

    async def test_a_changed_entity_changes_it_there_and_back(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        dashboard_id = await save_reading(studio, deviceId=hall)
        statuses = []
        for state in ("one", "two", "two", "one"):
            hass.states.async_set(SENSOR, state)
            statuses.append(await status(hass, dashboard_id))

        assert statuses == ["unconfirmed", "unconfirmed", "unchanged", "unconfirmed"]
        assert len(uploads.calls) == 3

    async def test_two_dashboards_with_equal_pixels_are_the_same(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        one, two = await save(studio, "One"), await save(studio, "Two")

        assert await status(hass, one["id"], hall) == "unconfirmed"
        assert await status(hass, two["id"], hall) == "unchanged"
        assert uploads.displays == [hall]

    async def test_every_display_is_judged_by_itself(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        kitchen, office = add_display(hass, "Kitchen"), add_display(hass, "Office")
        dashboard = await save(studio)
        await send(hass, dashboard["id"], kitchen)
        uploads.calls.clear()

        response = await send(hass, dashboard["id"], hall, kitchen, office)

        assert without_confirmation(response) == {
            hall: UNCONFIRMED,
            kitchen: UNCHANGED,
            office: UNCONFIRMED,
        }
        assert uploads.displays == [hall, office]

    @pytest.mark.parametrize("problem", ["size", "upload", "unknown"])
    async def test_beside_a_display_that_fails(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
        problem: str,
    ) -> None:
        dashboard = await save(studio)
        await send(hass, dashboard["id"], hall)
        bad = "Bad"
        if problem != "unknown":
            bad = add_display(hass, "Bad", *([SMALL] if problem == "size" else []))
        uploads.errors[bad] = upload_error()
        uploads.calls.clear()

        with pytest.raises(HomeAssistantError, match="Bad") as caught:
            await send(hass, dashboard["id"], hall, bad)

        assert "Hall" not in str(caught.value).replace("Hall view", "")
        assert hall not in uploads.displays

    @pytest.mark.usefixtures("uploads")
    async def test_a_display_that_is_gone_is_an_error_all_the_same(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hall: str,
    ) -> None:
        dashboard = await save(studio)
        await send(hass, dashboard["id"], hall)
        entry_of(hass, hall).runtime_data = None

        with pytest.raises(HomeAssistantError, match='"Hall" is not available'):
            await send(hass, dashboard["id"], hall)

    @pytest.mark.usefixtures("uploads")
    async def test_a_new_start_of_home_assistant_sends_it_once_more(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hall: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        studio.sent_pictures = SentPictures()

        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"


class TestSendingItAnyway:
    async def test_force_sends_and_is_remembered(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)

        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"], force=True) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"
        assert uploads.displays == [hall, hall]

    async def test_the_editor_always_sends_and_is_remembered(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
        call: Call,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        draft = {**dashboard, "status": "draft"}

        for _ in range(2):
            response = await call("send_to_device", dashboard=draft)
            assert response["result"]["sourcePrompts"] == []

        assert uploads.displays == [hall, hall]
        assert await status(hass, dashboard["id"]) == "unchanged"

    async def test_other_settings_of_the_upload(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        monkeypatch.setattr(
            devices, "UPLOAD_SETTINGS", {"rotation": 0, "refresh_mode": "fast"}
        )

        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert uploads.calls[-1].data["refresh_mode"] == "fast"

    @pytest.mark.usefixtures("loadable", "watched")
    async def test_a_display_that_was_turned_round(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        turned = add_display(hass, "Turned", turned_by=90)
        width, height = PORTRAIT
        dashboard = await save(studio, width=width, height=height)
        displays = LatestWins(hass)
        await displays.load(hass, turned)
        displays.finish(turned)
        await send(hass, dashboard["id"], turned)
        entry = entry_of(hass, turned)

        assert await hass.config_entries.async_reload(entry.entry_id)
        assert await status(hass, dashboard["id"], turned) == "unchanged"

        entry.runtime_data.device_config.displays[0].rotation_enum = 270
        assert await hass.config_entries.async_reload(entry.entry_id)
        assert await status(hass, dashboard["id"], turned) == "unconfirmed"


class TestAPictureThatMayNotHaveArrived:
    @pytest.mark.parametrize("answer", ["queued", "superseded", "something new"])
    async def test_an_answer_other_than_delivered(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hacs: HacsUploads,
        hall: str,
        answer: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        hacs.status = answer

        for _ in range(2):
            assert await status(hass, dashboard["id"]) == "unconfirmed"

        assert hacs.displays == [hall, hall]

    async def test_an_error(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        uploads.errors[hall] = upload_error()
        with pytest.raises(HomeAssistantError):
            await send(hass, dashboard["id"])
        uploads.errors.clear()

        assert await status(hass, dashboard["id"]) == "unconfirmed"

    @pytest.mark.parametrize("problem", ["error", "queued"])
    async def test_it_takes_the_picture_before_it_with_it(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hacs: HacsUploads,
        hall: str,
        problem: str,
    ) -> None:
        dashboard_id = await save_reading(studio, deviceId=hall)
        hass.states.async_set(SENSOR, "first")
        await send(hass, dashboard_id)

        hass.states.async_set(SENSOR, "second")
        if problem == "error":
            hacs.errors[hall] = upload_error()
            with pytest.raises(HomeAssistantError):
                await send(hass, dashboard_id)
            hacs.errors.clear()
        else:
            hacs.status = problem
            await send(hass, dashboard_id)
            hacs.status = "delivered"

        hass.states.async_set(SENSOR, "first")
        assert await status(hass, dashboard_id) == "unconfirmed"

    @pytest.mark.usefixtures("loadable", "watched")
    async def test_an_upload_that_a_reload_stops(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        displays = LatestWins(hass)
        await displays.load(hass, hall)
        sender = hass.async_create_task(send(hass, dashboard["id"]))
        await displays.next_start()
        assert await hass.config_entries.async_reload(entry_of(hass, hall).entry_id)
        with pytest.raises(HomeAssistantError, match="reloaded"):
            await sender
        displays.finish(hall)

        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert displays.arrived == [hall]


class TestAnErrorOfStudioItself:
    """Studio must neither wait for ever nor leave out the other displays."""

    @pytest.mark.parametrize("fails", [False, True])
    async def test_while_it_notes_how_an_upload_ended(
        self,
        hass: HomeAssistant,
        uploads: Uploads,
        hall: str,
        monkeypatch: pytest.MonkeyPatch,
        *,
        fails: bool,
    ) -> None:
        dashboard = await save(hass.data[DOMAIN], deviceId=hall)
        with monkeypatch.context() as broken:
            broken.setattr(devices, "image_states", fail)
            if fails:
                uploads.errors[hall] = upload_error()
                with pytest.raises(HomeAssistantError, match="Failed to upload"):
                    await send(hass, dashboard["id"])
                uploads.errors.clear()
            else:
                assert await status(hass, dashboard["id"]) == "unconfirmed"

        async with asyncio.timeout(3):
            assert await status(hass, dashboard["id"]) == "unconfirmed"
            assert await status(hass, dashboard["id"]) == "unchanged"

    @pytest.mark.parametrize("module", [sending, devices])
    async def test_before_an_upload(
        self,
        hass: HomeAssistant,
        uploads: Uploads,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
        module: Any,
    ) -> None:
        bad, kitchen = add_display(hass, "Bad"), add_display(hass, "Kitchen")
        dashboard = await save(hass.data[DOMAIN])
        key = devices.picture_key

        def fail_for_one(hass: HomeAssistant, device_id: str, digest: str) -> str:
            return fail() if device_id == bad else key(hass, device_id, digest)

        monkeypatch.setattr(module, "picture_key", fail_for_one)

        with pytest.raises(HomeAssistantError, match='display "Bad"') as caught:
            await send(hass, dashboard["id"], bad, kitchen)

        assert "Kitchen" not in str(caught.value)
        assert uploads.displays == [kitchen]
        assert "ValueError: broken <address>" in caplog.text
        assert "t0ken" not in f"{caught.value} {caplog.text}"


class TestAnotherSender:
    @pytest.fixture
    def drawcustom(self, hass: HomeAssistant) -> None:
        async def draw(_call: Any) -> dict[str, Any]:
            return {"status": "delivered"}

        hass.services.async_register(
            "opendisplay", "drawcustom", draw, supports_response=SupportsResponse.ONLY
        )

    async def draw(self, hass: HomeAssistant, **data: Any) -> None:
        await hass.services.async_call(
            "opendisplay", "drawcustom", data, blocking=True, return_response=True
        )

    @pytest.mark.parametrize("own_media", [False, True])
    async def test_an_upload_of_the_user(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
        *,
        own_media: bool,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        identifier = f"{DOMAIN}/{dashboard['id']}" if own_media else "local/cat.png"

        await outside(hass, "upload_image", device_id=hall, image=media(identifier))

        assert len(uploads.calls) == 2, "Studio sends nothing by itself"
        assert await status(hass, dashboard["id"]) == "unconfirmed"

    @pytest.mark.usefixtures("uploads")
    async def test_an_upload_of_a_web_address(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hall: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        hass.services.async_register("opendisplay", "upload_image", lambda _call: None)

        address = "http://example.com/cat.png"
        await outside(hass, "upload_image", device_id=hall, image=address)

        Uploads(hass)
        assert await status(hass, dashboard["id"]) == "unconfirmed"

    @pytest.mark.usefixtures("drawcustom")
    @pytest.mark.parametrize("form", ["text", "list", "label", "area", "nothing"])
    async def test_a_drawing_of_the_user(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
        form: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        target = {
            "text": {"device_id": hall},
            "list": {"device_id": ["another", hall]},
            "label": {"device_id": ["another"], "label_id": ["downstairs"]},
            "area": {"area_id": "hall"},
            "nothing": {},
        }[form]

        await self.draw(hass, payload=[], **target)

        assert uploads.displays == [hall], "Studio sends nothing by itself"
        assert await status(hass, dashboard["id"]) == "unconfirmed"

    @pytest.mark.usefixtures("drawcustom")
    async def test_calls_that_change_nothing_on_this_display(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        for domain, name in (("opendisplay", "activate_led"), ("test", "upload_image")):
            hass.services.async_register(domain, name, lambda _call: None)

        await self.draw(hass, payload=[], device_id=kitchen)
        await outside(
            hass, "upload_image", device_id=kitchen, image=media("local/cat.png")
        )
        await outside(hass, "activate_led", device_id=hall)
        await hass.services.async_call("test", "upload_image", {"device_id": hall})

        assert await status(hass, dashboard["id"]) == "unchanged"
        assert uploads.displays == [hall, kitchen]

    @pytest.mark.usefixtures("watched")
    @pytest.mark.parametrize("named", [True, False])
    async def test_a_slow_call_may_land_after_studios_picture(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        clock: Clock,
        hall: str,
        *,
        named: bool,
    ) -> None:
        """Nothing tells when it lands, so repeats go out until it must have ended."""
        dashboard = await save(studio, deviceId=hall)
        displays = LatestWins(hass)
        displays.finish(hall)
        end = asyncio.Event()

        async def draw_slowly(_call: Any) -> None:
            await end.wait()

        hass.services.async_register("opendisplay", "drawcustom", draw_slowly)
        target = {"device_id": hall} if named else {"label_id": "downstairs"}
        slow = hass.async_create_task(outside(hass, "drawcustom", **target))

        assert await status(hass, dashboard["id"]) == "unconfirmed"
        clock.now += 299
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        end.set()
        await slow
        clock.now += 1
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"

    @pytest.mark.usefixtures("hacs")
    async def test_an_image_entity_may_miss_a_slow_call_that_landed(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        clock: Clock,
        hall: str,
    ) -> None:
        """It hears of a picture at the end, and never if the call is stopped before."""
        hass.services.async_register("opendisplay", "drawcustom", lambda _call: None)
        await outside(hass, "drawcustom", device_id=hall)
        dashboard = await save(studio, deviceId=hall)

        clock.now += 299
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        clock.now += 1
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"

    @pytest.mark.parametrize("state", [None, "unknown", "unavailable"])
    async def test_without_its_image_entity_the_hacs_version_gets_every_send(
        self,
        hass: HomeAssistant,
        hacs: HacsUploads,
        clock: Clock,
        hall: str,
        state: str | None,
    ) -> None:
        """A picture queued before can still land on a newer one, at any time."""
        hacs.has_image_entities = False
        entity_id = add_image_entity(hass, hall)
        if state is not None:
            hass.states.async_set(entity_id, state)
        dashboard_id = await save_reading(hass.data[DOMAIN], deviceId=hall)
        hass.states.async_set(SENSOR, "queued")
        hacs.status = "queued"
        await send(hass, dashboard_id)
        clock.now += 3600

        hass.states.async_set(SENSOR, "newer")
        hacs.status = "delivered"
        assert await status(hass, dashboard_id) == "unconfirmed"
        # The queued picture lands here, and nothing tells.
        assert await status(hass, dashboard_id) == "unconfirmed"
        assert len(hacs.calls) == 3

    async def test_a_picture_that_still_waits_for_the_display_can_land_later(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hacs: HacsUploads,
        hall: str,
    ) -> None:
        """It can also fail after it landed, and then the entity keeps its time."""
        dashboard = await save(studio, deviceId=hall)
        hacs.has_queued_picture = True
        await send(hass, dashboard["id"])
        assert await status(hass, dashboard["id"]) == "unconfirmed"

        hacs.has_queued_picture = False
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"

    async def test_studios_own_address_used_again(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hall: str,
    ) -> None:
        """An automation can find it in a trace and use it for another picture."""
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])

        await outside(hass, "upload_image", **uploads.calls[0].data)

        assert await status(hass, dashboard["id"]) == "unconfirmed"

    async def test_a_drawing_that_lands_after_studios_picture(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hacs: HacsUploads,
        hall: str,
    ) -> None:
        """It was called before, so only the image entity tells."""
        entity_id = add_image_entity(hass, hall)
        other = er.async_get(hass).async_get_or_create(
            "sensor", "opendisplay", "hall-battery", device_id=hall
        )
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])

        hass.states.async_set(other.entity_id, "50")
        hass.states.async_set(entity_id, "picture 1", {"last_error": "timeout"})
        assert await status(hass, dashboard["id"]) == "unchanged"

        hass.states.async_set(entity_id, "picture of another sender")
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"
        assert hacs.displays == [hall, hall]

    @pytest.mark.usefixtures("enable_custom_integrations")
    async def test_the_integration_listens_from_its_setup_on(
        self, hass: HomeAssistant
    ) -> None:
        assert await async_setup_component(hass, DOMAIN, {})
        dashboard = await save(hass.data[DOMAIN], deviceId=add_display(hass, "Hall"))
        Uploads(hass)
        await send(hass, dashboard["id"])
        assert await status(hass, dashboard["id"]) == "unchanged"

        hall = dashboard["display"]["deviceId"]
        await outside(
            hass, "upload_image", device_id=hall, image=media("local/cat.png")
        )

        assert await status(hass, dashboard["id"]) == "unconfirmed"


@pytest.mark.usefixtures("watched")
class TestAtTheSameTime:
    @pytest.fixture(params=[LatestWins, HacsLatestWins], ids=["core", "hacs"])
    def displays(
        self, hass: HomeAssistant, request: pytest.FixtureRequest
    ) -> LatestWins:
        stand_in: LatestWins = request.param(hass)
        return stand_in

    @pytest.fixture
    async def twice(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,  # noqa: ARG002 - the uploads need it
        drawn: asyncio.Queue[None],
        hall: str,
    ) -> tuple[asyncio.Task[str], asyncio.Task[str]]:
        """Two sends of one picture. The first uploads, the second waits for it."""
        dashboard_id = (await save(studio, deviceId=hall))["id"]
        first = hass.async_create_task(status(hass, dashboard_id))
        await drawn.get()
        second = hass.async_create_task(status(hass, dashboard_id))
        await drawn.get()
        return first, second

    async def test_the_same_picture_twice_is_one_upload(
        self,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        displays.finish(hall)

        assert await asyncio.gather(*twice) == ["unconfirmed", "unchanged"]
        assert displays.started == [hall]
        assert displays.arrived == [hall]

    async def test_if_the_first_fails_the_second_sends(
        self,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        first, second = twice
        displays.error = upload_error()
        displays.finish(hall)
        with pytest.raises(HomeAssistantError):
            await first

        assert await second == "unconfirmed"
        assert displays.started == [hall, hall]
        assert displays.arrived == [hall]

    async def test_stopping_the_one_that_waits_leaves_the_upload_alone(
        self,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        first, second = twice
        second.cancel()
        with pytest.raises(asyncio.CancelledError):
            await second
        displays.finish(hall)

        assert await first == "unconfirmed"
        assert displays.arrived == [hall]

    async def test_stopping_the_first_still_ends_the_wait(
        self,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        first, second = twice
        first.cancel()
        with pytest.raises(asyncio.CancelledError):
            await first
        displays.finish(hall)

        assert await second == "unchanged"
        assert displays.arrived == [hall]

    async def test_a_picture_newer_than_both_stays(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        newer_id = await save_reading(studio, deviceId=hall)
        newer = hass.async_create_task(status(hass, newer_id))

        assert await asyncio.gather(*twice) == ["unconfirmed", "unconfirmed"]
        assert displays.started == [hall, hall]
        displays.finish(hall)
        assert await newer == "unconfirmed"
        assert await status(hass, newer_id) == "unchanged"

    async def test_force_starts_over(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        first, second = twice
        [dashboard] = studio.dashboards.list()
        forced = hass.async_create_task(status(hass, dashboard["id"], force=True))

        assert await first == "unconfirmed"
        displays.finish(hall)
        assert await forced == "unconfirmed"
        assert await second == "unchanged"
        assert displays.started == [hall, hall]

    async def test_if_the_first_fails_only_the_latest_of_the_others_sends(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,
        drawn: asyncio.Queue[None],
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        first, second = twice
        [dashboard] = studio.dashboards.list()
        third = hass.async_create_task(status(hass, dashboard["id"]))
        await drawn.get()
        displays.error = upload_error()
        displays.finish_one(0)
        with pytest.raises(HomeAssistantError):
            await first
        await displays.next_start()
        await displays.next_start()
        displays.finish_one(1)

        assert await asyncio.gather(second, third) == ["replaced", "unconfirmed"]
        assert len(displays.started) == 2

    @pytest.mark.parametrize("fails", [False, True])
    async def test_a_newer_picture_that_starts_as_the_first_ends_stays(
        self,
        hass: HomeAssistant,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
        *,
        fails: bool,
    ) -> None:
        """It starts before the one that waits hears of the end."""
        first, second = twice
        newer = []

        def start_newer() -> None:
            upload = devices.async_send_to_device(hass, hall, b"newer")
            newer.append(hass.async_create_task(upload))
            displays.finish(hall)

        displays.when_one_ends = start_newer
        displays.error = upload_error() if fails else None
        displays.finish_one(0)

        results = await asyncio.gather(first, second, return_exceptions=True)
        await newer[0]
        assert displays.started == [hall, hall]
        if fails:
            assert [str(result) for result in results] == [
                (
                    'Sending to the display "Hall" failed: '
                    "Failed to upload image to the display"
                )
            ] * 2
        else:
            assert results == ["unconfirmed", "unconfirmed"]

    async def test_a_failure_is_told_although_another_sender_called(
        self,
        hass: HomeAssistant,
        displays: LatestWins,
        hall: str,
        twice: tuple[asyncio.Task[str], asyncio.Task[str]],
    ) -> None:
        hass.services.async_register("opendisplay", "drawcustom", lambda _call: None)
        await outside(hass, "drawcustom", device_id=hall)
        displays.error = upload_error()
        displays.finish(hall)

        for sender in twice:
            with pytest.raises(HomeAssistantError, match="Failed to upload"):
                await sender
        assert displays.started == [hall]

    async def test_a_call_of_another_sender_during_an_upload(
        self,
        hass: HomeAssistant,
        displays: LatestWins,
        drawn: asyncio.Queue[None],
        clock: Clock,
        hall: str,
    ) -> None:
        """It is newer than the upload, so a later send neither waits nor is skipped."""
        hass.states.async_set(add_image_entity(hass, hall), "2026-12-24T10:00:00+00:00")
        hass.services.async_register("opendisplay", "drawcustom", lambda _call: None)
        dashboard = await save(hass.data[DOMAIN], deviceId=hall)
        first = hass.async_create_task(status(hass, dashboard["id"]))
        await drawn.get()
        await outside(hass, "drawcustom", device_id=hall)
        second = hass.async_create_task(status(hass, dashboard["id"]))
        await displays.next_start()
        await displays.next_start()
        assert await first == "unconfirmed"
        await outside(hass, "drawcustom", device_id=hall)
        displays.finish(hall)
        assert await second == "unconfirmed"

        clock.now += 300
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"

    async def test_two_uploads_side_by_side_leave_it_open_which_one_stays(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,
        hall: str,
    ) -> None:
        """OpenDisplay lets two run at once that replaced the same older one."""
        dashboard = await save(studio, deviceId=hall)
        oldest = hass.async_create_task(
            devices.async_send_to_device(hass, hall, b"oldest")
        )
        await displays.next_start()
        # The end of the oldest upload takes one more step, and both begin before it.
        render = await async_render_dashboard(hass, dashboard, for_device=True)
        older, newest = (
            hass.async_create_task(devices.async_send_to_device(hass, hall, png))
            for png in (b"older", render.picture.png)
        )
        await displays.next_start()
        await displays.next_start()
        await oldest

        displays.finish_one(2)
        await newest
        displays.finish_one(1)
        await older

        displays.finish(hall)
        assert await status(hass, dashboard["id"]) == "unconfirmed"
        assert await status(hass, dashboard["id"]) == "unchanged"

    @pytest.mark.parametrize("newer_is_studio", [False, True])
    async def test_the_end_of_a_replaced_picture_is_not_remembered(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,
        hall: str,
        *,
        newer_is_studio: bool,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        first = hass.async_create_task(status(hass, dashboard["id"]))
        await displays.next_start()

        if newer_is_studio:
            newer_id = await save_reading(studio, deviceId=hall)
            newer = hass.async_create_task(send(hass, newer_id))
        else:
            newer = hass.async_create_task(
                outside(hass, "upload_image", device_id=hall, image=media("local/cat"))
            )
        # Home Assistant's own integration says the same about a replaced picture.
        assert await first == "unconfirmed"
        displays.finish(hall)
        await newer

        assert await status(hass, dashboard["id"]) == "unconfirmed"
