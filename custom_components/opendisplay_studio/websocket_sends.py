"""The WebSocket commands about the last sends to a display and their pictures."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN
from .resending import (
    NoPictureError,
    PictureChangedError,
    PictureGoneError,
    async_resend,
    find_picture,
)
from .websocket_delivery import describe_outcome
from .websocket_thumbnails import png_data_url

if TYPE_CHECKING:
    from .send_log import SendLog


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/subscribe_sends",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@callback
def websocket_subscribe_sends(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Tell the last sends to a display, the newest first, now and at each change."""
    log: SendLog = hass.data[DOMAIN].send_log
    device_id = msg["device_id"]

    @callback
    def tell(changed_id: str) -> None:
        if changed_id != device_id:
            return
        sends = [send.for_panel() for send in log.sends(device_id)]
        connection.send_message(
            websocket_api.event_message(msg["id"], {"sends": sends})
        )

    connection.subscriptions[msg["id"]] = log.async_listen(tell)
    connection.send_result(msg["id"])
    tell(device_id)


def _send_no_picture(
    connection: websocket_api.ActiveConnection, msg: dict[str, Any], error: LookupError
) -> None:
    """Answer that this picture is not there. If it is gone, the message says why."""
    if isinstance(error, PictureGoneError):
        connection.send_error(msg["id"], "picture_gone", str(error))
    elif isinstance(error, PictureChangedError):
        connection.send_error(
            msg["id"], "picture_changed", "The entry has a newer picture now"
        )
    else:
        connection.send_error(msg["id"], "not_found", "No such picture")


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/sent_picture",
        vol.Required("device_id"): str,
        vol.Required("send_id"): str,
        # Make it small, for a list of displays.
        vol.Optional("small", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_sent_picture(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return the picture of one of the last sends, as the display got it.

    It comes in the answer, because an address could be read without a login.
    `rotation` is how far the dashboard turned it. `digest` names it for a resend, and
    `at` is when it was sent first. The entry can have begun before that. A small
    picture is made of the same one, and has its digest.
    """
    try:
        _send, picture = find_picture(hass, msg["device_id"], msg["send_id"])
    except (NoPictureError, PictureGoneError) as err:
        _send_no_picture(connection, msg, err)
        return
    png = picture.png
    if msg["small"]:
        png = await hass.data[DOMAIN].thumbnails.async_shrink(hass, png)
    connection.send_result(
        msg["id"],
        {
            "picture": png_data_url(png),
            "rotation": picture.rotation,
            "digest": picture.digest,
            "at": picture.at.isoformat(),
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/resend_picture",
        vol.Required("device_id"): str,
        vol.Required("send_id"): str,
        # That of the picture that the user looked at, from `sent_picture`.
        vol.Required("digest"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_resend_picture(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send that picture to the same display again, and say what became of it."""
    device_id = msg["device_id"]
    try:
        sent = await async_resend(
            hass, device_id, msg["send_id"], msg["digest"], connection.context(msg)
        )
        outcome = describe_outcome(sent, device_id)
    except (NoPictureError, PictureChangedError, PictureGoneError) as err:
        _send_no_picture(connection, msg, err)
        return
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "send_failed", str(err))
        return
    connection.send_result(msg["id"], outcome)


def async_register_send_commands(hass: HomeAssistant) -> None:
    """Register the commands about the last sends."""
    websocket_api.async_register_command(hass, websocket_subscribe_sends)
    websocket_api.async_register_command(hass, websocket_sent_picture)
    websocket_api.async_register_command(hass, websocket_resend_picture)
