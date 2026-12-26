"""
The Inklets that other integrations bring.

An integration has a file `opendisplay_studio.py` with one function, which returns the
folder of its packages:

    def async_get_widget_folder(hass):
        return Path(__file__).parent / "inklets"

This is a contract with people outside: integrations that nobody here knows rely on it.
Whatever one of them does wrong ends as one entry in the list of packages that did not
load, and neither Studio nor another integration waits for it.
"""

from __future__ import annotations

import asyncio
import inspect
import threading
from collections.abc import Awaitable, Callable
from contextlib import suppress
from functools import partial
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.const import EVENT_COMPONENT_LOADED
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.loader import IntegrationNotLoaded, async_get_loaded_integration
from homeassistant.setup import ATTR_COMPONENT

from .const import DOMAIN
from .widgets import (
    LoadedPackage,
    LoadError,
    WidgetPackage,
    WidgetPackageError,
    WidgetRegistry,
    load_error,
    load_for_good,
    package_directories,
)
from .widgets.origin import Origin

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import Event, HomeAssistant
    from homeassistant.loader import Integration
    from homeassistant.setup import EventComponentLoaded

    from . import OpenDisplayStudioData

FUNCTION: Final = "async_get_widget_folder"
# Each step of an integration, and each of its packages, is given up after this time.
LOAD_LIMIT_SECONDS: Final = 30


class _GaveUpError(WidgetPackageError):
    """The code of an integration did not end in time."""

    def __init__(self) -> None:
        super().__init__(
            f"It did not finish within {LOAD_LIMIT_SECONDS} seconds. Update or remove "
            "the integration, then restart Home Assistant"
        )


async def _async_in_time[Answer](future: asyncio.Future[Answer]) -> Answer:
    try:
        await asyncio.wait({future}, timeout=LOAD_LIMIT_SECONDS)
        if not future.done():
            raise _GaveUpError
    finally:
        # This does not stop a thread, but nobody waits for it any more.
        future.cancel()
    if future.cancelled():
        message = "It was cancelled"
        raise WidgetPackageError(message)
    return future.result()


async def _answer_or_error(work: Awaitable[Any]) -> Any:
    """
    Return an error instead of raising it.

    A `SystemExit` that leaves a task would stop Home Assistant.
    """
    try:
        return await work
    except asyncio.CancelledError:
        raise
    except BaseException as err:  # noqa: BLE001 - raised again by the caller
        return err


def _package_folders(folder: Path) -> list[Path]:
    if not folder.is_dir():
        message = f"There is no folder {folder}"
        raise WidgetPackageError(message)
    found = package_directories(folder)
    if not found:
        message = f"{folder} has no folder with a widget.yml"
        raise WidgetPackageError(message)
    return found


def _load(
    data: OpenDisplayStudioData, directory: Path, origin: Origin
) -> LoadedPackage:
    """
    Load a package, and convert everything that is stored with its migrations.

    The next reload does this in the event loop. So a migration that hangs does it here,
    and not there.
    """
    package = load_for_good(directory, origin)
    if isinstance(package, WidgetPackage) and package.migrations:
        catalog = WidgetRegistry.only(package)
        data.dashboards.unusable_with(catalog)
        data.group_templates.unusable_with(catalog)
    return package


