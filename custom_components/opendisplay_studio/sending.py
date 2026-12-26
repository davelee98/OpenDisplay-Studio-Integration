"""Draw a dashboard and send its picture to displays, for editor and action."""

from __future__ import annotations

import asyncio
import re
from contextlib import ExitStack, contextmanager
from copy import copy
from dataclasses import dataclass
from functools import cache
from traceback import format_exception
from typing import TYPE_CHECKING, Any, Final, Literal, NamedTuple, cast

from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER
from .delivery import RenderedDashboard, async_render_for_displays
from .delivery_record import UploadFailure
from .devices import (
    Drawing,
    async_upload,
    display_name,
    display_size,
    image_states,
    picture_key,
    png_digest,
)
from .kept_pictures import KeptPicture
from .send_history import REASONS, Cause
from .send_log import harmless
from .send_rules import (
    OWN,
    SENDING_LIMIT,
    DisplayState,
    Paused,
    Send,
    Wait,
    decide,
    is_stuck,
)
from .upload_settings import async_accepted_settings, async_only_offered

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable, Iterable, Iterator
    from datetime import datetime

    from homeassistant.core import Context, HomeAssistant

    from . import OpenDisplayStudioData
    from .delivery_record import Delivery
    from .send_history import LoggedSend
    from .send_rules import Origin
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
    newest: Delivery | None
    # Why that one failed, if it did.
    error: HomeAssistantError | None


@dataclass(frozen=True, slots=True)
class Postponed:
    """A send that waits, because the display was updated a short time ago."""

    # The earliest time as far as it is known. Another delivery can move it.
    send_at: datetime


# What was known about the picture when OpenDisplay answered, or why none was sent.
type Outcome = (
    Delivery | Literal["unchanged"] | Replaced | Postponed | Paused | HomeAssistantError
)


class SendRequest(NamedTuple):
    """Who asked for a send, and how."""

    origin: Origin
    # Whether a display gets the picture even if it shows it already.
    force: bool
    context: Context | None
    # The number of the request of an automation, to find the latest of those that wait.
    # The order of the pictures has another number, taken once a send really begins.
    asked: int = 0
    # Whether it means the normal dashboard of the display, whichever that is. Then the
    # request of an automation is void once another one is chosen.
    is_for_usual: bool = False
    # Asked if the send is stopped before its upload: whether it begins again later.
    waits_again: Callable[[], bool] | None = None
    # Called for each display once nothing more goes to it. The others may take longer.
    note_end: Callable[[str], None] | None = None
    # Why Studio refreshes the display, for the log. Others are their own cause.
    cause: Cause | None = None
    # Whether somebody pressed a button that started a rule.
    is_press: bool = False

    @property
    def why(self) -> Cause:
        """Return what the log says about the cause."""
        return self.cause or Cause(
            "person" if self.origin == "person" else "automation"
        )


@dataclass(frozen=True, slots=True)
class SentDashboard:
    """A picture that was handed to OpenDisplay, and what each display said to it."""

    # That of the first display. That of another one can be smaller for its frame, and
    # show its own battery and signal.
    # None if every display has to wait: then nothing is drawn.
    rendered: RenderedDashboard | None
    # By device ID. Each error names its display and is safe to show.
    outcomes: dict[str, Outcome]
    # When the first of the pictures is known to go out of date, in UTC.
    next_change_at: datetime | None = None

    def delivery_to(self, device_id: str) -> Delivery | None:
        """Return what a display was sent, None if nothing went out, or raise."""
        return _delivery_of(self.outcomes[device_id])

    def is_replaced(self, device_id: str) -> bool:
        """Return whether a display got a newer picture, and this one never."""
        return isinstance(self.outcomes[device_id], Replaced)


def _delivery_of(outcome: Outcome) -> Delivery | None:
    """
    Return what a display was sent, None if nothing went out, or raise.

    If the picture was replaced before it was sent, that is the newer one, or its error.
    """
    if isinstance(outcome, HomeAssistantError):
        raise outcome
    if isinstance(outcome, Replaced):
        if outcome.error is not None:
            raise outcome.error
        return outcome.newest
    if isinstance(outcome, (Postponed, Paused)) or outcome == UNCHANGED:
        return None
    return outcome


def _studio(hass: HomeAssistant) -> OpenDisplayStudioData:
    return cast("OpenDisplayStudioData", hass.data[DOMAIN])


def _sent_pictures(hass: HomeAssistant) -> SentPictures:
    return _studio(hass).sent_pictures


