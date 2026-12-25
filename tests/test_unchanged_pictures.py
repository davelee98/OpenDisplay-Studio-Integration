"""A display that already shows a picture does not get it again."""

from __future__ import annotations

import asyncio
import logging
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.core import SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component

from custom_components.opendisplay_studio import devices
from custom_components.opendisplay_studio.const import DOMAIN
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

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

UNCHANGED = {"status": "unchanged"}
SENSOR = "sensor.hall"


@pytest.fixture
def watched(hass: HomeAssistant, action: None) -> None:
    """The action, and Studio noticing other senders, as after its setup."""
    async_watch_other_senders(hass)


@pytest.fixture(params=[None, "delivered"], ids=["core", "hacs"])
def uploads(
    hass: HomeAssistant, watched: None, request: pytest.FixtureRequest
) -> Uploads:
    """Both OpenDisplay integrations: one says nothing, the other `delivered`."""
    return Uploads(hass, request.param)


@pytest.fixture
def hacs(hass: HomeAssistant, watched: None) -> Uploads:
    return Uploads(hass, "delivered")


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
    """Send to one display and return what the action says about it."""
    response = await send(hass, dashboard_id, *device_ids, **options)
    [result] = response["results"].values()
    assert result.keys() == {"status"}
    return str(result["status"])


async def outside(hass: HomeAssistant, action: str, **data: Any) -> None:
    """Call an action of OpenDisplay as an automation of the user does."""
    await hass.services.async_call("opendisplay", action, data, blocking=True)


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
        assert await send(hass, dashboard["id"]) == {"results": {hall: UNCONFIRMED}}

        caplog.clear()
        assert await send(hass, dashboard["id"]) == {"results": {hall: UNCHANGED}}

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

        assert response == {
            "results": {hall: UNCONFIRMED, kitchen: UNCHANGED, office: UNCONFIRMED}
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
            assert response["result"] == {"sourcePrompts": []}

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
        hacs: Uploads,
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
        hacs: Uploads,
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
        assert await status(hass, dashboard["id"]) == "unchanged"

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

        assert not studio.sent_pictures._accepted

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
        assert await status(hass, dashboard["id"]) == "unchanged"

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

    async def test_a_drawing_that_lands_after_studios_picture(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hacs: Uploads,
        hall: str,
    ) -> None:
        """It was called before, so only the image entity tells."""
        entity = er.async_get(hass).async_get_or_create(
            "image", "opendisplay", "hall-display_content", device_id=hall
        )
        other = er.async_get(hass).async_get_or_create(
            "sensor", "opendisplay", "hall-battery", device_id=hall
        )
        hass.states.async_set(entity.entity_id, "2026-12-24T10:00:00+00:00")
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])

        hass.states.async_set(other.entity_id, "50")
        hass.states.async_set(
            entity.entity_id, "2026-12-24T10:00:00+00:00", {"last_error": "timeout"}
        )
        assert await status(hass, dashboard["id"]) == "unchanged"

        hass.states.async_set(entity.entity_id, "2026-12-24T10:01:00+00:00")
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

        [hall] = hass.data[DOMAIN].sent_pictures._accepted
        await outside(
            hass, "upload_image", device_id=hall, image=media("local/cat.png")
        )

        assert await status(hass, dashboard["id"]) == "unconfirmed"


@pytest.mark.usefixtures("watched")
class TestAtTheSameTime:
    @pytest.fixture
    def displays(self, hass: HomeAssistant) -> LatestWins:
        return LatestWins(hass)

    @pytest.fixture
    async def twice(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        displays: LatestWins,
        hall: str,
    ) -> tuple[asyncio.Task[str], asyncio.Task[str]]:
        """Two sends of one picture. The first uploads, the second waits for it."""
        dashboard_id = (await save(studio, deviceId=hall))["id"]
        first = hass.async_create_task(status(hass, dashboard_id))
        await displays.next_start()
        second = hass.async_create_task(status(hass, dashboard_id))
        await self.waits(studio, hall)
        return first, second

    async def waits(self, studio: OpenDisplayStudioData, device_id: str) -> None:
        """Return once a send waits for the upload to a display."""
        for _ in range(500):
            if studio.sent_pictures._running[device_id].ended._waiters:
                return
            await asyncio.sleep(0.01)
        pytest.fail("Nothing waits for the upload")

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
        await self.waits(studio, hall)
        displays.finish(hall)
        assert await forced == "unconfirmed"
        assert await second == "unchanged"
        assert displays.started == [hall, hall]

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