class _Provider:
    """
    One integration and its packages.

    A package is loaded once, like the Python code of the integration itself: an update
    changes the files, but the old code of the integration runs until the restart. Only
    what failed is tried again.
    """

    def __init__(self, integration: Integration) -> None:
        """Know nothing but the name."""
        self.domain = integration.domain
        self.is_offered = False
        # Whether loading was tried, so that a reload can use the result.
        self.is_ready = False
        self.problem: LoadError | None = None
        self._integration = integration
        self._origin = Origin(self.domain, integration.name)
        self._had_entry = False
        # The problem stays until the restart.
        self._is_given_up = False
        self._directories: list[Path] = []
        self._packages: dict[str, LoadedPackage] = {}
        # The threads that were begun, and whether they ended.
        self._threads: dict[str, threading.Event] = {}
        self._lock = asyncio.Lock()

    @property
    def name(self) -> str:
        """Return what people call the integration."""
        return self._integration.name

    @property
    def folders(self) -> list[str]:
        """Return the folders of the packages, also of those that did not load."""
        return list(self._packages)

    @property
    def packages(self) -> list[LoadedPackage]:
        """Return the packages, or the errors in their place."""
        return [self.problem] if self.problem else list(self._packages.values())

    def note_entries(self, hass: HomeAssistant) -> bool:
        """
        Look whether its Inklets are offered, and return whether this changed.

        One that has entries offers them as long as one is not disabled. Whether an
        entry is loaded does not matter, because it is not during each reload. One from
        YAML has none and stays until the restart.
        """
        entries = hass.config_entries.async_entries(self.domain, include_ignore=False)
        self._had_entry = self._had_entry or bool(entries)
        was_offered = self.is_offered
        self.is_offered = not self._had_entry or any(
            entry.disabled_by is None for entry in entries
        )
        return self.is_offered != was_offered

    async def async_load(self, hass: HomeAssistant) -> None:
        """Load what is not loaded yet, and never raise or wait for long."""
        async with self._lock:
            if self._is_given_up:
                return
            if not self._directories:
                await self._async_find(hass)
            for directory in self._directories:
                loaded = self._packages.get(directory.name)
                if not isinstance(loaded, WidgetPackage):
                    package = await self._async_load_one(hass, directory)
                    self._packages[directory.name] = package

    async def _async_find(self, hass: HomeAssistant) -> None:
        try:
            function = await self._async_import(hass)
            folder = await self._async_ask(hass, function)
            self._directories = await self._async_in_thread(
                hass, "folder", partial(_package_folders, folder)
            )
        except asyncio.CancelledError:
            raise
        except BaseException as err:  # noqa: BLE001 - it can be anything, also an exit
            self.problem = load_error(self.domain, err, self._origin)
        else:
            self.problem = None

    async def _async_import(
        self, hass: HomeAssistant
    ) -> Callable[[HomeAssistant], Any]:
        """
        Return the function of the integration.

        Home Assistant would do this with `async_process_integration_platforms`. But
        that keeps a failed import to itself, and tries it again in the event loop.
        """
        try:
            module = await self._async_in_thread(
                hass, "import", partial(self._integration.get_platform, DOMAIN)
            )
        except asyncio.CancelledError, _GaveUpError:
            raise
        except BaseException as err:  # noqa: BLE001 - told by the caller
            # A second import would tell less, because Home Assistant remembers it.
            self._is_given_up = True
            # Home Assistant wraps most errors into one without the reason.
            raise err.__cause__ or err from None
        function: Callable[[HomeAssistant], Any] | None = getattr(
            module, FUNCTION, None
        )
        if function is None or not callable(function):
            self._is_given_up = True
            message = f"{DOMAIN}.py has no function {FUNCTION}"
            raise WidgetPackageError(message)
        return function

    async def _async_ask(
        self, hass: HomeAssistant, function: Callable[[HomeAssistant], Any]
    ) -> Path:
        """Call the function of the integration, which may be `async`."""
        answer = function(hass)
        if inspect.isawaitable(answer):
            task = hass.async_create_background_task(
                _answer_or_error(answer), f"Ask {self.domain} for its widgets"
            )
            try:
                answer = await _async_in_time(task)
            except _GaveUpError:
                self._is_given_up = True
                raise
        if isinstance(answer, BaseException):
            raise answer
        if not isinstance(answer, Path):
            message = f"{FUNCTION} has to return the Path of a folder"
            raise WidgetPackageError(message)
        return answer

    async def _async_load_one(
        self, hass: HomeAssistant, directory: Path
    ) -> LoadedPackage:
        job = partial(_load, hass.data[DOMAIN], directory, self._origin)
        try:
            return await self._async_in_thread(hass, f"package {directory.name}", job)
        except asyncio.CancelledError:
            raise
        except BaseException as err:  # noqa: BLE001 - one broken package must not stop the rest
            return load_error(directory.name, err, self._origin)

    async def _async_in_thread[Answer](
        self, hass: HomeAssistant, name: str, job: Callable[[], Answer]
    ) -> Answer:
        """Run code of the integration in a thread, but not while it still hangs."""
        earlier = self._threads.get(name)
        if earlier is not None and not earlier.is_set():
            raise _GaveUpError
        ended = threading.Event()
        self._threads[name] = ended

        def run() -> Answer:
            try:
                return job()
            finally:
                ended.set()

        return await _async_in_time(hass.async_add_executor_job(run))


