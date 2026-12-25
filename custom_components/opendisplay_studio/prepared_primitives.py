"""
Turn primitives into the elements that are drawn, with the pixels each one takes.

What an Inklet returns gets the same text layout, so that its texts can have several
lines too.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any, Final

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

# The size of a text that names none, as in the renderer.
DEFAULT_TEXT_SIZE: Final = 20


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


def _as_the_renderer_reads_it(element: dict[str, Any]) -> dict[str, Any]:
    """Return a text of an Inklet with everything that measuring it needs."""
    complete = {
        **element,
        "value": str(element["value"]),
        "size": int(element.get("size", DEFAULT_TEXT_SIZE)),
    }
    if element.get("max_width") is not None:
        complete["max_width"] = int(element["max_width"])
    return complete


def _with_exact_text(element: dict[str, Any], fitter: TextFitter) -> dict[str, Any]:
    if element.get("type") != "text" or element.get("exact_layout"):
        return element
    try:
        complete = _as_the_renderer_reads_it(element)
        is_needed = needs_exact_text(complete)
        return fitter.fit(complete).element if is_needed else element
    except Exception:  # noqa: BLE001 - the renderer draws it or says what is wrong
        return element


def with_exact_text(elements: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Return what an Inklet drew, with the exact layout for texts that fail without it.

    Every other element stays as it is, also one that cannot be measured: nothing checks
    the fields of these elements, and the renderer accepts more than Studio does. Reads
    font files: call it from an executor job.
    """
    fitter = TextFitter(font_directories_in_use())
    return [_with_exact_text(element, fitter) for element in elements]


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
