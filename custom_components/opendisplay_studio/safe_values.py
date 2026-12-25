"""
What a problem report may say, which people attach to public issues.

Every function here returns a number or a word from a closed list. A value that is not
on the list becomes `UNKNOWN` and is never copied, because it may be the name of a
person, a room or a network.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Collection, Mapping
from dataclasses import dataclass
from fnmatch import fnmatch
from pathlib import Path
from traceback import walk_tb
from types import TracebackType
from typing import Any, Final

from .const import LOGGER

UNKNOWN: Final = "unknown"
# Far more than a display or its settings need, and too small for a phone number.
LARGEST_NUMBER: Final = 10_000
PACKAGE_FOLDER: Final = Path(__file__).parent
SHIPPED_LIST: Final = PACKAGE_FOLDER / "shipped_files.json"


def read_shipped_files(path: Path) -> frozenset[str]:
    """Return the files that Studio ships; without the list the report names none."""
    try:
        files = json.loads(path.read_text(encoding="utf-8"))
    except OSError, ValueError:
        files = None
    if isinstance(files, list) and all(isinstance(file, str) for file in files):
        return frozenset(files)
    LOGGER.warning(
        "The problem report names no files and no Inklets, because %s is missing or "
        "damaged",
        path,
    )
    return frozenset()


# A user can add files to the folder of the integration, with any name. Only these are
# Studio's own. `scripts/shipped_files.py` writes the list.
SHIPPED_FILES: Final = read_shipped_files(SHIPPED_LIST)
SHIPPED_INKLETS: Final[frozenset[str]] = frozenset(
    Path(file).parent.name.replace("_", "-")
    for file in SHIPPED_FILES
    if fnmatch(file, "widgets/*/renderer.py")
)
# Studio, and the libraries whose errors it passes on. Any other class may be from an
# Inklet, where the user chose its name.
ERROR_LIBRARIES: Final = frozenset({"voluptuous", "yaml"})
MAX_ERROR_STEPS: Final = 6
# A version as Python packages and Home Assistant write it, without a local part.
PACKAGE_VERSION: Final = re.compile(
    r"[0-9]{1,4}(?:\.[0-9]{1,4}){1,3}(?:(?:a|b|rc|\.post|\.dev)[0-9]{1,12})*"
)
# Too short for a phone number or an address in a network.
INKLET_VERSION: Final = re.compile(r"[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}(?=[-+]|$)")
# A step in the path of a setting: a key, and the positions in the lists below it.
FIELD_STEP: Final = re.compile(r"([^.[\]]+)(?:\[[0-9]{1,3}\])*")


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
    """Return the number of a version of a Python package or of Home Assistant."""
    return _version_number(PACKAGE_VERSION, value)


def inklet_version(value: object) -> str:
    """Return the three numbers of an Inklet's version, which its author chooses."""
    return _version_number(INKLET_VERSION, value)


def _version_number(pattern: re.Pattern[str], value: object) -> str:
    """Return the number of a version, and say when its author added something to it."""
    match = pattern.match(value) if isinstance(value, str) else None
    if match is None:
        return UNKNOWN
    return match[0] if match.end() == len(match.string) else f"{match[0]} with a suffix"


@dataclass(frozen=True, slots=True)
class SafeError:
    """The kind of an error and where it was met, without its message."""

    kind: str
    # Files and lines of Studio, and the functions of its core, the innermost last.
    steps: tuple[str, ...] = ()
    # The setting that is wrong, by its name in Studio's own definitions.
    field: str | None = None
    # Where it was met in the code of an installed Inklet.
    inklet_file: str | None = None
    inklet_line: int | str = UNKNOWN

    def as_dict(self) -> dict[str, Any]:
        """Return the fields of the report."""
        result: dict[str, Any] = {"kind": self.kind, "raisedAt": list(self.steps)}
        if self.field is not None:
            result["field"] = self.field
        if self.inklet_file is not None:
            result["inInklet"] = {"file": self.inklet_file, "line": self.inklet_line}
        return result


