"""A card with a number in each corner tells which way up a display hangs."""

from __future__ import annotations

from io import BytesIO
from typing import TYPE_CHECKING, Any, Final

import pytest
from PIL import Image, ImageOps

from custom_components.opendisplay_studio import sending, websocket_orientation
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.devices import list_display_devices
from custom_components.opendisplay_studio.orientation_card import (
    async_draw_orientation_card,
    orientation_card,
)
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.sent_pictures import async_watch_other_senders

from .test_configured_rotation import add_display as add_panel
from .test_configured_rotation import catch_uploads, dashboard_for, panel_config
from .test_rotation import black_corner, use_services
from .test_send_dashboard import (
    FAILED,
    LANDSCAPE,
    PORTRAIT,
    SMALL,
    Uploads,
    add_display,
    download_error,
    entry_of,
    save,
    send,
    upload_error,
)
from .test_unchanged_pictures import HacsUploads

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Box = tuple[int, int, int, int]

SEND_CARD: Final = "send_orientation_card"
BLACK: Final = (0, 0, 0)
WHITE: Final = (255, 255, 255)
SIZES: Final = [(64, 64), SMALL, (128, 296), (480, 224), LANDSCAPE, PORTRAIT, (64, 640)]
# The number the user reads at the top left, and the rotation that Studio sets for it.
# `rotationForNumber` in `dashboards.ts` has the same answers.
ANSWERS: Final = {1: 0, 2: 90, 3: 180, 4: 270}


@pytest.fixture(params=[Uploads, HacsUploads], ids=["core", "hacs"])
def uploads(
    hass: HomeAssistant, action: None, request: pytest.FixtureRequest
) -> Uploads:
    """Both OpenDisplay integrations, with Studio noticing what others send."""
    async_watch_other_senders(hass)
    stand_in: Uploads = request.param(hass)
    return stand_in


@pytest.fixture
def hall(hass: HomeAssistant) -> str:
    return add_display(hass, "Hall")


def picture(png: bytes) -> Image.Image:
    with Image.open(BytesIO(png)) as image:
        return image.convert("RGB")


def ink_box(image: Image.Image) -> Box:
    box = ImageOps.invert(image.convert("L")).getbbox()
    assert box is not None
    return box


def corner_of(box: Box, size: tuple[int, int]) -> str:
    """Return the corner whose quarter of the picture holds the whole box."""
    width, height = size
    left, top, right, bottom = box
    assert right <= width / 2 or left >= width / 2
    assert bottom <= height / 2 or top >= height / 2
    row = "top" if bottom <= height / 2 else "bottom"
    column = "left" if right <= width / 2 else "right"
    return f"{row}-{column}"


async def drawn_numbers(
    hass: HomeAssistant, size: tuple[int, int]
) -> dict[int, Image.Image]:
    """Return the picture of each number of the card, drawn without the others."""
    width, height = size
    found = {}
    for element in orientation_card(width, height):
        if element["type"] != "text":
            continue
        result = await hass.data[DOMAIN].renderer.async_render(
            width=width,
            height=height,
            elements=[element],
            background="white",
            accent_color="black",
        )
        found[int(element["value"])] = picture(result.png)
    return found


async def number_corners(hass: HomeAssistant, card: Image.Image) -> dict[str, int]:
    """Read the card as a user does: which number is in which corner."""
    found = {}
    for number, drawn in (await drawn_numbers(hass, card.size)).items():
        box = ink_box(drawn)
        assert card.crop(box).tobytes() == drawn.crop(box).tobytes()
        found[corner_of(box, card.size)] = number
    return found


