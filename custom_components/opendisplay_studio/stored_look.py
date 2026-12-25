"""
Find what a primitive must store to look the same without its automatic container.

An automatic container draws a text with the exact layout of the renderer and an icon by
the corner of its square. A stored primitive can ask for neither: its text is wrapped by
other rules, and its anchor belongs to the ink. So the renderer draws both here, and the
stored place is moved until the pixels lie on each other.
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any, Final

from odl_layout import TextMeasurer  # type: ignore[import-untyped]
from odl_renderer import generate_image  # type: ignore[import-untyped]
from odl_renderer.measure import (  # type: ignore[import-untyped]
    parse_colored_text,
)
from PIL import Image, ImageChops

from .exact_text import TextFitter
from .flatten import translate_elements
from .frame_primitives import TEXT_TYPES
from .measure import font_directories_in_use, primitive_box, text_lines
from .odl import Box
from .prepared_primitives import needs_exact_text, prepare_element

type _Element = dict[str, Any]

ANCHORED_TYPES: Final = TEXT_TYPES | {"icon", "icon_sequence"}
# How far from the width of its frame another wrap width is looked for, in pixels.
WIDTH_SEARCH: Final = 40
# No picture for a comparison is larger than that of the largest display.
_MOST_PIXELS: Final = 4096 * 4096
# Ink of one background color can only be seen on the other.
_BACKGROUNDS: Final = ("white", "black")


@dataclass(frozen=True, slots=True)
class StoredLook:
    """What a primitive must store, and whether it is drawn the same then."""

    fields: _Element
    is_same: bool


@dataclass(frozen=True, slots=True)
class _Ink:
    """The pixels that an element draws, and where they are."""

    box: tuple[int, int, int, int]
    pixels: tuple[bytes, ...]


@dataclass(frozen=True, slots=True)
class _Canvas:
    """A picture for one element, and how far the element is moved to be on it."""

    width: int
    height: int
    dx: int
    dy: int

    @property
    def is_too_large(self) -> bool:
        return self.width * self.height > _MOST_PIXELS


class LookFinder:
    """
    Finds stored looks for one dashboard. It reads fonts and draws, so use it in a job.

    The number of tries is limited: at most three anchors, and for each of them
    `2 * WIDTH_SEARCH + 3` wrap widths, of which only one is drawn.
    """

    def __init__(self, display: tuple[int, int], accent_color: str) -> None:
        """Keep what the renderer needs to know about the display."""
        self._display = display
        self._accent_color = accent_color
        self._fonts = font_directories_in_use()
        self._fitter = TextFitter(self._fonts)
        self._texts = TextMeasurer(self._fonts)

    def find(self, stored: _Element, arranged: _Element) -> StoredLook:
        """
        Return the fields with which `stored` looks like `arranged`, on the display.

        `stored` is the element as the user made it. Its own anchor and wrap width stay
        if they can. When nothing gives the same pixels, the closest place is returned.
        """
        canvas = self._canvas(arranged)
        wanted = self._ink(arranged, canvas)
        lines = self._exact_lines(arranged)
        closest: StoredLook | None = None
        for anchor in _anchors(stored):
            candidate = self._wrapped({**stored, **anchor}, arranged, lines)
            if candidate is None:
                continue
            look = self._placed(stored, candidate, arranged, canvas, wanted)
            if look.is_same:
                return look
            closest = closest or look
        if closest is None:
            candidate = {**stored, "max_width": self._limited(arranged["max_width"])}
            closest = self._placed(stored, candidate, arranged, canvas, wanted)
        return StoredLook(closest.fields, is_same=False)

    # -- line breaks --------------------------------------------------------

    def _exact_lines(self, element: _Element) -> tuple[str, ...]:
        if element["type"] != "text":
            return ()
        return tuple(self._texts.fit(element).metrics.lines)

    def _drawn_lines(self, element: _Element) -> tuple[str, ...]:
        """Return the lines of a stored text as Studio has them drawn."""
        if needs_exact_text(element):
            return self._exact_lines(element)
        if element.get("parse_colors") and "max_width" not in element:
            parts = parse_colored_text(element["value"], "black")
            element = {**element, "value": "".join(part.text for part in parts)}
        return text_lines(element)

    def _limited(self, width: int) -> int:
        return max(1, min(self._display[0], width))

    def _wrap_widths(self, own: int | None, frame: int | None) -> Iterator[int | None]:
        """Return the wrap widths to try: the user's own, none, and around the frame."""
        yield own
        if own is not None:
            yield None
        if frame is None:
            return
        yield self._limited(frame)
        for distance in range(1, WIDTH_SEARCH + 1):
            yield self._limited(frame + distance)
            yield self._limited(frame - distance)

    def _wrapped(
        self, element: _Element, arranged: _Element, lines: tuple[str, ...]
    ) -> _Element | None:
        """Return `element` with a wrap width that gives `lines`, if there is one."""
        if element["type"] != "text":
            return element
        own = element.get("max_width")
        for width in self._wrap_widths(own, arranged.get("max_width")):
            candidate = {**element, "max_width": width}
            if width is None:
                del candidate["max_width"]
            if self._drawn_lines(candidate) == lines:
                return candidate
        return None

    # -- place --------------------------------------------------------------

    def _placed(
        self,
        stored: _Element,
        candidate: _Element,
        arranged: _Element,
        canvas: _Canvas,
        wanted: _Ink | None,
    ) -> StoredLook:
        """Move `candidate` onto the pixels of `arranged`, and compare them."""
        x, y = arranged["x"], arranged["y"] + self._drop(candidate, arranged)
        started = {**candidate, "x": x, "y": y}
        drawn = self._ink(prepare_element(started, self._fitter), canvas)
        if wanted is not None and drawn is not None:
            x += wanted.box[0] - drawn.box[0]
            y += wanted.box[1] - drawn.box[1]
        fields: _Element = {"x": x, "y": y}
        for key in ("anchor", "max_width"):
            if candidate.get(key) != stored.get(key):
                fields[key] = candidate.get(key)
        if canvas.is_too_large:
            return StoredLook(fields, is_same=False)
        if wanted is None or drawn is None:
            # Without a letter there is nothing to see, so any place is the right one.
            return StoredLook(fields, is_same=wanted is drawn)
        return StoredLook(fields, is_same=wanted.pixels == drawn.pixels)

    def _drop(self, candidate: _Element, arranged: _Element) -> int:
        """Return about how far below the top of its box an element has its place."""
        vertical = (candidate.get("anchor") or "la")[1]
        # The place of other types is that of their first line or icon.
        height: int = candidate["size"]
        if candidate["type"] == "text":
            height = self._texts.fit(arranged).metrics.height
        return {"m": height // 2, "b": height}.get(vertical, 0)

    # -- pixels -------------------------------------------------------------

    def _canvas(self, arranged: _Element) -> _Canvas:
        """Return a picture for an element, with room for another anchor."""
        box = primitive_box(arranged, (0, 0))
        if arranged["type"] in TEXT_TYPES:
            metrics = self._texts.fit(arranged).metrics
            across = {"l": 0, "m": metrics.width // 2, "r": metrics.width}
            left = arranged["x"] - across[arranged["anchor"][0]]
            box = Box(left, arranged["y"], metrics.width, metrics.height)
        margin = 2 * (arranged["size"] + arranged.get("stroke_width", 0))
        return _Canvas(
            box.width + 2 * margin,
            box.height + 2 * margin,
            margin - box.x,
            margin - box.y,
        )

    def _ink(self, element: _Element, canvas: _Canvas) -> _Ink | None:
        """Draw an element on a picture of its own; None when nothing can be seen."""
        if canvas.is_too_large:
            return None
        [moved] = translate_elements([element], canvas.dx, canvas.dy)
        pictures = [
            asyncio.run(self._async_picture(moved, canvas, background))
            for background in _BACKGROUNDS
        ]
        boxes = [
            box
            for picture, background in zip(pictures, _BACKGROUNDS, strict=True)
            if (box := _ink_box(picture, background)) is not None
        ]
        if not boxes:
            return None
        lefts, tops, rights, bottoms = zip(*boxes, strict=True)
        box = (min(lefts), min(tops), max(rights), max(bottoms))
        return _Ink(box, tuple(picture.crop(box).tobytes() for picture in pictures))

    async def _async_picture(
        self, element: _Element, canvas: _Canvas, background: str
    ) -> Image.Image:
        image: Image.Image = await generate_image(
            canvas.width,
            canvas.height,
            [element],
            background=background,
            accent_color=self._accent_color,
            font_dirs=self._fonts,
        )
        return image.convert("RGB")


def _anchors(stored: _Element) -> list[_Element]:
    """
    Return the anchors to try, the user's own first.

    The others differ only from top to bottom. The top keeps the distance between lines,
    and the middle does not depend on how high the letters or icons are.
    """
    own = stored.get("anchor")
    across = (own or "lt")[0]
    others = [f"{across}{down}" for down in "tm" if f"{across}{down}" != own]
    return [{}, *({"anchor": anchor} for anchor in others)]


def _ink_box(picture: Image.Image, background: str) -> tuple[int, int, int, int] | None:
    empty = Image.new("RGB", picture.size, background)
    return ImageChops.difference(picture, empty).getbbox()