class WidgetPlatforms:
    """All integrations that bring Inklets, each found as soon as it is loaded."""

    def __init__(self) -> None:
        """Know of no integration."""
        self._providers: dict[str, _Provider] = {}

    @callback
    def start(self, hass: HomeAssistant) -> None:
        """
        Find the integrations that are loaded, and from now on each new one.

        This is the last step of the setup, because nobody ends it before the restart.
        """

        @callback
        def note_loaded(event: Event[EventComponentLoaded]) -> None:
            self._find(hass, event.data[ATTR_COMPONENT])

        @callback
        def note_entry(_change: ConfigEntryChange, entry: ConfigEntry) -> None:
            provider = self._providers.get(entry.domain)
            if provider is not None and provider.note_entries(hass):
                self._bring(hass, provider)

        hass.bus.async_listen(EVENT_COMPONENT_LOADED, note_loaded)
        async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, note_entry)
        for domain in sorted(hass.config.top_level_components):
            self._find(hass, domain)

    def _find(self, hass: HomeAssistant, domain: str) -> None:
        provider = self._providers.get(domain)
        if provider is None:
            try:
                integration = async_get_loaded_integration(hass, domain)
            except IntegrationNotLoaded:
                # Such as `light.acme_solar`, a platform of an integration.
                return
            if not integration.platforms_exists((DOMAIN,)):
                return
            provider = _Provider(integration)
            provider.note_entries(hass)
            self._providers[domain] = provider
        elif provider.is_ready and provider.problem is None:
            return
        # Else it was asked before its setup was done, and could not answer.
        self._bring(hass, provider)

    def _bring(self, hass: HomeAssistant, provider: _Provider) -> None:
        # The start of Home Assistant waits for it, so that a display that is updated
        # right after it has the Inklets.
        hass.async_create_task(
            self._async_bring(hass, provider), f"Load the widgets of {provider.domain}"
        )

    async def _async_bring(self, hass: HomeAssistant, provider: _Provider) -> None:
        """
        Load the packages of an integration, then the catalog with them or without.

        The first part does not hold the lock of the reloads, so nobody waits for an
        integration that is slow.
        """
        if provider.is_offered:
            await provider.async_load(hass)
            provider.is_ready = True
        elif not provider.is_ready:
            return
        # Whoever reloads has written into the log what went wrong.
        with suppress(HomeAssistantError):
            await hass.data[DOMAIN].widget_reloads.async_reload(hass)

    def _offered(self) -> list[_Provider]:
        """Return those whose Inklets can be used, by the alphabet of their domains."""
        return [
            provider
            for _, provider in sorted(self._providers.items())
            if provider.is_offered and provider.is_ready
        ]

    async def async_try_again(self, hass: HomeAssistant) -> None:
        """Load again what failed. What is loaded stays as it is."""
        await asyncio.gather(
            *(provider.async_load(hass) for provider in self._offered())
        )

    def packages(self) -> list[LoadedPackage]:
        """Return all packages in the order in which they win an ID."""
        return [
            package for provider in self._offered() for package in provider.packages
        ]

    def names_by_folder(self) -> dict[str, str]:
        """Return which integration brings a package, by the folder of the package."""
        return {
            folder: provider.name
            for provider in reversed(self._offered())
            for folder in provider.folders
        }
