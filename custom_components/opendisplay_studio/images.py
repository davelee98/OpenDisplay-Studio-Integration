"""
Turn the image sources of `dlimg` elements into image data the renderer can draw.

The renderer loads absolute file paths and web addresses itself. Neither suits Home
Assistant: any file could be read, a failure stops the whole dashboard, and a slow
server keeps one of the few places for rendering busy. The renderer also knows nothing
about camera entities or Home Assistant's `/local` and `/media` paths. So every source
is loaded and checked here, before the render, where one that fails can be left out.
"""

from __future__ import annotations

import asyncio
import re
from base64 import b64decode
from dataclasses import dataclass
from functools import partial
from io import BytesIO
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from aiohttp import ClientError, ClientResponseError, InvalidURL
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util.hass_dict import HassKey
from PIL import ExifTags, Image

from .const import DATA_TIMEOUT_SECONDS, DOMAIN, LOGGER
from .render_warnings import RenderWarning, WarningCode

if TYPE_CHECKING:
    from collections.abc import Callable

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
# A web address whose parts are certain: the scheme, a user and password, and the rest.
READABLE_ADDRESS: Final = re.compile(
    r"(https?://)(?:[^/?#]*@)?((?:[\w.-]+|\[[^]/?#@]+\])(?::\d+)?(?:[/?#].*)?)",
    re.DOTALL,
)
BASE64_MARK: Final = ";base64,"
# A picture inside its address can be megabytes of text. A warning shows its type only.
MAX_DATA_TYPE_LENGTH: Final = 40

NOT_A_PICTURE: Final = "this is not a picture Studio can read"
# The renderer refuses to enlarge a picture for these, and draws nothing at all then.
FILLING_METHODS: Final = ("cover", "crop")

# Degrees clockwise that the EXIF mark of a camera asks for, by how it was held.
# The renderer turns a picture by any angle, so these cost nothing more.
TURNS_BY_MARK: Final = {3: 180, 6: 90, 8: 270}
# But it cannot mirror one.
MIRRORINGS_BY_MARK: Final = {
    2: Image.Transpose.FLIP_LEFT_RIGHT,
    4: Image.Transpose.FLIP_TOP_BOTTOM,
    5: Image.Transpose.TRANSPOSE,
    7: Image.Transpose.TRANSVERSE,
}
# What Pillow calls the photos of cameras; many phones put several into one file.
JPEG_FORMATS: Final = ("JPEG", "MPO")

# A decoded picture takes far more memory than its file, so one is decoded at a time.
DECODING: HassKey[asyncio.Semaphore] = HassKey(f"{DOMAIN}.decoding")


def is_web_address(url: str) -> bool:
    """Return whether an image source is loaded from the network."""
    return url.startswith(WEB_PREFIXES)


class ImageSourceError(Exception):
    """An image source could not be turned into image data."""


@dataclass(frozen=True, slots=True)
class _Source:
    """A picture that can be decoded, without its pixels."""

    content: bytes
    size: tuple[int, int]
    for_renderer: str | bytes
    # Degrees clockwise until the picture stands upright.
    turn: int = 0


async def async_load_images(
    hass: HomeAssistant, elements: list[dict[str, Any]], warnings: list[RenderWarning]
) -> list[dict[str, Any]]:
    """
    Return `elements` with a source for every `dlimg` that the renderer can draw.

    All pictures are loaded at the same time, each address once. One that cannot be
    loaded is left out and reported, so it never stops the whole dashboard.
    """
    addresses = list(
        dict.fromkeys(_address(element) for element in elements if _is_image(element))
    )
    results = await asyncio.gather(*(_async_source(hass, url) for url in addresses))
    sources = dict(zip(addresses, results, strict=True))
    for url, result in sources.items():
        if isinstance(result, ImageSourceError):
            details = {"url": _shown_address(url), "message": str(result)}
            warnings.append(RenderWarning(WarningCode.IMAGE_FAILED, details=details))
    loaded: list[dict[str, Any]] = []
    for element in elements:
        if not _is_image(element):
            loaded.append(element)
            continue
        source = sources[_address(element)]
        if isinstance(source, ImageSourceError):
            continue
        upright = _upright(element, source.turn)
        if element.get("resize_method") in FILLING_METHODS:
            fill = partial(_filling_if_possible, upright, source)
            loaded.append(await _async_decode(hass, fill))
        else:
            loaded.append({**upright, "url": source.for_renderer})
    return loaded


