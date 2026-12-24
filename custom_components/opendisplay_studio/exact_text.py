"""Measure and fit text with the libraries that draw it, so both agree to the pixel."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import odl_layout  # type: ignore[import-untyped]

from .odl import Box


@dataclass(frozen=True, slots=True)
class TextShortage:
    """An axis on which a text needs more room than it has, in pixels."""

    axis: str
    available: int
    required: int

    @property
    def excess(self) -> int:
        """Return how far the text hangs out."""
        return self.required - self.available


def _drawn_box(element: dict[str, Any], metrics: Any) -> Box:
    """
    Return where the renderer's exact text layout puts a text of `metrics`.

    It rounds the middle down, unlike the boxes of `measure.py`.
    """
    across, down = element.get("anchor") or "la"
    left = element["x"]
    top = element["y"]
    match across:
        case "m":
            left -= metrics.width // 2
        case "r":
            left -= metrics.width
    match down:
        case "m":
            top -= metrics.height // 2
        case "s":
            top -= metrics.baseline
        case "b" | "d":
            top -= metrics.height
    return Box(left, top, max(1, metrics.width), max(1, metrics.height))


@dataclass(frozen=True, slots=True)
class FittedText:
    """A text element to draw, the pixels it takes and where its room was too small."""

    element: dict[str, Any]
    box: Box
    shortages: tuple[TextShortage, ...]

    def warnings(self, name: str) -> list[str]:
        """Say for the item `name` on which axes the text does not fit."""
        return [
            f"{name}: the text needs {shortage.required} px of {shortage.axis} "
            f"but has {shortage.available}"
            for shortage in self.shortages
        ]


class TextFitter:
    """
    Fits `text` elements into the room they have, for one render of a dashboard.

    For code that places text and must know its size: the anchors that need it now,
    then automatic layouts (ROADMAP L3.3b), structured warnings (L2) and text that
    shrinks to its box (19.8). A text that Studio already draws without it keeps its
    own pixels and is measured by `measure.py`.

    Check `compat.supports_exact_text()` first. Create one per render, in the
    executor, and use it there: it reads font files. The names of fonts must already
    be resolved to installed ones, see `font_fallback.py`.
    """

    def __init__(self, font_directories: list[str]) -> None:
        """Look for fonts in `font_directories`, the folders the renderer is given."""
        self._measurer = odl_layout.TextMeasurer(font_directories)

    def fit(
        self,
        element: dict[str, Any],
        *,
        width: int | None = None,
        height: int | None = None,
        min_size: int | None = None,
    ) -> FittedText:
        """
        Return `element` as it must be drawn to take the pixels it was measured with.

        `width` and `height` limit the text beside its own `max_width`. With a
        `min_size` a text that does not fit is drawn smaller, but not below it.
        """
        fit = self._measurer.fit(element, width, height, min_size=min_size)
        shortages = tuple(
            TextShortage(overflow.axis, overflow.available, overflow.required)
            for overflow in fit.overflows
        )
        return FittedText(fit.element, _drawn_box(element, fit.metrics), shortages)
