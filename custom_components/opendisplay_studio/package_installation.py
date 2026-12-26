"""
Install, replace and remove the packages of Inklets that an administrator confirmed.

Until everything about an upload was checked again, nothing of it runs or is written.
Then it is tried beside the installed packages, and only one that loads in time gets to
its place.
"""

from __future__ import annotations

import asyncio
import sys
from collections.abc import Coroutine
from dataclasses import dataclass
from pathlib import Path
from types import ModuleType
from typing import TYPE_CHECKING, Any, Final

from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, LOGGER
from .dashboard_usage import stored_dashboards_with_widget
from .installed_packages import (
    installed_folders,
    is_built_in,
    is_checkout,
    read_installed,
    read_package_text,
    widget_id_in,
)
from .package_folders import PackageFolders, PackageRoom, writing
from .package_upload import PackageError, PackageUpload
from .widget_reload import async_reload_widgets
from .widgets import WidgetRegistry, load_message

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData

# After this time a package on trial is given up. Its code can hang.
TRIAL_LIMIT_SECONDS: Final = 30


@dataclass(frozen=True, slots=True)
class ConfirmedUpload:
    """What an administrator agreed to after the review of an upload."""

    # The ZIP file in base64.
    data: str
    # The SHA-256 of the file that was reviewed.
    digest: str
    # The fingerprint of what the review found in its place, or None if it was free.
    replaces: str | None
    # Whether dashboards and templates that cannot be used with it may break.
    accept_broken: bool


async def async_install_package(hass: HomeAssistant, confirmed: ConfirmedUpload) -> str:
    """Install a package, load all again and return the ID of its Inklet."""
    return await _to_its_end(hass, _install(hass, confirmed))


async def async_remove_package(
    hass: HomeAssistant, folder: str, *, force: bool
) -> None:
    """Remove a package of the user and load all again. Dashboards keep their items."""
    await _to_its_end(hass, _remove(hass, folder, force=force))


async def _to_its_end[Answer](
    hass: HomeAssistant, work: Coroutine[Any, Any, Answer]
) -> Answer:
    """Do all of the work, also when the caller goes away in the middle."""
    task = hass.async_create_task(work, "Change the widget packages")
    return await asyncio.shield(task)


async def _install(hass: HomeAssistant, confirmed: ConfirmedUpload) -> str:
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    run = hass.async_add_executor_job
    folders = PackageFolders.of(hass)
    room = folders.room()
    async with data.widget_reloads.lock:
        await run(folders.tidy)
        async with data.package_reviews:
            upload = await run(_checked_again, confirmed, folders.installed)
        try:
            await run(room.write, upload.folder, upload.files)
            await _async_try(
                hass, room.new(upload.folder), accept_broken=confirmed.accept_broken
            )
            await run(_put_in_place, room, upload.folder, confirmed.replaces)
        finally:
            await run(folders.tidy)
    version = upload.manifest["version"]
    LOGGER.info("The widget package %s %s was installed", upload.folder, version)
    await _async_reload(hass, "installed")
    widget_id: str = upload.manifest["id"]
    return widget_id


async def _remove(hass: HomeAssistant, folder: str, *, force: bool) -> None:
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    run = hass.async_add_executor_job
    folders = PackageFolders.of(hass)
    async with data.widget_reloads.lock:
        await run(folders.tidy)
        needs_it = await run(_check_removable, folders.installed, folder)
        widget_id = widget_id_in(folder)
        if needs_it and widget_id is not None and not force:
            _check_unused(data, widget_id)
        try:
            await run(folders.room().take_away, folder)
        finally:
            await run(folders.tidy)
    LOGGER.info("The widget package %s was removed", folder)
    await _async_reload(hass, "removed")


def _checked_again(confirmed: ConfirmedUpload, installed_root: Path) -> PackageUpload:
    """Return the upload if it and what it replaces are still those of the review."""
    upload = read_package_text(confirmed.data, confirmed.digest)
    _check_installed(installed_root / upload.folder, confirmed.replaces)
    return upload


