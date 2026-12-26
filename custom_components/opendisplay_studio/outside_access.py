"""
What a picture may read besides the dashboard itself, and what was left out of it.

An assistant is told how a dashboard fits, but no value of the home: a template as a
position alone could tell it every state. And nobody asks a web server for a picture
before the user has allowed its address, because the address itself can hold a value.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class Access(Enum):
    """How much a picture may read."""

    # Everything, for each picture that a user or a display sees.
    FULL = "full"
    # All of the home but no web address of the dashboard, for a user who reviews a
    # proposal. An entity may still fetch its picture from the web by itself.
    WITHOUT_WEB = "without_web"
    # Only the dashboard, for the check of a proposal that an assistant is told about.
    NOTHING = "nothing"

    @property
    def reads_home(self) -> bool:
        """Return whether templates, sources and files of the home may be read."""
        return self is not Access.NOTHING


@dataclass(frozen=True, slots=True)
class UncheckedField:
    """A field drawn with the value beside its template or its entity."""

    item_id: str
    field: str


@dataclass(frozen=True, slots=True)
class UnloadedPicture:
    """
    A picture that a gray box stands for.

    The address is only there for the user, after a drawing `WITHOUT_WEB`. It can hold a
    password or a value of the home.
    """

    item_id: str
    address: str | None


@dataclass(frozen=True, slots=True)
class Unchecked:
    """What a picture was drawn without, in the order of the elements."""

    fields: tuple[UncheckedField, ...] = ()
    pictures: tuple[UnloadedPicture, ...] = ()