def decision_for(
    hass: HomeAssistant, device_id: str, origin: Origin, *, is_press: bool = False
) -> Send | Wait | Paused:
    """Decide with what Studio knows about a display now, its schedule included."""
    studio = _studio(hass)
    sent_pictures = studio.sent_pictures
    now = dt_util.utcnow()
    since = sent_pictures.sending_since(device_id, origin)
    if (
        since is not None
        and is_stuck(now, since)
        and sent_pictures.is_new_that_stuck(device_id, since)
    ):
        LOGGER.warning(
            'Sending to the display "%s" did not end within %d minutes. Automations '
            "no longer wait for it",
            display_name(hass, device_id) or device_id,
            SENDING_LIMIT.total_seconds() / 60,
        )
        studio.update_problems.note_failure(device_id, since, "not_ended")
    state = DisplayState(
        last_delivered_at=studio.delivery_times.last(device_id),
        minimum_interval=studio.schedules.minimum_interval(device_id),
        sending_since=since,
        queued_picture_until=sent_pictures.queued_picture_until(device_id, origin),
        pause=studio.pauses.current(device_id),
        is_press=is_press,
    )
    if origin in OWN:
        waiting = studio.pending_sends.get(device_id)
        schedule = studio.schedules.get(device_id)
        state = state._replace(
            automation_at=waiting.send_at if waiting else None,
            refresh_queued_at=sent_pictures.refresh_queued_at(device_id),
            quiet_hours=schedule.quiet_hours if schedule else None,
            zone=dt_util.get_default_time_zone(),
        )
    return decide(now, origin, state)


def is_overridden(
    hass: HomeAssistant, device_id: str, dashboard_id: str, request: SendRequest
) -> bool:
    """
    Return whether a dashboard was asked for that does not count any more.

    That is another choice than the one of an automation, or a rule that is over.
    """
    studio = _studio(hass)
    if request.origin in OWN:
        target = studio.running_rules.target(device_id)
        return target is None or target.dashboard_id != dashboard_id
    if request.origin != "automation" or not request.is_for_usual:
        return False
    return studio.schedules.normal_dashboard_id(device_id) != dashboard_id


def _postpone(
    hass: HomeAssistant, device_id: str, dashboard_id: str, request: SendRequest
) -> Outcome:
    """Keep the send of an automation until its display may be updated, if at all."""
    pending_sends = _studio(hass).pending_sends
    if pending_sends.is_closed:
        return _error(
            hass,
            device_id,
            HOME_ASSISTANT_STOPPED if hass.is_stopping else UploadFailure("not_loaded"),
        )
    send_at = pending_sends.remember(device_id, dashboard_id, request)
    if isinstance(send_at, Paused):
        return send_at
    if send_at is None:
        return Replaced(_sent_pictures(hass).latest(device_id), None)
    return Postponed(send_at)


def _postponed_now(
    hass: HomeAssistant, device_id: str, dashboard_id: str, request: SendRequest
) -> Outcome | None:
    """Return how a send ends that may not go now, or None if it may."""
    decision = decision_for(hass, device_id, request.origin, is_press=request.is_press)
    if isinstance(decision, Send):
        return None
    if isinstance(decision, Paused):
        return decision
    if request.origin in OWN:
        # Nobody has to keep it: the display stays due, and is drawn anew then.
        return Postponed(decision.until)
    return _postpone(hass, device_id, dashboard_id, request)


def _postponed(
    hass: HomeAssistant,
    device_ids: Iterable[str],
    dashboard_id: str,
    request: SendRequest,
) -> dict[str, Outcome]:
    """Return the displays that get nothing now, before anything is drawn for them."""
    pending_sends = _studio(hass).pending_sends
    outcomes = {
        # What waits already may be due in this moment. The two become one send.
        device_id: _postpone(hass, device_id, dashboard_id, request)
        if request.origin == "automation" and pending_sends.get(device_id) is not None
        else _postponed_now(hass, device_id, dashboard_id, request)
        for device_id in device_ids
    }
    return {
        device_id: outcome
        for device_id, outcome in outcomes.items()
        if outcome is not None
    }


def _reason_of(error: BaseException) -> tuple[str, str | None]:
    """Return why something failed, for the log: a key, and what OpenDisplay said."""
    key = error.translation_key if isinstance(error, HomeAssistantError) else None
    if key not in REASONS:
        return "render_failed", None
    said = getattr(error, "translation_placeholders", None) or {}
    return key, said.get("reason") if key == "display_failed" else None