def _check_installed(place: Path, replaces: str | None) -> None:
    installed = read_installed(place)
    if (installed and installed.fingerprint) != replaces:
        message = "What is installed has changed since the review. Review it again"
        raise PackageError("changed_installed", message)
    _check_no_checkout(place)


def _check_no_checkout(place: Path) -> None:
    if is_checkout(place):
        message = (
            f"The folder {place.name} is a checkout: it has a .git, and its history "
            "would be lost. Move it out of the folder of the widgets by hand"
        )
        raise PackageError("is_checkout", message)


def _check_removable(installed_root: Path, folder: str) -> bool:
    """
    Check that a package can be removed, and return whether dashboards may need it.

    The folder comes from the panel, so it has to be one of those that are there.
    """
    with writing():
        if folder not in installed_folders(installed_root):
            message = f"There is no installed package {folder}"
            raise PackageError("not_found", message)
    _check_no_checkout(installed_root / folder)
    # Such dashboards show the Inklet of Studio, whatever the user put here.
    return not is_built_in(folder)


def _check_unused(data: OpenDisplayStudioData, widget_id: str) -> None:
    used_by = stored_dashboards_with_widget(data.dashboards, widget_id)
    if used_by:
        raise PackageError(
            "package_in_use",
            f"{widget_id} is used by {len(used_by)} dashboard(s)",
            {"usedBy": used_by},
        )


def _put_in_place(room: PackageRoom, folder: str, replaces: str | None) -> None:
    """Exchange the packages, unless somebody changed the old one during the trial."""
    _check_installed(room.installed / folder, replaces)
    room.put_in_place(folder)


async def _async_try(
    hass: HomeAssistant, directory: Path, *, accept_broken: bool
) -> None:
    """Load a package for the first time, and see what could not be used with it."""
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    try:
        async with asyncio.timeout(TRIAL_LIMIT_SECONDS):
            broken = await hass.async_add_executor_job(_try, data, directory)
    except TimeoutError as err:
        # The thread goes on until the code of the package ends or Home Assistant does.
        message = f"It did not finish loading within {TRIAL_LIMIT_SECONDS} seconds"
        raise PackageError("load_failed", message) from err
    if any(broken.values()) and not accept_broken:
        names = [entry["name"] for entries in broken.values() for entry in entries]
        message = f"With this version these cannot be used: {', '.join(names)}"
        raise PackageError("dashboards_would_break", message, broken)


def _try(
    data: OpenDisplayStudioData, directory: Path
) -> dict[str, list[dict[str, str]]]:
    """
    Load the package in `directory` and return what could not be used with it.

    This converts everything that is stored, as the reload does it later in the event
    loop. So a migration that hangs does it here, and not there.
    """
    try:
        catalog = _loaded(data.widgets, directory)
        return {
            "dashboards": data.dashboards.unusable_with(catalog),
            "templates": data.group_templates.unusable_with(catalog),
        }
    finally:
        _forget_modules(directory)


def _loaded(widgets: WidgetRegistry, directory: Path) -> WidgetRegistry:
    try:
        return widgets.with_package(directory)
    # A package can raise anything, also `sys.exit()`. Nothing here is awaited, so no
    # cancellation can arrive here.
    except BaseException as err:
        raise PackageError("load_failed", load_message(err)) from err


def _forget_modules(directory: Path) -> None:
    """Forget every module from a folder that is about to go away."""
    for name, module in tuple(sys.modules.items()):
        # A package may put there whatever it wants.
        file = vars(module).get("__file__") if isinstance(module, ModuleType) else None
        if isinstance(file, str) and Path(file).is_relative_to(directory):
            sys.modules.pop(name, None)


async def _async_reload(hass: HomeAssistant, done: str) -> None:
    """
    Load the packages after a change that stays, whatever comes of this.

    A way back would need a reload too, which would fail for the same reason.
    """
    try:
        await async_reload_widgets(hass)
    except HomeAssistantError as err:
        message = (
            f"The package is {done}, but the widgets could not be loaded again, so "
            f"those from before are still used. {err}"
        )
        raise PackageError(
            "not_reloaded", message, dict(err.translation_placeholders or {})
        ) from err
