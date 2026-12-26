"""Load widget packages, and load them again without restarting Home Assistant."""

from __future__ import annotations

import asyncio
from functools import partial
from pathlib import Path
from typing import TYPE_CHECKING, Final

from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, LOGGER
from .listeners import Listeners
from .widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    LoadedPackage,
    LoadError,
    LoadProgress,
    WidgetRegistry,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Sequence

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant, ServiceCall

SERVICE_RELOAD_WIDGETS: Final = "reload_widgets"
# After this time a reload gives way to the next one. The code of a package can hang.
LOAD_LIMIT_SECONDS: Final = 60


def installed_widgets_path(hass: HomeAssistant) -> Path:
    """Return the folder where an administrator drops widget packages."""
    return Path(hass.config.path(DOMAIN, "widgets"))


async def async_load_registry(
    hass: HomeAssistant,
    progress: LoadProgress | None = None,
    provided: Sequence[LoadedPackage] = (),
) -> WidgetRegistry:
    """
    Read every package in the executor; a broken one is reported, not raised.

    `provided` are those of other integrations, which are loaded already.
    """
    installed = installed_widgets_path(hass)
    await hass.async_add_executor_job(
        partial(installed.mkdir, parents=True, exist_ok=True)
    )
    registry = await hass.async_add_executor_job(
        WidgetRegistry.from_directories,
        BUILTIN_WIDGET_DIRECTORY,
        installed,
        progress,
        provided,
    )
    before = hass.data[DOMAIN].widgets.errors if DOMAIN in hass.data else ()
    _log_errors(registry.errors, before)
    return registry


def _log_errors(errors: Collection[LoadError], before: Collection[LoadError]) -> None:
    """
    Tell of each package that did not load, if this is new.

    Each integration that arrives causes a reload, and would repeat all of it.
    """
    for error in errors:
        if error not in before:
            LOGGER.warning(
                "Widget package %s was skipped: %s", error.folder, error.message
            )


class WidgetReloads:
    """
    Loads the packages again, one run at a time, and tells of each new catalog.

    Two runs at once could end in the other order, and then the older one would win.
    """

    def __init__(self) -> None:
        """Begin with nobody who asks or listens."""
        # Held while packages are read. Who changes their files has to hold it too.
        self.lock = asyncio.Lock()
        # The run that has not read anything yet. Everybody who asks by then shares it.
        self._next: asyncio.Task[WidgetRegistry] | None = None
        self._listeners = Listeners[()]("Could not tell of the reloaded widgets")

    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` after each reload, and return what stops this."""
        return self._listeners.add(listener)

    async def async_reload(self, hass: HomeAssistant) -> WidgetRegistry:
        """Return packages that were read after this call, or raise if it failed."""
        if self._next is None:
            self._next = hass.async_create_task(
                self._run(hass), "Reload the widget packages", eager_start=False
            )
        # A caller that goes away does not end the run, which others may wait for.
        return await asyncio.shield(self._next)

    async def _run(self, hass: HomeAssistant) -> WidgetRegistry:
        async with self.lock:
            self._next = None
            return await self.async_load_locked(hass)

    async def async_load_locked(self, hass: HomeAssistant) -> WidgetRegistry:
        """
        Do what a reload does, for one who holds the lock and changed the files.

        So nobody works with the old catalog in between. Those who wait for a reload get
        theirs afterwards.
        """
        data = hass.data[DOMAIN]
        registry = await _load_in_time(hass, data.widget_platforms.packages(hass))
        data.widgets = registry
        data.dashboards.revalidate(registry)
        data.group_templates.revalidate(registry)
        self._listeners.tell()
        return registry


def _was_busy() -> HomeAssistantError:
    """Say why no package was read in time, which is the fault of none of them."""
    LOGGER.warning(
        "Loading the widget packages was given up after %s seconds, before any was "
        "read. No widget was changed. Home Assistant was too busy or its disk too "
        "slow. Reload again, or restart Home Assistant if this does not help",
        LOAD_LIMIT_SECONDS,
    )
    return HomeAssistantError(
        translation_domain=DOMAIN,
        translation_key="reload_busy",
        translation_placeholders={"seconds": str(LOAD_LIMIT_SECONDS)},
    )


async def _load_in_time(
    hass: HomeAssistant, provided: Sequence[LoadedPackage]
) -> WidgetRegistry:
    progress = LoadProgress()
    try:
        async with asyncio.timeout(LOAD_LIMIT_SECONDS):
            return await async_load_registry(hass, progress, provided)
    except TimeoutError as err:
        # Only one of the user or of Studio: those of integrations are loaded already.
        folder = progress.folder
        if folder is None:
            raise _was_busy() from err
        # The thread goes on, but nobody uses what it still loads.
        LOGGER.warning(
            "Loading the widget packages was given up after %s seconds, while it read "
            "%s. No widget was changed. Repair or delete this folder, then reload",
            LOAD_LIMIT_SECONDS,
            folder,
        )
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="reload_hangs",
            translation_placeholders={
                "folder": folder.name,
                "path": str(folder),
                "seconds": str(LOAD_LIMIT_SECONDS),
            },
        ) from err
    except OSError as err:
        LOGGER.warning(
            "The widget packages could not be read. No widget was changed: %r", err
        )
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="reload_failed"
        ) from err


async def async_reload_widgets(hass: HomeAssistant) -> WidgetRegistry:
    """
    Load the packages again, swap them in and check what is stored against them.

    This is for somebody who asks for it. So it also tries again what other integrations
    could not load.
    """
    data = hass.data[DOMAIN]
    await data.widget_platforms.async_try_again(hass)
    reloads: WidgetReloads = data.widget_reloads
    return await reloads.async_reload(hass)


def async_register_reload_service(hass: HomeAssistant) -> None:
    """Offer `opendisplay_studio.reload_widgets` to automations and scripts."""

    async def reload_widgets(_call: ServiceCall) -> None:
        await async_reload_widgets(hass)

    hass.services.async_register(DOMAIN, SERVICE_RELOAD_WIDGETS, reload_widgets)
