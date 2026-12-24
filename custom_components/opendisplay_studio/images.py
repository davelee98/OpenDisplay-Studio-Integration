"""
Turn the image sources of `dlimg` elements into pictures the renderer can draw.

The renderer loads absolute file paths and web addresses itself. Neither suits Home
Assistant: any file could be read, a failure stops the whole dashboard, and a slow
server keeps one of the few places for rendering busy. The renderer also knows nothing
about camera entities or Home Assistant's `/local` and `/media` paths. So every source
is loaded and decoded here, before the render, where one that fails can be left out.
"""

from __future__ import annotations

import asyncio
import re
from base64 import b64decode
from io import BytesIO
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from aiohttp import ClientError, ClientResponseError, InvalidURL
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util.hass_dict import HassKey
from PIL import Image

from .const import DATA_TIMEOUT_SECONDS, DOMAIN, LOGGER
from .render_warnings import RenderWarning, WarningCode

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

ENTITY_PATTERN: Final = re.compile(r"^(camera|image)\.[a-z0-9_]+$")
LOCAL_PREFIX: Final = "/local/"
MEDIA_PREFIX: Final = "/media/"
MEDIA_SOURCE_PREFIX: Final = "media-source://"
MAX_IMAGE_BYTES: Final = 16 * 1024 * 1024
MAX_WEB_IMAGE_BYTES: Final = 32 * 1024 * 1024
CHUNK_BYTES: Final = 64 * 1024

WEB_PREFIXES: Final = ("http://", "https://")
DATA_PREFIX: Final = "data:"
BASE64_MARK: Final = ";base64,"
# A picture inside its address can be megabytes of text. A warning shows its type only.
MAX_DATA_TYPE_LENGTH: Final = 40

NOT_A_PICTURE: Final = "this is not a picture Studio can read"
# The renderer refuses to enlarge a picture for these, and draws nothing at all then.
FILLING_METHODS: Final = ("cover", "crop")

# A decoded picture takes far more memory than its file, so one is decoded at a time.
DECODING: HassKey[asyncio.Semaphore] = HassKey(f"{DOMAIN}.decoding")


def is_web_address(url: str) -> bool:
    """Return whether an image source is loaded from the network."""
    return url.startswith(WEB_PREFIXES)


class ImageSourceError(Exception):
    """An image source could not be turned into image data."""


async def async_load_images(
    hass: HomeAssistant, elements: list[dict[str, Any]], warnings: list[RenderWarning]
) -> list[dict[str, Any]]:
    """
    Return `elements` with every `dlimg` source replaced by the decoded picture.

    All pictures are loaded at the same time, each address once. One that cannot be
    loaded is left out and reported, so it never stops the whole dashboard.
    """
    addresses = list(
        dict.fromkeys(_address(element) for element in elements if _is_image(element))
    )
    results = await asyncio.gather(*(_async_picture(hass, url) for url in addresses))
    pictures = dict(zip(addresses, results, strict=True))
    for url, result in pictures.items():
        if isinstance(result, ImageSourceError):
            details = {"url": _shown_address(url), "message": str(result)}
            warnings.append(RenderWarning(WarningCode.IMAGE_FAILED, details=details))
    loaded: list[dict[str, Any]] = []
    for element in elements:
        if not _is_image(element):
            loaded.append(element)
            continue
        picture = pictures[_address(element)]
        if isinstance(picture, Image.Image):
            loaded.append(await _async_with_picture(hass, element, picture))
    return loaded


def _is_image(element: dict[str, Any]) -> bool:
    return element.get("type") == "dlimg"


def _address(element: dict[str, Any]) -> str:
    """Return the source of an image; an Inklet may give none, or something else."""
    url = element.get("url")
    return url if isinstance(url, str) else ""


def _shown_address(url: str) -> str:
    if not url.startswith(DATA_PREFIX):
        return url
    return url.partition(",")[0].partition(";")[0][:MAX_DATA_TYPE_LENGTH]


async def _async_picture(
    hass: HomeAssistant, url: str
) -> Image.Image | ImageSourceError:
    """Return the picture at an address, or why there is none."""
    try:
        async with asyncio.timeout(DATA_TIMEOUT_SECONDS):
            content = await _async_load(hass, url)
        # Waiting for the decoding of other pictures does not count as a slow source.
        async with hass.data.setdefault(DECODING, asyncio.Semaphore(1)):
            return await hass.async_add_executor_job(_decode, content)
    except ImageSourceError as err:
        return err
    except TimeoutError:
        return ImageSourceError(f"no answer within {DATA_TIMEOUT_SECONDS} s")
    except Exception:  # noqa: BLE001 - a camera or media source can raise anything
        # Without the address, which can hold a password.
        LOGGER.exception("A picture of a dashboard could not be loaded")
        return ImageSourceError("the picture cannot be loaded; the log says why")


async def _async_load(hass: HomeAssistant, url: str) -> bytes:
    """Return the content of the file, web address or entity."""
    if not url:
        raise ImageSourceError("the image has no address")
    if is_web_address(url):
        return await _async_web_image(hass, url)
    if url.startswith(DATA_PREFIX):
        return await hass.async_add_executor_job(_data_in_address, url)
    if ENTITY_PATTERN.fullmatch(url):
        return await _async_entity_image(hass, url)
    if url.startswith(MEDIA_SOURCE_PREFIX):
        path = await _async_media_source_path(hass, url)
    else:
        path = _local_path(hass, url)
    return await hass.async_add_executor_job(_read, path)


