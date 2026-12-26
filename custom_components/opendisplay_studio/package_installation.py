"""
Install, replace and remove the packages of Inklets that an administrator confirmed.

Until everything about an upload was checked again, nothing of it runs or is written.
Then it is tried beside the installed packages, and only one that loads in time gets to
its place.
"""

from __future__ import annotations

import asyncio
import sys
from collections.abc import Callable, Collection, Coroutine, Mapping
from dataclasses import dataclass
from functools import partial
from pathlib import Path
from types import ModuleType
from typing import TYPE_CHECKING, Any, Final

from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, LOGGER
from .dashboard_usage import (
    is_widget_of,
    stored_dashboards_with_widgets,
    usable_dashboards_with_widgets,
)
from .installed_packages import (
    check_not_provided,
    installed_folders,
    is_built_in,
    is_checkout,
    read_installed,
    read_package_text,
    widget_id_in,
)
from .package_folders import PackageFolders, writing
from .package_upload import PackageError, PackageUpload
from .widget_reload import WidgetReloads
from .widgets import WidgetRegistry, load_message
from .widgets.manifest import package_folder
from .widgets.origin import USER

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData

# After this time a package on trial is given up. Its code can hang.
TRIAL_LIMIT_SECONDS: Final = 30
# How often a removal looks what would break, while integrations come and go.
MAX_CHECKS: Final = 3

# What a change would take away: lists of ids and names, by what they are.
type Losses = dict[str, list[dict[str, str]]]


@dataclass(frozen=True, slots=True)
class ConfirmedUpload:
    """What an administrator agreed to after the review of an upload."""

    # The ZIP file in base64.
    data: str
    # The SHA-256 of the file that was reviewed.
    digest: str
    # The fingerprint of what the review found in its place, or None if it was free.
    replaces: str | None
    # One yes for all dashboards, templates and other Inklets that break with it.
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
    task = hass.async_create_task(_refusal_or(work), "Change the widget packages")
    answer = await asyncio.shield(task)
    if isinstance(answer, PackageError):
        raise answer
    return answer


async def _refusal_or[Answer](
    work: Coroutine[Any, Any, Answer],
) -> Answer | PackageError:
    """
    Return a refusal instead of raising it.

    Without a caller nobody would catch it, and the log would show it as a mistake.
    """
    try:
        return await work
    except PackageError as err:
        return err


async def _install(hass: HomeAssistant, confirmed: ConfirmedUpload) -> str:
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    run = hass.async_add_executor_job
    folders = PackageFolders.of(hass)
    room = folders.room()
    async with data.widget_reloads.lock:
        await run(folders.tidy)
        async with data.package_reviews:
            provided = data.widget_platforms.names_by_folder(hass)
            upload = await run(_checked_again, confirmed, folders.installed, provided)
        try:
            await run(room.write, upload.folder, upload.files)
            await _async_try(
                hass, room.new(upload.folder), accept_broken=confirmed.accept_broken
            )
        # Not when Home Assistant stops, which its next start tidies up.
        except Exception:
            await run(room.tidy)
            raise
        check = partial(_check_installed, replaces=confirmed.replaces)
        await run(room.put_in_place, upload.folder, check)
        version = upload.manifest["version"]
        LOGGER.info("The widget package %s %s was installed", upload.folder, version)
        catalog = await _async_reload(hass, "installed")
    widget_id: str = upload.manifest["id"]
    _check_loaded(catalog, upload.folder, widget_id)
    return widget_id


async def _remove(hass: HomeAssistant, folder: str, *, force: bool) -> None:
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    run = hass.async_add_executor_job
    folders = PackageFolders.of(hass)
    async with data.widget_reloads.lock:
        await run(folders.tidy)
        needs_it = await run(_check_removable, folders.installed, folder)
        widget_id = widget_id_in(folder)
        if needs_it and widget_id is not None:
            await _async_check_successor(hass, widget_id, force=force)
        await run(folders.room().take_away, folder)
        LOGGER.info("The widget package %s was removed", folder)
        await _async_reload(hass, "removed")


