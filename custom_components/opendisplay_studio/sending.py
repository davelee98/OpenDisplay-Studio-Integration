"""Draw a dashboard once and send its picture to displays, for editor and action."""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from enum import Enum, auto
from traceback import format_exception
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, LOGGER
from .delivery import RenderedDashboard, async_render_dashboard
from .devices import (
    Drawing,
    async_upload,
    display_name,
    image_states,
    picture_key,
    png_digest,
)
from .upload_settings import async_accepted_settings

if TYPE_CHECKING:
    from collections.abc import Iterable

    from homeassistant.core import Context, HomeAssistant

    from .sent_pictures import SentPictures, Upload

# A web address, or the signed path of a picture without its server.
ADDRESS: Final = re.compile(rf"\S*(?:://|/api/{DOMAIN}/|authSig)\S*")


def without_addresses(error: Exception) -> str:
    """Return the text of an error without addresses: a signed one is secret."""
    return ADDRESS.sub("<address>", str(error))


def traceback_without_addresses(error: Exception) -> str:
    """Return the details of an error for the log, without addresses."""
    return ADDRESS.sub("<address>", "".join(format_exception(error)))


class Shutdown:
    """
    Tells whether Home Assistant began to stop.

    It cancels the tasks that are left only after its last writes. By then `is_stopping`
    is false again, and the state is the same as before the start.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Remember whether Home Assistant was up when the send began."""
        self._hass = hass
        self._was_running = hass.is_running

    @property
    def has_begun(self) -> bool:
        """Return whether Home Assistant is stopping or has stopped since."""
        was_stopped = self._was_running and not self._hass.is_running
        return self._hass.is_stopping or was_stopped


class UploadFailure(NamedTuple):
    """Why an upload failed: the key of a text, and what OpenDisplay said about it."""

    translation_key: str
    reason: str = ""


HOME_ASSISTANT_STOPPED: Final = UploadFailure("home_assistant_stopped")


class Success(Enum):
    """How a send to a display ended when nothing went wrong."""

    # OpenDisplay took the picture, or a newer one replaced it.
    SENT = auto()
    # The display has this picture already, so nothing was uploaded.
    UNCHANGED = auto()


type Outcome = Success | HomeAssistantError


@dataclass(frozen=True, slots=True)
class SentDashboard:
    """A picture that was handed to OpenDisplay, and what each display said to it."""

    rendered: RenderedDashboard
    # By device ID. Each error names its display and is safe to show.
    outcomes: dict[str, Outcome]

    def raise_error_of(self, device_id: str) -> None:
        """Raise the error of one display, if its upload failed."""
        outcome = self.outcomes[device_id]
        if isinstance(outcome, HomeAssistantError):
            raise outcome


async def async_send_dashboard(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    device_ids: Iterable[str],
    context: Context | None = None,
    *,
    force: bool,
) -> SentDashboard:
    """
    Draw a validated dashboard once and upload that picture to each display in turn.

    A display that already shows exactly this picture is skipped, unless `force` is set.
    It is compared after drawing, because only the pixels tell what a display shows.

    One display that fails never stops the others. They wait for each other because a
    Bluetooth adapter has few connections. An error while drawing is raised, and then
    nothing is sent. No upload starts once Home Assistant is stopping.

    The dashboard says how OpenDisplay dithers the picture and refreshes the display, as
    far as the installed one offers that.
    """
    shutdown = Shutdown(hass)
    settings = await async_accepted_settings(hass, dashboard)
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)
    png = rendered.picture.png
    drawing = Drawing(png, png_digest(png), settings)
    outcomes: dict[str, Outcome] = {}
    for device_id in device_ids:
        try:
            settled = (
                None
                if force
                else await _async_settled(hass, device_id, drawing, shutdown)
            )
            outcomes[device_id] = settled or await _async_upload(
                hass, device_id, drawing, context, shutdown
            )
        except Exception as error:  # noqa: BLE001
            # Something in Studio itself failed. The next displays still get it.
            name = display_name(hass, device_id) or device_id
            outcomes[device_id] = _outcome(hass, device_id, _failure(error, name))
    return SentDashboard(rendered, outcomes)


async def async_send_picture(
    hass: HomeAssistant, device_id: str, png: bytes, context: Context
) -> None:
    """
    Upload a picture that is not of a dashboard, and raise the error if that fails.

    It replaces what the display shows, so the next send of a dashboard always goes out.
    """
    drawing = Drawing(png, png_digest(png), {})
    outcome = await _async_upload(hass, device_id, drawing, context, Shutdown(hass))
    if isinstance(outcome, HomeAssistantError):
        raise outcome


