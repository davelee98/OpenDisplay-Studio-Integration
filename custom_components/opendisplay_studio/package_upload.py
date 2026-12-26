"""
Read the ZIP file of an uploaded package as data.

A package is a program of a stranger until an administrator confirmed it. So nothing
here runs, imports or compiles any of it, or writes it to the disk: the bytes of a file
go in, and what they hold comes out, or a `PackageError` with the reason.
"""

from __future__ import annotations

import stat
from collections import Counter
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from dataclasses import dataclass
from enum import StrEnum
from functools import cached_property
from hashlib import sha256
from io import BytesIO
from pathlib import PurePosixPath
from typing import Any, Final, Literal, Never
from unicodedata import category, normalize
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

import voluptuous as vol
import yaml  # type: ignore[import-untyped]

from .item_failures import error_text
from .widgets import DEFAULT_LANGUAGE, check_studio_version
from .widgets.manifest import (
    MANIFEST_FILE,
    ManifestError,
    package_folder,
    package_path,
    parse_manifest,
)
from .widgets.preview import PREVIEW_FILE, PreviewError, picture_url

# Home Assistant carries the file inside one WebSocket message, which is limited.
MAX_ZIP_BYTES: Final = 2 * 1024 * 1024
MAX_UNPACKED_BYTES: Final = 8 * 1024 * 1024
MAX_FILES: Final = 200
# Of the whole ZIP file, also of what is not in the package.
MAX_ENTRIES: Final = 1000
MAX_PATH_LENGTH: Final = 200
# What the usual disks allow for the name of one file or folder.
MAX_NAME_BYTES: Final = 255
MAX_MANIFEST_BYTES: Final = 64 * 1024
MAX_PACKAGE_ID_LENGTH: Final = 64
MAX_REASON_LENGTH: Final = 500

TRANSLATIONS_FILE: Final = f"translations/{DEFAULT_LANGUAGE}.json"
# What a computer adds to a folder by itself.
LEFT_OUT_NAMES: Final = frozenset({"__pycache__", "__MACOSX"})
LEFT_OUT_SUFFIX: Final = ".pyc"
# The kinds of a Unix file mode. A ZIP file from another system has none.
FILES_AND_FOLDERS: Final = frozenset({0, stat.S_IFREG, stat.S_IFDIR})
IS_ENCRYPTED: Final = 1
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

# The panel has a text of its own for each.
type PackageErrorCode = Literal[
    "invalid_package",
    "package_too_large",
    "several_packages",
    "needs_newer_studio",
    "reserved_id",
    "provided_id",
    "changed_upload",
    "changed_installed",
    "is_checkout",
    "load_failed",
    "dashboards_would_break",
    "package_in_use",
    "not_found",
    "write_failed",
    "not_reloaded",
]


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


class PackageError(Exception):
    """A package cannot be used, exchanged or removed; `code` names the reason."""

    def __init__(
        self,
        code: PackageErrorCode,
        message: str,
        details: dict[str, Any] | None = None,
    ) -> None:
        """
        Say in `message` what is wrong; it may quote the package.

        `details` are the values that the panel needs for its own sentence.
        """
        super().__init__(shown_text(message, MAX_REASON_LENGTH))
        self.code = code
        self.details = details


def _refuse(message: str, code: PackageErrorCode = "invalid_package") -> Never:
    raise PackageError(code, message)


@dataclass(frozen=True)
class PackageUpload:
    """What an uploaded package holds. None of it was run."""

    # Names exactly the file that was sent.
    digest: str
    manifest: dict[str, Any]
    # By their path in the folder of the package.
    files: dict[str, bytes]
    # `preview.png` as a data URL; None without one that can be shown.
    preview: str | None

    @property
    def folder(self) -> str:
        """The name of its folder when it is installed, whatever the ZIP file says."""
        return package_folder(self.manifest["id"])

    @cached_property
    def fingerprint(self) -> str:
        """Names the files, however they were packed."""
        records = {
            path: Record(Kind.FILE, sha256(content).digest())
            for path, content in self.files.items()
        }
        return package_fingerprint(Record(Kind.FOLDER), records)


class Kind(StrEnum):
    """What there is at a path. Each value is one letter, as a hash is made of it."""

    FILE = "f"
    FOLDER = "d"
    LINK = "l"
    # Also a pipe or a device, which nobody opens.
    UNREADABLE = "u"


@dataclass(frozen=True, slots=True)
class Record:
    """What a fingerprint knows of one path, always with the same length."""

    kind: Kind
    # The SHA-256 of a file, or of the target of a link.
    digest: bytes = bytes(32)

    def as_bytes(self) -> bytes:
        """Return what goes into the hash."""
        return self.kind.encode() + self.digest


