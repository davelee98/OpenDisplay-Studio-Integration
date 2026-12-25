"""The WebSocket commands that send a picture and tell the panel what became of it."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceNotFound

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER
from .dashboards import validate_dashboard
from .rendering import OdlRenderError
from .send_checks import unfit_displays
from .send_history import Cause
from .sending import (
    SendRequest,
    async_send_dashboard,
    log_refused,
    without_addresses,
)
from .validation import DashboardValidationError

if TYPE_CHECKING:
    from .dashboards import Dashboard
    from .delivery import RenderedDashboard
    from .delivery_record import Delivery
    from .sending import SentDashboard
    from .sent_pictures import SentPictures


def describe_delivery(delivery: Delivery) -> dict[str, Any]:
    """Return what the panel is told about a sent picture, as far as it is known."""
    known = {
        "uploadId": delivery.generation,
        "dashboardId": delivery.dashboard_id,
        "dashboardName": delivery.dashboard_name,
        "status": delivery.status,
        "reason": delivery.reason,
        "expiresAt": delivery.expires_at and delivery.expires_at.isoformat(),
        "settledAt": delivery.settled_at and delivery.settled_at.isoformat(),
    }
    return {key: value for key, value in known.items() if value is not None}


def source_prompts(rendered: RenderedDashboard | None) -> list[str]:
    """Return the names of the Inklets that ask for a source in the picture."""
    return list(rendered.compiled.source_prompts.values()) if rendered else []


def describe_outcome(sent: SentDashboard, device_id: str) -> dict[str, Any]:
    """Return what the panel is told about one display, or raise why it got nothing."""
    try:
        delivery = sent.delivery_to(device_id)
    except HomeAssistantError as err:
        LOGGER.warning("Could not send the dashboard to the device: %s", err)
        raise
    return {
        "delivery": delivery and describe_delivery(delivery),
        # Then `delivery` is that newer picture, perhaps of the same dashboard.
        "isReplaced": sent.is_replaced(device_id),
    }


async def async_send_for_person(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    dashboard: Dashboard,
    device_ids: list[str],
) -> SentDashboard | None:
    """Send what is open in the editor; None once the user was told why it failed."""
    request = SendRequest("person", force=True, context=connection.context(msg))
    try:
        return await async_send_dashboard(hass, dashboard, device_ids, request)
    except (DashboardCompileError, OdlRenderError) as err:
        connection.send_error(msg["id"], "render_failed", without_addresses(err))
    except (HomeAssistantError, ServiceNotFound) as err:
        LOGGER.warning("Could not send the dashboard to the device: %s", err)
        connection.send_error(msg["id"], "send_failed", str(err))
    return None


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/send_to_displays",
        vol.Required("dashboard"): dict,
        vol.Required("device_ids"): vol.All([str], vol.Length(min=1)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_send_to_displays(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Send the dashboard to displays that the user chose, and answer once all are done.

    Each has a result of its own, in the order asked. One that fails does not stop the
    others. It is one send, so all pictures show the data of the same moment.
    """
    try:
        dashboard = validate_dashboard(msg["dashboard"], hass.data[DOMAIN].widgets)
    except DashboardValidationError as err:
        connection.send_error(msg["id"], err.code, str(err))
        return
    device_ids = list(dict.fromkeys(msg["device_ids"]))
    unfit = unfit_displays(hass, dashboard, device_ids)
    for device_id, error in unfit.items():
        log_refused(hass, device_id, error, dashboard, Cause("person"))
    results: dict[str, dict[str, Any]] = {
        device_id: {"error": str(error)} for device_id, error in unfit.items()
    }
    fitting = [device_id for device_id in device_ids if device_id not in unfit]
    rendered: RenderedDashboard | None = None
    if fitting:
        sent = await async_send_for_person(hass, connection, msg, dashboard, fitting)
        if sent is None:
            return
        rendered = sent.rendered
        for device_id in fitting:
            try:
                results[device_id] = describe_outcome(sent, device_id)
            except HomeAssistantError as err:
                results[device_id] = {"error": str(err)}
    # A display that did not get the picture asks for nothing.
    is_anywhere = any(
        result.get("delivery") and not result["isReplaced"]
        for result in results.values()
    )
    connection.send_result(
        msg["id"],
        {
            "results": [
                {"deviceId": device_id, **results[device_id]}
                for device_id in device_ids
            ],
            "sourcePrompts": source_prompts(rendered) if is_anywhere else [],
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/subscribe_delivery",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@callback
def websocket_subscribe_delivery(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Tell what is known about the pictures sent to a display, now and at each change.

    `latest` is the newest one. `waiting` has those that OpenDisplay may still bring to
    the display once it wakes up, also when a newer one got through before. `ended` is
    one that waited until now, and is told only once.
    """
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures
    device_id = msg["device_id"]
    told: dict[str, Any] | None = None

    @callback
    def tell(ended: Delivery | None = None) -> None:
        nonlocal told
        latest = sent_pictures.latest(device_id)
        waiting = sent_pictures.waiting(device_id)
        state = {
            "latest": latest and describe_delivery(latest),
            "waiting": [describe_delivery(delivery) for delivery in waiting],
        }
        # One step can change several pictures, and each of them is reported.
        if ended is None and state == told:
            return
        told = state
        message = {**state, "ended": ended and describe_delivery(ended)}
        connection.send_message(websocket_api.event_message(msg["id"], message))

    @callback
    def note_change(delivery: Delivery, has_ended_waiting: bool) -> None:  # noqa: FBT001
        if delivery.device_id == device_id:
            tell(delivery if has_ended_waiting else None)

    connection.subscriptions[msg["id"]] = sent_pictures.async_listen(note_change)
    connection.send_result(msg["id"])
    tell()


def async_register_delivery_commands(hass: HomeAssistant) -> None:
    """Register the commands about sending and about sent pictures."""
    websocket_api.async_register_command(hass, websocket_send_to_displays)
    websocket_api.async_register_command(hass, websocket_subscribe_delivery)