def _log_end(hass: HomeAssistant, send: LoggedSend, outcome: Outcome) -> None:
    """Note the result of a send, unless its upload did that already."""
    log = _studio(hass).send_log
    if isinstance(outcome, Postponed):
        log.withdraw(send)
    elif isinstance(outcome, Paused):
        if send.cause.kind == "automation":
            log.end(send, "paused")
        else:
            # The display stays due, and that is its state and no entry.
            log.withdraw(send)
    elif isinstance(outcome, Replaced):
        log.end(send, "replaced")
    elif isinstance(outcome, HomeAssistantError):
        log.end(send, "failed", *_reason_of(outcome))
    elif outcome == UNCHANGED:
        log.end(send, "unchanged")
    elif outcome.status == "queued":
        # The picture of an earlier send waits, and this one was not handed over.
        log.end(send, "unchanged", "already_waiting")
    else:
        log.end(send, outcome.status, outcome.reason)


def log_refused(
    hass: HomeAssistant,
    device_id: str,
    reason: HomeAssistantError | Paused,
    dashboard: dict[str, Any],
    cause: Cause | None = None,
) -> None:
    """Log what Studio refused before drawing anything. Mostly an automation asked."""
    if display_name(hass, device_id) is None:
        return
    log = _studio(hass).send_log
    cause = cause or Cause("automation")
    # One that was never saved has no ID, see `_async_send`.
    send = log.begin(device_id, cause, dashboard.get("id", ""), dashboard["name"])
    _log_end(hass, send, reason)


@contextmanager
def _logged(
    hass: HomeAssistant,
    device_ids: Iterable[str],
    request: SendRequest,
    dashboard_id: str = "",
    dashboard_name: str = "",
) -> Iterator[dict[str, LoggedSend]]:
    """
    Log a send to each display from the drawing on, by device ID.

    An upload that has begun ends by itself, also if whoever asked for it is stopped.
    """
    log = _studio(hass).send_log
    shutdown = Shutdown(hass)
    sends = {
        device_id: log.begin(device_id, request.why, dashboard_id, dashboard_name)
        for device_id in device_ids
    }
    try:
        yield sends
    except asyncio.CancelledError:
        reason = HOME_ASSISTANT_STOPPED.translation_key if shutdown.has_begun else None
        for send in sends.values():
            if send.is_uploading:
                continue
            if request.waits_again is not None and request.waits_again():
                log.withdraw(send)
            else:
                log.end(send, "cancelled", reason)
        raise
    except Exception as error:
        for send in sends.values():
            log.end(send, "failed", *_reason_of(error))
        raise


@contextmanager
def _noted_sending(
    hass: HomeAssistant, device_ids: list[str], origin: Origin
) -> Iterator[Callable[[str], None]]:
    """
    Keep those who go later away from displays to which somebody sends.

    They have to wait from the first moment on. Else one that begins while the picture
    is drawn would come later, and that picture would never be sent. What this gives
    ends that for one display before the others.
    """
    sent_pictures = _sent_pictures(hass)
    ends: dict[str, ExitStack] = {device_id: ExitStack() for device_id in device_ids}
    with ExitStack() as noted:
        # They end the other way round, so that the first one may go on first.
        for device_id, end in reversed(ends.items()):
            noted.push(end)
            end.callback(_studio(hass).pending_sends.look_again, device_id)
            end.enter_context(sent_pictures.sending(device_id, origin))
        yield lambda device_id: ends[device_id].close()


async def async_send_dashboard(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    device_ids: Iterable[str],
    request: SendRequest,
) -> SentDashboard:
    """
    Draw a validated dashboard and upload its picture to each display in turn.

    It is drawn once for each different frame of the displays, with the same data. If an
    Inklet shows something about its display, it is drawn for each display, see
    `async_render_for_displays`.

    A display that may not be updated yet gets the dashboard later, see `send_rules.py`,
    and one that is paused does not get it.
    One that already shows exactly this picture is skipped, unless `force` is set. It is
    compared after drawing, because only the pixels tell what a display shows.

    One display that fails never stops the others. They wait for each other because a
    Bluetooth adapter has few connections. An error while drawing is raised, and then
    nothing is sent. No upload starts once Home Assistant is stopping, or once a later
    request has begun its upload to that display.

    The dashboard says how OpenDisplay dithers the picture and refreshes the display, as
    far as the installed one offers that.
    """
    device_ids = list(device_ids)
    with _noted_sending(hass, device_ids, request.origin) as note_end:
        request = request._replace(note_end=note_end)
        return await _async_send(hass, dashboard, device_ids, request)


