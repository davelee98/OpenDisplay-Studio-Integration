"""Bounded in-process ODL rendering shared by every output surface."""

from __future__ import annotations

import asyncio
import json
import re
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from io import BytesIO
from time import monotonic
from typing import Any, Final

from aiohttp import ClientSession
from odl_renderer import generate_image  # type: ignore[import-untyped]
from odl_renderer.types import DataProvider  # type: ignore[import-untyped]
from PIL import Image, ImageChops, ImageDraw

# Left, top, right and bottom (exclusive) of what an element draws.
type InkBox = tuple[int, int, int, int]

INK_BOX_CACHE_LIMIT = 256

# How the renderer names the element it cannot draw, counted from 1.
FAILED_ELEMENT: Final = re.compile(r"Element (\d+)(?=:| \(type )")


class OdlRenderError(RuntimeError):
    """ODL could not be converted into an exact-size PNG."""


class OdlElementError(OdlRenderError):
    """The renderer cannot draw one of the elements."""

    def __init__(self, index: int, error: Exception) -> None:
        """Keep the position of the element, from 0, and what is wrong with it."""
        super().__init__(str(error))
        self.index = index
        self.reason: BaseException = (
            error if error.__cause__ is None else error.__cause__
        )


def _holds(value: object, wanted: object) -> bool:
    """Return whether `wanted` is somewhere in the value of an element."""
    if isinstance(value, dict):
        return any(_holds(inner, wanted) for inner in value.values())
    if isinstance(value, list | tuple):
        return any(_holds(inner, wanted) for inner in value)
    return value == wanted


@dataclass(frozen=True, slots=True)
class OdlRenderResult:
    """PNG bytes and timings measured by the local renderer."""

    png: bytes
    timings: dict[str, float]


def _with_clear_margin(image: Image.Image, margin: int) -> Image.Image:
    """
    Return the picture with the margin around the display see-through where it is empty.

    The renderer paints the background everywhere. In the margin that would hide the
    editor's own backdrop and make the display look larger than it is, so the pixels
    there that still have the background color become transparent; the display itself
    stays opaque.
    """
    rgb = image.convert("RGB")
    background = Image.new("RGB", rgb.size, rgb.getpixel((0, 0)))
    alpha = (
        ImageChops.difference(rgb, background)
        .convert("L")
        .point(lambda value: 255 if value else 0)
    )
    ImageDraw.Draw(alpha).rectangle(
        (margin, margin, rgb.width - margin - 1, rgb.height - margin - 1), fill=255
    )
    rgb.putalpha(alpha)
    return rgb


def _without_margin(image: Image.Image, margin: int) -> Image.Image:
    """Return the display itself: the picture with the margin around it cut off."""
    return image.crop((margin, margin, image.width - margin, image.height - margin))


def _encode_png(
    image: Image.Image, rotation: int, margin: int = 0, *, show_margin: bool = False
) -> bytes:
    if margin and not show_margin:
        image = _without_margin(image, margin)
    if rotation:
        # PIL turns counter-clockwise; the dashboard setting is clockwise.
        image = image.rotate(-rotation, expand=True)
    output = BytesIO()
    if margin and show_margin:
        _with_clear_margin(image, margin).save(output, format="PNG", optimize=False)
    else:
        image.convert("RGB").save(output, format="PNG", optimize=False)
    return output.getvalue()


