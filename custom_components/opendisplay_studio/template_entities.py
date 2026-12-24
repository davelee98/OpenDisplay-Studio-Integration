"""
The entity ids a Home Assistant template names, found and replaced without running it.

The template is only cut into the parts of Jinja. An entity is a quoted text that is an
entity id as a whole, or `states.domain.object`. Nothing else is ever replaced: an id a
template puts together from parts is reported, so the user can look at it.
"""

from __future__ import annotations

import re
from bisect import bisect_left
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
# What a function, filter or test about a home takes instead of a name of that home.
_ONE_ID: Final = "one id"  # and more after it, such as a state
_ONLY_IDS: Final = "only ids"
_NO_ID: Final = "no id"  # an area, a device, a floor, a label or an integration
# Every one that Home Assistant has. A test compares them with the installed version.
HOME_FUNCTIONS: Final[dict[str, str]] = {
    "states": _ONE_ID,
    "is_state": _ONE_ID,
    "state_attr": _ONE_ID,
    "is_state_attr": _ONE_ID,
    "has_value": _ONE_ID,
    "state_translated": _ONE_ID,
    "state_attr_translated": _ONE_ID,
    "entity_name": _ONE_ID,
    "is_hidden_entity": _ONE_ID,
    "device_id": _ONE_ID,
    "device_name": _ONE_ID,
    "device_attr": _ONE_ID,
    "is_device_attr": _ONE_ID,
    "area_id": _ONE_ID,
    "area_name": _ONE_ID,
    "floor_id": _ONE_ID,
    "floor_name": _ONE_ID,
    "labels": _ONE_ID,
    "config_entry_id": _ONE_ID,
    "expand": _ONLY_IDS,
    "closest": _ONLY_IDS,
    "distance": _ONLY_IDS,
    "areas": _NO_ID,
    "area_entities": _NO_ID,
    "area_devices": _NO_ID,
    "device_entities": _NO_ID,
    "floors": _NO_ID,
    "floor_areas": _NO_ID,
    "floor_entities": _NO_ID,
    "label_id": _NO_ID,
    "label_name": _NO_ID,
    "label_description": _NO_ID,
    "label_areas": _NO_ID,
    "label_devices": _NO_ID,
    "label_entities": _NO_ID,
    "integration_entities": _NO_ID,
    "config_entry_attr": _NO_ID,
    "issue": _NO_ID,
    "issues": _NO_ID,
}
# A text one of them gets is an entity id, whatever its domain is.
ENTITY_FUNCTIONS: Final = frozenset(
    name for name, takes in HOME_FUNCTIONS.items() if takes != _NO_ID
)
# Filters that take the name of another filter or test, and at which place.
_BY_NAME: Final = {"map": 0, "select": 0, "reject": 0, "selectattr": 1, "rejectattr": 1}
# Tags that bring in another file of the home, which can name entities too.
_OTHER_FILES: Final = frozenset({"extends", "from", "import", "include"})
_STATES: Final = "states"
_LINE_END: Final = re.compile(r"\r\n|\r")
_JOINING: Final = frozenset({"~", "+", "%"})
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

    template: str
    places: list[_Place] = field(default_factory=list)
    # The template may use something of a home that is not in `places`, or it cannot be
    # read. In doubt this is true, so that the user looks at it.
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
        result = TemplateEntities(template)
        try:
            code = _code(template)
        except TemplateSyntaxError:
            result.unclear = True
            return result
        for index, piece in enumerate(code):
            if piece.kind == "string":
                self._read_text(code, index, result)
            elif piece.text == _STATES and _is_function(code, index):
                _read_path(code, index + 1, result)
        found = frozenset(place.start for place in result.places)
        result.unclear = result.unclear or any(
            _is_doubtful(code, index, found) for index in range(len(code))
        )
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


def _code(template: str) -> list[_Piece]:
    """
    Cut a template into parts and return those that are code.

    Jinja leaves out blanks beside a tag with a minus sign, so each part is looked up.
    It also reads every line end as one character. The places of the parts are those in
    the template as it is.
    """
    source = _LINE_END.sub("\n", template)
    # Where the text has one character less from then on.
    shorter = [
        match.start() - count
        for count, match in enumerate(re.finditer("\r\n", template))
    ]
    code = []
    end = 0
    for _, kind, text in _JINJA.lex(source):
        start = source.index(text, end)
        end = start + len(text)
        if kind not in _NOT_CODE:
            code.append(_Piece(kind, text, start + bisect_left(shorter, start)))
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


