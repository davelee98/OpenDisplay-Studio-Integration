"""OpenDisplay Studio integration."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from pathlib import Path

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType

# Before any module that uses a library, see there.
from .compat import library_problem  # noqa: F401

# isort: split
from .armed_rules import ArmedRules
from .auto_refresh import AutoRefresh
from .cache import RenderCache
from .const import (
    DOMAIN,
    RENDER_CACHE_MAX_ITEMS,
    RENDER_CACHE_TTL_SECONDS,
    RENDER_CONCURRENCY,
)
from .dashboards import DashboardStore
from .delivery_news import async_watch_deliveries
from .delivery_times import DeliveryTimes
from .display_battery import DisplayBatteries
from .display_contacts import BluetoothContacts
from .display_entities import async_remove_lost_entities
from .display_settings import DisplaySettingsStore
from .fonts import FONT_FOLDER, FontLibrary
from .group_templates import GroupTemplates
from .http import RenderedImageView
from .http_fonts import FontFileView, IconFontView
from .kept_pictures import KeptPictures
from .measure import use_font_directories
from .package_folders import PackageFolders
from .panel import async_register_panel
from .pauses import Pauses
from .pending_sends import PendingSends, async_pace_sends
from .rendering import OdlRenderService
from .running_rules import RunningRules
from .schedule_store import ScheduleStore
from .send_action import async_register_send_action
from .send_log import SendLog
from .sent_pictures import SentPictures, async_watch_other_senders
from .thumbnails import Thumbnails
from .update_problems import UpdateProblems
from .websocket import async_register_commands
from .widget_platforms import WidgetPlatforms
from .widget_reload import (
    WidgetReloads,
    async_load_registry,
    async_register_reload_service,
)
from .widgets import WidgetRegistry


@dataclass(slots=True)
class OpenDisplayStudioData:
    """Domain-wide state shared by preview and Media Source rendering."""

    cache: RenderCache
    dashboards: DashboardStore
    group_templates: GroupTemplates
    fonts: FontLibrary
    renderer: OdlRenderService
    widgets: WidgetRegistry
    delivery_times: DeliveryTimes
    pending_sends: PendingSends
    schedules: ScheduleStore
    display_settings: DisplaySettingsStore
    pauses: Pauses
    running_rules: RunningRules
    armed_rules: ArmedRules
    display_batteries: DisplayBatteries
    bluetooth_contacts: BluetoothContacts
    auto_refresh: AutoRefresh
    update_problems: UpdateProblems
    # The last size of each display by its device ID, also while it is not loaded.
    display_sizes: dict[str, tuple[int, int]] = field(default_factory=dict)
    sent_pictures: SentPictures = field(default_factory=SentPictures)
    thumbnails: Thumbnails = field(default_factory=Thumbnails)
    widget_reloads: WidgetReloads = field(default_factory=WidgetReloads)
    widget_platforms: WidgetPlatforms = field(default_factory=WidgetPlatforms)
    # Held while an uploaded package is unpacked in memory, so that only one ever is.
    package_reviews: asyncio.Lock = field(default_factory=asyncio.Lock)

    @property
    def send_log(self) -> SendLog:
        """The last sends to each display, in the same file as those times."""
        return self.delivery_times.send_log

    @property
    def kept_pictures(self) -> KeptPictures:
        """The pictures of those sends, as long as there is room for them."""
        return self.delivery_times.kept_pictures


type OpenDisplayStudioConfigEntry = ConfigEntry[None]

PLATFORMS = (Platform.BUTTON, Platform.SELECT, Platform.SENSOR, Platform.SWITCH)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, _config: ConfigType) -> bool:
    """Set up storage, the ODL renderer, panel APIs, and PNG endpoint."""
    # Home Assistant may have stopped while a package was exchanged.
    await hass.async_add_executor_job(PackageFolders.of(hass).tidy)
    widgets = await async_load_registry(hass)
    dashboards = DashboardStore(hass, widgets)
    await dashboards.async_load()
    group_templates = GroupTemplates(hass, widgets)
    await group_templates.async_load()
    fonts = FontLibrary(Path(hass.config.path(*FONT_FOLDER)))
    await hass.async_add_executor_job(fonts.create_directory)
    use_font_directories(fonts.directories)
    renderer = OdlRenderService(
        async_get_clientsession(hass),
        concurrency=RENDER_CONCURRENCY,
        font_dirs=fonts.directories,
    )
    schedules = ScheduleStore(hass)
    await schedules.async_load()
    display_settings = DisplaySettingsStore(hass)
    await display_settings.async_load()
    pauses = Pauses(hass)
    await pauses.async_load()
    running_rules = RunningRules(hass)
    await running_rules.async_load()
    hass.data[DOMAIN] = OpenDisplayStudioData(
        cache=RenderCache(
            ttl_seconds=RENDER_CACHE_TTL_SECONDS,
            max_items=RENDER_CACHE_MAX_ITEMS,
        ),
        dashboards=dashboards,
        group_templates=group_templates,
        fonts=fonts,
        renderer=renderer,
        widgets=widgets,
        delivery_times=DeliveryTimes(hass),
        pending_sends=PendingSends(hass),
        schedules=schedules,
        display_settings=display_settings,
        pauses=pauses,
        running_rules=running_rules,
        armed_rules=ArmedRules(hass),
        display_batteries=DisplayBatteries(hass),
        bluetooth_contacts=BluetoothContacts(hass),
        auto_refresh=AutoRefresh(hass),
        update_problems=UpdateProblems(hass),
    )
    hass.http.register_view(RenderedImageView(hass))
    hass.http.register_view(FontFileView(hass))
    hass.http.register_view(IconFontView(hass))
    async_register_commands(hass)
    async_register_reload_service(hass)
    async_watch_other_senders(hass)
    async_watch_deliveries(hass)
    hass.data[DOMAIN].display_batteries.start()
    hass.data[DOMAIN].bluetooth_contacts.start()
    await async_pace_sends(hass)
    await async_register_send_action(hass)
    await async_register_panel(hass)
    # The last step: if the setup fails, nothing may listen any more.
    hass.data[DOMAIN].widget_platforms.start(hass)
    return True


async def async_setup_entry(
    hass: HomeAssistant, entry: OpenDisplayStudioConfigEntry
) -> bool:
    """Begin to send by itself, and add the entities of each display."""
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    studio.pending_sends.open()
    studio.auto_refresh.start()
    async_remove_lost_entities(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(
    hass: HomeAssistant, entry: OpenDisplayStudioConfigEntry
) -> bool:
    """Stop what sends by itself, and unload the entities."""
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    studio.auto_refresh.stop()
    studio.pending_sends.pause()
    return True