async def _async_settled(
    hass: HomeAssistant, device_id: str, drawing: Drawing, shutdown: Shutdown
) -> Outcome | None:
    """
    Return how a send ends without an upload of its own, or None if it needs one.

    While the same picture is on its way, this waits for it: another upload would make
    the display start over. If something newer was sent meanwhile, this must not send
    over it, and ends like the upload it waited for. The end of an upload is awaited and
    not its task, so an automation that is stopped here never stops that upload.
    """
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures
    picture = picture_key(hass, device_id, drawing)
    waited_for: Upload | None = None
    while True:
        if sent_pictures.is_shown(device_id, picture, image_states(hass, device_id)):
            return Success.UNCHANGED
        upload = sent_pictures.running(device_id, picture)
        if upload is None:
            break
        await upload.ended.wait()
        waited_for = upload
    if waited_for is None or sent_pictures.is_newest(waited_for):
        return None
    return _outcome(hass, device_id, _failure_of(hass, waited_for, shutdown))


async def _async_upload(
    hass: HomeAssistant,
    device_id: str,
    drawing: Drawing,
    context: Context | None,
    shutdown: Shutdown,
) -> Outcome:
    """
    Upload the picture in a task of its own and return how that ended.

    OpenDisplay cancels the task of an upload when a newer one for that display comes,
    and waits for it to end. In a task shared with the other displays, the newer upload
    would have to wait for all of them. `asyncio.wait` is used because the upload action
    swallows a cancellation: awaiting the task itself would lose the stop of an
    automation, and the next displays would still get the picture.
    """
    if shutdown.has_begun:
        return _outcome(hass, device_id, HOME_ASSISTANT_STOPPED)
    task = hass.async_create_task(
        _async_upload_failure(hass, device_id, drawing, context, shutdown),
        f"Send an OpenDisplay Studio dashboard to {device_id}",
    )
    await asyncio.wait([task])
    failure = None if task.cancelled() else task.result()
    return _outcome(hass, device_id, failure)


def _outcome(
    hass: HomeAssistant, device_id: str, failure: UploadFailure | None
) -> Outcome:
    """Return what the caller gets. The error for the user names the display."""
    if failure is None:
        return Success.SENT
    placeholders = {"display": display_name(hass, device_id) or device_id}
    if failure.reason:
        placeholders["reason"] = failure.reason
    return HomeAssistantError(
        translation_domain=DOMAIN,
        translation_key=failure.translation_key,
        translation_placeholders=placeholders,
    )


async def _async_upload_failure(
    hass: HomeAssistant,
    device_id: str,
    drawing: Drawing,
    context: Context | None,
    shutdown: Shutdown,
) -> UploadFailure | None:
    """
    Upload the picture and return why it failed, or None.

    This never raises. OpenDisplay waits for this task when it unloads, and an error
    would make that unload fail. After a stop of the automation nobody would read it.
    """
    upload = await async_upload(hass, device_id, drawing, context=context)
    return _failure_of(hass, upload, shutdown)


def _failure_of(
    hass: HomeAssistant, upload: Upload, shutdown: Shutdown
) -> UploadFailure | None:
    """
    Return why an upload failed, or None if it did not.

    OpenDisplay cancels an upload for a newer one, but also when its entry is unloaded
    or loaded again, and answers both alike. An upload that nobody cancelled has done
    its work, whatever happens to the entry. Home Assistant cancels it too when it
    stops.
    """
    if upload.is_cancelled and shutdown.has_begun:
        return HOME_ASSISTANT_STOPPED
    if upload.is_cancelled and upload.is_unloaded:
        return UploadFailure("upload_stopped")
    if isinstance(upload.error, Exception):
        name = display_name(hass, upload.device_id) or upload.device_id
        return _failure(upload.error, name)
    return None


def _failure(error: Exception, display: str) -> UploadFailure:
    """
    Return what the user is told about the error of an upload.

    Only a translated error is meant for the user, and OpenDisplay may put the signed
    address of the picture in one. Whoever has it can read the picture until it expires.
    The details of any other error go to the log, without addresses.
    """
    key = error.translation_key if isinstance(error, HomeAssistantError) else None
    is_download = key == "media_download_error"
    if key and not is_download and not ADDRESS.search(str(error)):
        return UploadFailure("display_failed", str(error))
    LOGGER.error(
        "Could not send to %s:\n%s", display, traceback_without_addresses(error)
    )
    return UploadFailure("picture_not_read" if is_download else "upload_failed")
