"""Images of `dlimg` elements come from places Home Assistant is willing to serve."""

from __future__ import annotations

import asyncio
import re
import weakref
from base64 import b64encode
from contextlib import nullcontext
from http import HTTPStatus
from io import BytesIO
from time import monotonic, sleep
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any
from unittest.mock import AsyncMock, patch

import pytest
from aiohttp import ClientConnectionError, InvalidURL
from homeassistant.components.media_source import PlayMedia, Unresolvable
from PIL import Image

from custom_components.opendisplay_studio import images
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.images import async_load_images
from custom_components.opendisplay_studio.render_warnings import RenderWarning
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_items import dashboard as dashboard_with
from .test_measure import ink_box, render
from .test_media_rotation import media_picture
from .test_rotation import SQUARE, use_services

if TYPE_CHECKING:
    from collections.abc import AsyncIterator
    from pathlib import Path

    from homeassistant.core import HomeAssistant
    from pytest_homeassistant_custom_component.test_util.aiohttp import (
        AiohttpClientMocker,
    )


def png(color: str = "black", size: tuple[int, int] = (10, 10)) -> bytes:
    output = BytesIO()
    Image.new("RGB", size, color).save(output, format="PNG")
    return output.getvalue()


def photo(image_format: str) -> bytes:
    """Return a picture with many colors, larger than the frame of `image_element`."""
    output = BytesIO()
    picture = Image.merge(
        "RGB",
        [
            Image.linear_gradient("L"),
            Image.radial_gradient("L"),
            Image.linear_gradient("L").rotate(90),
        ],
    )
    picture.resize((120, 90)).save(output, format=image_format)
    return output.getvalue()


def primitive_item(primitive: dict[str, Any]) -> dict[str, Any]:
    return {"id": "picture", "kind": "primitive", "primitive": primitive}


def image_element(url: str) -> dict[str, Any]:
    return {
        "type": "dlimg",
        "url": url,
        "x": 20,
        "y": 30,
        "xsize": 50,
        "ysize": 40,
        "resize_method": "stretch",
        "rotate": 0,
    }


async def load(
    hass: HomeAssistant, url: str
) -> tuple[list[dict[str, Any]], list[RenderWarning]]:
    warnings: list[RenderWarning] = []
    loaded = await async_load_images(hass, [image_element(url)], warnings)
    return loaded, warnings


async def test_a_media_file_is_drawn_where_the_image_is_placed(
    hass: HomeAssistant, tmp_path: Path
) -> None:
    (tmp_path / "logo.png").write_bytes(png())
    hass.config.media_dirs = {"local": str(tmp_path)}
    hass.config.allowlist_external_dirs = {str(tmp_path)}

    loaded, warnings = await load(hass, "/media/local/logo.png")

    assert warnings == []
    assert ink_box(await render(loaded)) == (20, 30, 70, 70)


async def test_an_uploaded_image_is_drawn_from_its_media_source(
    hass: HomeAssistant, tmp_path: Path
) -> None:
    (tmp_path / "original").write_bytes(png())
    hass.config.allowlist_external_dirs = {str(tmp_path)}
    playable = PlayMedia(
        "/api/image/serve/abc/original", "image/png", path=tmp_path / "original"
    )

    with patch(
        "homeassistant.components.media_source.async_resolve_media",
        AsyncMock(return_value=playable),
    ):
        loaded, warnings = await load(hass, "media-source://image_upload/abc")

    assert warnings == []
    assert ink_box(await render(loaded)) == (20, 30, 70, 70)


async def test_a_media_source_without_a_file_is_reported_not_drawn(
    hass: HomeAssistant,
) -> None:
    stream = PlayMedia("https://example.org/live", "video/mp4")

    with patch(
        "homeassistant.components.media_source.async_resolve_media",
        AsyncMock(return_value=stream),
    ):
        loaded, warnings = await load(hass, "media-source://radio/live")

    assert loaded == []
    assert "gives no file" in str(warnings[0].details["message"])


async def test_an_unknown_media_source_is_reported_not_drawn(
    hass: HomeAssistant,
) -> None:
    with patch(
        "homeassistant.components.media_source.async_resolve_media",
        AsyncMock(side_effect=Unresolvable("no such item")),
    ):
        loaded, warnings = await load(hass, "media-source://image_upload/missing")

    assert loaded == []
    assert "no such item" in str(warnings[0].details["message"])


