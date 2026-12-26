"""
The starter dashboards: ready-made files a new dashboard can begin with.

Each `starters/<id>.json` is a complete dashboard file in English, with named slots
instead of entities, that any Studio can import. `starters/index.json` sets the order,
the icons and the descriptions, and `starters/translations` holds every text in the
other languages.

A starter is offered only with the Inklets of Studio, which it was checked with, and
for a display that suits it. A basic one follows its layout, so it fits when each region
is at least as large as the smallest size of its Inklet. The frames of an advanced one
are fixed, so it fits displays of its own size. The index can also set a `minSize` of
the display, for sizes at which everything fits but the picture is poor.

`starters/pictures/<id>.png` shows each with example data. `scripts/starter_pictures.py`
draws them.
"""

from __future__ import annotations

import json
from copy import deepcopy
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from .basic_layout import region_frames
from .const import LOGGER
from .dashboard_import import Installation, prepare_new
from .fonts import BUNDLED_FONTS
from .primitives import DEFAULT_PRIMITIVES
from .validation import LayoutDoesNotFitError, fail, integer, string
from .widgets.preview import read_picture

if TYPE_CHECKING:
    from .widgets import WidgetRegistry

STARTER_DIRECTORY: Final = Path(__file__).parent / "starters"
PICTURES: Final = "pictures"
PICTURE_DIRECTORY: Final = STARTER_DIRECTORY / PICTURES
DEFAULT_LANGUAGE: Final = "en"
SIDES: Final = ("width", "height")
# What reading a file with anything in it can raise.
UNREADABLE: Final = (AttributeError, LookupError, OSError, TypeError, ValueError)


@dataclass(frozen=True, slots=True)
class _InLanguage:
    """A starter in one language."""

    name: str
    # What it shows, and for some where it belongs.
    description: str
    file: dict[str, Any]


@dataclass(frozen=True, slots=True)
class Starter:
    """One starter in every language it has."""

    starter_id: str
    icon: str
    # The dashboard that its file becomes.
    design: dict[str, Any]
    by_language: dict[str, _InLanguage]
    # A width, a height, both or nothing.
    min_size: dict[str, int]
    # A data URL.
    picture: str | None

    def offer(self, display: dict[str, Any], language: str) -> dict[str, Any]:
        """Return what the panel shows, with the file for this display and language."""
        # Also for a language such as `de-AT`.
        code = language.split("-", maxsplit=1)[0]
        texts = self.by_language.get(code, self.by_language[DEFAULT_LANGUAGE])
        file = deepcopy(texts.file)
        dashboard = file["dashboard"]
        dashboard["display"] |= display
        # Also a language without texts of ours: the Inklets may still know it.
        dashboard["language"] = language
        return {
            "id": self.starter_id,
            "icon": self.icon,
            "name": texts.name,
            "description": texts.description,
            "mode": self.design["mode"],
            "picture": self.picture,
            "file": file,
        }

    def fits(self, display: dict[str, Any], registry: WidgetRegistry) -> bool:
        """Return whether its Inklets are here and a display suits it."""
        items = self.design["items"]
        if not all(_is_ours(item["widget"]["type"], registry) for item in items):
            return False
        if not _reaches(display, self.min_size):
            return False
        if self.design["mode"] == "advanced":
            return all(display[side] == self.design["display"][side] for side in SIDES)
        try:
            frames = region_frames(self.design["layout"], display)
        except LayoutDoesNotFitError:
            return False
        return all(
            _reaches(
                frames[item["region"]],
                registry.definition(item["widget"]["type"])["layout"]["minSize"],
            )
            for item in items
        )


def _is_ours(widget_type: str, registry: WidgetRegistry) -> bool:
    """Return whether an Inklet of Studio is there, not a package with its id."""
    if widget_type not in registry.widget_types:
        return False
    return registry.package(widget_type).builtin


def _reaches(size: dict[str, Any], limit: dict[str, int]) -> bool:
    """Return whether no side is smaller than the limit it has."""
    return all(size[side] >= limit[side] for side in limit)


def _translated(file: dict[str, Any], texts: dict[str, Any]) -> _InLanguage:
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
    return _InLanguage(texts["name"], string(texts["description"], "description"), file)


def _min_size(entry: dict[str, Any]) -> dict[str, int]:
    limits = entry.get("minSize", {})
    if not limits.keys() <= set(SIDES):
        fail("minSize can only have width and height")
    return {side: integer(limits[side], f"minSize.{side}", 1, 4096) for side in limits}


class _Reader:
    """Reads a folder of starters. What is broken is logged once and left out."""

    def __init__(self, directory: Path, registry: WidgetRegistry) -> None:
        self._directory = directory
        self._installation = Installation(registry, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
        self._translations = {
            path.stem: self._read(path, dict)
            for path in (directory / "translations").glob("*.json")
        }

    def _read(self, path: Path, kind: type) -> Any:
        """Return what a file holds, or an empty value of its kind."""
        try:
            value = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(value, kind):
                fail(f"not a {kind.__name__}")
        except UNREADABLE as err:
            LOGGER.error("Cannot read %s of the starters: %r", path.name, err)
            return kind()
        return value

    def _design(self, file: dict[str, Any]) -> dict[str, Any]:
        """Return the dashboard that an import makes of a file, or raise."""
        design: dict[str, Any] = prepare_new(file, self._installation)["design"]
        return design

    def _in_languages(
        self, starter_id: str, file: dict[str, Any]
    ) -> dict[str, _InLanguage]:
        found = {}
        # A language need not have every starter. One that could not be read has none.
        for language, texts in self._translations.items():
            if starter_id not in texts:
                continue
            try:
                translated = _translated(file, texts[starter_id])
                self._design(translated.file)
            except UNREADABLE as err:
                LOGGER.error(
                    "Cannot read the texts of the starter %s in %s: %r",
                    starter_id,
                    language,
                    err,
                )
                continue
            found[language] = translated
        return found

    def _starter(self, entry: dict[str, Any]) -> Starter:
        starter_id = string(entry["id"], "id")
        path = self._directory / f"{starter_id}.json"
        file = json.loads(path.read_text(encoding="utf-8"))
        design = self._design(file)
        description = string(entry["description"], "description")
        english = _InLanguage(design["name"], description, file)
        return Starter(
            starter_id,
            string(entry["icon"], "icon"),
            design,
            {**self._in_languages(starter_id, file), DEFAULT_LANGUAGE: english},
            _min_size(entry),
            read_picture(self._directory / PICTURES / f"{starter_id}.png"),
        )

    def starters(self) -> tuple[Starter, ...]:
        """Return the starters in the order of the index."""
        found = []
        for entry in self._read(self._directory / "index.json", list):
            try:
                found.append(self._starter(entry))
            except UNREADABLE as err:
                starter_id = entry.get("id") if isinstance(entry, dict) else entry
                LOGGER.error("Cannot read the starter %s: %r", starter_id, err)
        return tuple(found)


def load_starters(directory: Path, registry: WidgetRegistry) -> tuple[Starter, ...]:
    """Read the starters in their order, each checked as an import would."""
    return _Reader(directory, registry).starters()


@lru_cache(maxsize=1)
def shipped_starters(registry: WidgetRegistry) -> tuple[Starter, ...]:
    """Return the starters of Studio, read once until the Inklets are loaded again."""
    return load_starters(STARTER_DIRECTORY, registry)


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
