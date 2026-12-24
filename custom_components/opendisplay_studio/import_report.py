"""
What the user has to know before a dashboard file is imported.

Both imports show the same report in the same dialog. Every part has its own key, and a
part with nothing in it is not shown.
"""

from __future__ import annotations

from collections.abc import Collection, Iterator
from typing import Any

from .font_usage import fonts_used_by
from .web_addresses import web_addresses
from .widgets import WidgetRegistry


def _widget_types(items: list[dict[str, Any]]) -> Iterator[str]:
    for item in items:
        if item["kind"] == "widget":
            yield item["widget"]["type"]
        yield from _widget_types(item.get("children", []))


def import_report(
    items: list[dict[str, Any]],
    registry: WidgetRegistry,
    installed_fonts: Collection[str],
    *,
    grid_lost: bool,
) -> dict[str, Any]:
    """Return what validated elements miss and load, and whether their grid is lost."""
    return {
        "missingWidgets": sorted(set(_widget_types(items)) - registry.widget_types),
        "missingFonts": sorted(fonts_used_by(items) - set(installed_fonts)),
        "webAddresses": web_addresses(items),
        "gridLost": grid_lost,
    }
