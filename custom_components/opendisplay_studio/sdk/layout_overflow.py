"""
Find out which content of a widget did not fit, without any work for its author.

`compose` notes every layout here while the compiler runs a renderer. The notes belong
to that one run: they live in a context variable, which each render sets for itself, so
renders at the same time never see each other's. Outside a render nothing is noted.
"""

from __future__ import annotations

from collections.abc import Callable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any

from custom_components.opendisplay_studio.odl import WidgetContext

from .typeface import render_in_font


@dataclass(frozen=True, slots=True)
class _ComposedLayout:
    """The elements of one `compose` call and the overflow odl-layout found in it."""

    elements: list[dict[str, Any]]
    overflows: list[Any]


_LAYOUTS: ContextVar[list[_ComposedLayout] | None] = ContextVar(
    "composed_layouts", default=None
)


def note_layout(elements: list[dict[str, Any]], overflows: list[Any]) -> None:
    """Remember a layout for the render that is running, if there is one."""
    layouts = _LAYOUTS.get()
    if layouts is not None:
        layouts.append(_ComposedLayout(elements, overflows))


@contextmanager
def _noting_layouts() -> Iterator[list[_ComposedLayout]]:
    layouts: list[_ComposedLayout] = []
    token = _LAYOUTS.set(layouts)
    try:
        yield layouts
    finally:
        _LAYOUTS.reset(token)


def _drawn_layouts(
    layouts: list[_ComposedLayout], drawn: list[dict[str, Any]]
) -> list[_ComposedLayout]:
    """
    Return the layouts whose elements the renderer returned.

    A renderer may try several layouts and keep the one that fits. When it returns
    copies, none can be recognized, and the last one is taken for the one it kept.
    """
    returned = {id(element) for element in drawn}
    kept = [
        layout
        for layout in layouts
        if any(id(element) in returned for element in layout.elements)
    ]
    return kept or layouts[-1:]


def render_with_overflows(
    renderer: Callable[[WidgetContext], list[dict[str, Any]]], context: WidgetContext
) -> tuple[list[dict[str, Any]], list[Any]]:
    """
    Run a widget's renderer; return its elements and the overflow of its layouts.

    The overflows are those of `odl_layout.layout_report()`.
    """
    overflows: list[Any] = []

    def watched(context: WidgetContext) -> list[dict[str, Any]]:
        with _noting_layouts() as layouts:
            elements = list(renderer(context))
        for layout in _drawn_layouts(layouts, elements):
            overflows.extend(layout.overflows)
        return elements

    return render_in_font(watched, context), overflows