def traceback_of(error: BaseException) -> TracebackType | None:
    """Return the traceback of an error, also of one whose class hides or fakes it."""
    # Read as Python itself does, past anything of that name in the class of the error.
    traceback: TracebackType | None = vars(BaseException)["__traceback__"].__get__(
        error
    )
    return traceback


def describe_error(
    error: BaseException,
    inklet_files: Mapping[Path, str] | None = None,
    known_fields: Collection[str] = (),
) -> SafeError:
    """
    Say what went wrong without the message, which holds names, values and paths.

    The line in Studio that raised the error tells a developer which check failed. Of
    `inklet_files`, the code of an installed Inklet, only the role and line are told.
    The setting that is wrong is told by its path, if that has only `known_fields`.
    It never raises: it runs while Inklets are loaded, whose errors can be anything.
    """
    try:
        return _describe(error, inklet_files or {}, known_fields)
    except BaseException:  # noqa: BLE001 - see above
        return SafeError("Exception")


def _describe(
    error: BaseException,
    inklet_files: Mapping[Path, str],
    known_fields: Collection[str],
) -> SafeError:
    places = [
        (Path(frame.f_code.co_filename), line, frame.f_code.co_name)
        for frame, line in walk_tb(traceback_of(error))
    ]
    steps = [
        _step(name, line, function)
        for path, line, function in places
        if (name := _shipped_name(path)) is not None
    ]
    own = [(path, line) for path, line, _ in places if path in inklet_files]
    if not own and isinstance(error, SyntaxError) and error.filename:
        # The code never ran, so only the error knows the line.
        own = [
            (path, error.lineno or 0)
            for path in inklet_files
            if path == Path(error.filename)
        ]
    return SafeError(
        kind=next(kind.__name__ for kind in type(error).__mro__ if _is_known(kind)),
        steps=tuple(steps[-MAX_ERROR_STEPS:]),
        field=_field(error, known_fields),
        inklet_file=inklet_files[own[-1][0]] if own else None,
        inklet_line=whole_number(own[-1][1]) if own else UNKNOWN,
    )


def _step(file: str, line: int, function: str) -> str:
    """Name a place in Studio; in a built-in Inklet a user may have added functions."""
    in_inklet = fnmatch(file, "widgets/*/*")
    return f"{file}:{line}" if in_inklet else f"{file}:{line} {function}"


def _field(error: BaseException, known: Collection[str]) -> str | None:
    """Return the setting an error of Studio is about; an Inklet can raise one too."""
    field = getattr(error, "field", None) if _is_of_studio(type(error)) else None
    if field is None:
        return None
    if type(field) is not str:
        return UNKNOWN
    steps = [FIELD_STEP.fullmatch(step) for step in field.split(".")]
    allowed = all(step and (step[1] in known or step[1] == UNKNOWN) for step in steps)
    return field if allowed else UNKNOWN


def _shipped_name(path: Path) -> str | None:
    """Return a file of Studio by its path in the integration, or None for another."""
    if not path.is_relative_to(PACKAGE_FOLDER):
        return None
    name = path.relative_to(PACKAGE_FOLDER).as_posix()
    return name if name in SHIPPED_FILES else None


def _is_known(kind: type[BaseException]) -> bool:
    """Return whether a class is from Python, a library or Studio, not an Inklet."""
    module = str(kind.__module__)
    if getattr(sys.modules.get(module), kind.__name__, None) is not kind:
        return False  # made while running, or only pretending to be from there
    library = module.split(".", maxsplit=1)[0]
    return (
        _is_of_studio(kind)
        or library in ERROR_LIBRARIES
        or library in sys.stdlib_module_names
    )


def _is_of_studio(kind: type[BaseException]) -> bool:
    file = getattr(sys.modules.get(str(kind.__module__)), "__file__", None)
    return isinstance(file, str) and _shipped_name(Path(file)) is not None