def _decode(content: bytes) -> Image.Image:
    """Decode the whole picture now, so that a broken one shows here and not later."""
    try:
        picture = Image.open(BytesIO(content))
        picture.load()
    except Image.DecompressionBombError as err:
        raise ImageSourceError("the picture has too many pixels") from err
    except (OSError, SyntaxError, ValueError) as err:
        raise ImageSourceError(NOT_A_PICTURE) from err
    return picture


async def _async_with_picture(
    hass: HomeAssistant, element: dict[str, Any], picture: Image.Image
) -> dict[str, Any]:
    """Return the element with its picture, which other elements may share."""
    if element.get("resize_method") in FILLING_METHODS:
        return await hass.async_add_executor_job(_filling, element, picture)
    return {**element, "url": picture}


def _filling(element: dict[str, Any], picture: Image.Image) -> dict[str, Any]:
    """
    Return the element with a picture that is large enough to fill its frame.

    One that is smaller on both axes is turned as the element says, and its middle is
    enlarged to the frame. The renderer draws any other one itself.
    """
    width, height, turn = (element.get(key, 0) for key in ("xsize", "ysize", "rotate"))
    if not all(isinstance(value, (int, float)) for value in (width, height, turn)):
        return {**element, "url": picture}  # Only an Inklet can have such values.
    turned = picture.rotate(-turn, expand=True) if turn else picture
    if turned.width >= width or turned.height >= height:
        return {**element, "url": picture}
    scale = max(width / turned.width, height / turned.height)
    left = (turned.width - width / scale) / 2
    top = (turned.height - height / scale) / 2
    enlarged = turned.resize(
        (int(width), int(height)),
        Image.Resampling.LANCZOS,
        box=(max(left, 0), max(top, 0), turned.width - left, turned.height - top),
    )
    return {**element, "url": enlarged, "rotate": 0}


async def _async_web_image(hass: HomeAssistant, url: str) -> bytes:
    """Read a picture from the web, but never more of it than the limit."""
    try:
        async with async_get_clientsession(hass).get(url) as response:
            response.raise_for_status()
            content = bytearray()
            async for chunk in response.content.iter_chunked(CHUNK_BYTES):
                content += chunk
                if len(content) > MAX_WEB_IMAGE_BYTES:
                    raise ImageSourceError("the picture is larger than 32 MB")
            return bytes(content)
    except ClientResponseError as err:
        message = f"the server answered {err.status}"
        raise ImageSourceError(message) from err
    except InvalidURL as err:
        raise ImageSourceError("this is not a web address") from err
    except TimeoutError:
        raise
    except ClientError as err:
        raise ImageSourceError("the server cannot be reached") from err


def _data_in_address(url: str) -> bytes:
    """Return the picture that a `data:` address holds itself."""
    _, mark, content = url.partition(BASE64_MARK)
    if not mark:
        raise ImageSourceError("only a data address in base64 can be read")
    try:
        return b64decode(content)
    except ValueError as err:
        raise ImageSourceError(NOT_A_PICTURE) from err


async def _async_media_source_path(hass: HomeAssistant, uri: str) -> Path:
    """
    Resolve a media source of any kind (local media, Image upload, …) to its file.

    Only a source that is a file on this machine can be drawn: a stream or a
    service on the internet has nothing the renderer can read.
    """
    # Imported here: a dashboard without images never needs the media source component.
    from homeassistant.components import media_source  # noqa: PLC0415

    try:
        playable = await media_source.async_resolve_media(hass, uri, None)
    except media_source.Unresolvable as err:
        raise ImageSourceError(str(err)) from err
    if playable.path is None:
        message = "this media source gives no file Home Assistant can read"
        raise ImageSourceError(message)
    if not hass.config.is_allowed_path(str(playable.path)):
        message = "the file is outside the folders Home Assistant serves"
        raise ImageSourceError(message)
    return playable.path


async def _async_entity_image(hass: HomeAssistant, entity_id: str) -> bytes:
    # Imported here: the camera component pulls in image libraries that a
    # dashboard without a camera picture never needs.
    from homeassistant.components import camera, image  # noqa: PLC0415

    fetch = (
        camera.async_get_image
        if entity_id.startswith("camera.")
        else image.async_get_image
    )
    try:
        return bytes((await fetch(hass, entity_id)).content)
    except HomeAssistantError as err:
        raise ImageSourceError(str(err)) from err


def _local_path(hass: HomeAssistant, url: str) -> Path:
    """Map `/local/...` and `/media/<source>/...` to a file Home Assistant may serve."""
    if url.startswith(LOCAL_PREFIX):
        root = Path(hass.config.path("www"))
        relative = url.removeprefix(LOCAL_PREFIX)
    elif url.startswith(MEDIA_PREFIX):
        source, _, relative = url.removeprefix(MEDIA_PREFIX).partition("/")
        directory = hass.config.media_dirs.get(source)
        if directory is None:
            message = f"unknown media source {source!r}"
            raise ImageSourceError(message)
        root = Path(directory)
    else:
        raise ImageSourceError(
            "use a web address, a camera or image entity, a media source, "
            "/local/… or /media/…"
        )
    path = (root / relative).resolve()
    if not path.is_relative_to(root.resolve()) or not hass.config.is_allowed_path(
        str(path)
    ):
        raise ImageSourceError("the file is outside the folders Home Assistant serves")
    return path


def _read(path: Path) -> bytes:
    try:
        if path.stat().st_size > MAX_IMAGE_BYTES:
            raise ImageSourceError("the file is larger than 16 MB")
        return path.read_bytes()
    except OSError as err:
        message = f"the file cannot be read ({err.strerror})"
        raise ImageSourceError(message) from err