class TestTheCard:
    @pytest.mark.parametrize("size", SIZES)
    async def test_it_has_four_separate_numbers_clockwise_from_the_top_left(
        self, hass: HomeAssistant, size: tuple[int, int]
    ) -> None:
        use_services(hass)

        png = await async_draw_orientation_card(hass, *size)

        card = picture(png)
        assert card.size == size
        colors = {color for _count, color in card.getcolors() or []}
        assert colors == {BLACK, WHITE}
        assert ink_box(card) == (0, 0, *size)
        assert await number_corners(hass, card) == {
            "top-left": 1,
            "top-right": 2,
            "bottom-right": 3,
            "bottom-left": 4,
        }

    @pytest.mark.parametrize("size", SIZES)
    async def test_a_casing_hides_no_number(
        self, hass: HomeAssistant, size: tuple[int, int]
    ) -> None:
        use_services(hass)

        numbers = await drawn_numbers(hass, size)

        assert list(numbers) == list(ANSWERS)
        margin = min(size) // 10
        width, height = size
        for drawn in numbers.values():
            left, top, right, bottom = ink_box(drawn)
            assert min(left, top) >= margin
            assert right <= width - margin
            assert bottom <= height - margin
            assert bottom - top >= min(size) // 5


class TestTheAnswer:
    @pytest.mark.parametrize("number", ANSWERS)
    @pytest.mark.parametrize("size", [SMALL, LANDSCAPE, PORTRAIT, (64, 64)])
    async def test_it_brings_the_top_left_of_a_dashboard_to_that_number(
        self, hass: HomeAssistant, size: tuple[int, int], number: int
    ) -> None:
        use_services(hass)
        width, height = size
        device = {"width": width, "height": height, "palette": "bw", "id": "hall"}
        card = picture(await async_draw_orientation_card(hass, width, height))

        dashboard = dashboard_for(device, ANSWERS[number])
        rendered = await async_render_dashboard(hass, dashboard, for_device=True)

        sent_size, corner = black_corner(rendered.picture.png)
        assert sent_size == size
        assert (await number_corners(hass, card))[corner] == number

    @pytest.mark.parametrize("number", ANSWERS)
    @pytest.mark.parametrize("configured", [0, 90, 180, 270])
    async def test_it_is_right_for_a_display_with_a_rotation_of_its_own(
        self, hass: HomeAssistant, call: Call, configured: int, number: int
    ) -> None:
        """What reaches the panel is made by the OpenDisplay library itself."""
        config = panel_config(configured // 90)
        add_panel(hass, config)
        [device] = list_display_devices(hass)
        prepared = catch_uploads(hass, config)
        dashboard = dashboard_for(device, ANSWERS[number])

        assert (await call(SEND_CARD, device_id=device["id"]))["success"]
        assert (await call("send_to_device", dashboard=dashboard))["success"]

        card, picture_of_dashboard = (
            on_panel.convert("RGB").rotate(configured, expand=True)
            for on_panel in prepared
        )
        output = BytesIO()
        picture_of_dashboard.save(output, format="PNG")
        size, corner = black_corner(output.getvalue())
        assert size == card.size
        assert (await number_corners(hass, card))[corner] == number


@pytest.mark.usefixtures("unpaced")
class TestSending:
    @pytest.mark.parametrize("turned_by", [0, 90, 180, 270])
    async def test_the_display_gets_a_card_of_its_own_size(
        self, hass: HomeAssistant, call: Call, uploads: Uploads, turned_by: int
    ) -> None:
        add_display(hass, "Kitchen")
        small = add_display(hass, "Small", SMALL, turned_by=turned_by)

        response = await call(SEND_CARD, device_id=small)

        assert response["success"]
        assert response["result"] is None
        [upload] = uploads.calls
        assert upload.data["device_id"] == small
        assert upload.data["rotation"] == 0
        width, height = SMALL
        expected = (height, width) if turned_by in (90, 270) else SMALL
        assert picture(uploads.pictures[small]).size == expected

    async def test_the_defaults_of_opendisplay_apply(
        self, call: Call, uploads: Uploads, hall: str
    ) -> None:
        await call(SEND_CARD, device_id=hall)

        [upload] = uploads.calls
        assert set(upload.data) == {"device_id", "image", "rotation"}

    async def test_the_same_card_is_sent_again(
        self, call: Call, uploads: Uploads, hall: str
    ) -> None:
        for _again in range(2):
            assert (await call(SEND_CARD, device_id=hall))["success"]

        assert uploads.displays == [hall, hall]

    async def test_the_next_send_of_the_dashboard_goes_out(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        uploads: Uploads,
        hall: str,
    ) -> None:
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        unchanged = await send(hass, dashboard["id"])
        assert unchanged["results"] == {hall: {"status": "unchanged"}}
        shown = uploads.pictures[hall]

        await call(SEND_CARD, device_id=hall)
        assert uploads.pictures[hall] != shown
        response = await send(hass, dashboard["id"])

        assert response["results"] != {hall: {"status": "unchanged"}}
        assert uploads.displays == [hall] * 3
        assert uploads.pictures[hall] == shown

    async def test_a_card_that_failed_is_forgotten_too(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        uploads: Uploads,
        hall: str,
    ) -> None:
        """It can have stopped halfway, so nobody knows what the display shows."""
        dashboard = await save(studio, deviceId=hall)
        await send(hass, dashboard["id"])
        uploads.errors[hall] = upload_error()
        await call(SEND_CARD, device_id=hall)
        uploads.errors.clear()

        await send(hass, dashboard["id"])

        assert uploads.displays == [hall] * 3

    async def test_nothing_is_stored(
        self,
        studio: OpenDisplayStudioData,
        call: Call,
        uploads: Uploads,
        hall: str,
        hass_storage: dict[str, Any],
    ) -> None:
        await save(studio, deviceId=hall)
        stored = repr(hass_storage)

        await call(SEND_CARD, device_id=hall)

        assert uploads.displays == [hall]
        assert repr(hass_storage) == stored


class TestRefusals:
    @pytest.mark.parametrize("problem", ["unknown", "not loaded", "unloaded"])
    async def test_only_a_loaded_display_gets_a_card(
        self, hass: HomeAssistant, call: Call, uploads: Uploads, problem: str
    ) -> None:
        device_id = "nothing"
        if problem != "unknown":
            is_loaded = problem == "unloaded"
            device_id = add_display(hass, "Asleep", loaded=is_loaded)
        if problem == "unloaded":
            entry_of(hass, device_id).runtime_data = None

        response = await call(SEND_CARD, device_id=device_id)

        assert response["error"]["code"] == "no_device"
        assert uploads.calls == []

    async def test_the_error_of_opendisplay_is_told(
        self, call: Call, uploads: Uploads, hass: HomeAssistant
    ) -> None:
        bad = add_display(hass, "Bad")
        uploads.errors[bad] = upload_error()

        response = await call(SEND_CARD, device_id=bad)

        assert response["error"]["code"] == "send_failed"
        assert response["error"]["message"].startswith(FAILED)

    async def test_the_address_of_the_card_stays_secret(
        self,
        call: Call,
        uploads: Uploads,
        hass: HomeAssistant,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        bad = add_display(hass, "Bad")
        uploads.errors[bad] = download_error()

        response = await call(SEND_CARD, device_id=bad)

        assert response["error"]["code"] == "send_failed"
        assert "authSig" not in repr(response) + caplog.text

    async def test_a_card_that_cannot_be_drawn_is_not_sent(
        self,
        call: Call,
        uploads: Uploads,
        hall: str,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        async def fail(*_arguments: Any) -> bytes:
            message = "no font"
            raise OdlRenderError(message)

        monkeypatch.setattr(websocket_orientation, "async_draw_orientation_card", fail)

        response = await call(SEND_CARD, device_id=hall)

        assert response["error"] == {"code": "render_failed", "message": "no font"}
        assert uploads.calls == []

    async def test_no_card_goes_out_while_home_assistant_stops(
        self,
        call: Call,
        uploads: Uploads,
        hall: str,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        monkeypatch.setattr(sending.Shutdown, "has_begun", True)

        response = await call(SEND_CARD, device_id=hall)

        assert response["error"]["code"] == "send_failed"
        assert uploads.calls == []

    async def test_only_an_administrator_may_send_it(
        self,
        hass: HomeAssistant,
        uploads: Uploads,
        hall: str,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
    ) -> None:
        client = await hass_ws_client(hass, hass_read_only_access_token)

        await client.send_json_auto_id(
            {"type": f"opendisplay_studio/{SEND_CARD}", "device_id": hall}
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
        assert uploads.calls == []