def _read_path(code: list[_Piece], index: int, result: TemplateEntities) -> None:
    """Read the `.domain.object` after `states`; what is called is a method instead."""
    first, domain, dot, name = (_at(code, index + step) for step in range(4))
    if (
        (first.text, dot.text) == (".", ".")
        and (domain.kind, name.kind) == ("name", "name")
        and _at(code, index + 4).text != "("
    ):
        entity_id = f"{domain.text}.{name.text}"
        result.places.append(_Place(entity_id, first.start, name.end, is_path=True))


def _is_doubtful(code: list[_Piece], index: int, found: Collection[int]) -> bool:
    """
    Return whether a name in the code may stand for something of a home.

    It does not when all it gets is an entity whose place was found.
    """
    piece, before = code[index], _at(code, index - 1)
    if piece.kind != "name" or before.text == ".":
        return False
    if before.kind == "block_begin":
        return piece.text in _OTHER_FILES
    if before.text == "|" and piece.text in _BY_NAME:
        return _applies_function(code, index + 1, _BY_NAME[piece.text])
    if piece.text not in HOME_FUNCTIONS:
        return False
    if piece.text == _STATES and _at(code, index + 1).start in found:
        return False
    takes = HOME_FUNCTIONS[piece.text]
    return takes == _NO_ID or not _gets_ids(code, index, takes, found)


def _gets_ids(
    code: list[_Piece], index: int, takes: str, found: Collection[int]
) -> bool:
    """Return whether a function, filter or test gets nothing but whole ids."""
    before = index - 1
    if _at(code, before).text == "not" and _at(code, before - 1).text == "is":
        before -= 1
    if _at(code, before).text in {"|", "is"}:
        return _is_whole(_value_before(code, before), found)
    if _at(code, index + 1).text not in {"(", "["}:
        return False
    arguments = _arguments(code, index + 1)
    if takes == _ONE_ID:
        arguments = arguments[:1]
    return bool(arguments) and all(_is_whole(one, found) for one in arguments)


def _applies_function(code: list[_Piece], opening: int, place: int) -> bool:
    """Return whether a filter such as `map` may apply a function about a home."""
    if _at(code, opening).text != "(":
        return False
    argument = next(iter(_arguments(code, opening)[place:]), [])
    if not argument or _at(argument, 1).text == "=":
        return False  # map(attribute="name")
    name = argument[0]
    is_plain = len(argument) == 1 and name.kind == "string" and "\\" not in name.text
    return not is_plain or name.text[1:-1] in HOME_FUNCTIONS


def _arguments(code: list[_Piece], opening: int) -> list[list[_Piece]]:
    """Return the code of each value in the brackets that open here."""
    arguments: list[list[_Piece]] = [[]]
    depth = 0
    for index in range(opening + 1, len(code)):
        piece = code[index]
        depth += (piece.text in _OPENING) - (piece.text in _CLOSING)
        if depth < 0:
            break
        if depth == 0 and piece.text == ",":
            arguments.append([])
        else:
            arguments[-1].append(piece)
    return [argument for argument in arguments if argument]


def _value_before(code: list[_Piece], end: int) -> list[_Piece]:
    """Return a text or what is in brackets before a place; nothing for all else."""
    start = end - 1
    depth = 0
    while start >= 0:
        piece = code[start]
        depth += (piece.text in _CLOSING) - (piece.text in _OPENING)
        if depth <= 0:
            break
        start -= 1
    is_looked_up = code[start].text in _OPENING and _ends_value(_at(code, start - 1))
    return [] if start < 0 or is_looked_up else code[start:end]


def _is_whole(value: list[_Piece], found: Collection[int]) -> bool:
    """Return whether a value is a text that is an entity, or a list of only those."""
    if len(value) == 1:
        return value[0].kind == "string" and value[0].start + 1 in found
    if not value or value[0].text not in {"(", "["}:
        return False
    entries = _arguments(value, 0)
    # The brackets go around everything only when nothing comes after them.
    commas = len(value) - 2 - sum(len(entry) for entry in entries)
    return (
        value[-1].text in _CLOSING
        and commas in {len(entries) - 1, len(entries)}
        and all(_is_whole(entry, found) for entry in entries)
        and bool(entries)
    )


def _unescaped(text: str) -> str:
    """Return what Jinja makes of a text with a backslash."""
    try:
        return text.encode("ascii", "backslashreplace").decode("unicode-escape")
    except UnicodeDecodeError:
        return text
