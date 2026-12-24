"""The drawing of every icon name, so a new icon font can be reviewed icon by icon."""

from __future__ import annotations

from dataclasses import dataclass
from functools import cached_property
from pathlib import Path
from typing import Final

from PIL import Image, ImageChops, ImageDraw, ImageFont

ICON_SIZE: Final = 64
# Room around an icon for a glyph that is larger than its size.
CELL: Final = ICON_SIZE + 16
SHEET_COLUMNS: Final = 100

LABEL_SIZE: Final = 12
PAIR_WIDTH: Final = 280
PAIR_HEIGHT: Final = CELL + LABEL_SIZE + 12
PAIRS_PER_ROW: Final = 5


@dataclass(frozen=True)
class IconSet:
    """The character of every icon name, and one sheet with the drawing of each."""

    characters: dict[str, str]
    sheet: Image.Image

    @cached_property
    def _places(self) -> dict[str, int]:
        return {
            character: place
            for place, character in enumerate(_drawn_characters(self.characters))
        }

    def drawing(self, name: str) -> Image.Image:
        """Return what is drawn for the icon `name`."""
        left, top = _corner(self._places[self.characters[name]])
        return self.sheet.crop((left, top, left + CELL, top + CELL))


@dataclass(frozen=True, slots=True)
class IconChanges:
    """How the icon names of two runs differ."""

    removed: list[str]
    # Names that stand for another character of the font.
    other_character: list[str]
    # Names with the same character, for which the font has another drawing.
    other_drawing: list[str]
    added: int

    @property
    def redrawn(self) -> list[str]:
        """Every name in both runs whose icon looks different."""
        return sorted(self.other_character + self.other_drawing)


def _drawn_characters(characters: dict[str, str]) -> list[str]:
    """Return each character once, in the order of the sheet."""
    return sorted(set(characters.values()), key=lambda code: int(code, 16))


def _corner(place: int) -> tuple[int, int]:
    row, column = divmod(place, SHEET_COLUMNS)
    return column * CELL, row * CELL


def draw_icon_set(characters: dict[str, str], font_file: Path) -> IconSet:
    """Draw every icon with soft edges, which show the smallest change of a shape."""
    drawn = _drawn_characters(characters)
    rows = -(-len(drawn) // SHEET_COLUMNS)
    sheet = Image.new("L", (SHEET_COLUMNS * CELL, rows * CELL), 255)
    font = ImageFont.truetype(str(font_file), ICON_SIZE)
    draw = ImageDraw.Draw(sheet)
    inset = (CELL - ICON_SIZE) // 2
    for place, character in enumerate(drawn):
        left, top = _corner(place)
        draw.text(
            (left + inset, top + inset), chr(int(character, 16)), font=font, fill=0
        )
    return IconSet(characters, sheet)


def _looks_different(name: str, old: IconSet, new: IconSet) -> bool:
    difference = ImageChops.difference(old.drawing(name), new.drawing(name))
    return difference.getbbox() is not None


def compare_icons(old: IconSet, new: IconSet) -> IconChanges:
    """Return the icon names that went, and those that look different."""
    shared = sorted(old.characters.keys() & new.characters.keys())
    redrawn = [name for name in shared if _looks_different(name, old, new)]
    moved = {name for name in shared if old.characters[name] != new.characters[name]}
    return IconChanges(
        removed=sorted(old.characters.keys() - new.characters.keys()),
        other_character=[name for name in redrawn if name in moved],
        other_drawing=[name for name in redrawn if name not in moved],
        added=len(new.characters.keys() - old.characters.keys()),
    )


def contact_sheet(names: list[str], old: IconSet, new: IconSet | None) -> Image.Image:
    """Return the old drawing of every name beside the new one, with its name."""
    rows = -(-len(names) // PAIRS_PER_ROW)
    sheet = Image.new("L", (PAIRS_PER_ROW * PAIR_WIDTH, rows * PAIR_HEIGHT), 255)
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(LABEL_SIZE)
    for place, name in enumerate(names):
        row, column = divmod(place, PAIRS_PER_ROW)
        left = column * PAIR_WIDTH
        top = row * PAIR_HEIGHT
        sheet.paste(old.drawing(name), (left, top))
        if new is not None:
            sheet.paste(new.drawing(name), (left + CELL, top))
        draw.text((left + 4, top + CELL), name, font=font, fill=0)
    return sheet
