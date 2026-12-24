"""Turn primitives into the elements that are drawn, with the pixels each one takes."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any

from .compat import supports_exact_text
from .exact_text import TextFitter
from .flatten import Placed, shift_primitive
from .measure import (
    font_directories_in_use,
    primitive_box,
    refresh_fonts,
    text_lines,
)
from .odl import Box


@dataclass(frozen=True, slots=True)
class PreparedPrimitive:
    """What is drawn for one primitive; `element` is None when it cannot be drawn."""

    element: dict[str, Any] | None
    box: Box
    warnings: list[str]


def _needs_exact_text(element: dict[str, Any]) -> bool:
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


def _prepare(
    name: str,
    element: dict[str, Any],
    display: tuple[int, int],
    fitter: TextFitter | None,
) -> PreparedPrimitive:
    if not _needs_exact_text(element):
        return PreparedPrimitive(element, primitive_box(element, display), [])
    if fitter is None:
        warning = (
            f"{name}: text with more than one line cannot be drawn at anchor "
            f"{element['anchor']} yet, so it is left out; choose anchor lm, mm or rm"
        )
        return PreparedPrimitive(None, primitive_box(element, display), [warning])
    fitted = fitter.fit(element)
    return PreparedPrimitive(fitted.element, fitted.box, fitted.warnings(name))


def prepare_primitives(
    placed_items: Iterable[Placed], display: tuple[int, int]
) -> dict[str, PreparedPrimitive]:
    """
    Return what is drawn for every primitive in `placed_items`, by item id.

    Reads font files: call it from an executor job. The editor's boxes and every
    picture come from this one result, so they agree.
    """
    refresh_fonts()
    fitter = TextFitter(font_directories_in_use()) if supports_exact_text() else None
    return {
        placed.item["id"]: _prepare(
            placed.item["name"],
            shift_primitive(placed.item["primitive"], placed.x, placed.y),
            display,
            fitter,
        )
        for placed in placed_items
        if placed.item["kind"] == "primitive"
    }
