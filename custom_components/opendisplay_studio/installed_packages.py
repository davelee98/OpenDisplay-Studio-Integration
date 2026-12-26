"""The packages of Inklets on the disk, read as data also when they do not load."""

from __future__ import annotations

from dataclasses import dataclass
from hashlib import file_digest
from pathlib import Path, PurePosixPath
from typing import Final, Literal

import voluptuous as vol

from .package_upload import (
    MANIFEST_FILE,
    MAX_MANIFEST_BYTES,
    PackageError,
    PackageUpload,
    is_left_out,
    package_fingerprint,
    read_manifest_content,
)
from .widgets import BUILTIN_WIDGET_DIRECTORY
from .widgets.manifest import package_version
from .widgets.migrations import is_newer

# Stands for a link to a folder, or for a file that cannot be read.
NO_CONTENT: Final = b""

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
    """Return the fingerprint of the files that an upload of this folder would have."""
    digests: dict[str, bytes] = {}
    for folder, folders, names in directory.walk():
        inside = PurePosixPath(folder.relative_to(directory).as_posix())
        folders[:] = [name for name in folders if not is_left_out(PurePosixPath(name))]
        for name in names:
            if not is_left_out(PurePosixPath(name)):
                digests[str(inside / name)] = _digest(folder / name)
    return package_fingerprint(digests)


def _digest(path: Path) -> bytes:
    # Opening a pipe would wait for somebody to write into it.
    if not path.is_file():
        return NO_CONTENT
    try:
        with path.open("rb") as file:
            return file_digest(file, "sha256").digest()
    except OSError:
        return NO_CONTENT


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
