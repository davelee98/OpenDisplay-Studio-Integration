"""Send a picture from the last sends of a display to it again, exactly as it was."""

from __future__ import annotations

from typing import TYPE_CHECKING, cast

from .const import DOMAIN
from .devices import display_size
from .send_checks import known_name, refusal
from .send_history import Cause
from .sending import SendRequest, async_send_picture, log_refused

if TYPE_CHECKING:
    from homeassistant.core import Context, HomeAssistant
    from homeassistant.exceptions import HomeAssistantError

    from . import OpenDisplayStudioData
    from .kept_pictures import KeptPicture
    from .send_history import LoggedSend
    from .sending import SentDashboard


class NoPictureError(LookupError):
    """There is no such send to this display, or nothing was drawn for it."""


class PictureGoneError(LookupError):
    """The picture is no longer kept. The text is the reason, see `LostPicture`."""


class PictureChangedError(LookupError):
    """The entry has another picture than the one that the person looked at."""


def find_picture(
    hass: HomeAssistant, device_id: str, send_id: str
) -> tuple[LoggedSend, KeptPicture]:
    """Return a send to a display with its picture, or raise why there is none."""
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    send = studio.send_log.find(device_id, send_id)
    if send is not None and send.kept is not None:
        return send, send.kept
    if send is None or send.lost_picture is None:
        raise NoPictureError
    raise PictureGoneError(send.lost_picture)


def _refused(
    hass: HomeAssistant, device_id: str, picture: KeptPicture
) -> HomeAssistantError | None:
    """Return why a display cannot get a picture that was made for it."""
    name = known_name(hass, device_id)
    size = display_size(hass, device_id)
    if size is None:
        return refusal("display_unavailable", display=name)
    if picture.size is not None and picture.size != size:
        return refusal("display_changed", display=name)
    return None


async def async_resend(
    hass: HomeAssistant, device_id: str, send_id: str, digest: str, context: Context
) -> SentDashboard:
    """
    Send the picture of an earlier send again, or raise why that is not possible.

    A person asks for it, so it goes at once, also in a pause. Nothing is drawn. It is a
    send of its own in the log, and the earlier one stays as it was.

    `digest` is that of the picture that the person looked at. Several failures in a row
    are one entry, which has the picture of the last, so another one can have come.
    """
    send, picture = find_picture(hass, device_id, send_id)
    if picture.digest != digest:
        raise PictureChangedError
    cause = Cause("resent", picture.at.isoformat())
    dashboard = {"id": send.dashboard_id, "name": send.dashboard_name}
    error = _refused(hass, device_id, picture)
    if error is not None:
        log_refused(hass, device_id, error, dashboard, cause)
        raise error

    async def get() -> KeptPicture:
        return picture

    request = SendRequest("person", force=True, context=context, cause=cause)
    return await async_send_picture(hass, device_id, get, request, dashboard)
