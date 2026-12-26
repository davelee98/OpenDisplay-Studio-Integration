"""A photo stands upright, whichever way its camera was held (EXIF)."""

from __future__ import annotations

from base64 import b64encode
from io import BytesIO
from struct import pack
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.components.media_source import PlayMedia
from PIL import ExifTags, Image, ImageChops, features

from custom_components.opendisplay_studio import images
from custom_components.opendisplay_studio.images import async_load_images

from .test_images import WEB, OpenedPictures, image_element, load, photo
from .test_measure import render

if TYPE_CHECKING:
    from pathlib import Path

    from homeassistant.core import HomeAssistant
    from pytest_homeassistant_custom_component.test_util.aiohttp import (
        AiohttpClientMocker,
    )

# How a camera stores an upright picture under each mark: the opposite of what the mark
# asks a viewer to do.
STORED: dict[int, Image.Transpose | None] = {
    1: None,
    2: Image.Transpose.FLIP_LEFT_RIGHT,
    3: Image.Transpose.ROTATE_180,
    4: Image.Transpose.FLIP_TOP_BOTTOM,
    5: Image.Transpose.TRANSPOSE,
    6: Image.Transpose.ROTATE_90,
    7: Image.Transpose.TRANSVERSE,
    8: Image.Transpose.ROTATE_270,
}
MIRRORED = (2, 4, 5, 7)
LOSSLESS: dict[str, dict[str, Any]] = {
    "PNG": {},
    "WEBP": {"lossless": True},
    "TIFF": {},
}


def exif(mark: int) -> Image.Exif:
    data = Image.Exif()
    data[ExifTags.Base.Orientation] = mark
    return data


