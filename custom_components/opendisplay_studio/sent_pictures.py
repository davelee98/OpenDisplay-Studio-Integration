"""What Studio knows about the picture on each display and those on their way to it."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import timedelta
from math import inf
from time import monotonic
from typing import TYPE_CHECKING, Any, Final, NamedTuple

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
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER
from .devices import OPENDISPLAY_DOMAIN
from .upload_record import Upload

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant

    from .devices import Drawing
    from .upload_record import DropReason, Status

    type Listener = Callable[[Upload], None]

# The actions of OpenDisplay that put another picture on a display.
DRAWING_ACTIONS: Final = frozenset(["upload_image", "drawcustom"])
# How long the call of another sender may take until its picture is on the display, with
# Home Assistant's own OpenDisplay integration. Nothing tells when such a call ends.
OTHER_SENDER_SECONDS: Final = 300
# How far the end of a wait may be from the time that OpenDisplay told. Its timer and
# the clock of the system do not go exactly alike.
EXPIRY_MARGIN: Final = timedelta(minutes=1)


class News(NamedTuple):
    """What an event of OpenDisplay says about a picture that waited for a display."""

    queued_at: datetime | None
    # When the event came.
    at: datetime
    has_arrived: bool
    # What the image entities of the display said at that moment.
    image_states: tuple[str, ...]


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
    # The newest upload, and those that OpenDisplay keeps until the display wakes up.
    latest: Upload | None = None
    waiting: list[Upload] = field(default_factory=list)
    delivered_at: datetime | None = None
    # Events that no waiting upload explains, while another has no answer yet.
    early_news: list[News] = field(default_factory=list)


class SentPictures:
    """
    Remembers the last picture that each display accepted, and what still waits.

    This is lost on a restart on purpose: nobody saw what other senders did meanwhile,
    and OpenDisplay forgets then what it queued.
    A picture that is sent once too often is better than a wrong one that stays. So a
    picture is remembered only if nothing else can still arrive after it.
    """

    def __init__(self) -> None:
        """Know nothing about any display."""
        self._displays: defaultdict[str, _Display] = defaultdict(_Display)
        self._all_called_by_others_at = -inf
        self._own_address: str | None = None
        self._listeners: list[Listener] = []

    @callback
    def async_listen(self, listener: Listener) -> CALLBACK_TYPE:
        """
        Call `listener` with each upload that begins, ends or gets another status.

        A finished one has a `settled_at`. Returns what stops this.
        """
        self._listeners.append(listener)

        def stop() -> None:
            self._listeners.remove(listener)

        return stop

    def latest(self, device_id: str) -> Upload | None:
        """Return the newest upload to a display."""
        display = self._displays.get(device_id)
        return display.latest if display else None

    def waiting(self, device_id: str) -> list[Upload]:
        """Return the uploads that OpenDisplay may still bring to a display."""
        display = self._displays.get(device_id)
        return list(display.waiting) if display else []

    def all_waiting(self) -> list[Upload]:
        """Return the uploads that wait for any display."""
        displays = self._displays.values()
        return [upload for display in displays for upload in display.waiting]

    def delivered_at(self, device_id: str) -> datetime | None:
        """Return when a picture of Studio last arrived, as far as anybody told."""
        display = self._displays.get(device_id)
        return display.delivered_at if display else None

    def is_sending(self, device_id: str) -> bool:
        """Return whether an upload to this display has no answer yet."""
        display = self._displays.get(device_id)
        return bool(display and display.open_uploads)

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

    def start(
        self,
        device_id: str,
        picture: str,
        address: str,
        drawing: Drawing,
        loaded: object | None,
    ) -> Upload:
        """
        Note that an upload begins, right before OpenDisplay is called.

        What was there before is forgotten now and not at the end, because an upload
        that fails halfway may leave anything on the display. `address` is that of the
        picture. The next call that has it is this upload. `loaded` is what OpenDisplay
        keeps for the display now, see `loaded_display`.
        """
        self._own_address = address
        display = self._change(device_id)
        upload = Upload(
            device_id,
            picture,
            display.generation,
            dashboard_id=drawing.dashboard_id,
            dashboard_name=drawing.dashboard_name,
            loaded=loaded,
        )
        display.open_uploads.append(upload)
        display.latest = upload
        self._tell(upload)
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
        upload.ended.set()
        upload.note_answer()
        if upload.status == "delivered":
            display.delivered_at = upload.settled_at
        elif upload.status == "queued":
            # OpenDisplay keeps one picture for each display. An upload that ended in
            # any other way leaves the older one there.
            replaced = self.waiting(upload.device_id)
            display.waiting.append(upload)
            for older in replaced:
                self.settle(older, "dropped", reason="replaced")
        self._tell(upload)

    def settle(
        self,
        upload: Upload,
        status: Status,
        at: datetime | None = None,
        reason: DropReason | None = None,
    ) -> None:
        """Note what became of a picture that waited, unless that is known already."""
        display = self._displays[upload.device_id]
        if upload not in display.waiting:
            return
        display.waiting.remove(upload)
        upload.settle(status, at or dt_util.utcnow(), reason)
        if status == "delivered":
            display.delivered_at = upload.settled_at
        self._tell(upload)

    def note_news(self, device_id: str, news: News) -> None:
        """
        Take in what OpenDisplay said about a picture that it had queued.

        That may be the picture of an upload whose answer has not come yet, so such news
        is kept until then.
        """
        display = self._displays.get(device_id)
        if display is None:
            return
        for upload in display.waiting:
            if news.queued_at is not None and upload.was_queued_at(news.queued_at):
                self._end_waiting(display, upload, news)
                return
        if display.open_uploads:
            display.early_news.append(news)
        elif news.has_arrived:
            # The picture of another sender, or one that Studio had given up.
            display.accepted = None

    def replay_news(self, device_id: str) -> None:
        """Look again at the news that came before an answer."""
        display = self._displays[device_id]
        early, display.early_news = display.early_news, []
        for news in early:
            self.note_news(device_id, news)

    def _end_waiting(self, display: _Display, upload: Upload, news: News) -> None:
        """
        Note how the wait of a picture ended.

        One that arrived counts as shown only if nothing was sent after it, and if an
        image entity will tell of the next change. That entity also keeps `is_shown`
        from being true while any picture waits, see `image_states`.
        """
        if news.has_arrived:
            is_last = self.is_newest(upload)
            display.accepted = (
                (upload.picture, news.image_states)
                if is_last and news.image_states
                else None
            )
            self.settle(upload, "delivered", news.at)
            return
        has_expired = (
            upload.expires_at is not None
            and news.at >= upload.expires_at - EXPIRY_MARGIN
        )
        reason: DropReason = "expired" if has_expired else "not_delivered"
        self.settle(upload, "dropped", news.at, reason)

    def _tell(self, upload: Upload) -> None:
        """Tell the listeners. One that fails must not disturb a send."""
        for listener in list(self._listeners):
            try:
                listener(upload)
            except Exception:  # noqa: BLE001
                LOGGER.exception("Could not tell of an upload")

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
