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
from collections.abc import Awaitable, Callable, Iterator
from concurrent.futures import CancelledError as ThreadCancelledError
from contextlib import contextmanager, suppress
from dataclasses import replace
from functools import partial
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryState
from homeassistant.const import EVENT_COMPONENT_LOADED
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.loader import IntegrationNotLoaded, async_get_loaded_integration
from homeassistant.setup import ATTR_COMPONENT

from .const import DOMAIN, LOGGER
from .strangers_text import MAX_NAME_SHOWN, shown_text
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
# After this time, what an integration has not done yet is given up. It is one limit for
# all of it, because the start of Home Assistant waits.
LOAD_LIMIT_SECONDS: Final = 30
# How often an integration is asked again because an entry of it got ready. A function
# that reloads its own entry and then fails would otherwise be asked for ever.
MAX_ASKED_AGAIN: Final = 3


class _GaveUpError(WidgetPackageError):
    """The code of an integration did not end in time."""

    def __init__(self) -> None:
        super().__init__(
            f"It did not finish within {LOAD_LIMIT_SECONDS} seconds. Update or remove "
            "the integration, then restart Home Assistant"
        )


def _was_cancelled() -> WidgetPackageError:
    return WidgetPackageError("It was cancelled")


@contextmanager
def _not_our_cancellation() -> Iterator[None]:
    """
    Turn a cancellation that the code of an integration raises into a plain error.

    Only for code that awaits nothing, where Studio itself cannot be cancelled.
    """
    try:
        yield
    except (asyncio.CancelledError, ThreadCancelledError) as err:
        raise _was_cancelled() from err


async def _async_in_time[Answer](
    future: asyncio.Future[Answer], deadline: float
) -> Answer:
    """Wait for something until `deadline`, a time of the event loop."""
    try:
        left = max(0, deadline - asyncio.get_running_loop().time())
        await asyncio.wait({future}, timeout=left)
        if not future.done():
            raise _GaveUpError
    finally:
        # This does not stop a thread, but nobody waits for it any more.
        future.cancel()
    if future.cancelled():
        raise _was_cancelled()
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


