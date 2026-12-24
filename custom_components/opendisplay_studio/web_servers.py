"""
Which servers a web address contacts, so the user can decide who may be asked.

The part of an address that looks like the server need not be it: everything before an
`@` is a user name, and other letters can look like Latin ones. So the name comes from
the parser that aiohttp loads the address with, in the form it looks up. When a server
cannot be told for certain, that is said instead of guessed.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Final

from yarl import URL

# An Inklet may do anything with the text of an option, so an address counts wherever it
# is in the text and however it is spelled.
ADDRESS_IN_TEXT: Final = re.compile(r"https?://", re.IGNORECASE)
TEMPLATE_MARKS: Final = ("{{", "{%")

# A name that can be looked up, or an IPv6 address, each with an optional port.
SERVER: Final = re.compile(r"(?:[a-z0-9._-]+|\[[0-9a-f:.]+(?:%[a-z0-9.]+)?\])(?::\d+)?")
# The part of an address that names the server, with the user name before it.
AUTHORITY: Final = re.compile(r"[^/?#]*")
# What a template gives begins with the text before its first mark. When the name of the
# server has already ended there, no value can change it.
FIXED_SERVER: Final = re.compile(r"https?://[A-Za-z0-9.-]+(?::\d{1,5})?[/?#]")
# What stands between a web address and the address, or the word, next to it.
END_IN_TEXT: Final = re.compile(r"[\s\"'<>,;|()\\]+")
# The parser leaves these out, also in the middle of a name.
LINE_BREAKS: Final = str.maketrans("", "", "\t\r\n")
# Longer than any name; a text this long that still has no end is not worth reading.
MAX_AUTHORITY_LENGTH: Final = 4096
# The most readings of one text that are tried, and so the most servers it names.
MAX_READINGS: Final = 10


@dataclass(frozen=True, slots=True)
class Servers:
    """The servers that are known, and whether there may be one that is not."""

    names: tuple[str, ...] = ()
    unknown: bool = False


UNKNOWN: Final = Servers(unknown=True)


def has_template(text: str) -> bool:
    """Return whether Home Assistant would fill in values."""
    return any(mark in text for mark in TEMPLATE_MARKS)


def _server(address: str) -> str | None:
    """Return the server aiohttp would contact, in ASCII and with its own port."""
    try:
        name = URL(address).host_port_subcomponent
    except ValueError, IndexError:  # the second for brackets it does not expect
        return None
    return name if name and SERVER.fullmatch(name) else None


def image_server(address: str, *, template: bool) -> Servers:
    """Return the server of an Image, which loads its address as it is."""
    if template:
        fixed = FIXED_SERVER.match(address)
        if fixed is None:
            return UNKNOWN
        address = fixed.group()
    server = _server(address)
    return UNKNOWN if server is None else Servers((server,))


def _readings(authority: str) -> Iterator[str]:
    """
    Yield what an Inklet could take for the server and the user name before it.

    It may use the text as it is, or take addresses out of it.
    """
    for text in (authority, authority.translate(LINE_BREAKS)):
        yield text
        first, *others = END_IN_TEXT.split(text)
        yield first
        yield from (other for other in others if "@" in other)


def authorities_in_text(text: str) -> list[str]:
    """Return the part of each address in a text that names the server, each once."""
    found = (
        AUTHORITY.match(text, start.end()) for start in ADDRESS_IN_TEXT.finditer(text)
    )
    return list(dict.fromkeys(match.group() for match in found if match))


def servers_in_text(text: str) -> Servers:
    """
    Return every server the text of an Inklet's option could stand for.

    Of a text that could stand for very many, only the first are read, and there may be
    another one.
    """
    read: dict[str, str | None] = {}
    unknown = has_template(text)
    for authority in authorities_in_text(text):
        if len(authority) > MAX_AUTHORITY_LENGTH:
            unknown = True
            continue
        readings = dict.fromkeys(_readings(authority))
        for reading in readings:
            if reading in read:
                continue
            if len(read) == MAX_READINGS:
                return Servers(_named(read), unknown=True)
            read[reading] = _server(f"https://{reading}")
        unknown = unknown or not any(read[reading] for reading in readings)
    return Servers(_named(read), unknown)


def _named(read: dict[str, str | None]) -> tuple[str, ...]:
    return tuple(dict.fromkeys(name for name in read.values() if name))