async def _async_send(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    device_ids: list[str],
    request: SendRequest,
) -> SentDashboard:
    """Draw and upload the dashboard for the displays that may be updated now."""
    # One that was never saved has no ID yet.
    dashboard_id = dashboard.get("id", "")
    name = dashboard["name"]
    outcomes = _postponed(hass, device_ids, dashboard_id, request)
    for device_id, outcome in outcomes.items():
        if request.origin == "automation" and isinstance(
            outcome, (HomeAssistantError, Paused)
        ):
            log_refused(hass, device_id, outcome, dashboard)
        if request.note_end is not None:
            request.note_end(device_id)
    due = [device_id for device_id in device_ids if device_id not in outcomes]
    if not due:
        return SentDashboard(None, outcomes)
    with _logged(hass, due, request, dashboard_id, name) as sends:
        rendered = await _async_send_due(hass, dashboard, sends, request, outcomes)
    changes = [picture.compiled.next_change_at for picture in rendered.values()]
    return SentDashboard(
        next(iter(rendered.values())),
        outcomes,
        min((change for change in changes if change is not None), default=None),
    )


async def _async_send_due(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    sends: dict[str, LoggedSend],
    request: SendRequest,
    outcomes: dict[str, Outcome],
) -> dict[str, RenderedDashboard]:
    """
    Draw the dashboard, upload it and add how that ended to `outcomes`.

    Return the picture for each display.
    """
    begun_at = dt_util.utcnow()
    number = _sent_pictures(hass).number_request()
    shutdown = Shutdown(hass)
    settings = await async_accepted_settings(hass, dashboard)
    rendered = await async_render_for_displays(hass, dashboard, device_ids=sends)

    @cache
    def drawing_of(png: bytes) -> Drawing:
        return Drawing(
            png,
            png_digest(png),
            settings,
            dashboard.get("id", ""),
            dashboard["name"],
            number,
            request.origin,
            request.asked,
        )

    drawings = {
        device_id: drawing_of(rendered[device_id].picture.png) for device_id in sends
    }
    # Before the first upload, so that also those that are stopped or fail have it.
    for device_id, send in sends.items():
        _keep_picture(hass, send, drawings[device_id], dashboard)
    for device_id, send in sends.items():
        drawing = drawings[device_id]
        try:
            settled = (
                None
                if request.force
                else await _async_settled(hass, device_id, drawing)
            )
            if settled is None:
                outcomes[device_id] = await _async_upload(
                    hass, send, drawing, request, shutdown
                )
            else:
                outcomes[device_id] = settled
                _note_served(hass, device_id, request, settled)
        except Exception as error:  # noqa: BLE001
            # Something in Studio itself failed. The next displays still get it.
            name = display_name(hass, device_id) or device_id
            outcomes[device_id] = _error(hass, device_id, _failure(error, name))
        _log_end(hass, send, outcomes[device_id])
        _studio(hass).auto_refresh.note_sent(
            device_id,
            dashboard,
            rendered[device_id].compiled,
            begun_at,
            outcomes[device_id],
        )
        if request.note_end is not None:
            request.note_end(device_id)
    return rendered


@harmless
def _keep_picture(
    hass: HomeAssistant, send: LoggedSend, drawing: Drawing, dashboard: dict[str, Any]
) -> None:
    """Keep the picture of a dashboard as it is sent now, for another send of it."""
    picture = KeptPicture(
        drawing.png,
        drawing.digest,
        drawing.settings,
        display_size(hass, send.device_id),
        dashboard["display"]["rotation"],
        send.at,
    )
    _studio(hass).kept_pictures.keep(send, picture)


def _is_on_its_way(outcome: Outcome) -> bool:
    """Return whether a send did what it was asked for, as far as anybody knows."""
    return not isinstance(outcome, (HomeAssistantError, Replaced, Postponed, Paused))


def _note_served(
    hass: HomeAssistant, device_id: str, request: SendRequest, outcome: Outcome
) -> None:
    """Drop what waits for a display if this automation has made it superfluous."""
    if request.origin == "automation" and _is_on_its_way(outcome):
        _studio(hass).pending_sends.note_served(device_id, request.asked)