def upright_picture(size: tuple[int, int] = (120, 90)) -> Image.Image:
    """Return a picture without any symmetry."""
    with Image.open(BytesIO(photo("PNG"))) as picture:
        upright = picture.resize(size)
    upright.paste("red", (0, 0, size[0] // 3, size[1] // 4))
    return upright


def encoded(picture: Image.Image, image_format: str = "PNG", **options: Any) -> bytes:
    output = BytesIO()
    picture.save(output, format=image_format, **options)
    return output.getvalue()


def taken(upright: Image.Image, mark: int, image_format: str = "PNG") -> bytes:
    """Return the file of a camera that was held as `mark` says."""
    method = STORED[mark]
    stored = upright if method is None else upright.transpose(method)
    options = LOSSLESS.get(image_format, {})
    return encoded(stored, image_format, exif=exif(mark), **options)


async def drawn(
    hass: HomeAssistant, content: bytes, **changes: Any
) -> tuple[Image.Image, dict[str, Any]]:
    """Return what is drawn from a file of the media folder, and the loaded element."""
    element = {**image_element("/media/local/photo"), **changes}
    with patch.object(images, "_async_load", AsyncMock(return_value=content)):
        loaded = await async_load_images(hass, [element], [])
    return await render(loaded), loaded[0]


@pytest.mark.parametrize("mark", STORED)
@pytest.mark.parametrize("image_format", LOSSLESS)
@pytest.mark.parametrize("method", ["stretch", "cover", "contain", "crop"])
async def test_a_photo_is_drawn_like_one_that_is_stored_upright(
    hass: HomeAssistant, mark: int, image_format: str, method: str
) -> None:
    upright = upright_picture()

    picture, _ = await drawn(
        hass, taken(upright, mark, image_format), resize_method=method
    )

    expected, _ = await drawn(hass, encoded(upright), resize_method=method)
    assert picture.tobytes() == expected.tobytes()


@pytest.mark.parametrize("mark", STORED)
@pytest.mark.parametrize("image_format", ["JPEG", "MPO", "AVIF"])
async def test_a_photo_of_a_phone_stands_upright(
    hass: HomeAssistant, mark: int, image_format: str
) -> None:
    if image_format == "AVIF" and not features.check("avif"):
        pytest.skip("this Pillow cannot write AVIF")
    upright = Image.new("RGB", (160, 80), "white")
    upright.paste("red", (0, 0, 80, 40))
    upright.paste("blue", (0, 40, 80, 80))

    picture, _ = await drawn(
        hass, taken(upright, mark, image_format), x=0, y=0, xsize=160, ysize=80
    )

    corners = [(40, 20), (40, 60), (120, 20), (120, 60)]
    colors = [(255, 0, 0), (0, 0, 255), (255, 255, 255), (255, 255, 255)]
    for corner, color in zip(corners, colors, strict=True):
        pixel = picture.convert("RGB").getpixel(corner)
        assert pixel == pytest.approx(color, abs=12)


@pytest.mark.parametrize("mark", STORED)
@pytest.mark.parametrize("method", ["stretch", "cover"])
@pytest.mark.parametrize("rotate", [90, -90, 180, 270, 30, None])
async def test_the_turn_of_the_element_comes_on_top(
    hass: HomeAssistant, mark: int, method: str, rotate: int | None
) -> None:
    # At 30 degrees this holds for the size used here. With an odd size, rounding can
    # move the picture by a pixel, because the renderer turns by 120 degrees at once.
    upright = upright_picture()
    changes = {"resize_method": method, "rotate": rotate}

    picture, _ = await drawn(hass, taken(upright, mark), **changes)

    expected, _ = await drawn(hass, encoded(upright), **changes)
    assert picture.tobytes() == expected.tobytes()


@pytest.mark.parametrize("mark", STORED)
@pytest.mark.parametrize("method", ["cover", "crop"])
@pytest.mark.parametrize("rotate", [0, 90])
async def test_a_photo_smaller_than_its_frame_stands_upright(
    hass: HomeAssistant, mark: int, method: str, rotate: int
) -> None:
    upright = upright_picture((24, 16))
    changes = {"resize_method": method, "rotate": rotate, "xsize": 90, "ysize": 70}

    picture, _ = await drawn(hass, taken(upright, mark), **changes)

    expected, _ = await drawn(hass, encoded(upright), **changes)
    assert picture.tobytes() == expected.tobytes()


@pytest.mark.parametrize("image_format", ["PNG", "JPEG", "GIF", "BMP", "WEBP"])
async def test_a_picture_without_a_mark_is_handed_on_as_it_is(
    hass: HomeAssistant, image_format: str
) -> None:
    content = photo(image_format)
    element = image_element("/media/local/photo")

    _, loaded = await drawn(hass, content)

    assert loaded == {**element, "url": content}
    assert loaded["url"] is content


def exif_with(kind: int, count: int, value: bytes) -> bytes:
    """Return EXIF whose only tag is a mark, stored as a value of any kind."""
    tag = pack("<HHI4s", ExifTags.Base.Orientation, kind, count, value)
    return b"Exif\0\0II*\0\x08\0\0\0\x01\0" + tag + bytes(4)


@pytest.mark.parametrize(
    "data",
    [
        exif(0),
        exif(1),
        exif(9),
        exif(65535),
        exif_with(2, 2, b"6\0"),  # A text.
        exif_with(3, 0, b"\6\0"),  # No number.
        exif_with(7, 2, b"\6\0"),  # Bytes.
        exif_with(99, 1, b"\6\0"),  # Of no kind that exists.
    ],
)
async def test_a_mark_without_a_meaning_changes_nothing(
    hass: HomeAssistant, data: Image.Exif | bytes
) -> None:
    content = encoded(upright_picture(), exif=data)

    _, loaded = await drawn(hass, content)

    assert loaded["url"] is content
    assert loaded["rotate"] == 0


@pytest.mark.parametrize(
    "broken",
    [
        b"",
        b"Exif\0\0",
        b"Exif\0\0nonsense",
        b"Exif\0\0II*\0\xff\xff\xff\xff",
        exif(6).tobytes()[:16],
        exif(6).tobytes()[:-6],
    ],
)
@pytest.mark.parametrize("image_format", ["JPEG", "PNG", "WEBP"])
async def test_broken_exif_never_costs_the_photo(
    hass: HomeAssistant, broken: bytes, image_format: str
) -> None:
    upright = upright_picture()
    content = encoded(upright, image_format, exif=broken)

    picture, loaded = await drawn(hass, content)

    assert loaded["url"] is content
    expected = await render([{**image_element(""), "url": content}])
    assert picture.tobytes() == expected.tobytes()


async def test_a_mark_that_only_xmp_has_counts(hass: HomeAssistant) -> None:
    upright = upright_picture()
    xmp = b'<x:xmpmeta><rdf:Description tiff:Orientation="6"/></x:xmpmeta>'
    stored = upright.transpose(Image.Transpose.ROTATE_90)

    picture, _ = await drawn(hass, encoded(stored, "WEBP", lossless=True, xmp=xmp))

    expected, _ = await drawn(hass, encoded(upright))
    assert picture.tobytes() == expected.tobytes()


@pytest.mark.parametrize("mark", STORED)
@pytest.mark.parametrize("image_format", ["PNG", "WEBP"])
async def test_the_first_picture_of_an_animation_stands_upright(
    hass: HomeAssistant, mark: int, image_format: str
) -> None:
    upright = upright_picture()
    method = STORED[mark]
    first = upright if method is None else upright.transpose(method)
    content = encoded(
        first,
        image_format,
        save_all=True,
        append_images=[Image.new("RGB", first.size, "blue")],
        exif=exif(mark),
        **LOSSLESS[image_format],
    )

    picture, _ = await drawn(hass, content)

    expected, _ = await drawn(hass, encoded(upright))
    assert picture.tobytes() == expected.tobytes()


@pytest.mark.parametrize("mark", STORED)
@pytest.mark.parametrize("mode", ["RGBA", "LA", "P", "L", "1", "I;16"])
async def test_transparency_and_colors_stay(
    hass: HomeAssistant, mark: int, mode: str
) -> None:
    upright = upright_picture()
    if mode in {"RGBA", "LA"}:
        upright.putalpha(Image.linear_gradient("L").resize(upright.size))
    if mode == "I;16":
        upright = upright.convert("L").convert("I;16")
    elif mode == "P":
        upright = upright.quantize(8)
        upright.info["transparency"] = 3
    else:
        upright = upright.convert(mode)

    picture, _ = await drawn(hass, taken(upright, mark))

    expected, _ = await drawn(hass, encoded(upright))
    assert picture.tobytes() == expected.tobytes()


@pytest.mark.parametrize("mark", STORED)
async def test_a_photo_in_printing_colors_stands_upright(
    hass: HomeAssistant, mark: int
) -> None:
    upright = Image.new("CMYK", (160, 80), (0, 0, 0, 0))
    upright.paste((0, 255, 255, 0), (0, 0, 80, 40))

    picture, _ = await drawn(hass, taken(upright, mark, "JPEG"))

    red = picture.convert("RGB").getpixel((30, 38))
    white = picture.convert("RGB").getpixel((60, 60))
    assert red == pytest.approx((255, 0, 0), abs=12)
    assert white == pytest.approx((255, 255, 255), abs=12)


SOURCES = ["web", "local", "media folder", "media source", "camera", "image", "data"]


@pytest.mark.parametrize("mark", [5, 6])
@pytest.mark.parametrize("source", SOURCES)
async def test_a_photo_of_every_source_stands_upright(
    hass: HomeAssistant,
    aioclient_mock: AiohttpClientMocker,
    tmp_path: Path,
    source: str,
    mark: int,
) -> None:
    upright = upright_picture()
    content = taken(upright, mark)
    file = tmp_path / "www" / "photo.jpg"
    file.parent.mkdir()
    file.write_bytes(content)
    hass.config.config_dir = str(tmp_path)
    hass.config.media_dirs = {"local": str(file.parent)}
    hass.config.allowlist_external_dirs = {str(file.parent)}
    aioclient_mock.get(WEB, content=content)
    addresses = {
        "web": WEB,
        "local": "/local/photo.jpg",
        "media folder": "/media/local/photo.jpg",
        "media source": "media-source://media_source/local/photo.jpg",
        "camera": "camera.door",
        "image": "image.door",
        "data": f"data:image/png;base64,{b64encode(content).decode()}",
    }
    playable = PlayMedia("/media/photo.jpg", "image/jpeg", path=file)
    answer = AsyncMock(return_value=SimpleNamespace(content=content))
    with (
        patch("homeassistant.components.camera.async_get_image", answer),
        patch("homeassistant.components.image.async_get_image", answer),
        patch(
            "homeassistant.components.media_source.async_resolve_media",
            AsyncMock(return_value=playable),
        ),
    ):
        loaded, warnings = await load(hass, addresses[source])

    assert warnings == []
    expected, _ = await drawn(hass, encoded(upright))
    assert (await render(loaded)).tobytes() == expected.tobytes()


async def test_one_photo_in_two_elements_is_upright_in_both(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    aioclient_mock.get(WEB, content=taken(upright_picture(), 6))
    first = image_element(WEB)
    second = {**first, "x": 200, "rotate": 90}

    loaded = await async_load_images(hass, [first, second], [])

    assert aioclient_mock.call_count == 1
    assert [element["rotate"] for element in loaded] == [90, 180]
    assert [first["rotate"], second["rotate"]] == [0, 90]


@pytest.mark.parametrize("rotate", ["90", "sideways", float("inf"), [90]])
@pytest.mark.parametrize("method", ["stretch", "cover"])
async def test_a_turn_that_is_no_angle_still_fails_in_the_renderer_only(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, rotate: Any, method: str
) -> None:
    aioclient_mock.get(WEB, content=taken(upright_picture(), 6))
    element = {**image_element(WEB), "rotate": rotate, "resize_method": method}

    [loaded] = await async_load_images(hass, [element], [])

    assert loaded["rotate"] == rotate
    with pytest.raises(ValueError, match="Failed to process image"):
        await render([loaded])


async def test_photos_with_marks_are_held_as_files_and_decoded_one_at_a_time(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker
) -> None:
    elements = []
    for mark in STORED:
        address = f"https://example.org/{mark}.jpg"
        aioclient_mock.get(address, content=taken(upright_picture(), mark, "JPEG"))
        elements.append(image_element(address))
    pictures = OpenedPictures()

    with patch.object(Image, "open", pictures.open):
        loaded = await async_load_images(hass, elements, [])
        assert pictures.alive() == 0
        assert all(isinstance(element["url"], bytes) for element in loaded)
        await render(loaded)

    assert pictures.most_active == 1
    assert pictures.most_alive == 1


@pytest.mark.parametrize("mark", MIRRORED)
@pytest.mark.parametrize("image_format", ["PNG", "JPEG"])
@pytest.mark.parametrize(
    ("method", "size"), [("crop", (6000, 4500)), ("cover", (12000, 600))]
)
async def test_a_huge_mirrored_photo_keeps_its_size(
    hass: HomeAssistant,
    mark: int,
    image_format: str,
    method: str,
    size: tuple[int, int],
) -> None:
    upright = upright_picture(size)
    changes = {"resize_method": method, "x": 0, "y": 0, "xsize": 400, "ysize": 240}

    picture, loaded = await drawn(hass, taken(upright, mark, image_format), **changes)

    with Image.open(BytesIO(loaded["url"])) as handed_on:
        assert handed_on.size == size
    expected, _ = await drawn(hass, taken(upright, 1, image_format), **changes)
    noise = 0 if image_format == "PNG" else 12
    difference = ImageChops.difference(picture.convert("RGB"), expected.convert("RGB"))
    assert max(high for _, high in difference.getextrema()) <= noise


@pytest.mark.parametrize("mark", [6, 7])
async def test_a_photo_with_far_too_many_pixels_is_left_out(
    hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, mark: int
) -> None:
    aioclient_mock.get(WEB, content=taken(upright_picture(), mark))

    with patch.object(Image, "MAX_IMAGE_PIXELS", 10):
        loaded, warnings = await load(hass, WEB)

    assert loaded == []
    assert warnings[0].details["message"] == "the picture has too many pixels"