class OdlRenderService:
    """Keep local rendering bounded without introducing another process."""

    def __init__(
        self,
        session: ClientSession,
        *,
        concurrency: int = 2,
        font_dirs: list[str] | None = None,
    ) -> None:
        self._session = session
        self._font_dirs = font_dirs or []
        self._semaphore = asyncio.Semaphore(concurrency)
        self._ink_boxes: dict[str, InkBox | None] = {}

    async def _async_in_slot[Result](
        self, start: Callable[[], Coroutine[Any, Any, Result]]
    ) -> Result:
        """Hold a place until the work ends, even if its caller is cancelled."""
        await self._semaphore.acquire()

        def finished(task: asyncio.Task[Result]) -> None:
            self._semaphore.release()
            if not task.cancelled():
                task.exception()  # The caller may have stopped waiting.

        work = asyncio.create_task(start())
        work.add_done_callback(finished)
        await asyncio.wait([work])
        return work.result()

    async def async_run_job[Result, **Arguments](
        self,
        job: Callable[Arguments, Result],
        *args: Arguments.args,
        **kwargs: Arguments.kwargs,
    ) -> Result:
        """
        Run other heavy work for a picture in a thread, in one of the render places.

        Do not call it from a job, and do not wait for a render inside of one.
        """
        return await self._async_in_slot(
            lambda: asyncio.to_thread(job, *args, **kwargs)
        )

    async def async_render(  # noqa: PLR0913
        self,
        *,
        width: int,
        height: int,
        elements: list[dict[str, Any]],
        background: str,
        accent_color: str,
        history: DataProvider | None = None,
        rotation: int = 0,
        margin: int = 0,
        show_margin: bool = False,
    ) -> OdlRenderResult:
        """
        Render ODL, check the size, then turn the picture clockwise by `rotation`.

        `width` and `height` include a `margin` drawn around the display. It is cut
        off the PNG, unless `show_margin` keeps it for the editor to look at.
        """
        requested_at = monotonic()

        async def render() -> OdlRenderResult:
            started_at = monotonic()
            picture = {
                "width": width,
                "height": height,
                "background": background,
                "accent_color": accent_color,
                "session": self._session,
                "data_provider": history,
                "font_dirs": self._font_dirs,
            }
            try:
                image = await generate_image(elements=elements, **picture)
            except (TypeError, ValueError, OSError) as err:
                raise await self._async_render_error(err, elements, **picture) from err
            rendered_at = monotonic()
            if image.size != (width, height):
                message = (
                    f"ODL renderer returned {image.width}x{image.height}; "
                    f"expected {width}x{height}"
                )
                raise OdlRenderError(message)
            png = await asyncio.to_thread(
                _encode_png, image, rotation, margin, show_margin=show_margin
            )
            completed_at = monotonic()
            return OdlRenderResult(
                png=png,
                timings={
                    "queue": round((started_at - requested_at) * 1000, 2),
                    "render": round((rendered_at - started_at) * 1000, 2),
                    "encode": round((completed_at - rendered_at) * 1000, 2),
                    "total": round((completed_at - requested_at) * 1000, 2),
                },
            )

        return await self._async_in_slot(render)

    async def _async_render_error(
        self, error: Exception, elements: list[dict[str, Any]], **picture: Any
    ) -> OdlRenderError:
        """
        Say which element the renderer could not draw, if it can be known.

        The renderer names a refused font but not the element that uses it. Hidden
        elements and fields that are not read can hold the same name, so each element
        that has it is drawn alone until one fails.
        """
        if match := FAILED_ELEMENT.match(str(error)):
            return OdlElementError(int(match[1]) - 1, error)
        source = getattr(error, "source", None)
        if source is None:
            return OdlRenderError(str(error))
        for index, element in enumerate(elements):
            if not _holds(element, source):
                continue
            try:
                await generate_image(elements=[element], **picture)
            except TypeError, ValueError, OSError:
                return OdlElementError(index, error)
        return OdlRenderError(str(error))

    async def async_ink_box(
        self,
        *,
        width: int,
        height: int,
        element: dict[str, Any],
        accent_color: str,
    ) -> InkBox | None:
        """
        Return where one element leaves ink, or None when it draws nothing.

        The renderer turns an element about the middle of what it drew, so the editor
        needs that very box. It is drawn on white and on black, because ink of the
        color of one background is plain on the other. Results are kept, because turning
        an element changes neither its ink nor this box.
        """
        key = json.dumps([width, height, accent_color, element], sort_keys=True)
        if key in self._ink_boxes:
            return self._ink_boxes[key]
        boxes = [
            await self._ink_box_on(background, width, height, element, accent_color)
            for background in ("white", "black")
        ]
        found = [box for box in boxes if box is not None]
        ink = (
            (
                min(box[0] for box in found),
                min(box[1] for box in found),
                max(box[2] for box in found),
                max(box[3] for box in found),
            )
            if found
            else None
        )
        if len(self._ink_boxes) >= INK_BOX_CACHE_LIMIT:
            self._ink_boxes.clear()
        self._ink_boxes[key] = ink
        return ink

    async def _ink_box_on(
        self,
        background: str,
        width: int,
        height: int,
        element: dict[str, Any],
        accent_color: str,
    ) -> InkBox | None:
        async with self._semaphore:
            try:
                image = await generate_image(
                    width,
                    height,
                    [element],
                    background=background,
                    accent_color=accent_color,
                    session=self._session,
                    font_dirs=self._font_dirs,
                )
            except TypeError, ValueError, OSError:
                return None
            rgb = image.convert("RGB")
            return ImageChops.difference(
                rgb, Image.new("RGB", rgb.size, background)
            ).getbbox()
