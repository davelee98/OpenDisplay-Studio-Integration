"""A font that is not installed is drawn with the default one, and a warning says so."""

from __future__ import annotations

import asyncio
from collections.abc import Iterable
from typing import TYPE_CHECKING, Any

from .font_usage import fonts_used_by
from .fonts import BUNDLED_FONTS, DEFAULT_FONT, available_fonts, font_directories
from .primitives import DEFAULT_PRIMITIVES
from .render_warnings import RenderWarning, WarningCode, item_warning

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


class InstalledFonts:
    """The names of the fonts the renderer can find."""

    def __init__(self, names: Iterable[str]) -> None:
        """Remember the `names` of the fonts that exist."""
        self._names = frozenset(names)

    @classmethod
    async def for_items(
        cls, hass: HomeAssistant, items: list[dict[str, Any]]
    ) -> InstalledFonts:
        """Find the installed fonts; the folder is read only when an item names one."""
        if not fonts_used_by(items) - set(BUNDLED_FONTS):
            return cls(BUNDLED_FONTS)
        return cls(await asyncio.to_thread(available_fonts, font_directories(hass)))

    def resolve(
        self, name: str, owner: dict[str, Any], warnings: list[RenderWarning]
    ) -> str:
        """
        Return `name` when the font exists, else the default font and a warning.

        `owner` is the item that uses the font.
        """
        if name in self._names:
            return name
        warnings.append(
            item_warning(
                owner,
                WarningCode.FONT_NOT_INSTALLED,
                font=name,
                replacement=DEFAULT_FONT,
            )
        )
        return DEFAULT_FONT


def _primitive_fonts(primitive: dict[str, Any]) -> dict[str, str]:
    keys = DEFAULT_PRIMITIVES.keys_of_shape(primitive["type"], "font")
    return {key: primitive[key] for key in keys if key in primitive}


def _with_installed_font(
    item: dict[str, Any],
    installed: InstalledFonts,
    warnings: list[RenderWarning],
    *,
    is_hidden: bool,
) -> dict[str, Any]:
    """Return `item` with the installed fonts of its primitive, without editing it."""
    hidden = is_hidden or item.get("hidden", False)
    if item["kind"] == "container":
        children = with_installed_fonts(
            item["children"], installed, warnings, is_hidden=hidden
        )
        return {**item, "children": children}
    if item["kind"] != "primitive":
        return item
    # A hidden primitive is measured too, so it needs a font, but is not warned about.
    unheard: list[RenderWarning] = []
    sink = unheard if hidden else warnings
    chosen = _primitive_fonts(item["primitive"])
    resolved = {
        key: installed.resolve(name, item, sink) for key, name in chosen.items()
    }
    if resolved == chosen:
        return item
    return {**item, "primitive": {**item["primitive"], **resolved}}


def with_installed_fonts(
    items: list[dict[str, Any]],
    installed: InstalledFonts,
    warnings: list[RenderWarning],
    *,
    is_hidden: bool = False,
) -> list[dict[str, Any]]:
    """
    Return a tree of items whose primitives use only installed fonts, as in `resolve`.

    `is_hidden` says that `items` are in a hidden container.
    """
    return [
        _with_installed_font(item, installed, warnings, is_hidden=is_hidden)
        for item in items
    ]
