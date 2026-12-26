"""The packages of Inklets on the disk, read as data also when they do not load."""

from __future__ import annotations

import os
from dataclasses import dataclass
from hashlib import file_digest, sha256
from pathlib import Path, PurePosixPath
from typing import Literal

import voluptuous as vol

from .package_upload import (
    MAX_MANIFEST_BYTES,
    Kind,
    PackageError,
    PackageUpload,
    Record,
    is_left_out,
    package_fingerprint,
    read_manifest_content,
)
from .widgets import BUILTIN_WIDGET_DIRECTORY
from .widgets.manifest import MANIFEST_FILE, package_version
from .widgets.migrations import is_newer

type Change = Literal["newer", "older", "same", "identical", "unknown"]


@dataclass(frozen=True, slots=True)
class InstalledPackage:
    """What stands where an upload would go."""

    # None when its `widget.yml` does not say it.
    version: str | None
    author: str
    # Changes with every file, so that nobody replaces something else than they saw.
    fingerprint: str


def is_built_in(folder: str) -> bool:
    """
    Return whether an Inklet of Studio has this folder, also one that did not load.

    Reads the disk: call it in an executor.
    """
    return (BUILTIN_WIDGET_DIRECTORY / folder / MANIFEST_FILE).is_file()


def read_installed(directory: Path) -> InstalledPackage | None:
    """
    Return what is in the folder of a package, or None if the place is free.

    A folder that is no package counts too, because an upload would replace it.
    Reads the disk: call it in an executor.
    """
    if not directory.exists(follow_symlinks=False):
        return None
    raw = _read_manifest(directory / MANIFEST_FILE)
    values = raw if isinstance(raw, dict) else {}
    try:
        version = package_version(values.get("version"))
    except vol.Invalid:
        version = None
    author = values.get("author")
    return InstalledPackage(
        version=version,
        author=author if isinstance(author, str) else "",
        fingerprint=_fingerprint(directory),
    )


def _read_manifest(path: Path) -> object:
    """Return what a manifest holds, or None if it cannot be read like an upload."""
    if not path.is_file():
        return None
    try:
        with path.open("rb") as file:
            return read_manifest_content(file.read(MAX_MANIFEST_BYTES + 1))
    except OSError, PackageError:
        return None


def _fingerprint(directory: Path) -> str:
    """
    Return the fingerprint of what is in the place of a package.

    A folder has the one that an upload of its files would have. It may be linked
    itself, as the checkout of an author. No link in it is followed.
    """
    if not directory.is_dir():
        return package_fingerprint(_record(directory), {})
    records: dict[str, Record] = {}

    def path_in_package(path: Path) -> str:
        return path.relative_to(directory).as_posix()

    def record_unreadable(error: OSError) -> None:
        records[path_in_package(Path(error.filename))] = Record(Kind.UNREADABLE)

    for folder, folders, names in directory.walk(on_error=record_unreadable):
        folders[:] = [name for name in folders if not is_left_out(PurePosixPath(name))]
        for name in names:
            if not is_left_out(PurePosixPath(name)):
                records[path_in_package(folder / name)] = _record(folder / name)
    return package_fingerprint(Record(Kind.FOLDER), records)


def _record(path: Path) -> Record:
    try:
        if path.is_symlink():
            return Record(Kind.LINK, sha256(os.fsencode(path.readlink())).digest())
        # Opening a pipe would wait for somebody to write into it.
        if path.is_file():
            with path.open("rb") as file:
                return Record(Kind.FILE, file_digest(file, "sha256").digest())
    except OSError:
        pass
    return Record(Kind.UNREADABLE)


def change_by(upload: PackageUpload, installed: InstalledPackage) -> Change:
    """Return what an upload is, compared with what it would replace."""
    if upload.fingerprint == installed.fingerprint:
        return "identical"
    if installed.version is None:
        return "unknown"
    if is_newer(upload.manifest["version"], installed.version):
        return "newer"
    if is_newer(installed.version, upload.manifest["version"]):
        return "older"
    return "same"
