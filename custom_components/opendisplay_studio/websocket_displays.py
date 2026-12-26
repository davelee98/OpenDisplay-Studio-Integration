"""The WebSocket commands about keeping displays up to date."""

from __future__ import annotations

from contextlib import contextmanager
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final, cast

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_STATE_CHANGED
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import DOMAIN
from .devices import (
    configured_rotation,
    display_size,
    list_known_displays,
    power_source,
)
from .margins import MOST_HIDDEN
from .rule_checks import RuleChecks
from .rules import RuleRefusedError
from .schedule_changes import async_change_schedule
from .schedule_store import TurnTooShortError, default_minimum
from .schedules import LONGEST_INTERVAL, LONGEST_MINUTES, MINIMUM_MINUTES
from .send_checks import check_choice, known_name, ready_dashboard, refusal
from .send_rules import MINIMUM_INTERVALS
from .stored_file import SaveUnconfirmedError
from .validation import DashboardValidationError

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

    from . import OpenDisplayStudioData
    from .display_battery import Battery

# What a user can change of a schedule. Its values are checked where they are stored.
SCHEDULE_KEYS: Final = (
    "dashboardId",
    "list",
    "automatic",
    "minimumMinutes",
    "longestMinutes",
    "quietHours",
)
SCHEDULE_FIELDS: Final[dict[Any, object]] = {
    vol.Optional(key): object for key in SCHEDULE_KEYS
}

# What the user can choose, the shortest interval that spares a battery, and the share
# of a side that the frame can hide.
LIMITS: Final = {
    "minimumMinutes": MINIMUM_MINUTES,
    "longestMinutes": LONGEST_MINUTES,
    "batteryMinutes": MINIMUM_INTERVALS["battery"] // timedelta(minutes=1),
    "hiddenShare": MOST_HIDDEN,
}
# What is wrong with a usual dashboard, by the reason why it could not be chosen now.
STATES: Final = {
    "dashboard_unknown": "deleted",
    "dashboard_draft": "draft",
    "dashboard_broken": "broken",
    "display_size": "other_size",
}


def _studio(hass: HomeAssistant) -> OpenDisplayStudioData:
    return cast("OpenDisplayStudioData", hass.data[DOMAIN])


def _minutes(interval: timedelta) -> int:
    return interval // timedelta(minutes=1)