async def async_send_picture(
    hass: HomeAssistant,
    device_id: str,
    get_picture: Callable[[], Awaitable[KeptPicture]],
    request: SendRequest,
    dashboard: dict[str, str] | None = None,
) -> SentDashboard:
    """
    Upload a picture that is no dashboard as it is now, for a person.

    It replaces what the display shows, so the next send of a dashboard always goes out.
    A picture that was asked for later is never replaced.
    `dashboard` has the ID and the name of the one that an older picture is of.
    """
    shown = dashboard or {"id": "", "name": ""}
    with (
        _noted_sending(hass, [device_id], request.origin),
        _logged(hass, [device_id], request, shown["id"], shown["name"]) as sends,
    ):
        send = sends[device_id]
        number = _sent_pictures(hass).number_request()
        picture = await get_picture()
        _studio(hass).kept_pictures.keep(send, picture)
        drawing = Drawing(
            picture.png,
            picture.digest,
            await async_only_offered(hass, picture.settings),
            # Without the ID of the dashboard: what an automation asked for with newer
            # data must not be dropped, and the display does not count as up to date.
            dashboard_name=shown["name"],
            request=number,
            origin=request.origin,
        )
        outcome = await _async_upload(hass, send, drawing, request, Shutdown(hass))
        _log_end(hass, send, outcome)
    return SentDashboard(None, {device_id: outcome})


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

    A picture that OpenDisplay keeps for a sleeping display is not handed over again.
    """
    sent_pictures = _sent_pictures(hass)
    picture = picture_key(hass, device_id, drawing)
    waited_for: Upload | None = None
    while True:
        if sent_pictures.is_shown(device_id, picture, image_states(hass, device_id)):
            sent_pictures.note_request(drawing.request, device_id)
            return UNCHANGED
        queued = sent_pictures.queued(device_id, picture)
        if queued is not None:
            sent_pictures.note_request(drawing.request, device_id)
            # What becomes of it later is not part of this answer.
            return copy(queued)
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
    send: LoggedSend,
    drawing: Drawing,
    request: SendRequest,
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
    device_id = send.device_id
    if shutdown.has_begun:
        return _error(hass, device_id, HOME_ASSISTANT_STOPPED)
    send.is_uploading = True
    task = hass.async_create_task(
        _async_logged_upload(hass, send, drawing, request, shutdown),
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


def _may_follow(request: SendRequest, drawing: Drawing, newest: Delivery) -> bool:
    """
    Return whether a dashboard may still go out some time after a later picture.

    What an automation asked for waits then, if a person was faster with another
    dashboard, or with the same one as long as nobody knows that it got there. Once it
    did, `PendingSends` drops what waits. Else an even older request that waits already
    would go out instead of it. That one may also have been sent meanwhile, with a
    higher number.
    """
    if request.origin != "automation":
        return False
    if newest.origin == "person":
        has_arrived = newest.counts_from is not None
        return not has_arrived or newest.dashboard_id != drawing.dashboard_id
    return newest.request > drawing.request and newest.asked < request.asked


async def _async_logged_upload(
    hass: HomeAssistant,
    send: LoggedSend,
    drawing: Drawing,
    request: SendRequest,
    shutdown: Shutdown,
) -> Outcome:
    """Upload the picture and log its end here, because the caller may be gone then."""
    outcome = await _async_upload_outcome(hass, send, drawing, request, shutdown)
    _log_end(hass, send, outcome)
    return outcome


async def _async_upload_outcome(
    hass: HomeAssistant,
    send: LoggedSend,
    drawing: Drawing,
    request: SendRequest,
    shutdown: Shutdown,
) -> Outcome:
    """
    Upload the picture and return what the caller gets, unless it has to wait now.

    Nothing is awaited between the checks and the start of the upload.
    This never raises. OpenDisplay waits for this task when it unloads, and an error
    would make that unload fail. After a stop of the automation nobody would read it.
    """
    device_id = send.device_id
    # An older request that had to wait began again, and so has a higher number.
    is_outdated = request.origin == "automation" and _studio(
        hass
    ).pending_sends.is_outdated(device_id, request.asked)
    if is_outdated or is_overridden(hass, device_id, drawing.dashboard_id, request):
        return Replaced(_sent_pictures(hass).latest(device_id), None)
    newest = _sent_pictures(hass).newer_than(drawing.request, device_id)
    if newest is not None:
        if _may_follow(request, drawing, newest):
            return _postpone(hass, device_id, drawing.dashboard_id, request)
        if request.origin == "automation" and newest.origin == "person":
            # That person sent the same dashboard, so what waits is older than both.
            _studio(hass).pending_sends.note_served(device_id, request.asked)
        failure = newest.failure
        return Replaced(newest, failure and _error(hass, device_id, failure))
    # Something may have been sent there while this picture was drawn.
    postponed = _postponed_now(hass, device_id, drawing.dashboard_id, request)
    if postponed is not None:
        return postponed
    upload = await async_upload(hass, device_id, drawing, context=request.context)
    upload.delivery.failure = _failure_of(hass, upload, shutdown)
    _studio(hass).send_log.follow(send, upload.delivery)
    outcome = _outcome_of(hass, upload)
    # At once, so that no older request gets there before the caller goes on.
    _note_served(hass, device_id, request, outcome)
    return outcome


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
