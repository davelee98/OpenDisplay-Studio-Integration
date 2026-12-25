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
from .flatten import flatten_items, translate_elements
from .item_failures import ItemFailures
from .odl import Box
from .placeholders import failed_widget_elements
from .render_warnings import RenderWarning, WarningCode
from .rendering import OdlElementError, OdlRenderResult

if TYPE_CHECKING:
    from .compiler import CompiledDashboard, RunJob
    from .widgets import WidgetRegistry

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

    def __init__(
        self,
        dashboard: dict[str, Any],
        compiled: CompiledDashboard,
        registry: WidgetRegistry,
        margin: int,
        run_job: RunJob,
    ) -> None:
        """
        Prepare the elements for a picture with a margin around the display.

        `run_job` runs the drawing of a placeholder.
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
        self._replaced: set[str] = set()
        self._parts = [
            part
            for item_id, element in zip(
                compiled.element_items, compiled.elements, strict=True
            )
            for part in self._parts_of(item_id, [element])
        ]
        self.warnings: list[RenderWarning] = list(compiled.warnings)
        self._failures = ItemFailures(
            registry.failure_log, dashboard.get("id"), self.warnings
        )

    async def async_draw(self, draw: Draw) -> OdlRenderResult:
        """Draw until nothing fails; every failure replaces or removes one item."""
        while True:
            try:
                return await draw(elements=[element for _, element in self._parts])
            except OdlElementError as err:
                if err.index >= len(self._parts):
                    raise
                await self._async_contain(self._parts[err.index][0], err.reason)

    def _parts_of(
        self, item_id: str, elements: list[dict[str, Any]]
    ) -> list[tuple[str, dict[str, Any]]]:
        """Return the elements as they are drawn, in the coordinates of the picture."""
        explicit = expand_debug_grids(
            elements, self._display["width"], self._display["height"]
        )
        moved = translate_elements(explicit, self._margin, self._margin)
        return [(item_id, element) for element in moved]

    async def _async_contain(self, item_id: str, error: BaseException) -> None:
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
        rest[position:position] = self._parts_of(item_id, placeholder)
        self._parts = rest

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
