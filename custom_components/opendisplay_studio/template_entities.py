"""
The entity ids a Home Assistant template names, found and replaced without running it.

The template is only cut into the parts of Jinja. An entity is a quoted text that is an
entity id as a whole, or `states.domain.object`. Nothing else is ever replaced: an id a
template puts together from parts is reported, so the user can look at it.
"""

from __future__ import annotations

import re
from collections.abc import Collection, Mapping
from dataclasses import dataclass, field
from typing import Final

from homeassistant.const import Platform
from homeassistant.core import valid_entity_id
from jinja2 import Environment, TemplateSyntaxError

# Domains with entities that are no platform. A text such as "example.com" has the form
# of an entity id, so only one with a domain Home Assistant has counts.
_OTHER_DOMAINS: Final = (
    "alert automation counter group input_boolean input_button input_datetime "
    "input_number input_select input_text person plant proximity schedule script sun "
    "timer zone"
)
ENTITY_DOMAINS: Final = frozenset(Platform) | frozenset(_OTHER_DOMAINS.split())
# What takes an entity id, as a function, a filter or a test. A text one of them gets is
# one, whatever its domain is.
ENTITY_FUNCTIONS: Final = frozenset(
    [
        "states",
        "is_state",
        "state_attr",
        "is_state_attr",
        "has_value",
        "state_translated",
        "state_attr_translated",
        "expand",
        "closest",
        "distance",
        "device_id",
        "device_name",
        "device_attr",
        "is_device_attr",
        "area_id",
        "area_name",
        "floor_id",
        "floor_name",
        "labels",
        "config_entry_id",
        "entity_name",
        "is_hidden_entity",
    ]
)
_STATES: Final = "states"
_LINE_END: Final = re.compile(r"\r\n|\r")
_JOINING: Final = frozenset({"~", "+", "%"})
# What makes one text of several.
_COMBINING: Final = frozenset({"format", "join", "regex_replace", "replace"})
_OPENING: Final = frozenset("([{")
_CLOSING: Final = frozenset(")]}")
# Names that are no value, so a bracket after one groups and does not call.
_KEYWORDS: Final = frozenset(
    [
        "and",
        "do",
        "elif",
        "else",
        "if",
        "in",
        "is",
        "not",
        "or",
        "print",
        "recursive",
        "return",
        "set",
    ]
)
_NOT_CODE: Final = frozenset(
    [
        "comment",
        "comment_begin",
        "comment_end",
        "data",
        "linecomment",
        "linecomment_begin",
        "linecomment_end",
        "raw_begin",
        "raw_end",
        "whitespace",
    ]
)
_JINJA: Final = Environment(keep_trailing_newline=True)  # noqa: S701  # never renders


@dataclass(frozen=True, slots=True)
class _Piece:
    """One part of the code of a template, and where it is."""

    kind: str
    text: str
    start: int

    @property
    def end(self) -> int:
        return self.start + len(self.text)


_NOTHING: Final = _Piece("", "", 0)


@dataclass(frozen=True, slots=True)
class _Place:
    """Where a template names an entity: whole, as a text, or as `.domain.object`."""

    entity_id: str
    start: int
    end: int
    is_path: bool = False

    def replacement(self, entity_id: str) -> str:
        if not self.is_path:
            return entity_id
        if entity_id.partition(".")[2][0].isdigit():
            return f"['{entity_id}']"  # Jinja reads no name that starts with a digit
        return f".{entity_id}"


@dataclass(slots=True)
class TemplateEntities:
    """What a template says about entities."""

    # The template as Jinja reads it, with one kind of line end.
    template: str
    places: list[_Place] = field(default_factory=list)
    # The template puts an id together, or cannot be read.
    unclear: bool = False

    @property
    def found(self) -> list[str]:
        """Every entity, once, in the order of the template."""
        return list(dict.fromkeys(place.entity_id for place in self.places))

    def replaced(self, replacements: Mapping[str, str]) -> str:
        """Return the template with other entities, all replaced at the same time."""
        parts = []
        end = 0
        for place in self.places:
            new = replacements.get(place.entity_id, place.entity_id)
            if new == place.entity_id:
                continue
            parts += [self.template[end : place.start], place.replacement(new)]
            end = place.end
        return "".join([*parts, self.template[end:]])