def _checked_again(
    confirmed: ConfirmedUpload, installed_root: Path, provided: Mapping[str, str]
) -> PackageUpload:
    """Return the upload if it and what it replaces are still those of the review."""
    upload = read_package_text(confirmed.data, confirmed.digest)
    check_not_provided(upload, installed_root, provided)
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


async def _async_check_successor(
    hass: HomeAssistant, widget_id: str, *, force: bool
) -> None:
    """
    Check a removal with the integrations that are there at the end of the check.

    While it runs, one can go or arrive, and then another Inklet would take over.
    """
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    for _ in range(MAX_CHECKS):
        await _async_check_unused(hass, widget_id, force=force)
        if data.widgets.has_provided(data.widget_platforms.packages(hass)):
            return
        try:
            await data.widget_reloads.async_load_locked(hass)
        except HomeAssistantError as err:
            raise PackageError("load_failed", f"Nothing was removed. {err}") from err
    message = "Nothing was removed, because the integrations changed again and again"
    raise PackageError("load_failed", message)


async def _async_check_unused(
    hass: HomeAssistant, widget_id: str, *, force: bool
) -> None:
    """Refuse to remove an Inklet that a dashboard, template or other Inklet needs."""
    # With `force` too: the reload converts everything for a package of an integration
    # that takes over, and in the event loop nobody could stop a migration that hangs.
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    catalog = data.widgets.without(widget_id)
    folder = package_folder(widget_id)
    successor = catalog.integrations.get(folder)
    # As long as one brings it, also one that did not load, it cannot be added again.
    integration = successor or data.widget_platforms.names_by_folder(hass).get(folder)
    losses = await _async_in_time(
        hass,
        partial(_losses_without, data, catalog, widget_id),
        f"{folder} of {successor}" if successor else folder,
        "Nothing was removed",
        {"integration": successor} if successor else None,
    )
    if any(losses.values()) and not force:
        message = f"{widget_id} is needed by {_names(losses)}"
        details: dict[str, Any] = dict(losses)
        if integration is not None:
            details |= {"integration": integration, "takesOver": successor is not None}
        raise PackageError("package_in_use", message, details)


def _losses_without(
    data: OpenDisplayStudioData, catalog: WidgetRegistry, widget_id: str
) -> Losses:
    """
    Return what a removal takes away or breaks, with the catalog after it.

    If an integration brings an Inklet with the same ID, that one takes over. Then only
    what cannot be used with it counts.
    """
    lost = data.widgets.missing_in(catalog)
    others = [widget for widget in lost if widget["id"] != widget_id]
    gone = {widget["id"] for widget in others}
    if widget_id not in catalog.widget_types:
        gone.add(widget_id)
    return {
        "usedBy": _together(
            stored_dashboards_with_widgets(data.dashboards, gone),
            data.dashboards.unusable_with(catalog),
        ),
        "templates": _together(
            data.group_templates.with_value(is_widget_of(gone)),
            data.group_templates.unusable_with(catalog),
        ),
        "widgets": others,
    }


def _names(details: Losses) -> str:
    return ", ".join(entry["name"] for found in details.values() for entry in found)


async def _async_try(
    hass: HomeAssistant, directory: Path, *, accept_broken: bool
) -> None:
    """Load a package for the first time, and see what could not be used with it."""
    data: OpenDisplayStudioData = hass.data[DOMAIN]
    job = partial(_try, data, directory)
    catalog, broken = await _async_in_time(
        hass, job, directory.name, "Nothing was installed"
    )
    details = _with_lost_widgets(data, catalog, broken)
    if any(details.values()) and not accept_broken:
        message = f"With this version these cannot be used: {_names(details)}"
        raise PackageError("dashboards_would_break", message, details)


