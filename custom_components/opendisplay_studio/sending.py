"""Draw a dashboard once and send its picture to displays, for editor and action."""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from traceback import format_exception
from typing import TYPE_CHECKING, Any, Final, Literal, cast

from homeassistant.exceptions import HomeAssistantError

from .const import DOMAIN, LOGGER
from .delivery import RenderedDashboard, async_render_dashboard
from .delivery_record import UploadFailure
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
    from collections.abc import Awaitable, Callable, Iterable

    from homeassistant.core import Context, HomeAssistant

    from .delivery_record import Delivery
    from .sent_pictures import SentPictures, Upload

# A web address, or the signed path of a picture without its server.
ADDRESS: Final = re.compile(rf"\S*(?:://|/api/{DOMAIN}/|authSig)\S*")
# The Bluetooth address of a display, also as a part of a longer name such as
# `dev_C4_DE_E2_01_02_AF`. A longer row of hexadecimal numbers, such as a digest or a
# time, is found as a whole, so that no part of it is taken for an address.
BLUETOOTH_ADDRESS: Final = re.compile(
    r"""
    (?<![0-9A-F])
    (?P<address> [0-9A-F]{2} ([:_-]) (?:[0-9A-F]{2}\2){4} [0-9A-F]{2} )
    (?! [0-9A-F] | \2[0-9A-F]+(?![^\W_]) )
    |
    (?<![^\W_]) [0-9A-F]+ ([:_-]) (?:[0-9A-F]+\3){4,} [0-9A-F]+
    """,
    re.IGNORECASE | re.VERBOSE,
)


def _hide_addresses(text: str) -> str:
    return BLUETOOTH_ADDRESS.sub(
        lambda found: "<address>" if found["address"] else found[0],
        ADDRESS.sub("<address>", text),
    )


def without_addresses(error: Exception) -> str:
    """Return the text of an error without web addresses and Bluetooth addresses."""
    return _hide_addresses(str(error))


def traceback_without_addresses(error: Exception) -> str:
    """Return the details of an error for the log, without addresses."""
    return _hide_addresses("".join(format_exception(error)))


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


HOME_ASSISTANT_STOPPED: Final = UploadFailure("home_assistant_stopped")


# The display has this picture already, so nothing was uploaded.
UNCHANGED: Final = "unchanged"


@dataclass(frozen=True, slots=True)
class Replaced:
    """A picture that was not sent, because a later request was faster."""

    # What the display was sent instead, by the time this was found out.
    newest: Delivery
    # Why that one failed, if it did.
    error: HomeAssistantError | None


# What was known about the picture when OpenDisplay answered, or why none was sent.
type Outcome = Delivery | Literal["unchanged"] | Replaced | HomeAssistantError


@dataclass(frozen=True, slots=True)
class SentDashboard:
    """A picture that was handed to OpenDisplay, and what each display said to it."""

    rendered: RenderedDashboard
    # By device ID. Each error names its display and is safe to show.
    outcomes: dict[str, Outcome]

    def delivery_to(self, device_id: str) -> Delivery | None:
        """Return what a display was sent, None if it needed nothing, or raise."""
        return _delivery_of(self.outcomes[device_id])

    def is_replaced(self, device_id: str) -> bool:
        """Return whether a display got a newer picture, and this one never."""
        return isinstance(self.outcomes[device_id], Replaced)


def _delivery_of(outcome: Outcome) -> Delivery | None:
    """
    Return what a display was sent, None if it needed nothing, or raise.

    If the picture was replaced before it was sent, that is the newer one, or its error.
    """
    if isinstance(outcome, HomeAssistantError):
        raise outcome
    if isinstance(outcome, Replaced):
        if outcome.error is not None:
            raise outcome.error
        return outcome.newest
    return None if outcome == UNCHANGED else outcome


