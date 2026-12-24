"""Which dashboards use a font, so a font in use is not removed unawares."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .primitives import DEFAULT_PRIMITIVES

if TYPE_CHECKING:
    from .dashboards import DashboardStore


def _fonts_of_item(item: dict[str, Any]) -> set[str]:
    if item["kind"] == "primitive":
        primitive = item["primitive"]
        keys = DEFAULT_PRIMITIVES.keys_of_shape(primitive["type"], "font")
        return {primitive[key] for key in keys if key in primitive}
    if item["kind"] == "widget":
        font = item["widget"].get("options", {}).get("font")
        return {font} if isinstance(font, str) else set()
    return set()


def fonts_used_by(items: list[dict[str, Any]]) -> set[str]:
    """
    Return the fonts stored in `items`, containers included.

    A font that an expression picks is only known when it is drawn, so it is not here.
    """
    used: set[str] = set()
    for item in items:
        used |= _fonts_of_item(item)
        used |= fonts_used_by(item.get("children", []))
    return used


def _holds(value: object, text: str) -> bool:
    """Return whether `text` is one of the values anywhere inside `value`."""
    if isinstance(value, dict):
        return any(_holds(entry, text) for entry in value.values())
    if isinstance(value, list):
        return any(_holds(entry, text) for entry in value)
    return value == text


def dashboards_using(
    dashboards: list[dict[str, Any]], font: str
) -> list[dict[str, str]]:
    """Return the id and name of every dashboard that uses `font`."""
    return [
        {"id": dashboard["id"], "name": dashboard["name"]}
        for dashboard in dashboards
        if font in fonts_used_by(dashboard["items"])
    ]


def stored_dashboards_using(store: DashboardStore, font: str) -> list[dict[str, str]]:
    """
    Return the id and name of every stored dashboard that uses `font`.

    A broken dashboard may recover and need its font again. Its record can have any
    shape, so it counts when the name of the font is anywhere in it.
    """
    broken = [
        {"id": entry["id"], "name": entry["name"] or entry["id"]}
        for entry in store.broken()
        if _holds(store.broken_record(entry["id"]), font)
    ]
    return dashboards_using(store.list(), font) + broken
