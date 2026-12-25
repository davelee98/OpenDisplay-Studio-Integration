"""What Studio knows about the picture on each display, so it sends none twice."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Final

from homeassistant.const import (
    ATTR_AREA_ID,
    ATTR_DEVICE_ID,
    ATTR_DOMAIN,
    ATTR_LABEL_ID,
    ATTR_SERVICE,
    ATTR_SERVICE_DATA,
    EVENT_CALL_SERVICE,
)
from homeassistant.core import callback

from .const import DOMAIN, SENT_PREFIX
from .devices import OPENDISPLAY_DOMAIN

if TYPE_CHECKING:
    from homeassistant.core import Event, HomeAssistant

# The actions of OpenDisplay that put another picture on a display.
DRAWING_ACTIONS: Final = frozenset(["upload_image", "drawcustom"])
SENT_ADDRESS: Final = f"media-source://{DOMAIN}/{SENT_PREFIX}"


@dataclass(eq=False, slots=True)
class RunningUpload:
    """An upload of Studio that has not ended yet."""

    device_id: str
    digest: str
    ended: asyncio.Event = field(default_factory=asyncio.Event)
    # Whether a newer upload to the same display began, from Studio or elsewhere.
    is_replaced: bool = False


@dataclass(frozen=True, slots=True)
class AcceptedPicture:
    """The picture a display took last, and what its image entities said then."""

    digest: str
    image_states: tuple[str, ...]


class SentPictures:
    """
    Remembers the last picture that each display accepted from Studio.

    This is lost on a restart on purpose: nobody saw what other senders did meanwhile.
    A picture that is sent once too often is better than a wrong one that stays.
    """

    def __init__(self) -> None:
        """Know nothing about any display."""
        self._accepted: dict[str, AcceptedPicture] = {}
        self._running: dict[str, RunningUpload] = {}

    def is_shown(
        self, device_id: str, digest: str, image_states: tuple[str, ...]
    ) -> bool:
        """Return whether a display still has this picture, as far as Studio knows."""
        return self._accepted.get(device_id) == AcceptedPicture(digest, image_states)

    def running(self, device_id: str, digest: str) -> RunningUpload | None:
        """Return the newest upload to a display, if it carries this picture."""
        upload = self._running.get(device_id)
        return upload if upload is not None and upload.digest == digest else None

    def start(self, device_id: str, digest: str) -> RunningUpload:
        """
        Note that an upload begins, before OpenDisplay hears of it.

        What was there before is forgotten now and not at the end, because an upload
        that fails halfway may leave anything on the display.
        """
        self.forget(device_id)
        upload = RunningUpload(device_id, digest)
        self._running[device_id] = upload
        return upload

    def finish(
        self, upload: RunningUpload, accepted_with: tuple[str, ...] | None
    ) -> None:
        """
        Note that an upload ended.

        `accepted_with` is what the image entities of the display say after it took the
        picture, or None if it did not. A replaced upload never counts as accepted.
        """
        if not upload.is_replaced:
            del self._running[upload.device_id]
            if accepted_with is not None:
                self._accepted[upload.device_id] = AcceptedPicture(
                    upload.digest, accepted_with
                )
        upload.ended.set()

    def forget(self, device_id: str) -> None:
        """Stop relying on what a display showed or is getting."""
        self._accepted.pop(device_id, None)
        upload = self._running.pop(device_id, None)
        if upload is not None:
            upload.is_replaced = True

    def forget_all(self) -> None:
        """Do so for every display."""
        for device_id in {*self._accepted, *self._running}:
            self.forget(device_id)


def _is_sent_by_studio(data: dict[str, Any]) -> bool:
    """Return whether an upload carries a picture that Studio sends right now."""
    image = data.get("image")
    address = image.get("media_content_id") if isinstance(image, dict) else None
    return isinstance(address, str) and address.startswith(SENT_ADDRESS)


def _named_displays(data: dict[str, Any]) -> list[str] | None:
    """Return the displays a call names one by one, or None if it says it otherwise."""
    if data.get(ATTR_LABEL_ID) or data.get(ATTR_AREA_ID):
        return None
    named = data.get(ATTR_DEVICE_ID)
    device_ids = [named] if isinstance(named, str) else named
    if not isinstance(device_ids, list) or not device_ids:
        return None
    if not all(isinstance(device_id, str) for device_id in device_ids):
        return None
    return device_ids


@callback
def async_watch_other_senders(hass: HomeAssistant) -> None:
    """
    Forget the picture of a display when something else sends one to it.

    Home Assistant announces a call before the action runs. This only listens: it never
    changes, delays or answers the call.
    """
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures

    @callback
    def forget_what_changes(event: Event[Any]) -> None:
        if (
            event.data[ATTR_DOMAIN] != OPENDISPLAY_DOMAIN
            or event.data[ATTR_SERVICE] not in DRAWING_ACTIONS
        ):
            return
        data = event.data[ATTR_SERVICE_DATA]
        if _is_sent_by_studio(data):
            return
        device_ids = _named_displays(data)
        if device_ids is None:
            sent_pictures.forget_all()
            return
        for device_id in device_ids:
            sent_pictures.forget(device_id)

    hass.bus.async_listen(EVENT_CALL_SERVICE, forget_what_changes)
