"""Which dashboards use something, so that nobody removes or replaces it unawares."""

from __future__ import annotations

from collections.abc import Callable
from typing import TYPE_CHECKING, Any

from .items import every_item

if TYPE_CHECKING:
    from .dashboards import DashboardStore


def dashboards_with(
    dashboards: list[dict[str, Any]], is_in: Callable[[list[dict[str, Any]]], bool]
) -> list[dict[str, str]]:
    """Return the id and name of every dashboard whose items `is_in` accepts."""
    return [
        {"id": dashboard["id"], "name": dashboard["name"]}
        for dashboard in dashboards
        if is_in(dashboard["items"])
    ]


def _holds(value: object, is_it: Callable[[object], bool]) -> bool:
    """Return whether `is_it` accepts a value anywhere inside `value`, or itself."""
    if is_it(value):
        return True
    if isinstance(value, dict):
        return any(_holds(entry, is_it) for entry in value.values())
    if isinstance(value, list):
        return any(_holds(entry, is_it) for entry in value)
    return False


def broken_dashboards_with(
    store: DashboardStore, is_it: Callable[[object], bool]
) -> list[dict[str, str]]:
    """
    Return the id and name of every broken dashboard that holds such a value.

    It may recover and need again what it used. Its record can have any shape, so
    every value anywhere in it is asked about.
    """
    return [
        {"id": entry["id"], "name": entry["name"] or entry["id"]}
        for entry in store.broken()
        if _holds(store.broken_record(entry["id"]), is_it)
    ]


def stored_dashboards_with_widget(
    store: DashboardStore, widget_id: str
) -> list[dict[str, str]]:
    """Return the id and name of every stored dashboard with this Inklet."""

    def has_widget(items: list[dict[str, Any]]) -> bool:
        return any(map(is_widget, every_item(items)))

    def is_widget(value: object) -> bool:
        widget = value.get("widget") if isinstance(value, dict) else None
        return isinstance(widget, dict) and widget.get("type") == widget_id

    return dashboards_with(store.list(), has_widget) + broken_dashboards_with(
        store, is_widget
    )
