"""The picture shown before sending is the one the display gets, only not turned."""

from __future__ import annotations

from copy import deepcopy
from io import BytesIO
from typing import TYPE_CHECKING, Any

import pytest
from PIL import Image

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_basic_layout import basic
from .test_items import dashboard as dashboard_with
from .test_rotation import SQUARE
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Client = Any


def design(**display: Any) -> dict[str, Any]:
    """An unsaved dashboard with a clock, and an agenda whose source was skipped."""
    agenda = widget_item(
        "agenda",
        item_id="agenda",
        frame={"x": 50, "y": 50, "width": 400, "height": 200},
    )
    clock = widget_item(
        "clock",
        item_id="clock",
        frame={"x": 50, "y": 260, "width": 300, "height": 200},
    )
    value = dashboard_with([deepcopy(SQUARE), {**agenda, "name": "Family"}, clock])
    value["display"] |= {"deviceId": "test-device", **display}
    return value


def as_picture(png: bytes) -> Image.Image:
    with Image.open(BytesIO(png)) as image:
        return image.convert("RGB")


def shown_picture(studio: OpenDisplayStudioData, result: dict[str, Any]) -> Image.Image:
    """Return the picture that a preview offers."""
    token = result["imageUrl"].rpartition("/")[2].removesuffix(".png")
    png = studio.cache.get(token)
    assert png is not None
    return as_picture(png)


@pytest.fixture
def uploads(hass: HomeAssistant, studio: OpenDisplayStudioData) -> list[Image.Image]:
    """The pictures that OpenDisplay was given."""
    received: list[Image.Image] = []

    async def upload(call: ServiceCall) -> None:
        token = call.data["image"]["media_content_id"].rpartition("sent-")[2]
        png = studio.cache.get(token)
        assert png is not None
        received.append(as_picture(png))

    hass.services.async_register("opendisplay", "upload_image", upload)
    return received


@pytest.mark.freeze_time("2026-12-24 08:30:00")
@pytest.mark.parametrize("as_designed", [False, True])
@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
async def test_turned_for_the_display_it_is_the_picture_that_is_sent(
    studio: OpenDisplayStudioData,
    call: Call,
    uploads: list[Image.Image],
    *,
    rotation: int,
    as_designed: bool,
) -> None:
    dashboard = design(rotation=rotation, mediaAsDesigned=as_designed)

    preview = (await call("preview_sending", dashboard=dashboard))["result"]
    shown = shown_picture(studio, preview)
    assert uploads == []
    sent = (await call("send_to_device", dashboard=dashboard))["result"]

    display = dashboard["display"]
    assert shown.size == (display["width"], display["height"])
    # The setting is clockwise, and PIL turns the other way.
    turned = shown.rotate(-rotation, expand=True)
    [received] = uploads
    assert turned.size == received.size
    assert turned.tobytes() == received.tobytes()
    assert preview["sourcePrompts"] == sent["sourcePrompts"] == ["Family"]


def in_regions() -> dict[str, Any]:
    clock = {**widget_item("clock", item_id="clock"), "region": "a"}
    return basic([clock]) | {"display": design()["display"]}


def turned(width: int, height: int, palette: str, rotation: int) -> dict[str, Any]:
    """The settings for a display of this size once it is turned."""
    if rotation in (90, 270):
        width, height = height, width
    size = {"width": width, "height": height}
    return {**size, "palette": palette, "rotation": rotation, "deviceId": "other"}


@pytest.mark.freeze_time("2026-12-24 08:30:00")
@pytest.mark.parametrize("dashboard", [design(), in_regions()], ids=["free", "basic"])
@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
@pytest.mark.parametrize("panel", [(296, 128, "bw"), (1600, 1200, "spectra6")])
async def test_tried_on_another_display_it_is_the_picture_that_one_would_get(  # noqa: PLR0913, PLR0917
    call: Call,
    uploads: list[Image.Image],
    dashboard: dict[str, Any],
    rotation: int,
    panel: tuple[int, int, str],
    studio: OpenDisplayStudioData,
) -> None:
    display = {**dashboard["display"], **turned(*panel, rotation)}
    changed = await call("change_display", dashboard=dashboard, display=display)
    tried = {**dashboard, "display": display, **changed["result"]["content"]}

    preview = (await call("preview_sending", dashboard=tried))["result"]
    shown = shown_picture(studio, preview)
    assert uploads == []
    await call("send_to_device", dashboard=tried)

    [received] = uploads
    assert received.size == panel[:2]
    assert shown.rotate(-rotation, expand=True).tobytes() == received.tobytes()


@pytest.mark.freeze_time("2026-12-24 08:30:00")
async def test_a_skipped_source_shows_its_message_instead_of_an_example(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
) -> None:
    dashboard = design()
    validated = validate_dashboard(dashboard, DEFAULT_REGISTRY)
    message, example = [
        await async_render_dashboard(
            hass, validated, for_device=False, examples=examples
        )
        for examples in (False, True)
    ]

    result = (await call("preview_sending", dashboard=dashboard))["result"]

    shown = shown_picture(studio, result).tobytes()
    assert shown == as_picture(message.picture.png).tobytes()
    assert shown != as_picture(example.picture.png).tobytes()


async def test_a_dashboard_that_is_not_saved_is_drawn_and_stays_unsaved(
    hass_storage: dict[str, Any], call: Call
) -> None:
    before = deepcopy(hass_storage)

    # Without a display it is drawn too: the guide goes on without one.
    response = await call("preview_sending", dashboard=design(deviceId=None))

    assert response["success"], response
    assert (await call("bootstrap"))["result"]["dashboards"] == []
    assert hass_storage == before


async def test_a_saved_dashboard_is_drawn_with_its_unsaved_changes(
    studio: OpenDisplayStudioData, call: Call
) -> None:
    saved = await studio.dashboards.async_create(design())

    result = (await call("preview_sending", dashboard={**saved, "items": []}))["result"]

    assert result["sourcePrompts"] == []
    assert shown_picture(studio, result).getcolors() == [(800 * 480, (255, 255, 255))]
    assert studio.dashboards.get(saved["id"]) == saved


async def test_an_invalid_dashboard_is_refused(call: Call) -> None:
    response = await call("preview_sending", dashboard=design(rotation=45))

    assert response["error"]["code"] == "invalid_dashboard"
    assert "rotation" in response["error"]["message"]


async def test_a_dashboard_that_cannot_be_drawn_says_why(
    studio: OpenDisplayStudioData, call: Call, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fail(**_options: Any) -> None:
        raise OdlRenderError("The font is broken")

    monkeypatch.setattr(studio.renderer, "async_render", fail)

    response = await call("preview_sending", dashboard=design())

    assert response["error"] == {
        "code": "preview_failed",
        "message": "The font is broken",
    }


@pytest.mark.usefixtures("studio")
async def test_only_an_administrator_may_ask_for_it(
    hass: HomeAssistant,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
    hass_read_only_access_token: str,
) -> None:
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id(
        {"type": "opendisplay_studio/preview_sending", "dashboard": design()}
    )

    assert (await client.receive_json())["error"]["code"] == "unauthorized"