class TemplateReader:
    """Reads templates, with the domains that exist here."""

    def __init__(self, domains: Collection[str] = ()) -> None:
        """Prepare for the domains of Home Assistant and some more."""
        self._domains = ENTITY_DOMAINS | frozenset(domains)
        names = "|".join(re.escape(domain) for domain in sorted(self._domains))
        # The start of an entity id somewhere in a text, but not in a path or a server.
        self._id_start = re.compile(rf"(?<![\w./-])(?:{names})\.[a-z0-9_%{{]")

    def read(self, template: str) -> TemplateEntities:
        """Find the entities of a template, which is not run."""
        source = _LINE_END.sub("\n", template)
        result = TemplateEntities(source)
        try:
            code = _code(source)
        except TemplateSyntaxError:
            result.unclear = True
            return result
        for index, piece in enumerate(code):
            if piece.kind == "string":
                self._read_text(code, index, result)
            elif piece.kind == "name" and piece.text in ENTITY_FUNCTIONS:
                _read_function(code, index, result)
        return result

    def _read_text(
        self, code: list[_Piece], index: int, result: TemplateEntities
    ) -> None:
        piece = code[index]
        text = piece.text[1:-1]
        before, after = _around(code, index)
        is_part = _is_part(code, before, after)
        if "\\" in text:
            text, is_part = _unescaped(text), True
        is_id = valid_entity_id(text) and (
            text.partition(".")[0] in self._domains or _is_taken(code, before, after)
        )
        if is_id and not is_part:
            result.places.append(_Place(text, piece.start + 1, piece.end - 1))
            return
        # A part goes on in the next text.
        starts_id = self._id_start.search(f"{text}_" if is_part else text) is not None
        names_domain = is_part and text in self._domains
        if is_id or starts_id or names_domain:
            result.unclear = True


def _code(source: str) -> list[_Piece]:
    """
    Cut a template into parts and return those that are code.

    Jinja leaves out blanks beside a tag with a minus sign, so each part is looked up.
    """
    code = []
    end = 0
    for _, kind, text in _JINJA.lex(source):
        start = source.index(text, end)
        end = start + len(text)
        if kind not in _NOT_CODE:
            code.append(_Piece(kind, text, start))
    return code


def _at(code: list[_Piece], index: int) -> _Piece:
    return code[index] if 0 <= index < len(code) else _NOTHING


def _ends_value(piece: _Piece) -> bool:
    """Return whether a bracket after this part would call or look up something."""
    if piece.kind == "name":
        return piece.text not in _KEYWORDS
    return piece.kind == "string" or piece.text in _CLOSING


def _around(code: list[_Piece], index: int) -> tuple[int, int]:
    """Return the places before and after a text, past brackets of its own."""
    before, after = index - 1, index + 1
    while (
        _at(code, before).text == "("
        and _at(code, after).text == ")"
        and not _ends_value(_at(code, before - 1))
    ):
        before, after = before - 1, after + 1
    return before, after


def _is_part(code: list[_Piece], before: int, after: int) -> bool:
    """Return whether the text between two places is only a part of another one."""
    beside = (_at(code, before), _at(code, after))
    # Jinja joins texts that are next to each other.
    if any(piece.text in _JOINING or piece.kind == "string" for piece in beside):
        return True
    if beside[1].text == "|":
        return _at(code, after + 1).text not in ENTITY_FUNCTIONS
    return beside[1].text in {".", "["}


def _is_taken(code: list[_Piece], before: int, after: int) -> bool:
    """Return whether the text between two places goes to a function for entities."""
    if _at(code, before).text in {"(", "["} and _is_function(code, before - 1):
        return True
    return (
        _at(code, after).text in {"|", "is"}
        and _at(code, after + 1).text in ENTITY_FUNCTIONS
    )


def _is_function(code: list[_Piece], index: int) -> bool:
    """Return whether a name is one of Home Assistant's, not one of an object."""
    piece = _at(code, index)
    return (
        piece.kind == "name"
        and piece.text in ENTITY_FUNCTIONS
        and _at(code, index - 1).text not in {".", "|", "is"}
    )


def _read_function(code: list[_Piece], index: int, result: TemplateEntities) -> None:
    if not _is_function(code, index):
        return
    following = _at(code, index + 1).text
    if following in {"(", "["}:
        result.unclear = result.unclear or _is_combined(code, index + 2)
    elif following == "." and code[index].text == _STATES:
        _read_path(code, index + 1, result)


def _is_combined(code: list[_Piece], start: int) -> bool:
    """Return whether the argument that starts here is put together from parts."""
    depth = 0
    for piece in code[start:]:
        if depth == 0 and piece.text in {*_CLOSING, ","}:
            return False
        if piece.text in _JOINING or piece.text in _COMBINING:
            return True
        depth += (piece.text in _OPENING) - (piece.text in _CLOSING)
    return False


def _read_path(code: list[_Piece], index: int, result: TemplateEntities) -> None:
    """Read the `.domain.object` after `states`."""
    domain, dot, name = (_at(code, index + step) for step in (1, 2, 3))
    if domain.kind != "name":
        return
    if dot.text == "[":
        result.unclear = True  # states.sensor[name]
    # What is called is a method, not an entity.
    if dot.text == "." and name.kind == "name" and _at(code, index + 4).text != "(":
        entity_id = f"{domain.text}.{name.text}"
        start = code[index].start
        result.places.append(_Place(entity_id, start, name.end, is_path=True))


def _unescaped(text: str) -> str:
    """Return what Jinja makes of a text with a backslash."""
    try:
        return text.encode("ascii", "backslashreplace").decode("unicode-escape")
    except UnicodeDecodeError:
        return text
