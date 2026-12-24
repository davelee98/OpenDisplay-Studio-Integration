"""
What the user has to know before a dashboard file is imported.

Both imports show the same report in the same dialog. Every part has its own key, and a
part with nothing in it is not shown.
"""

from __future__ import annotations

from collections.abc import Collection
from typing import Any

from .font_usage import fonts_used_by
from .items import every_item
from .web_addresses import web_addresses
from .widgets import WidgetRegistry


def _widget_types(items: list[dict[str, Any]]) -> set[str]:
    return {
        item["widget"]["type"] for item in every_item(items) if item["kind"] == "widget"
    }


def import_report(
    items: list[dict[str, Any]],
    registry: WidgetRegistry,
    installed_fonts: Collection[str],
    *,
    grid_lost: bool,
) -> dict[str, Any]:
    """Return what validated elements miss and load, and whether their grid is lost."""
    return {
        "missingWidgets": sorted(_widget_types(items) - registry.widget_types),
        "missingFonts": sorted(fonts_used_by(items) - set(installed_fonts)),
        "webAddresses": web_addresses(items),
        "gridLost": grid_lost,
    }