def package_fingerprint(place: Record, records: Mapping[str, Record]) -> str:
    """Return a hash over what is in the place of a package and at each path in it."""
    whole = sha256(place.as_bytes())
    for path in sorted(records):
        # A name on the disk need not be text.
        name = path.encode("utf-8", "surrogateescape")
        whole.update(sha256(name).digest() + records[path].as_bytes())
    return whole.hexdigest()


def is_left_out(path: PurePosixPath) -> bool:
    """Return whether a computer made this file, so it is no part of the package."""
    return path.suffix == LEFT_OUT_SUFFIX or any(
        name in LEFT_OUT_NAMES or name.startswith(".") for name in path.parts
    )


@contextmanager
def _reading(what: str) -> Iterator[None]:
    """
    Turn whatever goes wrong while a stranger's file is read into a `PackageError`.

    The libraries have no common error for it. Reading a ZIP file alone can end in
    `BadZipFile`, `RuntimeError`, `zlib.error`, `EOFError` or `UnicodeDecodeError`.
    """
    try:
        yield
    except PackageError:
        raise
    except ManifestError as err:
        raise PackageError("invalid_package", str(err)) from err
    except Exception as err:
        message = f"{what} cannot be read: {error_text(err)}"
        raise PackageError("invalid_package", message) from err


def read_upload(data: bytes) -> PackageUpload:
    """
    Return what an uploaded ZIP file holds, or raise `PackageError`.

    A usual package takes milliseconds. One that is made for it takes up to half a
    second and, with its picture, 70 MB of memory.
    So call it in an executor, and only once at a time.
    """
    if len(data) > MAX_ZIP_BYTES:
        _refuse(
            f"The file is larger than {MAX_ZIP_BYTES // 1024 // 1024} MB",
            "package_too_large",
        )
    with _reading("The ZIP file"), ZipFile(BytesIO(data)) as archive:
        entries = _checked_entries(archive.infolist())
        root = _package_root(entries)
        package = _entries_in(root, entries)
        _check_kinds(package)
        files = _unpacked(archive, package)
    manifest = _checked_manifest(files, root)
    return PackageUpload(
        digest=sha256(data).hexdigest(),
        manifest=manifest,
        files=files,
        preview=_preview(files),
    )


def _checked_entries(infos: list[ZipInfo]) -> dict[PurePosixPath, ZipInfo]:
    """Return the files of a ZIP file, or refuse all because of one name."""
    if len(infos) > MAX_ENTRIES:
        _refuse(
            f"The ZIP file has more than {MAX_ENTRIES} entries", "package_too_large"
        )
    paths = {info: _checked_path(info) for info in infos}
    files = {path: info for info, path in paths.items() if not info.is_dir()}
    _check_collisions(list(paths.values()), files)
    return files


def _checked_path(info: ZipInfo) -> PurePosixPath:
    """Return where an entry belongs, below the folder a ZIP file is unpacked in."""
    # `zipfile` cuts a name at a NUL and changes the separators of Windows, both
    # without a word. So its original counts too.
    for name in {info.orig_filename, info.filename}:
        if len(name) > MAX_PATH_LENGTH:
            _refuse(
                f"{name[:40]}… in the ZIP file has a path of more than "
                f"{MAX_PATH_LENGTH} characters"
            )
        if not _is_safe(name):
            _refuse(f"{name} in the ZIP file is not a safe name for a file")
    return PurePosixPath(info.filename)


def _is_safe(name: str) -> bool:
    if ":" in name or any(category(letter) == CONTROL_CHARACTER for letter in name):
        return False
    try:
        path = PurePosixPath(package_path(name))
    except vol.Invalid:
        return False
    if any(len(part.encode()) > MAX_NAME_BYTES for part in path.parts):
        return False
    # Only the folder that everything is in may have no name of its own.
    return bool(path.parts) or name == "./"


def _check_collisions(
    paths: list[PurePosixPath], files: Mapping[PurePosixPath, ZipInfo]
) -> None:
    """Refuse two entries for one place; many disks do not tell a from A either."""

    def place(path: PurePosixPath) -> PurePosixPath:
        return PurePosixPath(normalize("NFC", str(path)).casefold())

    twice = [path for path, times in Counter(map(place, paths)).items() if times > 1]
    if twice:
        _refuse(f"{twice[0]} is in the ZIP file more than once")
    places_of_files = set(map(place, files))
    for path in map(place, paths):
        if not places_of_files.isdisjoint(path.parents):
            _refuse(f"{path} in the ZIP file is in a file instead of a folder")


