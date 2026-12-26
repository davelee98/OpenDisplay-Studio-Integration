"""
Draw a dashboard even when the ODL renderer rejects one of its elements.

The renderer stops at the first element it cannot draw. The item of that element is
replaced, and the rest is drawn again: an Inklet gets a placeholder, because a part that
is silently missing would mislead, and any other item is left out. The preview, the
Media Source and sending all draw through here.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final, Protocol

from .debug_grid import expand_debug_grids
from .fit_elements import fitted
from .flatten import flatten_items, translate_elements
from .item_failures import ItemFailures, error_text
from .odl import Box
from .placeholders import failed_widget_elements
from .render_warnings import RenderWarning, WarningCode
from .rendering import OdlElementError, OdlRenderResult

if TYPE_CHECKING:
    from collections.abc import Iterable

    from .compiler import CompiledDashboard, RunJob
    from .margins import Fit
    from .widgets import WidgetRegistry

# An element and the id of the item that it belongs to.
type Part = tuple[str, dict[str, Any]]

# No item has an empty id, so this is none of the dashboard.
MARK_ID: Final = ""

# They are about a content that is not in the picture any more.
WARNINGS_ABOUT_CONTENT: Final = frozenset(
    {
        WarningCode.CONTENT_OVERFLOW,
        WarningCode.BELOW_MINIMUM_SIZE,
        WarningCode.TEXT_OVERFLOW,
        WarningCode.ELEMENTS_DROPPED,
        WarningCode.WIDGET_SLOW,
    }
)


class Draw(Protocol):
    """Draw elements, with everything else about the picture already given."""

    async def __call__(self, *, elements: list[dict[str, Any]]) -> OdlRenderResult:
        """Return the picture."""


class ContainedDrawing:
    """The elements of a dashboard, each with the item that it belongs to."""

    def __init__(  # noqa: PLR0913
        self,
        dashboard: dict[str, Any],
        compiled: CompiledDashboard,
        registry: WidgetRegistry,
        margin: int,
        run_job: RunJob,
        *,
        fit: Fit | None = None,
        mark: Iterable[dict[str, Any]] = (),
        is_check: bool = False,
    ) -> None:
        """
        Prepare the elements for a picture with a margin around the display.

        `run_job` runs the drawing of a placeholder. With a `fit` the elements are made
        smaller for the frame of the display. The elements of a `mark` lie above
        everything else and belong to no item. With `is_check` the warnings tell nothing
        about the home.
        """
        self._display = dashboard["display"]
        self._language = dashboard["language"]
        self._items = {
            placed.item["id"]: placed.item
            for placed in flatten_items(dashboard["items"])
        }
        self.source_prompts = compiled.source_prompts.copy()
        self.example_messages = compiled.example_messages.copy()
        self.next_changes = compiled.next_changes.copy()
        self._bounds = compiled.item_bounds
        self._registry = registry
        self._margin = margin
        self._run_job = run_job
        self._fit = fit
        self._replaced: set[str] = set()
        self._compiled_parts = [
            *zip(compiled.element_items, compiled.elements, strict=True),
            *((MARK_ID, element) for element in mark),
        ]
        self._parts: list[Part] = []
        self.warnings: list[RenderWarning] = list(compiled.warnings)
        self._failures = ItemFailures.of_drawing(
            registry.failure_log,
            dashboard.get("id"),
            self.warnings,
            is_check=is_check,
        )

    async def async_draw(self, draw: Draw) -> OdlRenderResult:
        """Draw until nothing fails; every failure replaces or removes one item."""
        self._parts = await self._async_placed(self._compiled_parts)
        while True:
            try:
                return await draw(elements=[element for _, element in self._parts])
            except OdlElementError as err:
                if err.index >= len(self._parts):
                    raise
                await self._async_contain(self._parts[err.index][0], err.reason)

    async def _async_placed(self, parts: list[Part]) -> list[Part]:
        """Return the elements as they are drawn, in the coordinates of the picture."""
        size = (self._display["width"], self._display["height"])
        explicit = [
            (item_id, drawn)
            for item_id, element in parts
            for drawn in expand_debug_grids([element], *size)
        ]
        elements = [element for _, element in explicit]
        if self._fit is not None:
            elements = await self._run_job(fitted, elements, self._fit)
        moved = translate_elements(elements, self._margin, self._margin)
        return [
            (item_id, element)
            for (item_id, _), element in zip(explicit, moved, strict=True)
        ]

    async def _async_contain(self, item_id: str, error: BaseException) -> None:
        if item_id == MARK_ID:
            self._drop_mark(error)
            return
        item = self._items[item_id]
        placeholder: list[dict[str, Any]] = []
        if item_id in self.example_messages:
            placeholder = self.example_messages.pop(item_id)
        elif item_id not in self._replaced:
            self.source_prompts.pop(item_id, None)
            self.next_changes.pop(item_id, None)
            self._replaced.add(item_id)
            self.warnings[:] = [
                warning
                for warning in self.warnings
                if warning.item_id != item_id
                or warning.code not in WARNINGS_ABOUT_CONTENT
            ]
            self._failures.report(item, error)
            placeholder = await self._async_placeholder(item)
        position = next(
            index for index, (owner, _) in enumerate(self._parts) if owner == item_id
        )
        rest = [part for part in self._parts if part[0] != item_id]
        # Everything before the first element of the item belongs to other items.
        rest[position:position] = await self._async_placed(
            [(item_id, element) for element in placeholder]
        )
        self._parts = rest

    def _drop_mark(self, error: BaseException) -> None:
        """Draw without the mark. It may never cost the dashboard."""
        self._parts = [part for part in self._parts if part[0] != MARK_ID]
        self._registry.failure_log.write_once(
            (MARK_ID,), "draw the mark of a low battery", error_text(error), error
        )

    async def _async_placeholder(self, item: dict[str, Any]) -> list[dict[str, Any]]:
        """Return what takes the place of an Inklet; other items have no placeholder."""
        if item["kind"] != "widget":
            return []
        widget_type = item["widget"]["type"]
        if widget_type not in self._registry.widget_types:
            return []
        placeholder: list[dict[str, Any]] = await self._run_job(
            failed_widget_elements,
            Box(**self._bounds[item["id"]]),
            item["name"],
            self._registry.strings(widget_type, self._language),
        )
        return placeholder
