"""What Studio knows about the picture on each display and those on their way to it."""

from __future__ import annotations

import asyncio
from collections import defaultdict
from contextlib import contextmanager
from copy import copy
from dataclasses import dataclass, field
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

from .const import DOMAIN
from .delivery_record import Delivery, as_moment
from .devices import OPENDISPLAY_DOMAIN
from .listeners import Listeners
from .send_rules import GOES_AFTER, LATE_NEWS_TIME, OTHERS, OWN, is_stuck

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator, Mapping
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant

    from .delivery_record import DropReason, Status
    from .devices import Drawing
    from .send_rules import Origin

    # The second argument says whether the wait of the picture just ended.
    type Listener = Callable[[Delivery, bool], None]

# The actions of OpenDisplay that put another picture on a display.
DRAWING_ACTIONS: Final = frozenset(["upload_image", "drawcustom"])
# How long the call of another sender may take until its picture is on the display.
# Nothing tells when such a call ends. The image entity of OpenDisplay from HACS hears
# of the picture only after that, and never if the call is cancelled in between.
OTHER_SENDER_SECONDS: Final = 300
# How far the end of a wait may be from the time that OpenDisplay told. Its timer and
# the clock of the system do not go exactly alike.
EXPIRY_MARGIN: Final = LATE_NEWS_TIME


