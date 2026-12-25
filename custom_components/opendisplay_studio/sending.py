"""Draw a dashboard once and send its picture to displays, for editor and action."""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from traceback import format_exception
from typing import TYPE_CHECKING, Any, Final, NamedTuple

from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, LOGGER
from .delivery import RenderedDashboard, async_render_dashboard
from .devices import async_send_to_device, display_name, loaded_display

if TYPE_CHECKING:
    from collections.abc import Iterable

    from homeassistant.core import Context, HomeAssistant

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


@dataclass(frozen=True, slots=True)
class SentDashboard:
    """A picture that was handed to OpenDisplay, and what each display said to it."""

    rendered: RenderedDashboard
    # The error of each display's upload by device ID; None for an accepted picture.
    # Each one names its display and is safe to show.
    errors: dict[str, HomeAssistantError | None]

    def raise_error_of(self, device_id: str) -> None:
        """Raise the error of one display, if its upload failed."""
        error = self.errors[device_id]
        if error is not None:
            raise error


async def async_send_dashboard(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    device_ids: Iterable[str],
    context: Context | None = None,
) -> SentDashboard:
    """
    Draw a validated dashboard once and upload that picture to each display in turn.

    One display that fails never stops the others. They wait for each other because a
    Bluetooth adapter has few connections. An error while drawing is raised, and then
    nothing is sent. No upload starts once Home Assistant is stopping.
    """
    shutdown = Shutdown(hass)
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)
    errors = {
        device_id: await _async_upload(
            hass, device_id, rendered.picture.png, context, shutdown
        )
        for device_id in device_ids
    }
    return SentDashboard(rendered, errors)


async def _async_upload(
    hass: HomeAssistant,
    device_id: str,
    png: bytes,
    context: Context | None,
    shutdown: Shutdown,
) -> HomeAssistantError | None:
    """
    Upload the picture in a task of its own and return its error, if any.

    OpenDisplay cancels the task of an upload when a newer one for that display comes,
    and waits for it to end. In a task shared with the other displays, the newer upload
    would have to wait for all of them. `asyncio.wait` is used because the upload action
    swallows a cancellation: awaiting the task itself would lose the stop of an
    automation, and the next displays would still get the picture.
    """
    if shutdown.has_begun:
        return _upload_error(hass, device_id, HOME_ASSISTANT_STOPPED)
    task = hass.async_create_task(
        _async_upload_outcome(hass, device_id, png, context, shutdown),
        f"Send an OpenDisplay Studio dashboard to {device_id}",
    )
    await asyncio.wait([task])
    failure = None if task.cancelled() else task.result()
    return None if failure is None else _upload_error(hass, device_id, failure)


def _upload_error(
    hass: HomeAssistant, device_id: str, failure: UploadFailure
) -> HomeAssistantError:
    """Return the error for the user, which names the display."""
    placeholders = {"display": display_name(hass, device_id) or device_id}
    if failure.reason:
        placeholders["reason"] = failure.reason
    return HomeAssistantError(
        translation_domain=DOMAIN,
        translation_key=failure.translation_key,
        translation_placeholders=placeholders,
    )


async def _async_upload_outcome(
    hass: HomeAssistant,
    device_id: str,
    png: bytes,
    context: Context | None,
    shutdown: Shutdown,
) -> UploadFailure | None:
    """
    Upload the picture and return why it failed, or None.

    This never raises. OpenDisplay waits for this task when it unloads, and an error
    would make that unload fail. After a stop of the automation nobody would read it.

    OpenDisplay cancels an upload for a newer one, but also when its entry is unloaded
    or loaded again, and answers both alike. This looks before the task ends, because
    the unload waits for that: afterwards the entry may be loaded again already. An
    upload that nobody cancelled has done its work, whatever happens to the entry. Home
    Assistant cancels it too when it stops.
    """
    task = asyncio.current_task()
    before = loaded_display(hass, device_id)
    failure: UploadFailure | None = None
    try:
        await async_send_to_device(hass, device_id, png, context=context)
    except asyncio.CancelledError:
        # A newer picture for the same display took over, or the check below applies.
        pass
    except Exception as error:  # noqa: BLE001
        failure = _failure(error, display_name(hass, device_id) or device_id)
    is_cancelled = task is not None and task.cancelling() > 0
    if is_cancelled and shutdown.has_begun:
        return HOME_ASSISTANT_STOPPED
    if is_cancelled and loaded_display(hass, device_id) is not before:
        return UploadFailure("upload_stopped")
    return failure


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
