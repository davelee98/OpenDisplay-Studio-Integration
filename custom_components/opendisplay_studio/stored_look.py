"""
Find what a primitive must store to look like an element that was drawn otherwise.

An automatic container and many Inklets draw a text with the exact layout of the
renderer and an icon by the corner of its square. A stored primitive can ask for
neither: its text is wrapped by other rules, and its anchor belongs to the ink. So the
renderer draws both here, and the stored place is moved until the pixels lie on each
other.
"""

from __future__ import annotations

import asyncio
from collections.abc import Collection
from dataclasses import dataclass, replace
from hashlib import sha256
from math import ceil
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
# How many of these are measured for one request, so that it does not hold up pictures.
MOST_SEARCHED_WIDTHS: Final = 500
# Their picture depends on a file, the web or a history, which are not loaded for this.
WITH_DATA: Final = frozenset({"dlimg", "plot"})
# What decides the lines of a text, beside the exact layout that some anchors need.
_LINE_FIELDS: Final = (
    *("value", "font", "size", "max_width", "truncate", "parse_colors"),
    *("spacing", "stroke_width"),
)
# No picture for a comparison is larger than that of the largest display.
_MOST_PIXELS: Final = 4096 * 4096
# Ink of one background color can only be seen on the other.
_BACKGROUNDS: Final = ("white", "black")


@dataclass(frozen=True, slots=True)
class _StoredLook:
    """What a primitive must store, on the display."""

    fields: _Element
    is_same: bool


@dataclass(frozen=True, slots=True)
class _Ink:
    """The pixels that an element draws, and where they are on the display."""

    box: Box
    # Tells pictures apart. It is None when there is nothing to see, and then the box is
    # the one that was measured.
    look: object
    # The renderer failed on the element, so there is nothing to see either.
    is_failed: bool = False