async def _async_in_time[Answer](
    hass: HomeAssistant,
    job: Callable[[], Answer],
    package: str,
    result: str,
    details: dict[str, Any] | None = None,
) -> Answer:
    """Run code of a package in a thread, or give up and say what the `result` is."""
    try:
        async with asyncio.timeout(TRIAL_LIMIT_SECONDS):
            return await hass.async_add_executor_job(job)
    except TimeoutError as err:
        # The thread goes on until the code of the package ends or Home Assistant does.
        LOGGER.warning(
            "The widget package %s did not finish loading within %s seconds. %s, but "
            "its code goes on until it ends or Home Assistant is restarted",
            package,
            TRIAL_LIMIT_SECONDS,
            result,
        )
        message = (
            f"{package} did not finish loading within {TRIAL_LIMIT_SECONDS} seconds. "
            f"{result}. Its code goes on until it ends or Home Assistant is restarted"
        )
        raise PackageError("load_failed", message, details) from err


def _try(data: OpenDisplayStudioData, directory: Path) -> tuple[WidgetRegistry, Losses]:
    """
    Load the package in `directory`, and return the catalog with it and what breaks.

    This converts everything that is stored, as the reload does it later in the event
    loop. So a migration that hangs does it here, and not there.
    """
    # The folder may be deleted before this ends.
    places = (directory, directory.resolve())
    try:
        catalog = _loaded(data.widgets, directory)
        return catalog, {
            "dashboards": data.dashboards.unusable_with(catalog),
            "templates": data.group_templates.unusable_with(catalog),
        }
    finally:
        _forget_modules(places)


def _with_lost_widgets(
    data: OpenDisplayStudioData, catalog: WidgetRegistry, broken: Losses
) -> Losses:
    """Add the Inklets that would not load any more, and what would lose them."""
    lost = data.widgets.missing_in(catalog)
    ids = {widget["id"] for widget in lost}
    return {
        "dashboards": _together(
            broken["dashboards"], usable_dashboards_with_widgets(data.dashboards, ids)
        ),
        "templates": _together(
            broken["templates"],
            data.group_templates.with_value(is_widget_of(ids), usable_only=True),
        ),
        "widgets": lost,
    }


def _together(*lists: list[dict[str, str]]) -> list[dict[str, str]]:
    """Return the entries of all lists by name, each only once."""
    entries = {entry["id"]: entry for entries in lists for entry in entries}
    return sorted(entries.values(), key=lambda entry: entry["name"].casefold())


def _loaded(widgets: WidgetRegistry, directory: Path) -> WidgetRegistry:
    try:
        return widgets.with_package(directory)
    # A package can raise anything, also `sys.exit()`. Nothing here is awaited, so no
    # cancellation can arrive here.
    except BaseException as err:
        raise PackageError("load_failed", load_message(err)) from err


def _forget_modules(places: Collection[Path]) -> None:
    """Forget every module from a folder that is about to go away, by any path to it."""
    for name, module in tuple(sys.modules.items()):
        # A package may put there whatever it wants.
        file = vars(module).get("__file__") if isinstance(module, ModuleType) else None
        if isinstance(file, str) and any(map(Path(file).is_relative_to, places)):
            sys.modules.pop(name, None)


async def _async_reload(hass: HomeAssistant, done: str) -> WidgetRegistry:
    """
    Load the packages after a change that stays, whatever comes of this.

    Only for one who holds the lock. A way back would need a reload too, which would
    fail for the same reason.
    """
    reloads: WidgetReloads = hass.data[DOMAIN].widget_reloads
    try:
        return await reloads.async_load_locked(hass)
    except HomeAssistantError as err:
        message = (
            f"The package is {done}, but the widgets could not be loaded again, so "
            f"those from before are still used. {err}"
        )
        raise PackageError(
            "not_reloaded", message, dict(err.translation_placeholders or {})
        ) from err


def _check_loaded(catalog: WidgetRegistry, folder: str, widget_id: str) -> None:
    """Raise when a package that passed its trial does not load in its place."""
    is_there = widget_id in catalog.widget_types
    # Not the one with the same ID that an integration brings.
    if is_there and catalog.package(widget_id).origin == USER:
        return
    reasons = (
        error.message
        for error in catalog.errors
        if error.folder == folder and error.origin == USER
    )
    reason = next(reasons, "It is not there any more")
    message = f"The package is installed, but it did not load in its place: {reason}"
    raise PackageError("not_reloaded", message, {"folder": folder, "reason": reason})
