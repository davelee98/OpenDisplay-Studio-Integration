"""
What a problem report may say, which people attach to public issues.

Every function here returns a number or a word from a closed list. A value that is not
on the list becomes `UNKNOWN` and is never copied, because it may be the name of a
person, a room or a network.
"""

from __future__ import annotations

import re
import sys
from collections.abc import Collection
from dataclasses import dataclass
from pathlib import Path
from traceback import walk_tb
from typing import Any, Final

UNKNOWN: Final = "unknown"
# Far more than a display or its settings need, and too small for a phone number.
LARGEST_NUMBER: Final = 10_000
PACKAGE_FOLDER: Final = Path(__file__).parent
# Studio, and the libraries whose errors it passes on. Any other class may be from an
# Inklet, where the user chose its name.
ERROR_LIBRARIES: Final = frozenset({"voluptuous", "yaml"})
MAX_ERROR_STEPS: Final = 6
# A version as Python packages and Home Assistant write it, without a local part.
RELEASE: Final = re.compile(
    r"[0-9]{1,4}(?:\.[0-9]{1,4}){1,3}(?:(?:a|b|rc|\.post|\.dev)[0-9]{1,12})*"
)


def whole_number(value: object) -> int | str:
    """Return a whole number of a usual size."""
    if isinstance(value, bool) or not isinstance(value, int):
        return UNKNOWN
    return value if abs(value) <= LARGEST_NUMBER else UNKNOWN


def switch(value: object) -> bool | str:
    """Return a value that is on or off."""
    return value if isinstance(value, bool) else UNKNOWN


def choice(value: object, choices: Collection[Any]) -> str:
    """Return a word that is one of Studio's own `choices`."""
    return value if isinstance(value, str) and value in choices else UNKNOWN


def release(value: object) -> str:
    """Return the number of a version; what its author added to it is not repeated."""
    match = RELEASE.match(value) if isinstance(value, str) else None
    if match is None:
        return UNKNOWN
    return match[0] if match.end() == len(match.string) else f"{match[0]} with a suffix"


@dataclass(frozen=True, slots=True)
class SafeError:
    """The kind of an error and where Studio met it, without its message."""

    kind: str
    # Files, lines and functions of Studio, the innermost last.
    steps: tuple[str, ...]

    def as_dict(self) -> dict[str, Any]:
        """Return the fields of the report."""
        return {"kind": self.kind, "raisedAt": list(self.steps)}


def describe_error(error: BaseException) -> SafeError:
    """
    Say what went wrong without the message, which holds names, values and paths.

    The line in Studio that raised the error tells a developer which check failed. The
    code of an installed Inklet is left out, because its folder can be anything.
    """
    steps = [
        f"{path.relative_to(PACKAGE_FOLDER).as_posix()}:{line} {frame.f_code.co_name}"
        for frame, line in walk_tb(error.__traceback__)
        if (path := Path(frame.f_code.co_filename)).is_relative_to(PACKAGE_FOLDER)
    ]
    return SafeError(_kind(type(error)), tuple(steps[-MAX_ERROR_STEPS:]))


def _kind(error: type[BaseException]) -> str:
    """Return the name of the nearest class that did not come from an Inklet."""
    return next(kind.__name__ for kind in error.__mro__ if _is_known(kind))


def _is_known(kind: type[BaseException]) -> bool:
    module = str(kind.__module__)
    if getattr(sys.modules.get(module), kind.__name__, None) is not kind:
        return False  # made while running, or only pretending to be from there
    library = module.split(".", maxsplit=1)[0]
    return (
        module.startswith(f"{__package__}.")
        or library in ERROR_LIBRARIES
        or library in sys.stdlib_module_names
    )
