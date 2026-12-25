"""
The starter dashboards: ready-made files a new dashboard can begin with.

Each `starters/<id>.json` is a complete dashboard file in English, with named slots
instead of entities, that any Studio can import. `starters/index.json` sets the order
and the icons, and `starters/translations` holds every text of the files by language.

A starter is offered only for a display it was checked on. A basic one follows its
layout, so it fits when each region is at least as large as the smallest size of its
Inklet. The frames of an advanced one are fixed, so it fits displays of its own size.
The index can also set a `minSize` of the display, for sizes at which everything fits
but the picture is poor.
"""

from __future__ import annotations

import json
from copy import deepcopy
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from .basic_layout import region_frames
from .const import LOGGER
from .dashboard_files import read_file

if TYPE_CHECKING:
    from .widgets import WidgetRegistry

STARTER_DIRECTORY: Final = Path(__file__).parent / "starters"
DEFAULT_LANGUAGE: Final = "en"
SIDES: Final = ("width", "height")


# A width, a height or both.
type _Limit = dict[str, int]


@dataclass(frozen=True, slots=True)
class _Translated:
    """A starter in one language."""

    name: str
    # Whom it is for.
    description: str
    file: dict[str, Any]


@dataclass(frozen=True, slots=True)
class Starter:
    """One starter in every language it has."""

    starter_id: str
    icon: str
    by_language: dict[str, _Translated]
    min_size: _Limit

    def _in(self, language: str) -> _Translated:
        """Return it in a language such as `de` or `de-AT`, or in English."""
        code = language.split("-", maxsplit=1)[0]
        return self.by_language.get(code, self.by_language[DEFAULT_LANGUAGE])

    def offer(self, display: dict[str, Any], language: str) -> dict[str, Any]:
        """Return what the panel shows, with the file for this display and language."""
        translated = self._in(language)
        file = deepcopy(translated.file)
        dashboard = file["dashboard"]
        dashboard["display"] |= display
        # Also a language without texts of ours: the Inklets may still know it.
        dashboard["language"] = language
        return {
            "id": self.starter_id,
            "icon": self.icon,
            "name": translated.name,
            "description": translated.description,
            "mode": dashboard["mode"],
            "file": file,
        }

    def fits(self, display: dict[str, Any], registry: WidgetRegistry) -> bool:
        """Return whether a display suits it, with room for every Inklet."""
        if not _reaches(display, self.min_size):
            return False
        dashboard = self.by_language[DEFAULT_LANGUAGE].file["dashboard"]
        if dashboard["mode"] == "advanced":
            own = dashboard["display"]
            return all(display[side] == own[side] for side in SIDES)
        frames = region_frames(dashboard["layout"], display)
        return all(
            _has_room(frames[item["region"]], item["widget"]["type"], registry)
            for item in dashboard["items"]
        )


def _reaches(size: dict[str, Any], limit: dict[str, Any]) -> bool:
    """Return whether no side they both have is smaller than the limit."""
    return all(
        size[side] >= limit[side]
        for side in SIDES
        if side in size.keys() & limit.keys()
    )


def _has_room(
    frame: dict[str, int], widget_type: str, registry: WidgetRegistry
) -> bool:
    if widget_type not in registry.widget_types:
        return False
    return _reaches(frame, registry.definition(widget_type)["layout"]["minSize"])


def _translated(file: dict[str, Any], texts: dict[str, Any]) -> _Translated:
    """Return a starter with the texts of one language in its file."""
    file = deepcopy(file)
    file["dashboard"]["name"] = texts["name"]
    for item in file["dashboard"]["items"]:
        item["name"] = texts["items"][item["id"]]
        options = item["widget"].get("options", {})
        if "text" in options:
            options["text"] = texts["texts"][item["id"]]
    for slot in file["slots"]:
        slot["label"] = texts["slots"][slot["id"]]
    return _Translated(texts["name"], texts["description"], file)


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def load_starters(directory: Path) -> tuple[Starter, ...]:
    """Read the starters in their order; one that cannot be read is left out."""
    translations = {
        path.stem: _read_json(path)
        for path in (directory / "translations").glob("*.json")
    }
    starters = []
    for entry in _read_json(directory / "index.json"):
        starter_id = entry["id"]
        try:
            file = _read_json(directory / f"{starter_id}.json")
            read_file(file)
            by_language = {
                language: _translated(file, texts[starter_id])
                for language, texts in translations.items()
            }
        except (AttributeError, KeyError, OSError, TypeError, ValueError) as err:
            LOGGER.error("Cannot read the starter %s: %r", starter_id, err)
            continue
        starters.append(
            Starter(
                starter_id,
                entry["icon"],
                by_language,
                entry.get("minSize", {}),
            )
        )
    return tuple(starters)


@cache
def shipped_starters() -> tuple[Starter, ...]:
    """Return the starters of Studio. The first call reads their files."""
    return load_starters(STARTER_DIRECTORY)


def starters_for(
    starters: tuple[Starter, ...],
    display: dict[str, Any],
    language: str,
    registry: WidgetRegistry,
) -> list[dict[str, Any]]:
    """Return the starters that fit a display, in a language and for that display."""
    return [
        starter.offer(display, language)
        for starter in starters
        if starter.fits(display, registry)
    ]