@dataclass(eq=False, slots=True)
class Upload:
    """A call of OpenDisplay, and how it ended. Nobody keeps it for longer."""

    delivery: Delivery
    ended: asyncio.Event = field(default_factory=asyncio.Event)
    is_cancelled: bool = False
    # Whether OpenDisplay unloaded the display meanwhile, or loaded it again.
    is_unloaded: bool = False
    error: BaseException | None = None
    # What OpenDisplay said at the end. Only the version from HACS says anything.
    answer: Mapping[str, Any] | None = None
    # The delivery as it was at the end, for everybody who sent this picture. The other
    # one goes on: the picture may arrive or be dropped before they all have read it.
    outcome: Delivery = field(init=False)

    @property
    def is_stopped(self) -> bool:
        """Return whether an unload stopped it, and not a newer upload."""
        return self.is_cancelled and self.is_unloaded

    def note_answer(self) -> None:
        """Give the delivery the status that follows from how the call ended."""
        self._settle_delivery()
        self.outcome = copy(self.delivery)

    def _settle_delivery(self) -> None:
        delivery = self.delivery
        now = delivery.answered_at = dt_util.utcnow()
        told = (self.answer or {}).get("status")
        expires_at = as_moment((self.answer or {}).get("expires_at"))
        if self.is_stopped or isinstance(self.error, Exception):
            delivery.settle("failed", now)
        elif told == "queued" and expires_at is not None:
            delivery.status = "queued"
            delivery.expires_at = expires_at
        elif told == "delivered" and not self.is_cancelled:
            delivery.settle("delivered", now)
            delivery.counts_from = now
        else:
            # Nobody can tell. That includes a queue without an end: Studio would not
            # know when to stop waiting for news.
            delivery.settle("unconfirmed", now)
            is_done = not self.is_cancelled and self.error is None
            # That queue still keeps the picture of a person for a while: as long as if
            # OpenDisplay had accepted it without saying more.
            is_kept = told == "queued" and delivery.origin == "person"
            if is_done and (is_kept or told not in ("queued", "superseded")):
                delivery.counts_from = now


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
    # When a call of another sender named this display, unless a picture of Studio got
    # there since.
    changed_by_others_at: datetime | None = None
    # The newest picture, and those that OpenDisplay keeps until the display wakes up.
    latest: Delivery | None = None
    # The number of the latest request that sent the newest picture, or relies on it.
    latest_request: int = 0
    # The numbers of those that wait for an upload of their picture by another request.
    joined_requests: set[int] = field(default_factory=set)
    # Who is about to send to it, and since when. That includes the drawing.
    senders: list[tuple[Origin, datetime]] = field(default_factory=list)
    # The beginnings of sends that never ended, once the log has told.
    told_stuck_since: set[datetime] = field(default_factory=set)
    waiting: list[Delivery] = field(default_factory=list)
    delivered_at: datetime | None = None
    # Events that no waiting picture explains, while an upload has no answer yet.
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
        self._listeners: Listeners[Delivery, bool] = Listeners(
            "Could not tell of a sent picture"
        )
        self._other_listeners: Listeners[()] = Listeners(
            "Could not tell of another sender"
        )
        self._sender_listeners = Listeners[str]("Could not tell who sends to a display")
        self._request_count = 0

    @callback
    def async_listen(self, listener: Listener) -> CALLBACK_TYPE:
        """
        Call `listener` with each picture that is sent or gets another status.

        A finished one has a `settled_at`. The second argument is true if its wait just
        ended. Returns what stops this.
        """
        return self._listeners.add(listener)

    @callback
    def async_listen_to_others(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` when something else sends to a display."""
        return self._other_listeners.add(listener)

    @callback
    def async_listen_to_senders(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """Call `listener` with a display when `is_busy` may say something else."""
        return self._sender_listeners.add(listener)

    def changed_by_others_at(self, device_id: str) -> datetime | None:
        """
        Return when something else sent to a display after Studio, as far as known.

        A picture from the app on a phone is never heard of, and a call for a whole room
        does not say which displays it means.
        """
        display = self._displays.get(device_id)
        return display.changed_by_others_at if display else None

    def number_request(self) -> int:
        """
        Return the number of a request to send, which goes up with each.

        Whoever wants to send asks for it at once. Drawing the picture and uploads to
        other displays can take minutes, and a later request may be done before.
        """
        self._request_count += 1
        return self._request_count

    def note_request(self, request: int, device_id: str) -> None:
        """Note that the newest picture for a display is the one that is wanted."""
        display = self._displays[device_id]
        display.latest_request = max(display.latest_request, request)
        latest = display.latest
        if latest is not None and latest.origin in OTHERS:
            # Whoever asks for the same picture again wants it from then on.
            latest.request = max(latest.request, request)

    @contextmanager
    def joined(self, request: int, device_id: str) -> Iterator[None]:
        """
        Count a request as begun only while it waits for the upload of another one.

        If it is stopped meanwhile and that upload fails, an earlier one has to send.
        """
        requests = self._displays[device_id].joined_requests
        requests.add(request)
        try:
            yield
        finally:
            requests.discard(request)

    def newer_than(self, request: int, device_id: str) -> Delivery | None:
        """
        Return the newest picture for a display if it is that of a later request.

        A later request counts once its upload has begun, however that ends, or once it
        relies on a picture that is there or on its way, see `note_request` and
        `joined`. One that cannot be drawn never keeps an earlier picture away.
        """
        display = self._displays.get(device_id)
        if display is None:
            return None
        newest = max({display.latest_request, *display.joined_requests})
        return display.latest if newest > request else None

    def latest(self, device_id: str) -> Delivery | None:
        """Return the newest picture sent to a display."""
        display = self._displays.get(device_id)
        return display.latest if display else None

    def waiting(self, device_id: str) -> list[Delivery]:
        """Return the pictures that OpenDisplay may still bring to a display."""
        display = self._displays.get(device_id)
        return list(display.waiting) if display else []

    def all_waiting(self) -> list[Delivery]:
        """Return the pictures that wait for any display."""
        displays = self._displays.values()
        return [delivery for display in displays for delivery in display.waiting]

    def delivered_at(self, device_id: str) -> datetime | None:
        """Return when a picture of Studio last arrived, as far as anybody told."""
        display = self._displays.get(device_id)
        return display.delivered_at if display else None

    def is_sending(self, device_id: str) -> bool:
        """Return whether an upload to this display has no answer yet."""
        display = self._displays.get(device_id)
        return bool(display and display.open_uploads)

    def is_busy(self, device_id: str) -> bool:
        """Return whether a picture for this display is drawn or uploaded now."""
        display = self._displays.get(device_id)
        if display is None:
            return False
        # An upload goes on if whoever asked for it is stopped.
        uploads = (upload.delivery.started_at for upload in display.open_uploads)
        begun = (*uploads, *(begun_at for _, begun_at in display.senders))
        now = dt_util.utcnow()
        return any(not is_stuck(now, begun_at) for begun_at in begun)

    @contextmanager
    def sending(self, device_id: str, origin: Origin) -> Iterator[None]:
        """Note that somebody sends to a display, from the request to its end."""
        display = self._displays[device_id]
        sender = (origin, dt_util.utcnow())
        display.senders.append(sender)
        self._sender_listeners.tell(device_id)
        try:
            yield
        finally:
            display.senders.remove(sender)
            self._sender_listeners.tell(device_id)

    def sending_since(self, device_id: str, origin: Origin) -> datetime | None:
        """
        Return when the newest send began that `origin` has to wait for, or None.

        Those are all uploads, and the drawings of those who go first. A switch replaces
        the upload of anybody else, as a person does.
        """
        display = self._displays.get(device_id)
        if display is None:
            return None
        uploads = (
            upload.delivery.started_at
            for upload in display.open_uploads
            if origin != "switch" or upload.delivery.origin in GOES_AFTER[origin]
        )
        drawings = (
            begun_at
            for sender, begun_at in display.senders
            if sender in GOES_AFTER[origin]
        )
        return max([*uploads, *drawings], default=None)

    def queued_picture_until(self, device_id: str, origin: Origin) -> datetime | None:
        """
        Return by when the wait of a picture ends that `origin` may not replace.

        It ends earlier once anything tells of it. The time is over already if the clock
        jumped ahead, because OpenDisplay and Studio end the wait with timers.
        """
        ends = (
            delivery.expires_at + EXPIRY_MARGIN
            for delivery in self.waiting(device_id)
            if delivery.origin in GOES_AFTER[origin] and delivery.expires_at is not None
        )
        return max(ends, default=None)

    def refresh_queued_at(self, device_id: str) -> datetime | None:
        """Return when OpenDisplay got a picture of Studio itself that still waits."""
        moments = (
            delivery.answered_at
            for delivery in self.waiting(device_id)
            if delivery.origin in OWN and delivery.answered_at is not None
        )
        return max(moments, default=None)

    def is_new_that_stuck(self, device_id: str, since: datetime) -> bool:
        """Return true once for each send that never ends."""
        told = self._displays[device_id].told_stuck_since
        is_new = since not in told
        told.add(since)
        return is_new

    def queued(self, device_id: str, picture: str) -> Delivery | None:
        """Return this picture if it waits for a display and nothing came after it."""
        for delivery in self.waiting(device_id):
            if delivery.picture == picture and self.is_newest(delivery):
                return delivery
        return None

    def is_shown(
        self, device_id: str, picture: str, image_states: tuple[str, ...]
    ) -> bool:
        """Return whether a display still has this picture, as far as Studio knows."""
        return self._displays[device_id].accepted == (picture, image_states)

    def is_newest(self, delivery: Delivery) -> bool:
        """Return whether nothing else was sent to the display since."""
        display = self._displays[delivery.device_id]
        return display.generation == delivery.generation

    def running(self, device_id: str, picture: str) -> Upload | None:
        """Return the upload of this picture, if it is the newest and can still end."""
        now = dt_util.utcnow()
        for upload in self._displays[device_id].open_uploads:
            delivery = upload.delivery
            if (
                delivery.picture == picture
                and self.is_newest(delivery)
                and not is_stuck(now, delivery.started_at)
            ):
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
        delivery = Delivery(
            device_id,
            picture,
            display.generation,
            dashboard_id=drawing.dashboard_id,
            dashboard_name=drawing.dashboard_name,
            origin=drawing.origin,
            request=drawing.request,
            asked=drawing.asked,
            loaded=loaded,
        )
        upload = Upload(delivery)
        display.open_uploads.append(upload)
        display.latest = delivery
        self.note_request(drawing.request, device_id)
        self._tell(delivery)
        return upload

    def finish(
        self, upload: Upload, image_states: tuple[str, ...], *, has_arrived: bool
    ) -> None:
        """
        Note that an upload ended, and remember its picture if nothing can follow it.

        `has_arrived` is false too if nothing could tell of a picture that follows.
        """
        delivery = upload.delivery
        display = self._displays[delivery.device_id]
        display.open_uploads.remove(upload)
        upload.note_answer()
        upload.ended.set()
        self._note_shown(display, delivery, image_states, is_certain=has_arrived)
        if delivery.counts_from is not None:
            display.changed_by_others_at = None
        if delivery.status == "delivered":
            display.delivered_at = delivery.settled_at
        elif delivery.status == "queued":
            # OpenDisplay keeps one picture for each display. An upload that ended in
            # any other way leaves the older one there.
            replaced = self.waiting(delivery.device_id)
            display.waiting.append(delivery)
            for older in replaced:
                self.settle(older, "dropped", reason="replaced")
        self._tell(delivery)
        self._sender_listeners.tell(delivery.device_id)

    def _note_shown(
        self,
        display: _Display,
        delivery: Delivery,
        image_states: tuple[str, ...],
        *,
        is_certain: bool,
    ) -> None:
        """
        Remember a picture as the one on the display, or that nobody knows which is.

        Only this decides about it. The call of another sender may have begun before the
        picture was sent and end after it arrived. Nothing tells that for sure, so time
        decides.
        """
        called_at = max(display.called_by_others_at, self._all_called_by_others_at)
        may_be_followed = (
            bool(display.open_uploads)
            or any(other is not delivery for other in display.waiting)
            or monotonic() - called_at < OTHER_SENDER_SECONDS
        )
        display.accepted = (
            (delivery.picture, image_states)
            if is_certain and self.is_newest(delivery) and not may_be_followed
            else None
        )

    def settle(
        self,
        delivery: Delivery,
        status: Status,
        at: datetime | None = None,
        reason: DropReason | None = None,
    ) -> None:
        """Note what became of a picture that waited, unless that is known already."""
        display = self._displays[delivery.device_id]
        if delivery not in display.waiting:
            return
        display.waiting.remove(delivery)
        delivery.settle(status, at or dt_util.utcnow(), reason)
        if status == "delivered":
            display.delivered_at = delivery.counts_from = delivery.settled_at
            display.changed_by_others_at = None
        self._tell(delivery, has_ended_waiting=True)

    def note_news(self, device_id: str, news: News) -> None:
        """
        Take in what OpenDisplay said about a picture that it had queued.

        That may be the picture of an upload whose answer has not come yet, so such news
        is kept until then.
        """
        display = self._displays.get(device_id)
        if display is None:
            return
        for delivery in display.waiting:
            if news.queued_at is not None and delivery.was_queued_at(news.queued_at):
                self._end_waiting(display, delivery, news)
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

    def _end_waiting(self, display: _Display, delivery: Delivery, news: News) -> None:
        """
        Note how the wait of a picture ended.

        One that was found only by the time of its call may be that of another sender.
        """
        if news.has_arrived:
            is_certain = delivery.queued_at is not None and bool(news.image_states)
            self._note_shown(
                display, delivery, news.image_states, is_certain=is_certain
            )
            self.settle(delivery, "delivered", news.at)
            return
        has_expired = (
            delivery.expires_at is not None
            and news.at >= delivery.expires_at - EXPIRY_MARGIN
        )
        reason: DropReason = "expired" if has_expired else "not_delivered"
        self.settle(delivery, "dropped", news.at, reason)

    def _tell(self, delivery: Delivery, *, has_ended_waiting: bool = False) -> None:
        self._listeners.tell(delivery, has_ended_waiting)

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
        for device_id in device_ids or ():
            self._displays[device_id].changed_by_others_at = dt_util.utcnow()
        self._other_listeners.tell()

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