def _is_image(element: dict[str, Any]) -> bool:
    return element.get("type") == "dlimg"


def _address(element: dict[str, Any]) -> str:
    """Return the source of an image; an Inklet may give none, or something else."""
    url = element.get("url")
    return url if isinstance(url, str) else ""


def picture_address(element: dict[str, Any]) -> str | None:
    """Return the source of a picture, or None for another element."""
    return _address(element) if _is_image(element) else None


def image_entities(elements: list[dict[str, Any]]) -> set[str]:
    """Return the camera and image entities whose pictures are among `elements`."""
    addresses = {_address(element) for element in elements if _is_image(element)}
    return {url for url in addresses if ENTITY_PATTERN.fullmatch(url)}


def _shown_address(url: str) -> str:
    """Return the address for a warning: short, and without a password."""
    if url.startswith(DATA_PREFIX):
        return url.partition(",")[0].partition(";")[0][:MAX_DATA_TYPE_LENGTH]
    if url.startswith((LOCAL_PREFIX, MEDIA_PREFIX, MEDIA_SOURCE_PREFIX)):
        return url
    if readable := READABLE_ADDRESS.fullmatch(url):
        return "".join(readable.groups())
    # Wrongly written, so a password can be anywhere before the last `@`.
    _, mark, rest = url.rpartition("@")
    return f"…@{rest}" if mark else url


async def _async_source(hass: HomeAssistant, url: str) -> _Source | ImageSourceError:
    """Return the picture at an address, or why there is none."""
    try:
        async with asyncio.timeout(DATA_TIMEOUT_SECONDS):
            content = await _async_load(hass, url)
        # Waiting for the decoding of other pictures does not count as a slow source.
        return await _async_decode(hass, partial(_checked_source, url, content))
    except ImageSourceError as err:
        return err
    except TimeoutError:
        return ImageSourceError(f"no answer within {DATA_TIMEOUT_SECONDS} s")
    except Exception:  # noqa: BLE001 - a camera or media source can raise anything
        # Without the address, which can hold a password.
        LOGGER.exception("A picture of a dashboard could not be loaded")
        return ImageSourceError("the picture cannot be loaded; the log says why")


async def _async_decode[Result](
    hass: HomeAssistant, decode: Callable[[], Result]
) -> Result:
    """
    Run something that decodes a picture, one at a time.

    A thread cannot be cancelled. So the next one waits for its end, also when nobody
    waits for its result any more.
    """
    turn = hass.data.setdefault(DECODING, asyncio.Semaphore(1))
    await turn.acquire()

    def ended(future: asyncio.Future[Result]) -> None:
        turn.release()
        if not future.cancelled():
            future.exception()  # Otherwise an error that nobody waits for is logged.

    future = hass.async_add_executor_job(decode)
    future.add_done_callback(ended)
    await asyncio.wait([future])
    return future.result()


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


def _checked_source(url: str, content: bytes) -> _Source:
    """Return the picture as the renderer gets it, or raise `ImageSourceError`."""
    size, mark = _checked_size_and_mark(content)
    mirroring = MIRRORINGS_BY_MARK.get(mark)
    if mirroring is not None:
        size, content = _mirrored(content, mirroring)
        return _Source(content, size, content)
    # The renderer reads a picture inside its address in the same way as Studio does.
    for_renderer = url if url.startswith(DATA_PREFIX) else content
    return _Source(content, size, for_renderer, TURNS_BY_MARK.get(mark, 0))


