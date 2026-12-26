"""Which dashboards use something, so that nobody removes or replaces it unawares."""

from __future__ import annotations

from collections.abc import Callable, Collection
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


def holds(value: object, is_it: Callable[[object], bool]) -> bool:
    """
    Return whether `is_it` accepts a value anywhere inside `value`, or itself.

    A broken record can be nested too deeply for functions that call themselves.
    """
    rest = [value]
    while rest:
        entry = rest.pop()
        if is_it(entry):
            return True
        if isinstance(entry, dict):
            rest.extend(entry.values())
        elif isinstance(entry, list):
            rest.extend(entry)
    return False


def is_widget_of(widget_ids: Collection[str]) -> Callable[[object], bool]:
    """Return what tells whether a value is an item with one of these Inklets."""

    def is_widget(value: object) -> bool:
        widget = value.get("widget") if isinstance(value, dict) else None
        if not isinstance(widget, dict):
            return False
        widget_type = widget.get("type")
        return isinstance(widget_type, str) and widget_type in widget_ids

    return is_widget


def usable_dashboards_with_widgets(
    store: DashboardStore, widget_ids: Collection[str]
) -> list[dict[str, str]]:
    """Return the id and name of every dashboard that can be used, with such Inklets."""
    is_widget = is_widget_of(widget_ids)
    return dashboards_with(
        store.list(), lambda items: any(map(is_widget, every_item(items)))
    )


def stored_dashboards_with_widgets(
    store: DashboardStore, widget_ids: Collection[str]
) -> list[dict[str, str]]:
    """Return the id and name of every stored dashboard with one of these Inklets."""
    return usable_dashboards_with_widgets(store, widget_ids) + store.broken_with(
        is_widget_of(widget_ids)
    )