def _sent_pictures(hass: HomeAssistant) -> SentPictures:
    return cast("SentPictures", hass.data[DOMAIN].sent_pictures)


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
    nothing is sent. No upload starts once Home Assistant is stopping, or once a later
    request has begun its upload to that display.

    The dashboard says how OpenDisplay dithers the picture and refreshes the display, as
    far as the installed one offers that.
    """
    request = _sent_pictures(hass).number_request()
    shutdown = Shutdown(hass)
    settings = await async_accepted_settings(hass, dashboard)
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)
    png = rendered.picture.png
    # One that was never saved has no ID yet.
    dashboard_id = dashboard.get("id", "")
    drawing = Drawing(
        png, png_digest(png), settings, dashboard_id, dashboard["name"], request
    )
    outcomes: dict[str, Outcome] = {}
    for device_id in device_ids:
        try:
            settled = None if force else await _async_settled(hass, device_id, drawing)
            outcomes[device_id] = settled or await _async_upload(
                hass, device_id, drawing, context, shutdown
            )
        except Exception as error:  # noqa: BLE001
            # Something in Studio itself failed. The next displays still get it.
            name = display_name(hass, device_id) or device_id
            outcomes[device_id] = _error(hass, device_id, _failure(error, name))
    return SentDashboard(rendered, outcomes)


async def async_send_picture(
    hass: HomeAssistant,
    device_id: str,
    draw: Callable[[], Awaitable[bytes]],
    context: Context,
) -> None:
    """
    Draw and upload a picture that is not of a dashboard, or raise what went wrong.

    It replaces what the display shows, so the next send of a dashboard always goes out.
    A picture that was asked for later is never replaced.
    """
    request = _sent_pictures(hass).number_request()
    png = await draw()
    drawing = Drawing(png, png_digest(png), {}, request=request)
    _delivery_of(await _async_upload(hass, device_id, drawing, context, Shutdown(hass)))


async def _async_settled(
    hass: HomeAssistant, device_id: str, drawing: Drawing
) -> Outcome | None:
    """
    Return how a send ends without an upload of its own, or None if it needs one.

    While the same picture is on its way, this waits for it: another upload would make
    the display start over. If something newer was sent meanwhile, this must not send
    over it, and ends like the upload it waited for. The end of an upload is awaited and
    not its task, so an automation that is stopped here never stops that upload.

    Both a picture that is there and one on its way count as sent by this request, so
    that no earlier one replaces it. If the upload fails, only the latest request that
    still waited sends again.
    """
    sent_pictures = _sent_pictures(hass)
    picture = picture_key(hass, device_id, drawing)
    waited_for: Upload | None = None
    while True:
        if sent_pictures.is_shown(device_id, picture, image_states(hass, device_id)):
            sent_pictures.note_request(drawing.request, device_id)
            return UNCHANGED
        upload = sent_pictures.running(device_id, picture)
        if upload is None:
            break
        with sent_pictures.joined(drawing.request, device_id):
            await upload.ended.wait()
        # Whoever got here was not stopped, and sends again if that is needed.
        sent_pictures.note_request(drawing.request, device_id)
        waited_for = upload
    if waited_for is None or sent_pictures.is_newest(waited_for.delivery):
        return None
    return _outcome_of(hass, waited_for)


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
        return _error(hass, device_id, HOME_ASSISTANT_STOPPED)
    task = hass.async_create_task(
        _async_upload_outcome(hass, device_id, drawing, context, shutdown),
        f"Send an OpenDisplay Studio dashboard to {device_id}",
    )
    await asyncio.wait([task])
    # `async_upload` catches a cancellation, so this task always has a result.
    return task.result()


def _error(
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
    drawing: Drawing,
    context: Context | None,
    shutdown: Shutdown,
) -> Outcome:
    """
    Upload the picture and return what the caller gets, unless a newer one was sent.

    Nothing is awaited between that check and the start of the upload.
    This never raises. OpenDisplay waits for this task when it unloads, and an error
    would make that unload fail. After a stop of the automation nobody would read it.
    """
    newest = _sent_pictures(hass).newer_than(drawing.request, device_id)
    if newest is not None:
        failure = newest.failure
        return Replaced(newest, failure and _error(hass, device_id, failure))
    upload = await async_upload(hass, device_id, drawing, context=context)
    upload.delivery.failure = _failure_of(hass, upload, shutdown)
    return _outcome_of(hass, upload)


def _outcome_of(hass: HomeAssistant, upload: Upload) -> Outcome:
    """Return what the caller gets for an upload that ended."""
    delivery = upload.delivery
    if delivery.failure is None:
        return upload.outcome
    return _error(hass, delivery.device_id, delivery.failure)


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
    if upload.is_stopped:
        return UploadFailure("upload_stopped")
    if isinstance(upload.error, Exception):
        device_id = upload.delivery.device_id
        name = display_name(hass, device_id) or device_id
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
        return UploadFailure("display_failed", without_addresses(error))
    LOGGER.error(
        "Could not send to %s:\n%s", display, traceback_without_addresses(error)
    )
    return UploadFailure("picture_not_read" if is_download else "upload_failed")
