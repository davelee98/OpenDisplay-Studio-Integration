"""A dashboard survives failures from the Inklet to the display."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.components.media_source import MediaSourceItem
from PIL import ImageChops

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.media_source import async_get_media_source
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)

from .test_failing_inklets import FRAME, RENDERER, picture
from .test_failing_sources import LIMIT, MANIFEST, PROVIDER, READ_BOOK, shelf
from .test_images import WEB, image_element, png, primitive_item
from .test_items import HEIGHT, WIDTH, container, dashboard, text
from .test_output_matches_preview import same_picture
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant, ServiceCall
    from PIL import Image
    from pytest_homeassistant_custom_component.test_util.aiohttp import (
        AiohttpClientMocker,
    )

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

FONT_OPTION = """
options:
  - section: appearance
    fields:
      - key: font
        label: Font
        default: rbm.ttf
        selector: { opendisplay_font: {} }
"""


def heading() -> dict[str, Any]:
    return widget_item(
        "section-title",
        item_id="heading",
        options={"text": "Library", "showLine": False, "font": "ppb.ttf"},
        frame={**FRAME, "x": 220, "width": 260},
    )


def install(studio: OpenDisplayStudioData, directory: Path) -> None:
    studio.widgets = WidgetRegistry.from_directories(
        BUILTIN_WIDGET_DIRECTORY, directory
    )
    assert studio.widgets.errors == []
    studio.dashboards.revalidate(studio.widgets)


def cached(hass: HomeAssistant, url: str) -> Image.Image:
    token = url.rsplit("/", 1)[1].removesuffix(".png")
    content = hass.data[DOMAIN].cache.get(token)
    assert content is not None
    assert content.startswith(b"\x89PNG\r\n\x1a\n")
    return picture(content)


async def media(hass: HomeAssistant, identifier: str) -> Image.Image:
    source = await async_get_media_source(hass)
    played = await source.async_resolve_media(
        MediaSourceItem(hass, DOMAIN, identifier, None)
    )
    return cached(hass, played.url)


async def saved_picture(hass: HomeAssistant, value: dict[str, Any]) -> Image.Image:
    stored = await hass.data[DOMAIN].dashboards.async_create(
        {**value, "status": "ready"}
    )
    return await media(hass, stored["id"])


def bounds(frame: dict[str, int]) -> tuple[int, int, int, int]:
    x, y = frame["x"], frame["y"]
    return x, y, x + frame["width"], y + frame["height"]


def pixels(image: Image.Image, frame: dict[str, int]) -> Image.Image:
    return image.crop(bounds(frame))


@pytest.mark.usefixtures("studio")
@pytest.mark.parametrize("rotation", [0, 90])
@pytest.mark.parametrize("bad_first", [True, False])
@pytest.mark.parametrize(
    "body",
    [
        "raise ValueError('missing')",
        "raise IndexError('empty')",
        "return None",
        "return [None]",
        "return draw(type='icon', value='no-such-icon')",
    ],
)
async def test_the_heading_matches_its_pixels_alone(
    hass: HomeAssistant,
    tmp_path: Path,
    body: str,
    *,
    bad_first: bool,
    rotation: int,
) -> None:
    manifest = HELLO_MANIFEST.format(widget_id="bad") + FONT_OPTION
    package(tmp_path, "bad", manifest, RENDERER.format(body=body))
    install(hass.data[DOMAIN], tmp_path)
    good = heading()
    bad = widget_item("bad", frame=FRAME, options={"font": "rbm.ttf"})
    value = dashboard([good])
    value["display"]["rotation"] = rotation
    alone = (await saved_picture(hass, value)).rotate(rotation, expand=True)
    value["items"] = [bad, good] if bad_first else [good, bad]
    together = (await saved_picture(hass, value)).rotate(rotation, expand=True)

    expected = pixels(alone, good["frame"])
    assert ImageChops.invert(expected).getbbox()
    assert same_picture(pixels(together, good["frame"]), expected)
    assert ImageChops.invert(pixels(together, FRAME)).getbbox() == (0, 0, 160, 80)


BOOK_RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    book, = context.data["books"]
    title = book.get("title", "Unavailable")
    # The left reader cannot display an old book. Its neighbour can.
    if title == "Broken" or (context.box.x == 20 and context.old_data_from("books")):
        raise ValueError(title)
    return [text(title, x=context.box.x, y=context.box.y)]


RENDERER = render
"""


