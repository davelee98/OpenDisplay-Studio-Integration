"""Show a text of a stranger, such as the name of an Inklet package, without harm."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Final
from unicodedata import category

MAX_NAME_SHOWN: Final = 100
MAX_DESCRIPTION_SHOWN: Final = 300

CONTROL_CHARACTER: Final = "Cc"
# Control characters, those that change the direction of a text or draw nothing, and
# halves of a pair, which cannot be sent.
MISLEADING: Final = frozenset({CONTROL_CHARACTER, "Cf", "Cs"})
# They belong into the words of some languages and into many emojis.
JOINERS: Final = frozenset({"\u200c", "\u200d"})
MARKS: Final = frozenset({"Mn", "Me"})
# No language stacks more on one letter, and a pile of them covers other lines.
MAX_MARKS: Final = 4
# Letters and signs that draw nothing: fillers of Korean and an empty Braille cell.
BLANKS: Final = frozenset("\u115f\u1160\u2800\u3164\uffa0")


def shown_text(text: str, limit: int) -> str:
    """
    Return a text of a stranger in one line, without what could mislead.

    It is empty when nothing of it can be seen.
    """
    clean = "".join(_without_piles(" ".join(text.split())))
    line = " ".join(clean.split())
    if not any(map(_can_be_seen, line)):
        return ""
    return line if len(line) <= limit else line[: limit - 1] + "…"


def _without_piles(text: str) -> Iterator[str]:
    """Yield the characters that may stay, and only a few marks on each letter."""
    marks = 0
    for character in text:
        kind = category(character)
        marks = marks + 1 if kind in MARKS else 0
        if marks <= MAX_MARKS and (character in JOINERS or kind not in MISLEADING):
            yield character


def _can_be_seen(character: str) -> bool:
    return not (
        character.isspace()
        or character in BLANKS
        or character in JOINERS
        or category(character) in MARKS
    )
