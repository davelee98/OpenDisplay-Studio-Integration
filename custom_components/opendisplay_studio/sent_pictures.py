"""What Studio knows about the picture on each display, so it sends none twice."""

from __future__ import annotations

import asyncio
from collections import defaultdict
from dataclasses import dataclass, field
from math import inf
from time import monotonic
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

from .const import DOMAIN
from .devices import OPENDISPLAY_DOMAIN

if TYPE_CHECKING:
    from homeassistant.core import Event, HomeAssistant

# The actions of OpenDisplay that put another picture on a display.
DRAWING_ACTIONS: Final = frozenset(["upload_image", "drawcustom"])
# How long the call of another sender may take until its picture is on the display, with
# Home Assistant's own OpenDisplay integration. Nothing tells when such a call ends.
OTHER_SENDER_SECONDS: Final = 300


@dataclass(eq=False, slots=True)
class Upload:
    """An upload of Studio, and how it ended."""

    device_id: str
    # The key of the picture, see `picture_key`.
    picture: str
    # The number of the change to the display that this upload is.
    generation: int
    ended: asyncio.Event = field(default_factory=asyncio.Event)
    # Whether the display shows this picture for sure as the upload ends.
    is_accepted: bool = False
    is_cancelled: bool = False
    # Whether OpenDisplay unloaded the display meanwhile, or loaded it again.
    is_unloaded: bool = False
    error: BaseException | None = None


@dataclass(slots=True)
class _Display:
    """What Studio knows about one display."""

    # Goes up with every upload of Studio and every call of another sender.
    generation: int = 0
    # OpenDisplay lets two uploads run at once if both replace the same older one.
    open_uploads: list[Upload] = field(default_factory=list)
    # The picture it accepted last, and what its image entities said then.
    accepted: tuple[str, tuple[str, ...]] | None = None
    called_by_others_at: float = -inf


class SentPictures:
    """
    Remembers the last picture that each display accepted from Studio.

    This is lost on a restart on purpose: nobody saw what other senders did meanwhile.
    A picture that is sent once too often is better than a wrong one that stays. So a
    picture is remembered only if nothing else can still arrive after it.
    """

    def __init__(self) -> None:
        """Know nothing about any display."""
        self._displays: defaultdict[str, _Display] = defaultdict(_Display)
        self._all_called_by_others_at = -inf
        self._own_address: str | None = None

    def is_shown(
        self, device_id: str, picture: str, image_states: tuple[str, ...]
    ) -> bool:
        """Return whether a display still has this picture, as far as Studio knows."""
        return self._displays[device_id].accepted == (picture, image_states)

    def is_newest(self, upload: Upload) -> bool:
        """Return whether nothing else was sent to the display since."""
        return self._displays[upload.device_id].generation == upload.generation

    def running(self, device_id: str, picture: str) -> Upload | None:
        """Return the upload of this picture, if it runs and is the newest."""
        for upload in self._displays[device_id].open_uploads:
            if upload.picture == picture and self.is_newest(upload):
                return upload
        return None

    def start(self, device_id: str, picture: str, address: str) -> Upload:
        """
        Note that an upload begins, right before OpenDisplay is called.

        What was there before is forgotten now and not at the end, because an upload
        that fails halfway may leave anything on the display. `address` is that of the
        picture. The next call that has it is this upload.
        """
        self._own_address = address
        display = self._change(device_id)
        upload = Upload(device_id, picture, display.generation)
        display.open_uploads.append(upload)
        return upload

    def finish(
        self, upload: Upload, image_states: tuple[str, ...], *, has_arrived: bool
    ) -> None:
        """
        Note that an upload ended, and remember its picture if nothing can follow it.

        The call of another sender may have begun before this upload and end after it.
        The image entity of OpenDisplay from HACS tells then. Without one, time decides.
        """
        display = self._displays[upload.device_id]
        display.open_uploads.remove(upload)
        called_at = max(display.called_by_others_at, self._all_called_by_others_at)
        may_be_followed = bool(display.open_uploads) or (
            not image_states and monotonic() - called_at < OTHER_SENDER_SECONDS
        )
        if has_arrived and self.is_newest(upload) and not may_be_followed:
            display.accepted = (upload.picture, image_states)
            upload.is_accepted = True
        upload.ended.set()

    def is_own_call(self, address: object) -> bool:
        """Return whether a call is the upload that just began. It is so only once."""
        is_own = address is not None and address == self._own_address
        if is_own:
            self._own_address = None
        return is_own

    def note_other_sender(self, device_ids: list[str] | None) -> None:
        """Note that something else sends to these displays; None may mean any."""
        now = monotonic()
        if device_ids is None:
            self._all_called_by_others_at = now
        for device_id in list(self._displays) if device_ids is None else device_ids:
            self._change(device_id).called_by_others_at = now

    def _change(self, device_id: str) -> _Display:
        """Stop relying on what a display showed."""
        display = self._displays[device_id]
        display.generation += 1
        display.accepted = None
        return display


def _picture_address(data: dict[str, Any]) -> object:
    """Return the Media Source address in a call of `upload_image`."""
    image = data.get("image")
    return image.get("media_content_id") if isinstance(image, dict) else None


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
    Notice when something else sends a picture to a display.

    Home Assistant announces a call before the action runs. This only listens: it never
    changes, delays or answers the call.
    """
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures

    @callback
    def note_call(event: Event[Any]) -> None:
        if (
            event.data[ATTR_DOMAIN] != OPENDISPLAY_DOMAIN
            or event.data[ATTR_SERVICE] not in DRAWING_ACTIONS
        ):
            return
        data = event.data[ATTR_SERVICE_DATA]
        if not sent_pictures.is_own_call(_picture_address(data)):
            sent_pictures.note_other_sender(_named_displays(data))

    hass.bus.async_listen(EVENT_CALL_SERVICE, note_call)
