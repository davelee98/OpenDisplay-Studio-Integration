"""
Put packages of Inklets into their folder and take them out, always as a whole.

A package is written beside the folder of the packages, on the same disk, and gets to
its place by renaming it. So Home Assistant can stop at any moment: the next start finds
the old package or the new one, and never half of one.
"""

from __future__ import annotations

import os
import shutil
import threading
from collections.abc import Callable, Iterator, Mapping
from contextlib import contextmanager, suppress
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Final, Self
from uuid import uuid4

from .const import DOMAIN, LOGGER
from .item_failures import message_of
from .package_upload import PackageError
from .widget_reload import installed_widgets_path

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

WAITING_FOLDER: Final = "installing"
NEW: Final = "new"
# What is in it belongs back to its place, as long as that place is free.
OLD: Final = "old"
# What is in it only has to be deleted.
GONE: Final = "gone"

# Held during each change of the folders. When Home Assistant stops, it no longer waits
# for a thread, which goes on. Nobody may tidy up beside it.
_CHANGING: Final = threading.RLock()


@contextmanager
def writing() -> Iterator[None]:
    """Turn a full disk, a missing right and the like into a `PackageError`."""
    try:
        yield
    except OSError as err:
        message = f"The files of the package cannot be written: {message_of(err)}"
        raise PackageError("write_failed", message) from err


def _is_there(path: Path) -> bool:
    """Return whether a path is taken, also by a link to nothing."""
    return path.exists(follow_symlinks=False)


def _flush(folder: Path) -> None:
    """Ask the disk to keep what was written, created or renamed in a folder."""
    # Not every system and disk can do this for a folder.
    with suppress(OSError):
        opened = os.open(folder, os.O_RDONLY)
        try:
            os.fsync(opened)
        finally:
            os.close(opened)


def _delete(path: Path) -> None:
    """Delete a file or a folder, and only the link if it is one."""
    if path.is_symlink() or not path.is_dir():
        path.unlink(missing_ok=True)
    else:
        shutil.rmtree(path)


@dataclass(frozen=True, slots=True)
class PackageRoom:
    """
    The place of one installation or removal beside the installed packages.

    Each has a room of its own. So the code of a package that hangs never finds the
    files of the next one. Everything here uses the disk: call it in an executor.
    """

    folder: Path
    installed: Path

    def new(self, name: str) -> Path:
        """Return where a package waits until it is tried and gets to its place."""
        return self.folder / NEW / name

    def write(self, name: str, files: Mapping[str, bytes]) -> None:
        """Write a new package, with the usual rights of a new file."""
        package = self.new(name)
        with _CHANGING, writing():
            for path, content in files.items():
                target = package / path
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("xb") as file:
                    file.write(content)
                    file.flush()
                    os.fsync(file.fileno())
            for folder, _, _ in package.walk():
                _flush(folder)

    def put_in_place(self, name: str, check: Callable[[Path], None]) -> None:
        """
        Exchange what is installed with the new package, and tidy up.

        `check` gets the place first and can refuse with an error. When anything fails,
        the old package goes back. All of it is one step for whoever else tidies up.
        """
        place = self.installed / name
        with _CHANGING:
            try:
                check(place)
                with writing():
                    place.parent.mkdir(parents=True, exist_ok=True)
                    if _is_there(place):
                        self._move(place, OLD)
                    self.new(name).rename(place)
                _flush(place.parent)
            finally:
                self.tidy()

    def take_away(self, name: str) -> None:
        """Take a package out of its place for good, and tidy up."""
        with _CHANGING:
            try:
                with writing():
                    self._move(self.installed / name, GONE)
            finally:
                self.tidy()

    def _move(self, place: Path, where: str) -> None:
        """Move what is installed into this room. A link moves without its target."""
        target = self.folder / where
        target.mkdir(parents=True)
        place.rename(target / place.name)
        _flush(target)
        _flush(place.parent)

    def tidy(self) -> None:
        """
        Put back an old package that no new one took the place of, and delete the rest.

        What cannot be put back or deleted stays until somebody tidies up again.
        """
        with _CHANGING:
            try:
                self._put_back()
                _delete(self.folder)
            except OSError as err:
                LOGGER.warning("Could not tidy up %s: %s", self.folder, message_of(err))
            # Fails as long as there is another room.
            with suppress(OSError):
                self.folder.parent.rmdir()

    def _put_back(self) -> None:
        if self.folder.is_symlink():
            return
        old = self.folder / OLD
        if not old.is_dir():
            return
        for package in list(old.iterdir()):
            place = self.installed / package.name
            if _is_there(place):
                continue
            place.parent.mkdir(parents=True, exist_ok=True)
            package.rename(place)
            _flush(place.parent)
            LOGGER.warning(
                "The widget package %s was not replaced and is back in its place",
                package.name,
            )
        # If deleting stops halfway, nothing of it may ever go back.
        old.rename(self.folder / f"{OLD}-{GONE}")


@dataclass(frozen=True, slots=True)
class PackageFolders:
    """Where the packages of the user are, and where they wait until they get there."""

    installed: Path
    waiting: Path

    @classmethod
    def of(cls, hass: HomeAssistant) -> Self:
        """Return the folders in the configuration of Home Assistant."""
        waiting = Path(hass.config.path(DOMAIN, WAITING_FOLDER))
        return cls(installed_widgets_path(hass), waiting)

    def room(self) -> PackageRoom:
        """Return a place for one installation or removal. Creates nothing yet."""
        return PackageRoom(self.waiting / uuid4().hex, self.installed)

    def tidy(self) -> None:
        """
        End what an earlier installation or removal left behind, and never raise.

        Only at the start of Home Assistant or while nothing else changes packages.
        Uses the disk: call it in an executor.
        """
        with _CHANGING:
            try:
                self._tidy()
            except OSError as err:
                LOGGER.warning(
                    "Could not tidy up %s: %s", self.waiting, message_of(err)
                )

    def _tidy(self) -> None:
        if not _is_there(self.waiting):
            return
        if self.waiting.is_symlink() or not self.waiting.is_dir():
            _delete(self.waiting)
            return
        rooms = list(self.waiting.iterdir())
        for folder in rooms:
            PackageRoom(folder, self.installed).tidy()
        if not rooms:
            self.waiting.rmdir()