async def test_a_camera_entity_is_drawn_from_its_current_picture(
    hass: HomeAssistant,
) -> None:
    picture = SimpleNamespace(content=png())
    with patch(
        "homeassistant.components.camera.async_get_image",
        AsyncMock(return_value=picture),
    ):
        loaded, warnings = await load(hass, "camera.door")

    assert warnings == []
    assert ink_box(await render(loaded)) == (20, 30, 70, 70)


@pytest.mark.parametrize(
    "url",
    [
        "/media/local/../secret.png",
        "/etc/passwd",
        "/config/secrets.yaml",
        "logo.png",
        "/media/other/logo.png",
        "/local/missing.png",
    ],
)
async def test_sources_outside_the_served_folders_are_reported_not_drawn(
    hass: HomeAssistant, tmp_path: Path, url: str
) -> None:
    (tmp_path / "secret.png").write_bytes(png())
    hass.config.media_dirs = {"local": str(tmp_path / "media")}
    (tmp_path / "media").mkdir()

    loaded, warnings = await load(hass, url)

    assert loaded == []
    assert len(warnings) == 1
    assert warnings[0].code == "image_failed"
    assert warnings[0].details["url"] == url


WEB = "https://example.org/cover.png"
BROKEN_WEB_ANSWERS: dict[str, tuple[dict[str, Any], str]] = {
    "missing": ({"status": HTTPStatus.NOT_FOUND}, "the server answered 404"),
    "server error": ({"status": 500, "content": png()}, "the server answered 500"),
    "no connection": (
        {"exc": ClientConnectionError("secret")},
        "the server cannot be reached",
    ),
    "wrong address": ({"exc": InvalidURL(WEB)}, "this is not a web address"),
    "web page": ({"text": "<html></html>"}, "this is not a picture Studio can read"),
    "nothing": ({"content": b""}, "this is not a picture Studio can read"),
    "cut off": ({"content": png()[:40]}, "this is not a picture Studio can read"),
}


@pytest.mark.parametrize("case", BROKEN_WEB_ANSWERS)
async def test_a_web_picture_that_fails_is_left_out_and_the_rest_stays(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, case: str
) -> None:
    answer, message = BROKEN_WEB_ANSWERS[case]
    aioclient_mock.get(WEB, **answer)
    text = {"type": "text", "value": "a", "x": 1, "y": 2}
    warnings: list[RenderWarning] = []

    loaded = await async_load_images(hass, [image_element(WEB), text], warnings)

    assert loaded == [text]
    assert [warning.as_dict() for warning in warnings] == [
        {"code": "image_failed", "url": WEB, "message": message}
    ]


async def test_a_web_picture_that_is_too_large_is_not_read_to_its_end(
    hass: HomeAssistant,
) -> None:
    pieces = [bytes(60)] * 10
    read: list[bytes] = []

    async def chunks(_size: int) -> AsyncIterator[bytes]:
        for piece in pieces:
            read.append(piece)
            yield piece

    response = SimpleNamespace(
        status=200,
        content=SimpleNamespace(iter_chunked=chunks),
        raise_for_status=lambda: None,
    )
    session = SimpleNamespace(get=lambda _url: nullcontext(response))
    with (
        patch.object(images, "async_get_clientsession", return_value=session),
        patch.object(images, "MAX_WEB_IMAGE_BYTES", 100),
    ):
        loaded, warnings = await load(hass, WEB)

    assert loaded == []
    assert "larger than" in str(warnings[0].details["message"])
    assert len(read) == 2