def _checked_size_and_mark(content: bytes) -> tuple[tuple[int, int], int]:
    """
    Decode the whole picture, so that a broken one shows here.

    Return its size and its EXIF mark, which says how the camera was held.

    The pixels are dropped again: those of a few photos together would fill the memory
    of a small computer. The renderer decodes one picture after another.
    """
    try:
        picture = Image.open(BytesIO(content))
        size = picture.size
        # A JPEG is still read to its end, but only every eighth pixel is worked out.
        picture.draft(picture.mode, (1, 1))
        picture.load()
    except Image.DecompressionBombError as err:
        raise ImageSourceError("the picture has too many pixels") from err
    except (OSError, SyntaxError, ValueError) as err:
        raise ImageSourceError(NOT_A_PICTURE) from err
    # Only now: a PNG can have its mark after the pixels, and Pillow itself turns a TIFF
    # and takes its mark away.
    return size, _mark(picture)


def _mark(picture: Image.Image) -> int:
    """Return the EXIF mark of a picture, or 0 if it has none that can be read."""
    try:
        mark = picture.getexif().get(ExifTags.Base.Orientation)
    except Exception:  # noqa: BLE001 - Pillow raises anything for broken EXIF
        return 0
    return mark if isinstance(mark, int) else 0


def _mirrored(
    content: bytes, mirroring: Image.Transpose
) -> tuple[tuple[int, int], bytes]:
    """
    Return the size and the file of a picture that is mirrored as its mark asks.

    A file and not the pixels, so that several such photos do not fill the memory.
    """
    picture = Image.open(BytesIO(content))
    mirrored = picture.transpose(mirroring)
    if mirrored.mode == "CMYK":  # A PNG cannot hold the colors of a printer.
        mirrored = mirrored.convert("RGB")
    output = BytesIO()
    if picture.format in JPEG_FORMATS:
        # A PNG of a photo takes seconds to write, and this happens for every drawing.
        mirrored.save(output, format="JPEG", quality=95, subsampling=0)
    else:
        mirrored.save(output, format="PNG", compress_level=1, icc_profile=None)
    return mirrored.size, output.getvalue()


def _upright(element: dict[str, Any], turn: int) -> dict[str, Any]:
    """Return the element with the turn that its photo needs on top of its own."""
    own_turn = element.get("rotate") or 0
    if not turn or not isinstance(own_turn, (int, float)):
        return element  # Only an Inklet can have a turn that the renderer refuses.
    return {**element, "rotate": own_turn + turn}


def _filling_if_possible(element: dict[str, Any], source: _Source) -> dict[str, Any]:
    """
    Return the element with a picture that fills its frame, if one can be made.

    An Inklet can ask for an endless size or turn. The renderer refuses such an element,
    and only there is it known which item has to be left out.
    """
    try:
        return _filling(element, source)
    except Exception:  # noqa: BLE001 - the renderer reports what is wrong
        return {**element, "url": source.for_renderer}


def _filling(element: dict[str, Any], source: _Source) -> dict[str, Any]:
    """
    Return the element with a picture that is large enough to fill its frame.

    One that is smaller on both axes is turned as the element says, and its middle is
    enlarged to the frame. The renderer draws any other one itself.
    """
    unchanged = {**element, "url": source.for_renderer}
    width, height, turn = (element.get(key, 0) for key in ("xsize", "ysize", "rotate"))
    if not all(isinstance(value, (int, float)) for value in (width, height, turn)):
        return unchanged  # Only an Inklet can have such values.
    # No turn makes a side shorter than the shorter one, so this needs no decoding.
    if min(source.size) >= min(width, height):
        return unchanged
    picture = Image.open(BytesIO(source.content))
    turned = picture.rotate(-turn, expand=True) if turn else picture
    if turned.width >= width or turned.height >= height:
        return unchanged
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
    try:
        path = (root / relative).resolve()
    except ValueError as err:  # A null byte.
        raise ImageSourceError("this cannot be a file name") from err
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
