"""Turn primitives into the elements that are drawn, with the pixels each one takes."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any

from .exact_text import TextFitter
from .flatten import Placed, shift_primitive
from .measure import (
    font_directories_in_use,
    primitive_box,
    refresh_fonts,
    text_lines,
)
from .odl import Box
from .render_warnings import RenderWarning, WarningCode, item_warning


@dataclass(frozen=True, slots=True)
class PreparedPrimitive:
    """What is drawn for one primitive; `element` is None when it cannot be drawn."""

    element: dict[str, Any] | None
    box: Box
    warnings: list[RenderWarning]
    # The fields that the frame decided, for a primitive in an automatic container.
    frame_fields: frozenset[str] = frozenset()


def needs_exact_text(element: dict[str, Any]) -> bool:
    """
    Return whether the renderer fails on `element` without its exact text layout.

    It cannot place several lines by their top or bottom, and then draws no picture at
    all. Text with color markup is placed in another way, which works.
    """
    return (
        element["type"] == "text"
        and (element.get("anchor") or "la")[1] in "tb"
        and not element.get("parse_colors")
        and len(text_lines(element)) > 1
    )


def prepare_element(element: dict[str, Any], fitter: TextFitter) -> dict[str, Any]:
    """Return the element that is drawn for a primitive with a place of its own."""
    return fitter.fit(element).element if needs_exact_text(element) else element


def _prepare(
    item: dict[str, Any],
    element: dict[str, Any],
    display: tuple[int, int],
    fitter: TextFitter,
) -> PreparedPrimitive:
    if not needs_exact_text(element):
        return PreparedPrimitive(element, primitive_box(element, display), [])
    fitted = fitter.fit(element)
    warnings = [
        item_warning(item, WarningCode.TEXT_OVERFLOW, shortage)
        for shortage in fitted.shortages
    ]
    return PreparedPrimitive(fitted.element, fitted.box, warnings)


def prepare_primitives(
    placed_items: Iterable[Placed], display: tuple[int, int]
) -> dict[str, PreparedPrimitive]:
    """
    Return what is drawn for every primitive in `placed_items`, by item id.

    Reads font files: call it from an executor job. The editor's boxes and every
    picture come from this one result, so they agree.
    """
    refresh_fonts()
    fitter = TextFitter(font_directories_in_use())
    return {
        placed.item["id"]: _prepare(
            placed.item,
            shift_primitive(placed.item["primitive"], placed.x, placed.y),
            display,
            fitter,
        )
        for placed in placed_items
        if placed.item["kind"] == "primitive"
    }