async def test_servers_that_never_answer_cost_one_time_limit_together(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    asked: list[str] = []

    async def never(_method: str, url: Any, _data: Any) -> None:
        asked.append(str(url))
        await asyncio.Event().wait()

    addresses = [f"https://example.org/{number}.png" for number in range(5)]
    for address in addresses:
        aioclient_mock.get(address, side_effect=never)
    warnings: list[RenderWarning] = []
    started = monotonic()

    with patch.object(images, "DATA_TIMEOUT_SECONDS", 0.3):
        loaded = await async_load_images(
            hass, [image_element(address) for address in addresses], warnings
        )

    assert monotonic() - started < 1
    assert loaded == []
    assert asked == addresses
    assert [warning.details["url"] for warning in warnings] == addresses
    assert "no answer within" in str(warnings[0].details["message"])


async def test_a_picture_used_twice_is_loaded_once(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(WEB, content=png())
    first, second = image_element(WEB), {**image_element(WEB), "x": 200}

    loaded = await async_load_images(hass, [first, second], [])

    assert aioclient_mock.call_count == 1
    assert ink_box(await render(loaded)) == (20, 30, 250, 70)


async def test_a_picture_that_fails_twice_is_reported_once(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(WEB, status=404)
    warnings: list[RenderWarning] = []

    loaded = await async_load_images(hass, [image_element(WEB)] * 2, warnings)

    assert loaded == []
    assert len(warnings) == 1


@pytest.mark.parametrize("image_format", ["PNG", "JPEG", "GIF"])
@pytest.mark.parametrize("method", ["stretch", "cover", "contain", "crop"])
@pytest.mark.parametrize("rotate", [0, 30])
async def test_a_web_picture_has_the_pixels_the_renderer_draws_from_its_bytes(
    hass: HomeAssistant,
    aioclient_mock: AiohttpClientMocker,
    image_format: str,
    method: str,
    rotate: int,
) -> None:
    content = photo(image_format)
    aioclient_mock.get(WEB, content=content)
    element = {**image_element(WEB), "resize_method": method, "rotate": rotate}

    loaded = await async_load_images(hass, [element], [])

    drawn = await render(loaded)
    assert drawn.tobytes() == (await render([{**element, "url": content}])).tobytes()


class OpenedPictures:
    """Watch every picture that Pillow opens, in Studio and in the renderer."""

    def __init__(self) -> None:
        self._opened: list[weakref.ref[Image.Image]] = []
        self.most_alive = 0
        self.active = 0
        self.most_active = 0
        self.seconds = 0.0
        self._open = Image.open

    def alive(self) -> int:
        return sum(picture() is not None for picture in self._opened)

    def open(self, *arguments: Any, **options: Any) -> Image.Image:
        self.active += 1
        self.most_active = max(self.most_active, self.active)
        sleep(self.seconds)
        opened = self._open(*arguments, **options)
        self._opened.append(weakref.ref(opened))
        self.most_alive = max(self.most_alive, self.alive())
        self.active -= 1
        return opened


async def test_only_one_picture_at_a_time_is_decoded_until_all_are_drawn(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    addresses = [f"https://example.org/{number}.jpg" for number in range(6)]
    for address in addresses:
        aioclient_mock.get(address, content=photo("JPEG"))
    methods = ["stretch", "cover", "crop", "contain", "stretch", "cover"]
    elements = [
        {**image_element(address), "resize_method": method, "rotate": 30}
        for address, method in zip(addresses, methods, strict=True)
    ]
    pictures = OpenedPictures()

    with patch.object(Image, "open", pictures.open):
        loaded = await async_load_images(hass, elements, [])
        assert pictures.alive() == 0
        await render(loaded)

    assert len(loaded) == len(elements)
    assert pictures.most_alive == 1


async def test_cancelled_loads_do_not_decode_at_the_same_time(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(WEB, content=png())
    pictures = OpenedPictures()
    pictures.seconds = 0.05

    with patch.object(Image, "open", pictures.open):
        for _ in range(4):
            task = hass.async_create_task(load(hass, WEB))
            await asyncio.sleep(0.02)
            task.cancel()
        loaded, _ = await load(hass, WEB)

    assert len(loaded) == 1
    assert pictures.most_active == 1


@pytest.mark.parametrize("credentials", ["user:secret@", "secret@", "user:s@cret@"])
async def test_a_warning_does_not_show_the_password_of_an_address(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, credentials: str
) -> None:
    aioclient_mock.get(re.compile("example.org"), status=404)

    _, warnings = await load(hass, f"https://{credentials}example.org/a@b.png?c=d@e")

    assert warnings[0].details["url"] == "https://example.org/a@b.png?c=d@e"


@pytest.mark.parametrize(
    ("address", "shown"),
    [
        ("rtsp://user:secret@camera/live", "…@camera/live"),
        ("HTTP://user:secret@camera/a.png", "…@camera/a.png"),
        (" http://user:secret@camera/a.png", "…@camera/a.png"),
        ("http://user:sec/ret@camera/a.png", "…@camera/a.png"),
        ("http://user:/secret@camera/a.png", "…@camera/a.png"),
        ("http://user:sec?ret@camera/a.png", "…@camera/a.png"),
        ("http://user:sec#ret@camera/a.png", "…@camera/a.png"),
        ("http://user:sec ret@camera/a.png", "http://camera/a.png"),
        ("http://user:sec/r@t@camera/a.png", "…@camera/a.png"),
        ("user:secret@camera/a.png", "…@camera/a.png"),
        (
            "http://user:secret@[fe80::1]:8080/a@2x.png",
            "http://[fe80::1]:8080/a@2x.png",
        ),
        ("http://homeassistant.local:8123/a@2x.png",) * 2,
        ("/local/logo@2x.png",) * 2,
        ("/media/local/logo@2x.png",) * 2,
        ("media-source://image_upload/a@b",) * 2,
        ("logo.png",) * 2,
    ],
)
async def test_an_address_that_cannot_be_read_does_not_show_its_password(
    hass: HomeAssistant,
    aioclient_mock: AiohttpClientMocker,
    address: str,
    shown: str,
) -> None:
    aioclient_mock.get(re.compile("."), exc=InvalidURL(WEB))

    _, warnings = await load(hass, address)

    assert warnings[0].details["url"] == shown


@pytest.mark.parametrize("url", ["/local/a\0b.png", "/media/local/a\0b.png"])
async def test_a_null_byte_in_a_path_leaves_only_its_picture_out(
    hass: HomeAssistant, tmp_path: Path, url: str
) -> None:
    hass.config.media_dirs = {"local": str(tmp_path)}

    loaded, warnings = await load(hass, url)

    assert loaded == []
    assert [warning.as_dict() for warning in warnings] == [
        {"code": "image_failed", "url": url, "message": "this cannot be a file name"}
    ]


async def test_a_picture_inside_its_address_is_drawn(hass: HomeAssistant) -> None:
    address = f"data:image/png;base64,{b64encode(png()).decode()}"

    loaded, warnings = await load(hass, address)

    assert warnings == []
    assert ink_box(await render(loaded)) == (20, 30, 70, 70)


@pytest.mark.parametrize(
    "address",
    [
        f"data:image/png;base64,{b64encode(png()[:40]).decode()}",
        "data:image/png;base64,A",
        f"data:image/png,{'A' * 5000}",
        "data:" + "A" * 5000,
    ],
)
async def test_a_broken_picture_inside_its_address_has_a_short_warning(
    hass: HomeAssistant, address: str
) -> None:
    loaded, warnings = await load(hass, address)

    assert loaded == []
    shown = str(warnings[0].details["url"])
    assert address.startswith(shown)
    assert len(shown) < 50


async def test_a_file_that_is_no_picture_is_left_out(
    hass: HomeAssistant, tmp_path: Path
) -> None:
    (tmp_path / "logo.png").write_text("not a picture", encoding="utf-8")
    hass.config.media_dirs = {"local": str(tmp_path)}
    hass.config.allowlist_external_dirs = {str(tmp_path)}

    loaded, warnings = await load(hass, "/media/local/logo.png")

    assert loaded == []
    assert warnings[0].details["message"] == "this is not a picture Studio can read"


async def test_a_picture_with_far_too_many_pixels_is_left_out(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(WEB, content=png())

    with patch.object(Image, "MAX_IMAGE_PIXELS", 10):
        loaded, warnings = await load(hass, WEB)

    assert loaded == []
    assert warnings[0].details["message"] == "the picture has too many pixels"


async def test_an_unexpected_error_is_logged_and_leaves_only_its_picture_out(
    hass: HomeAssistant, caplog: pytest.LogCaptureFixture
) -> None:
    with patch(
        "homeassistant.components.camera.async_get_image",
        AsyncMock(side_effect=RuntimeError("driver broke")),
    ):
        loaded, warnings = await load(hass, "camera.door")

    assert loaded == []
    assert warnings[0].as_dict() == {
        "code": "image_failed",
        "url": "camera.door",
        "message": "the picture cannot be loaded; the log says why",
    }
    assert "driver broke" in caplog.text


@pytest.mark.parametrize("change", [{"url": None}, {"url": ""}, {"url": b"bytes"}])
async def test_an_image_without_an_address_is_left_out(
    hass: HomeAssistant, change: dict[str, Any]
) -> None:
    missing = image_element("")
    del missing["url"]
    warnings: list[RenderWarning] = []

    loaded = await async_load_images(
        hass, [{**image_element(""), **change}, missing], warnings
    )

    assert loaded == []
    assert [warning.details for warning in warnings] == [
        {"url": "", "message": "the image has no address"}
    ]


@pytest.mark.parametrize("method", ["cover", "crop"])
@pytest.mark.parametrize("rotate", [0, 90, 45])
@pytest.mark.parametrize("size", [(100, 100), (300, 41), (41, 300), (800, 480)])
async def test_a_picture_smaller_than_its_frame_is_enlarged_to_fill_it(
    hass: HomeAssistant,
    aioclient_mock: AiohttpClientMocker,
    method: str,
    rotate: int,
    size: tuple[int, int],
) -> None:
    aioclient_mock.get(WEB, content=png(size=(20, 10)))
    element = {
        **image_element(WEB),
        "x": 0,
        "y": 0,
        "xsize": size[0],
        "ysize": size[1],
        "resize_method": method,
        "rotate": rotate,
    }

    loaded = await async_load_images(hass, [element], [])

    drawn = await render(loaded)
    if rotate == 45:
        assert ink_box(drawn) is not None
    else:
        assert ink_box(drawn) == (0, 0, *size)


@pytest.mark.parametrize(
    "size", [(20, 10), (130, 70), (70, 130), (30, 250), (150, 250)]
)
@pytest.mark.parametrize("frame", [(100, 200), (200, 100), (100, 100)])
@pytest.mark.parametrize("method", ["stretch", "cover", "contain", "crop"])
async def test_a_turned_picture_of_any_size_is_drawn(
    hass: HomeAssistant,
    aioclient_mock: AiohttpClientMocker,
    size: tuple[int, int],
    frame: tuple[int, int],
    method: str,
) -> None:
    content = png(size=size)
    aioclient_mock.get(WEB, content=content)
    for turn in (0, 1, 30, 45, 90, 135, 180, 270, 359, -90):
        element = {
            **image_element(WEB),
            "xsize": frame[0],
            "ysize": frame[1],
            "resize_method": method,
            "rotate": turn,
        }

        drawn = await render(await async_load_images(hass, [element], []))

        assert ink_box(drawn) is not None
        try:
            expected = await render([{**element, "url": content}])
        except ValueError:
            assert method in {"cover", "crop"}
            continue
        assert drawn.tobytes() == expected.tobytes()


async def test_an_enlarged_picture_keeps_its_proportions_and_its_middle(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    picture = Image.new("RGB", (40, 20), "white")
    picture.paste("black", (15, 5, 25, 15))
    output = BytesIO()
    picture.save(output, format="PNG")
    aioclient_mock.get(WEB, content=output.getvalue())
    element = {
        **image_element(WEB),
        "x": 0,
        "y": 0,
        "xsize": 200,
        "ysize": 200,
        "resize_method": "cover",
    }

    [loaded] = await async_load_images(hass, [element], [])

    gray = (await render([loaded])).convert("L")
    dark = gray.point([255 if value < 128 else 0 for value in range(256)])
    # The square of 10 px in the middle is drawn ten times as large.
    assert dark.getbbox() == (50, 50, 150, 150)


@pytest.mark.parametrize("command", ["compose_preview", "media source"])
async def test_a_dashboard_with_a_failing_picture_still_gives_its_other_elements(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, command: str
) -> None:
    aioclient_mock.get(WEB, status=404)
    dashboard = dashboard_with([SQUARE, primitive_item(image_element(WEB))])
    dashboard |= {"id": "hall", "status": "ready"}
    dashboard = validate_dashboard(dashboard, DEFAULT_REGISTRY)

    if command == "media source":
        png_bytes = await media_picture(hass, dashboard)
    else:
        use_services(hass)
        rendered = await async_render_dashboard(
            hass, dashboard, for_device=False, with_margin=True
        )
        png_bytes = rendered.picture.png
        codes = [warning.code for warning in rendered.compiled.warnings]
        assert codes == ["image_failed"]
        assert WEB in rendered.compiled.yaml

    with Image.open(BytesIO(png_bytes)) as picture:
        extrema = picture.convert("L").getextrema()
    assert extrema == (0, 255)


async def test_other_elements_pass_through_untouched(hass: HomeAssistant) -> None:
    text = {"type": "text", "value": "a", "x": 1, "y": 2}

    assert await async_load_images(hass, [text], []) == [text]
