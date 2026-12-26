"""What the entities of Studio have in common, and which displays have them."""

from __future__ import annotations

from abc import abstractmethod
from contextlib import contextmanager
from typing import TYPE_CHECKING, Any, cast, override

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import Entity

from .const import DOMAIN
from .devices import OPENDISPLAY_DOMAIN, display_name, list_known_displays
from .schedule_changes import async_change_schedule
from .send_action import async_send_or_raise
from .send_checks import check_display, ready_dashboard
from .send_rules import origin_of
from .sending import SendRequest, log_refused
from .stored_file import SaveUnconfirmedError
from .validation import DashboardValidationError

if TYPE_CHECKING:
    from asyncio import Handle
    from collections.abc import Callable, Iterator

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import CALLBACK_TYPE, Context, HomeAssistant
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

    from . import OpenDisplayStudioConfigEntry, OpenDisplayStudioData


@callback
def _async_listen_to_entries(
    hass: HomeAssistant, listener: Callable[[], None]
) -> CALLBACK_TYPE:
    """Call `listener` when OpenDisplay added, loaded, unloaded or removed a display."""

    @callback
    def note_entry(_change: ConfigEntryChange, entry: ConfigEntry) -> None:
        if entry.domain == OPENDISPLAY_DOMAIN:
            listener()

    return async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, note_entry)


@callback
def _async_follow_displays(
    hass: HomeAssistant, entry: ConfigEntry, look: Callable[[set[str]], None]
) -> None:
    """
    Call `look` with the displays that OpenDisplay has set up, now and at each change.

    Those that the user ignored or disabled are not among them.
    """
    planned: Handle | None = None

    @callback
    def look_now() -> None:
        nonlocal planned
        planned = None
        look({display["deviceId"] for display in list_known_displays(hass)})

    @callback
    def look_soon(*_change: object) -> None:
        # Home Assistant itself still has to tell the entities of a removed display.
        nonlocal planned
        if planned is None:
            planned = hass.loop.call_soon(look_now)

    @callback
    def stop() -> None:
        if planned is not None:
            planned.cancel()

    entry.async_on_unload(stop)
    entry.async_on_unload(_async_listen_to_entries(hass, look_soon))
    entry.async_on_unload(
        hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, look_soon)
    )
    look_now()


@callback
def async_remove_lost_entities(
    hass: HomeAssistant, entry: OpenDisplayStudioConfigEntry
) -> None:
    """
    Remove the entities of displays that are gone, now and whenever one goes.

    Home Assistant keeps them otherwise, because the display belongs to OpenDisplay.
    What the user changed about them comes back with the display.
    """
    registry = er.async_get(hass)

    @callback
    def look(device_ids: set[str]) -> None:
        for entity in er.async_entries_for_config_entry(registry, entry.entry_id):
            if entity.unique_id.rpartition("-")[0] not in device_ids:
                registry.async_remove(entity.entity_id)

    _async_follow_displays(hass, entry, look)


@callback
def async_add_to_displays(
    hass: HomeAssistant,
    entry: OpenDisplayStudioConfigEntry,
    create: Callable[[HomeAssistant, str], Entity],
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add an entity to each display, now and whenever a new one comes."""
    served: set[str] = set()

    @callback
    def look(device_ids: set[str]) -> None:
        new = device_ids - served
        served.clear()
        served.update(device_ids)
        if new:
            async_add_entities([create(hass, device_id) for device_id in sorted(new)])

    _async_follow_displays(hass, entry, look)


class DisplayEntity[Shown](Entity):
    """
    An entity on the device that OpenDisplay has for a display.

    `Shown` is all that its state depends on. It is read again at each change of what
    Studio stores or sends, and only another one makes a new state.
    """

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, hass: HomeAssistant, device_id: str, key: str) -> None:
        """Read what it shows. Home Assistant needs that before it adds the entity."""
        self.hass = hass
        self._device_id = device_id
        self._attr_unique_id = f"{device_id}-{key}"
        self._attr_translation_key = key
        # Only this links it to a device of another integration. `device_info` would
        # make the device one of Studio too.
        self.device_entry = dr.async_get(hass).async_get(device_id)
        self._shown = self._read()

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self.hass.data[DOMAIN])

    @abstractmethod
    def _read(self) -> Shown:
        """Return what it shows now."""

    @override
    async def async_added_to_hass(self) -> None:
        """Follow all that Studio stores or sends, and the displays."""
        studio = self._studio
        for stop in (
            studio.dashboards.notify_on_change(self._look_again),
            studio.schedules.async_listen(self._look_again),
            studio.running_rules.places.async_listen(self._look_again),
            studio.pauses.async_listen(self._look_again),
            studio.sent_pictures.async_listen(self._look_again),
            _async_listen_to_entries(self.hass, self._look_again),
        ):
            self.async_on_remove(stop)
        # Something may have changed since it was made.
        self._shown = self._read()

    @callback
    def _look_again(self, *_change: object) -> None:
        shown = self._read()
        if shown != self._shown:
            self._shown = shown
            self.async_write_ha_state()

    @contextmanager
    def _storing(self) -> Iterator[None]:
        """Tell the user if something about the display could not be stored."""
        try:
            yield
        except (DashboardValidationError, SaveUnconfirmedError) as err:
            name = display_name(self.hass, self._device_id) or self._device_id
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="schedule_not_saved",
                translation_placeholders={"display": name, "reason": str(err)},
            ) from err

    async def _async_change(self, **changes: Any) -> None:
        """Change what the user decided for the display, or raise why not."""
        with self._storing():
            await async_change_schedule(self.hass, self._device_id, changes)

    async def _async_send(
        self, dashboard_id: str, context: Context | None, *, force: bool
    ) -> None:
        """
        Send a saved dashboard to the display, or raise what went wrong.

        For a person this happens at once. The request of an automation may have to
        wait, as that of the action.
        """
        dashboard = ready_dashboard(self._studio.dashboards, dashboard_id)
        request = SendRequest(
            origin_of(context),
            force,
            context,
            asked=self._studio.sent_pictures.number_request(),
            is_for_usual=True,
        )
        try:
            check_display(self.hass, dashboard, self._device_id)
        except HomeAssistantError as err:
            log_refused(self.hass, self._device_id, err, dashboard, request.why)
            raise
        sent = await async_send_or_raise(
            self.hass, dashboard, [self._device_id], request
        )
        sent.delivery_to(self._device_id)