def _package_root(entries: Mapping[PurePosixPath, ZipInfo]) -> PurePosixPath:
    """Return the folder of the only package in a ZIP file."""
    roots = [
        path.parent
        for path in entries
        if path.name == MANIFEST_FILE and not is_left_out(path)
    ]
    if not roots:
        _refuse(f"This is no package: it has no {MANIFEST_FILE}")
    if len(roots) > 1:
        names = ", ".join(str(root) for root in roots)
        _refuse(
            f"Upload one package at a time. The ZIP file has several: {names}",
            "several_packages",
        )
    return roots[0]


def _entries_in(
    root: PurePosixPath, entries: Mapping[PurePosixPath, ZipInfo]
) -> dict[str, ZipInfo]:
    """Return the files of the package by their path in it."""
    return {
        path.relative_to(root).as_posix(): info
        for path, info in entries.items()
        if path.is_relative_to(root) and not is_left_out(path)
    }


def _check_kinds(entries: Mapping[str, ZipInfo]) -> None:
    """
    Refuse a package with something else than plain files.

    What is beside it is never read, and a repository may well have a link there.
    """
    for path, info in entries.items():
        if stat.S_IFMT(info.external_attr >> 16) not in FILES_AND_FOLDERS:
            _refuse(f"{path} in the package is a link or a device, not a file")
        if info.flag_bits & IS_ENCRYPTED:
            _refuse("The ZIP file has a password")
        if info.compress_type not in {ZIP_STORED, ZIP_DEFLATED}:
            _refuse(
                f"{path} is packed in an unusual way. Make a ZIP file with the usual "
                "settings"
            )


def _unpacked(archive: ZipFile, entries: Mapping[str, ZipInfo]) -> dict[str, bytes]:
    """Return the content of the files, and never more than the limit of it."""
    if len(entries) > MAX_FILES:
        _refuse(f"The package has more than {MAX_FILES} files", "package_too_large")
    files: dict[str, bytes] = {}
    room = MAX_UNPACKED_BYTES
    for path, info in entries.items():
        with archive.open(info) as file:
            # What the ZIP file says about the size may be wrong.
            files[path] = file.read(room + 1)
        room -= len(files[path])
        if room < 0:
            _refuse(
                f"The package unpacks to more than {MAX_UNPACKED_BYTES // 1024 // 1024}"
                " MB",
                "package_too_large",
            )
    return files


class _ManifestLoader(yaml.SafeLoader):
    """
    Reads YAML without aliases.

    With them a few lines hold more than fits into memory: a list that names another
    one nine times, which does the same with the next.
    """

    def compose_node(self, parent: Any, index: Any) -> Any:
        """Return the next node, or raise if it is an alias."""
        if self.check_event(yaml.AliasEvent):
            message = "an alias (*name) cannot be used, repeat the value instead"
            raise yaml.MarkedYAMLError(message, self.peek_event().start_mark)
        return super().compose_node(parent, index)


def read_manifest_content(content: bytes) -> object:
    """Return what a `widget.yml` holds, not checked yet, or raise `PackageError`."""
    if len(content) > MAX_MANIFEST_BYTES:
        _refuse(f"{MANIFEST_FILE} is larger than {MAX_MANIFEST_BYTES // 1024} KB")
    with _reading(MANIFEST_FILE):
        # The loader is a `SafeLoader`, which makes only plain values.
        return yaml.load(content.decode("utf-8-sig"), Loader=_ManifestLoader)  # noqa: S506


def _checked_manifest(
    files: Mapping[str, bytes], root: PurePosixPath
) -> dict[str, Any]:
    """Return the manifest of a package that has every file its loader needs."""
    raw = read_manifest_content(files[MANIFEST_FILE])
    try:
        check_studio_version(raw)
    except ManifestError as err:
        raise PackageError("needs_newer_studio", f"The package {err}") from err
    with _reading(MANIFEST_FILE):
        manifest = parse_manifest(raw, str(root))
    if len(manifest["id"]) > MAX_PACKAGE_ID_LENGTH:
        _refuse(f"{MANIFEST_FILE}: id: has more than {MAX_PACKAGE_ID_LENGTH} letters")
    for role in ("renderer", "provider"):
        if role in manifest:
            _check_code_file(role, manifest[role], files)
    if TRANSLATIONS_FILE not in files:
        _refuse(f"The package has no {TRANSLATIONS_FILE}")
    return manifest


def _check_code_file(role: str, path: str, files: Mapping[str, bytes]) -> None:
    if PurePosixPath(path).as_posix() not in files:
        _refuse(f"{MANIFEST_FILE}: {role}: the package has no file {path}")


def _preview(files: Mapping[str, bytes]) -> str | None:
    """Return the picture of the package. The loader leaves out the same ones."""
    try:
        return picture_url(files[PREVIEW_FILE]) if PREVIEW_FILE in files else None
    except PreviewError:
        return None