def _pending(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """Return what waits for a display: the request of an automation goes first."""
    studio = _studio(hass)
    asked = studio.pending_sends.get(device_id)
    waiting = studio.auto_refresh.waiting_for(device_id)
    if asked is not None:
        return _describe(asked.reason, asked.dashboard_id, asked.send_at)
    if waiting is not None:
        return _describe(waiting.reason, waiting.dashboard_id, waiting.send_at)
    return None


def _describe(
    reason: str, dashboard_id: str, send_at: datetime | None
) -> dict[str, Any]:
    told = {"reason": reason, "dashboardId": dashboard_id}
    # Nobody knows how long another display takes.
    if send_at is None or reason == "other_display":
        return told
    return {**told, "sendAt": send_at.isoformat()}


def _usual_dashboard(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """Return the dashboard that a display shows by itself, and its state."""
    dashboard_id = _studio(hass).schedules.normal_dashboard_id(device_id)
    if dashboard_id is None:
        return None
    store = _studio(hass).dashboards
    dashboard = store.broken_entry(dashboard_id) or store.get(dashboard_id)
    state = "ready"
    try:
        check_choice(hass, ready_dashboard(store, dashboard_id), device_id)
    except ServiceValidationError as err:
        # Nobody knows whether it fits a display that is out of reach.
        state = STATES.get(str(err.translation_key), state)
    name = dashboard["name"] if dashboard else None
    return {"id": dashboard_id, "name": name, "state": state}


def _last_sent(hass: HomeAssistant, device_id: str) -> dict[str, Any]:
    """Return when a picture last arrived, and of which dashboard if that is known."""
    studio = _studio(hass)
    told: dict[str, Any] = {}
    delivered_at = studio.delivery_times.last(device_id)
    if delivered_at is not None:
        told["lastDeliveredAt"] = delivered_at.isoformat()
    latest = studio.sent_pictures.latest(device_id)
    if latest is not None and latest.counts_from is not None:
        told["lastDashboardId"] = latest.dashboard_id
    return told


def _describe_battery(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """Return how full the battery of a display is, None if it has none."""
    studio = _studio(hass)
    battery = studio.display_batteries.get(device_id)
    if battery is None:
        return None
    settings = studio.display_settings.shown(device_id)
    return {**battery.as_dict(), "isMarkShown": settings.has_battery_mark}


def _describe_display(hass: HomeAssistant, display: dict[str, Any]) -> dict[str, Any]:
    """Return what the panel is told about a display."""
    studio = _studio(hass)
    device_id = display["deviceId"]
    schedule = studio.schedules.get(device_id)
    error = studio.schedules.error(device_id)
    return {
        **display,
        "power": power_source(hass, device_id),
        "battery": _describe_battery(hass, device_id),
        "schedule": schedule and schedule.as_dict(),
        **({"error": error} if error else {}),
        "dashboard": _usual_dashboard(hass, device_id),
        **studio.running_rules.places.describe(device_id),
        "defaults": {
            "minimumMinutes": _minutes(default_minimum(hass, device_id)),
            "longestMinutes": _minutes(LONGEST_INTERVAL),
        },
        "limits": LIMITS,
        "pending": _pending(hass, device_id),
        "running": studio.running_rules.describe(device_id),
        **studio.pauses.describe(device_id),
        **studio.display_settings.describe(device_id),
        **_last_sent(hass, device_id),
    }


def _describe_displays(hass: HomeAssistant) -> list[dict[str, Any]]:
    return [_describe_display(hass, display) for display in list_known_displays(hass)]


@callback
def _is_about_ids(event: er.EventEntityRegistryUpdatedData) -> bool:
    """Return whether an entity came, went or has another ID, not only another name."""
    return event["action"] != "update" or "old_entity_id" in event


@contextmanager
def answered_errors(
    connection: websocket_api.ActiveConnection, msg: dict[str, Any], invalid: str
) -> Iterator[None]:
    """Answer what is wrong with a change. `invalid` is the code for its values."""
    try:
        yield
    except ServiceValidationError as err:
        connection.send_error(msg["id"], str(err.translation_key), str(err))
    except RuleRefusedError as err:
        connection.send_error(msg["id"], err.code, str(err))
    except TurnTooShortError as err:
        connection.send_error(msg["id"], "turn_too_short", str(err))
    except DashboardValidationError as err:
        connection.send_error(msg["id"], invalid, str(err))
    except SaveUnconfirmedError as err:
        connection.send_error(msg["id"], "save_unconfirmed", str(err))


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/subscribe_displays"}
)
@websocket_api.require_admin
@callback
def websocket_subscribe_displays(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Tell what each display shows by itself and what waits, now and at each change."""
    studio = _studio(hass)
    told: list[dict[str, Any]] | None = None
    # What the panel was told of the batteries, as `seen_battery` returns it.
    told_batteries: dict[str, Battery | bool] = {}

    def seen_battery(device_id: str) -> Battery | bool:
        """Return a low battery with its level, else whether there is one."""
        battery = studio.display_batteries.get(device_id)
        return battery if battery and battery.is_low else battery is not None

    @callback
    def tell(*_change: Any) -> None:
        nonlocal told
        displays = [
            {**display, "rules": rules.describe(display["deviceId"])}
            for display in _describe_displays(hass)
        ]
        if displays == told:
            return
        told = displays
        device_ids = [display["deviceId"] for display in displays]
        told_batteries.update({one: seen_battery(one) for one in device_ids})
        event: dict[str, Any] = {"displays": displays}
        if not studio.schedules.is_readable:
            event["error"] = "schedules_unreadable"
        if not studio.pauses.is_readable:
            event["pausesError"] = "pauses_unreadable"
        message = websocket_api.event_message(msg["id"], event)
        connection.send_message(message)

    @callback
    def tell_of_battery(device_id: str) -> None:
        """Tell when a battery gets low or is charged, and each percent of a low one."""
        if seen_battery(device_id) != told_batteries.get(device_id):
            tell()

    rules = RuleChecks(hass, tell)
    stops = [
        rules.stop,
        studio.schedules.async_listen(rules.look_again),
        async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, rules.look_again),
        hass.bus.async_listen(EVENT_HOMEASSISTANT_STARTED, rules.look_again),
        hass.bus.async_listen(
            er.EVENT_ENTITY_REGISTRY_UPDATED,
            rules.look_again,
            event_filter=_is_about_ids,
        ),
        hass.bus.async_listen(
            EVENT_STATE_CHANGED, tell, event_filter=rules.is_coming_or_going
        ),
        studio.schedules.async_listen(tell),
        studio.display_settings.async_listen(tell),
        studio.display_batteries.async_listen(tell_of_battery),
        studio.dashboards.notify_on_change(tell),
        studio.auto_refresh.async_listen(tell),
        studio.running_rules.async_listen(tell),
        studio.running_rules.places.async_listen(tell),
        studio.running_rules.limit.async_listen(tell),
        studio.armed_rules.async_listen(tell),
        studio.pending_sends.async_listen(tell),
        # Studio itself listens since its start, so the new time is known by now.
        studio.sent_pictures.async_listen(tell),
        async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, tell),
        hass.bus.async_listen(dr.EVENT_DEVICE_REGISTRY_UPDATED, tell),
    ]

    @callback
    def stop() -> None:
        for stop_one in stops:
            stop_one()

    connection.subscriptions[msg["id"]] = stop
    connection.send_result(msg["id"])
    tell()
    rules.look_again()


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/set_display_schedule",
        vol.Required("device_id"): str,
        **SCHEDULE_FIELDS,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_set_display_schedule(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Change what a display shows by itself. What is left out stays as it is.

    The first dashboard or list that is chosen turns the refreshing on, unless
    `automatic` says otherwise. A `list` is in use while there is no `dashboardId`.
    """
    device_id = msg["device_id"]
    changes: dict[str, Any] = {key: msg[key] for key in SCHEDULE_KEYS if key in msg}
    with answered_errors(connection, msg, "invalid_schedule"):
        await async_change_schedule(hass, device_id, changes)
        schedule = _studio(hass).schedules.get(device_id)
        connection.send_result(msg["id"], {"schedule": schedule and schedule.as_dict()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/set_display_margins",
        vol.Required("device_id"): str,
        # Checked where they are stored, like a schedule.
        vol.Required("margins"): object,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_set_display_margins(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Store how many pixels the frame of a display hides at each edge of a picture."""
    device_id = msg["device_id"]
    settings = _studio(hass).display_settings
    with answered_errors(connection, msg, "invalid_margins"):
        name = known_name(hass, device_id)
        size = display_size(hass, device_id)
        rotation = configured_rotation(hass, device_id)
        if size is None or rotation is None:
            raise refusal("display_unavailable", display=name)
        await settings.async_set_margins(
            device_id, name, msg["margins"], size, rotation
        )
        margins = settings.margins(device_id)._asdict()
        connection.send_result(msg["id"], {"margins": margins})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/set_display_battery_mark",
        vol.Required("device_id"): str,
        vol.Required("shown"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_set_display_battery_mark(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Choose whether a display shows a mark while its battery is low."""
    device_id = msg["device_id"]
    settings = _studio(hass).display_settings
    with answered_errors(connection, msg, "invalid_settings"):
        name = known_name(hass, device_id)
        await settings.async_set_battery_mark(device_id, name, is_shown=msg["shown"])
        shown = settings.has_battery_mark(device_id)
        connection.send_result(msg["id"], {"shown": shown})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/pause_display",
        vol.Required("device_id"): str,
        # Not a time, because the clock of the browser may be wrong. None is no end.
        # Checked where it is stored, like a schedule.
        vol.Required("minutes"): object,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_pause_display(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Let only a person send to a display for some time, or until it is resumed."""
    device_id = msg["device_id"]
    pauses = _studio(hass).pauses
    with answered_errors(connection, msg, "invalid_pause"):
        name = known_name(hass, device_id)
        await pauses.async_pause(device_id, name, msg["minutes"])
        connection.send_result(msg["id"], pauses.describe(device_id))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/resume_display",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_resume_display(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """End the pause of a display."""
    device_id = msg["device_id"]
    pauses = _studio(hass).pauses
    with answered_errors(connection, msg, "invalid_pause"):
        await pauses.async_resume(device_id, known_name(hass, device_id))
        connection.send_result(msg["id"], pauses.describe(device_id))


def async_register_display_commands(hass: HomeAssistant) -> None:
    """Register the commands about displays."""
    websocket_api.async_register_command(hass, websocket_subscribe_displays)
    websocket_api.async_register_command(hass, websocket_set_display_schedule)
    websocket_api.async_register_command(hass, websocket_set_display_margins)
    websocket_api.async_register_command(hass, websocket_set_display_battery_mark)
    websocket_api.async_register_command(hass, websocket_pause_display)
    websocket_api.async_register_command(hass, websocket_resume_display)