@pytest.fixture
def titles(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> dict[str, str]:
    directory = package(tmp_path, "shelf", MANIFEST, BOOK_RENDERER)
    (directory / "provider.py").write_text(PROVIDER, encoding="utf-8")
    install(studio, tmp_path)
    values = {"good": "Dune", "bad": "Broken", "missing": "raise", "slow": "hang"}

    async def read(source: str, *_: Any) -> dict[str, str]:
        title = values[source]
        if title == "raise":
            raise IndexError("no book")
        if title == "hang":
            # Fail the test promptly even if the source timeout disappears.
            async with asyncio.timeout(1):
                await asyncio.Event().wait()
        return {"title": title}

    hass.data[READ_BOOK] = read
    monkeypatch.setattr(LIMIT, 0.01)
    return values


def book(source: str, x: int) -> dict[str, Any]:
    return {
        **shelf(source),
        "id": f"book{x}",
        "name": f"Shelf {x}",
        "frame": {**FRAME, "x": x, "y": 160},
    }


async def preview(
    hass: HomeAssistant, call: Call, value: dict[str, Any]
) -> tuple[Image.Image, list[dict[str, Any]]]:
    response = await call("compose_preview", dashboard=value)
    assert response["success"], response
    result = response["result"]
    for item in value["items"]:
        if item["kind"] == "widget":
            assert result["itemBounds"][item["id"]] == item["frame"]
    image = cached(hass, result["imageUrl"])
    margin = result["margin"]
    shown = image.crop((margin, margin, margin + WIDTH, margin + HEIGHT))
    return shown, result["warnings"]


async def test_shared_last_data_survives_a_failing_reader(
    hass: HomeAssistant, call: Call, titles: dict[str, str]
) -> None:
    titles["shared"] = "Moon"
    first = book("shared", 20)
    second = book("shared", 220)
    good = book("good", 420)
    value = dashboard([first, second, good])
    original, warnings = await preview(hass, call, value)
    assert not warnings
    titles["shared"] = "raise"
    later, warnings = await preview(hass, call, value)
    for item in (second, good):
        expected = pixels(original, item["frame"])
        assert ImageChops.invert(expected).getbbox()
        assert same_picture(pixels(later, item["frame"]), expected)
    assert any(
        w["code"] == "widget_failed" and "Moon" in w["message"] for w in warnings
    )
    assert len(warnings) == 2
    assert any(w["code"] == "source_failed" and "age" in w for w in warnings)


async def sent_picture(
    hass: HomeAssistant, call: Call, value: dict[str, Any]
) -> Image.Image:
    sent = []

    async def upload(service: ServiceCall) -> None:
        path = service.data["image"]["media_content_id"]
        sent.append(await media(hass, path.rsplit("/", 1)[1]))

    hass.services.async_register("opendisplay", "upload_image", upload)
    response = await call("send_to_device", dashboard=value)
    assert response["success"], response
    (received,) = sent
    return received


def assert_four_warnings(warnings: list[dict[str, Any]], name: str) -> None:
    assert len(warnings) == 4
    assert any(w["code"] == "widget_failed" and w["itemName"] == name for w in warnings)
    assert any(
        w["code"] == "image_failed" and w["url"] == WEB and "404" in w["message"]
        for w in warnings
    )
    sources = {
        w["source"]: w["message"] for w in warnings if w["code"] == "source_failed"
    }
    assert "no book" in sources["missing"]
    assert "no answer" in sources["slow"]


def book_label(item: dict[str, Any], title: str) -> dict[str, Any]:
    frame = item["frame"]
    return text(
        item["id"], x=frame["x"], y=frame["y"], value=title, size=20, anchor="lt"
    )


async def test_four_failures_leave_everything_else_intact(
    hass: HomeAssistant,
    aioclient_mock: AiohttpClientMocker,
    call: Call,
    titles: dict[str, str],
) -> None:
    good = [
        heading(),
        text(x=510, y=50),
        container(y=300, children=[text("child")]),
        book("good", 620),
    ]
    broken = book("bad", 20)
    missing = book("missing", 220)
    slow = book("slow", 420)
    photo = primitive_item(image_element(WEB))
    value = dashboard([broken, missing, slow, photo, *good])
    value["display"]["deviceId"] = "device-1"
    aioclient_mock.get(WEB, status=404)
    delivered = await saved_picture(hass, value)
    assert delivered.size == (WIDTH, HEIGHT)
    shown, warnings = await preview(hass, call, value)
    assert same_picture(delivered, shown)
    assert_four_warnings(warnings, broken["name"])

    expected = dashboard(
        [
            *good,
            broken,
            book_label(missing, "Unavailable"),
            book_label(slow, "Unavailable"),
        ]
    )
    assert same_picture(delivered, await saved_picture(hass, expected))
    # Only the three placeholders may differ from the healthy items alone.
    alone = await saved_picture(hass, dashboard(good))
    difference = ImageChops.difference(delivered, alone)
    for item in (broken, missing, slow):
        frame = item["frame"]
        assert pixels(difference, frame).getbbox()
        difference.paste((0, 0, 0), bounds(frame))
    assert difference.getbbox() is None

    assert same_picture(await sent_picture(hass, call, value), delivered)

    titles.update(bad="Emma", missing="It", slow="Dune")
    aioclient_mock.clear_requests()
    aioclient_mock.get(WEB, content=png())
    repaired, warnings = await preview(hass, call, value)
    assert not warnings
    healthy = dashboard(
        [
            *good,
            photo,
            book_label(broken, "Emma"),
            book_label(missing, "It"),
            book_label(slow, "Dune"),
        ]
    )
    assert same_picture(repaired, await saved_picture(hass, healthy))
    for item in (broken, missing, slow):
        assert not same_picture(
            pixels(repaired, item["frame"]), pixels(delivered, item["frame"])
        )
    assert repaired.getpixel((25, 35)) == (0, 0, 0)