def _name_of(integration: Integration) -> str:
    """Return what people call an integration. Nobody has checked its manifest."""
    name = integration.manifest.get("name")
    shown = shown_text(name, MAX_NAME_SHOWN) if isinstance(name, str) else ""
    return shown or integration.domain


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
        self.name = _name_of(integration)
        self._origin = Origin(self.domain, self.name)
        self._had_entry = False
        self._loaded_entries: set[str] = set()
        self._asks_left = MAX_ASKED_AGAIN
        # The problem stays until the restart.
        self._is_given_up = False
        self._directories: list[Path] = []
        self._packages: dict[str, LoadedPackage] = {}
        # The threads that were begun, and whether they ended.
        self._threads: dict[str, threading.Event] = {}
        self._lock = asyncio.Lock()

    @property
    def folders(self) -> list[str]:
        """Return the folders of the packages, also of those that did not load."""
        return list(self._packages)

    @property
    def packages(self) -> list[LoadedPackage]:
        """Return the packages, or the errors in their place."""
        return [self.problem] if self.problem else list(self._packages.values())

    def offers(self, hass: HomeAssistant) -> bool:
        """
        Return whether the Inklets of the integration can be used.

        One that has entries offers them as long as one is not disabled. Whether an
        entry is loaded does not matter, because it is not during each reload. One from
        YAML has none and stays until the restart.
        """
        entries = hass.config_entries.async_entries(self.domain, include_ignore=False)
        self._had_entry = self._had_entry or bool(entries)
        return not self._had_entry or any(
            entry.disabled_by is None for entry in entries
        )

    def note_entries(self, hass: HomeAssistant) -> bool:
        """Note in `is_offered` what is true now, and return whether this changed."""
        was_offered = self.is_offered
        self.is_offered = self.offers(hass)
        return self.is_offered != was_offered

    def note_ready(self, entry: ConfigEntry) -> bool:
        """
        Note whether an entry is loaded, and return whether to ask again because of it.

        The function can need what only a loaded entry has. One that is asked right now
        may have begun too early.
        """
        if entry.state is not ConfigEntryState.LOADED:
            self._loaded_entries.discard(entry.entry_id)
            return False
        is_new = entry.entry_id not in self._loaded_entries
        self._loaded_entries.add(entry.entry_id)
        has_failed = self.problem is not None or not self.is_ready
        return is_new and has_failed and self.is_offered

    async def async_load(self, hass: HomeAssistant) -> None:
        """Load what is not loaded yet, and never raise or wait for long."""
        async with self._lock:
            await self._async_load_missing(hass)

    async def async_ask_again(self, hass: HomeAssistant) -> bool:
        """Ask for the folder if that failed, and return whether this changed it."""
        async with self._lock:
            before = self.problem
            if before is None or self._asks_left == 0:
                return False
            self._asks_left -= 1
            await self._async_load_missing(hass)
            return self.problem != before

    async def _async_load_missing(self, hass: HomeAssistant) -> None:
        """
        Load the packages beside each other.

        So one that hangs takes no time from the others, and each that hangs is named.
        """
        if self._is_given_up:
            return
        deadline = hass.loop.time() + LOAD_LIMIT_SECONDS
        if not self._directories:
            await self._async_find(hass, deadline)
        missing = [
            directory
            for directory in self._directories
            if not isinstance(self._packages.get(directory.name), WidgetPackage)
        ]
        loaded = await asyncio.gather(
            *(self._async_load_one(hass, place, deadline) for place in missing)
        )
        for directory, package in zip(missing, loaded, strict=True):
            self._packages[directory.name] = package

    async def _async_find(self, hass: HomeAssistant, deadline: float) -> None:
        try:
            function = await self._async_import(hass, deadline)
            folder = await self._async_ask(hass, function, deadline)
            self._directories = await self._async_in_thread(
                hass, "folder", partial(_package_folders, folder), deadline
            )
        except asyncio.CancelledError:
            raise
        except BaseException as err:  # noqa: BLE001 - it can be anything, also an exit
            problem = load_error(self.domain, err, self._origin)
            if self._is_given_up and not isinstance(err, _GaveUpError):
                advice = "Restart Home Assistant after repairing it"
                problem = replace(problem, message=f"{problem.message}. {advice}")
            self.problem = problem
        else:
            self.problem = None

    async def _async_import(
        self, hass: HomeAssistant, deadline: float
    ) -> Callable[[HomeAssistant], Any]:
        """
        Return the function of the integration.

        Home Assistant would do this with `async_process_integration_platforms`. But
        that keeps a failed import to itself, and tries it again in the event loop.
        """
        try:
            job = partial(self._integration.get_platform, DOMAIN)
            module = await self._async_in_thread(hass, "import", job, deadline)
        except asyncio.CancelledError, _GaveUpError:
            raise
        except BaseException as err:  # noqa: BLE001 - told by the caller
            # A second import would tell less, because Home Assistant remembers it.
            self._is_given_up = True
            # Home Assistant wraps most errors into one without the reason.
            cause = err.__cause__
            raise (cause if isinstance(cause, Exception) else err) from None
        function: Callable[[HomeAssistant], Any] | None = getattr(
            module, FUNCTION, None
        )
        if function is None or not callable(function):
            self._is_given_up = True
            message = f"{DOMAIN}.py has no function {FUNCTION}"
            raise WidgetPackageError(message)
        return function

    async def _async_ask(
        self,
        hass: HomeAssistant,
        function: Callable[[HomeAssistant], Any],
        deadline: float,
    ) -> Path:
        """Call the function of the integration, which may be `async`."""
        with _not_our_cancellation():
            answer = function(hass)
        if inspect.isawaitable(answer):
            task = hass.async_create_background_task(
                _answer_or_error(answer), f"Ask {self.domain} for its widgets"
            )
            try:
                answer = await _async_in_time(task, deadline)
            except _GaveUpError:
                self._is_given_up = True
                raise
        if isinstance(answer, BaseException):
            with _not_our_cancellation():
                raise answer
        if not isinstance(answer, Path):
            message = f"{FUNCTION} has to return the Path of a folder"
            raise WidgetPackageError(message)
        return answer

    async def _async_load_one(
        self, hass: HomeAssistant, directory: Path, deadline: float
    ) -> LoadedPackage:
        name = f"package {directory.name}"
        job = partial(_load, hass.data[DOMAIN], directory, self._origin)
        try:
            return await self._async_in_thread(hass, name, job, deadline)
        except asyncio.CancelledError:
            raise
        except BaseException as err:  # noqa: BLE001 - one broken package must not stop the rest
            return load_error(directory.name, err, self._origin)

    async def _async_in_thread[Answer](
        self,
        hass: HomeAssistant,
        name: str,
        job: Callable[[], Answer],
        deadline: float,
    ) -> Answer:
        """Run code of the integration in a thread, but not while it still hangs."""
        earlier = self._threads.get(name)
        if earlier is not None and not earlier.is_set():
            raise _GaveUpError
        ended = threading.Event()

        def run() -> Answer:
            # Not before: while all threads are busy, it may never begin.
            self._threads[name] = ended
            try:
                with _not_our_cancellation():
                    return job()
            finally:
                ended.set()

        return await _async_in_time(hass.async_add_executor_job(run), deadline)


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
        For the same reason it listens only after everything that could fail.
        """

        @callback
        def note_loaded(event: Event[EventComponentLoaded]) -> None:
            self._find(hass, event.data[ATTR_COMPONENT])

        @callback
        def note_entry(_change: ConfigEntryChange, entry: ConfigEntry) -> None:
            provider = self._providers.get(entry.domain)
            if provider is None:
                return
            is_ready = provider.note_ready(entry)
            if provider.note_entries(hass):
                self._bring(hass, provider)
            elif is_ready:
                hass.async_create_task(
                    self._async_ask_again(hass, provider),
                    f"Ask {provider.domain} for its widgets again",
                )

        for domain in sorted(hass.config.top_level_components):
            self._find(hass, domain)
        hass.bus.async_listen(EVENT_COMPONENT_LOADED, note_loaded)
        async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, note_entry)

    def _find(self, hass: HomeAssistant, domain: str) -> None:
        """Look at one integration, which must never stop Studio or another one."""
        try:
            self._look_at(hass, domain)
        except Exception:  # noqa: BLE001 - nobody knows what is wrong with a stranger
            LOGGER.exception("Could not look for the widgets of %s", domain)

    def _look_at(self, hass: HomeAssistant, domain: str) -> None:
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
        await self._async_reload(hass)

    async def _async_ask_again(self, hass: HomeAssistant, provider: _Provider) -> None:
        if await provider.async_ask_again(hass):
            await self._async_reload(hass)

    async def _async_reload(self, hass: HomeAssistant) -> None:
        # Whoever reloads has written into the log what went wrong.
        with suppress(HomeAssistantError):
            await hass.data[DOMAIN].widget_reloads.async_reload(hass)

    def _offered(self, hass: HomeAssistant) -> list[_Provider]:
        """Return those whose Inklets can be used, by the alphabet of their domains."""
        return [
            provider
            for _, provider in sorted(self._providers.items())
            if provider.is_ready and provider.offers(hass)
        ]

    async def async_try_again(self, hass: HomeAssistant) -> None:
        """
        Load again what failed. What is loaded stays as it is.

        Only for somebody who asks for a reload, and before it takes the lock. An
        integration that arrives and an installation do not wait for this.
        """
        await asyncio.gather(
            *(provider.async_load(hass) for provider in self._offered(hass))
        )

    def packages(self, hass: HomeAssistant) -> list[LoadedPackage]:
        """
        Return all packages for the next catalog, in the order in which they win an ID.

        Home Assistant does not tell of each entry that is disabled. What is noted here
        is what the catalog has, so that the next change is found.
        """
        for provider in self._providers.values():
            if provider.is_ready:
                provider.note_entries(hass)
        return [
            package for provider in self._offered(hass) for package in provider.packages
        ]

    def names_by_folder(self, hass: HomeAssistant) -> dict[str, str]:
        """
        Return which integration brings a package, by the folder of the package.

        If several do, it is the one whose package is used now. If none is, the first.
        """
        names = {
            folder: provider.name
            for provider in reversed(self._offered(hass))
            for folder in provider.folders
        }
        used: dict[str, str] = hass.data[DOMAIN].widgets.integrations
        return names | {folder: used[folder] for folder in names.keys() & used.keys()}