class LookFinder:
    """
    Finds stored looks for one dashboard. It reads fonts and draws, so use it in a job.

    The number of tries is limited: at most three anchors are drawn for an element, and
    `MOST_SEARCHED_WIDTHS` wrap widths are measured for all of them together. After that
    a text only tries its own width, none and that of its frame.
    """

    def __init__(self, display: tuple[int, int], accent_color: str) -> None:
        """Keep what the renderer needs to know about the display."""
        self._display = display
        self._accent_color = accent_color
        self._fonts = font_directories_in_use()
        self._fitter = TextFitter(self._fonts)
        self._texts = TextMeasurer(self._fonts)
        self._known_lines: dict[tuple[object, ...], tuple[str, ...]] = {}
        self._known_ink: dict[str, _Ink] = {}
        self._searches_left = MOST_SEARCHED_WIDTHS

    def prepared(self, stored: _Element) -> _Element:
        """Return the element that is drawn for a stored one."""
        return prepare_element(stored, self._fitter)

    def is_drawable(self, element: _Element) -> bool:
        """Return whether a prepared element shows anything: the renderer may fail."""
        return self._ink(element).look is not None

    def is_failing(self, element: _Element) -> bool:
        """Return whether the renderer fails on a prepared element."""
        return self._ink(element).is_failed

    def looks_same(self, before: _Element | None, after: _Element | None) -> bool:
        """
        Return whether two prepared elements are drawn alike; None is not drawn at all.

        Without its data, a picture or a plot only looks the same when nothing about it
        is new.
        """
        if before == after:
            return True
        if after is None or after["type"] in WITH_DATA:
            return False
        ink = None if before is None else self._ink(before)
        now = self._ink(after)
        if now.look is None:
            return ink is None or ink.look is None
        return ink == now

    def find(
        self, stored: _Element, arranged: _Element, driven: Collection[str]
    ) -> _Element:
        """
        Return the fields with which `stored` looks like `arranged`, on the display.

        `stored` is the element as the user made it, and an expression sets each of its
        `driven` fields. Its own anchor and wrap width stay if they can. When nothing
        gives the same pixels, the closest place is returned.
        """
        return self._find(stored, arranged, driven).fields

    def _find(
        self, stored: _Element, arranged: _Element, driven: Collection[str]
    ) -> _StoredLook:
        lines = self._lines(arranged)
        closest: _StoredLook | None = None
        anchors = [{}] if "anchor" in driven else _anchors(stored)
        frame = None if "max_width" in driven else arranged.get("max_width")
        for anchor in anchors:
            candidate = self._wrapped({**stored, **anchor}, frame, lines)
            if candidate is None:
                continue
            look = self._placed(stored, candidate, arranged)
            if look.is_same:
                return look
            closest = closest or look
        if closest is None:
            widened = {} if frame is None else {"max_width": self._limited(frame)}
            candidate = {**stored, **widened}
            closest = self._placed(stored, candidate, arranged)
        return closest

    def pictures(self, elements: list[_Element]) -> list[bytes]:
        """
        Return the pixels of prepared elements on the display, once on each background.

        What needs data is left out. Raises what the renderer raises when it fails.
        """
        drawn = [element for element in elements if element["type"] not in WITH_DATA]
        pictures = asyncio.run(self._async_pictures(drawn, self._display))
        return [picture.tobytes() for picture in pictures]

    # -- line breaks --------------------------------------------------------

    def _lines(self, element: _Element) -> tuple[str, ...]:
        """Return the lines of an element as it is drawn; only a text has some."""
        if element["type"] != "text":
            return ()
        if element.get("exact_layout"):
            return self._exact_lines(element)
        return self._measured_lines(element)

    def _exact_lines(self, element: _Element) -> tuple[str, ...]:
        return tuple(self._texts.fit(element).metrics.lines)

    def _measured_lines(self, element: _Element) -> tuple[str, ...]:
        """Return the lines of a stored text as Studio has them drawn."""
        if needs_exact_text(element):
            return self._exact_lines(element)
        if element.get("parse_colors") and "max_width" not in element:
            parts = parse_colored_text(element["value"], "black")
            element = {**element, "value": "".join(part.text for part in parts)}
        return text_lines(element)

    def _limited(self, width: int) -> int:
        return max(1, min(self._display[0], width))

    def _wrap_widths(self, own: int | None, frame: int | None) -> list[int | None]:
        """Return the wrap widths to try: the user's own, none, and around the frame."""
        if frame is None:
            return [own]
        around = (
            self._limited(frame + side * distance)
            for distance in range(1, WIDTH_SEARCH + 1)
            for side in (1, -1)
        )
        return list(dict.fromkeys([own, None, self._limited(frame), *around]))

    def _drawn_lines(
        self, element: _Element, *, is_searched: bool
    ) -> tuple[str, ...] | None:
        """Return the lines of a stored text; None when too many were searched."""
        # By the top or the bottom, lines are broken by the exact layout.
        is_middle = (element.get("anchor") or "la")[1] not in "tb"
        key = (is_middle, *(element.get(field) for field in _LINE_FIELDS))
        if key not in self._known_lines:
            if is_searched and not self._searches_left:
                return None
            self._searches_left -= is_searched
            self._known_lines[key] = self._measured_lines(element)
        return self._known_lines[key]

    def _wrapped(
        self, element: _Element, frame: int | None, lines: tuple[str, ...]
    ) -> _Element | None:
        """Return `element` with a wrap width that gives `lines`, if there is one."""
        if element["type"] != "text":
            return element
        own = element.get("max_width")
        always = {own, None, None if frame is None else self._limited(frame)}
        for width in self._wrap_widths(own, frame):
            candidate = {**element, "max_width": width}
            if width is None:
                del candidate["max_width"]
            if self._drawn_lines(candidate, is_searched=width not in always) == lines:
                return candidate
        return None

    # -- place --------------------------------------------------------------

    def _placed(
        self, stored: _Element, candidate: _Element, arranged: _Element
    ) -> _StoredLook:
        """Move `candidate` onto the pixels of `arranged`, and compare them."""
        wanted, drawn = self._ink(arranged), self._ink(self.prepared(candidate))
        fields: _Element = {
            "x": candidate["x"] + wanted.box.x - drawn.box.x,
            "y": candidate["y"] + wanted.box.y - drawn.box.y,
        }
        for key in ("anchor", "max_width"):
            if candidate.get(key) != stored.get(key):
                fields[key] = candidate.get(key)
        return _StoredLook(fields, is_same=wanted.look == drawn.look)

    # -- pixels -------------------------------------------------------------

    def _ink(self, element: _Element) -> _Ink:
        """Return what an element draws, on a picture that is only as large as it."""
        measured = primitive_box(element, self._display)
        # Also for what hangs out a little, such as the smooth edges of letters.
        letters = 2 * (element.get("size", 0) + element.get("stroke_width", 0))
        margin = ceil(letters + element.get("width", 1)) + 2
        # The renderer moves each part of a colored text by its own anchor. So a part
        # can be drawn as far as the whole width beside the text.
        beside = margin + (measured.width if element.get("parse_colors") else 0)
        size = (measured.width + 2 * beside, measured.height + 2 * margin)
        if size[0] * size[1] > _MOST_PIXELS:
            # Nobody knows how it looks, so it is not like any other.
            return _Ink(measured, object())
        dx, dy = beside - measured.x, margin - measured.y
        [moved] = translate_elements([element], dx, dy)
        # The same element is often looked at again, also in another place.
        key = repr(sorted(moved.items()))
        if key not in self._known_ink:
            self._known_ink[key] = self._drawn_ink(moved, size)
        ink = self._known_ink[key]
        if ink.look is None:
            return replace(ink, box=measured)
        return replace(ink, box=ink.box.moved(-dx, -dy))

    def _drawn_ink(self, element: _Element, size: tuple[int, int]) -> _Ink:
        """Draw an element on a picture, and find its pixels."""
        nowhere = Box(0, 0, 0, 0)
        try:
            pictures = asyncio.run(self._async_pictures([element], size))
        except TypeError, ValueError, OSError:
            return _Ink(nowhere, None, is_failed=True)
        boxes = [
            box
            for picture, background in zip(pictures, _BACKGROUNDS, strict=True)
            if (box := _ink_box(picture, background)) is not None
        ]
        if not boxes:
            return _Ink(nowhere, None)
        lefts, tops, rights, bottoms = zip(*boxes, strict=True)
        left, top, right, bottom = min(lefts), min(tops), max(rights), max(bottoms)
        look = sha256()
        for picture in pictures:
            look.update(picture.crop((left, top, right, bottom)).tobytes())
        return _Ink(Box(left, top, right - left, bottom - top), look.digest())

    async def _async_pictures(
        self, elements: list[_Element], size: tuple[int, int]
    ) -> list[Image.Image]:
        """Draw elements once on each background."""
        pictures = [
            await generate_image(
                *size,
                elements,
                background=background,
                accent_color=self._accent_color,
                font_dirs=self._fonts,
            )
            for background in _BACKGROUNDS
        ]
        return [picture.convert("RGB") for picture in pictures]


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
