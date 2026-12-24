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
from typing import Any, Final

from custom_components.opendisplay_studio.odl import WidgetContext

from .typeface import render_in_font

COLOR_FIELDS: Final = frozenset({"color", "fill", "outline", "stroke_fill"})


@dataclass(frozen=True, slots=True, eq=False)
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


def _without_colors(element: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in element.items() if key not in COLOR_FIELDS}


def _take_copies(
    layout: _ComposedLayout,
    copies: list[dict[str, Any]],
    simplify: Callable[[dict[str, Any]], dict[str, Any]],
) -> bool:
    """Remove a copy of every element of `layout` from `copies`, or nothing at all."""
    remaining = [simplify(copy) for copy in copies]
    taken: list[dict[str, Any]] = list(copies)
    for element in layout.elements:
        try:
            position = remaining.index(simplify(element))
        except ValueError:
            return False
        del remaining[position], taken[position]
    copies[:] = taken
    return True


def _drawn_layouts(
    layouts: list[_ComposedLayout], drawn: list[dict[str, Any]]
) -> list[_ComposedLayout]:
    """
    Return the layouts whose elements the renderer returned.

    A renderer may try several layouts and keep the one that fits, so a layout counts
    only when it is recognized: by one of its own elements, or by a copy of each of them
    that differs in nothing but colors. In doubt it does not count, because a missing
    hint is better than a wrong one.
    """
    own = {id(element) for layout in layouts for element in layout.elements}
    returned = {id(element) for element in drawn}
    copies = [element for element in drawn if id(element) not in own]
    kept = [
        layout
        for layout in layouts
        if any(id(element) in returned for element in layout.elements)
    ]
    # Attempts can share elements. The copies belong to the attempt that explains most
    # of them, and to one that fits when two explain the same ones.
    rest = sorted(
        (layout for layout in layouts if layout.elements and layout not in kept),
        key=lambda layout: (-len(layout.elements), len(layout.overflows)),
    )
    copied: list[_ComposedLayout] = []
    for simplify in (dict, _without_colors):
        for layout in list(rest):
            if _take_copies(layout, copies, simplify):
                copied.append(layout)
                rest.remove(layout)
    if copies:
        copied = [layout for layout in copied if not _shares_elements(layout, rest)]
    return kept + copied


def _shares_elements(layout: _ComposedLayout, others: list[_ComposedLayout]) -> bool:
    """Return whether the elements of `layout` can come from one of the `others`."""
    return any(
        element in other.elements for other in others for element in layout.elements
    )


def render_with_overflows(
    renderer: Callable[[WidgetContext], list[dict[str, Any]]], context: WidgetContext
) -> tuple[list[dict[str, Any]], list[Any]]:
    """
    Run a widget's renderer; return its elements and the overflow of its layouts.

    The overflows are the `frame_overflows` of `odl_layout.layout_report()`. They are
    unknown, and there is no hint, for elements that the renderer kept from an earlier
    render, laid out in a thread of its own, or copied and changed in more than their
    colors.
    """
    overflows: list[Any] = []

    def watched(context: WidgetContext) -> list[dict[str, Any]]:
        with _noting_layouts() as layouts:
            elements = list(renderer(context))
        for layout in _drawn_layouts(layouts, elements):
            overflows.extend(layout.overflows)
        return elements

    return render_in_font(watched, context), overflows
