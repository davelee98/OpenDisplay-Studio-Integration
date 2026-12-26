"""
The log of the last sends to each display.

`sending.py` begins an entry for each display that it draws for, and ends it. So every
send is in it once, whoever asked for it. A picture that OpenDisplay keeps for a
sleeping display gets its result later, from its `Delivery`. The log only takes notes:
it never changes a send, also not if it fails itself.
"""

from __future__ import annotations

from functools import wraps
from typing import TYPE_CHECKING

from homeassistant.core import callback
from homeassistant.util import dt as dt_util

from .const import LOGGER
from .listeners import Listeners
from .send_history import LoggedSend, SendHistory

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE

    from .delivery_record import Delivery
    from .send_history import Cause, Result


def harmless[**Arguments](
    method: Callable[Arguments, None],
) -> Callable[Arguments, None]:
    """Let nobody who sends hear of an error of the log."""

    @wraps(method)
    def run(*args: Arguments.args, **kwargs: Arguments.kwargs) -> None:
        try:
            method(*args, **kwargs)
        except Exception:  # noqa: BLE001
            LOGGER.exception("Could not note what was sent to a display")

    return run


class SendLog:
    """Remembers the last sends to each display."""

    def __init__(self, note_result: Callable[[], None]) -> None:
        """
        Know of no send.

        `note_result` is called when there is something new to store. That a send began
        or waits is not.
        """
        self._note_result = note_result
        self._histories: dict[str, SendHistory] = {}
        # Those that wait for their display in OpenDisplay.
        self._queued: dict[Delivery, LoggedSend] = {}
        self._listeners = Listeners[str]("Could not tell of a send in the log")
        self._end_listeners = Listeners[LoggedSend]("Could not tell how a send ended")

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """Call `listener` with the ID of a display after each change to its sends."""
        return self._listeners.add(listener)

    def async_listen_to_ends(
        self, listener: Callable[[LoggedSend], None]
    ) -> CALLBACK_TYPE:
        """Call `listener` with each send once its result is final."""
        return self._end_listeners.add(listener)

    def sends(self, device_id: str) -> list[LoggedSend]:
        """Return the last sends to a display, the newest first."""
        history = self._histories.get(device_id)
        return history.last()[::-1] if history else []

    def find(self, device_id: str, send_id: str) -> LoggedSend | None:
        """Return one of the last sends to a display, or the one that waits."""
        sends = [*self.sends(device_id), self.waiting(device_id)]
        return next((send for send in sends if send and send.id == send_id), None)

    def waiting(self, device_id: str) -> LoggedSend | None:
        """
        Return the send that waits for a display, also if it has left the last ones.

        OpenDisplay keeps one picture for each display.
        """
        queued = self._queued.values()
        return next((send for send in queued if send.device_id == device_id), None)

    def last_handed_over(self, device_id: str) -> LoggedSend | None:
        """
        Return the send that OpenDisplay took last without a word about its arrival.

        There is none if one is known to have arrived since, and none after a restart.
        """
        history = self._histories.get(device_id)
        return history.last_handed_over if history else None

    def last_problem(self, device_id: str) -> LoggedSend | None:
        """Return the last send that failed or was dropped, unless that is over."""
        history = self._histories.get(device_id)
        return history.last_problem if history else None

    def last_confirmed(self, device_id: str) -> LoggedSend | None:
        """Return the last send to a display that is known to have arrived."""
        history = self._histories.get(device_id)
        return history.last_confirmed if history else None

    def last_shown(self, device_id: str) -> LoggedSend | None:
        """Return the send whose picture a display shows, as far as Studio knows."""
        shown = [send for send in self.sends(device_id) if send.was_shown]
        return max(shown, key=lambda send: send.ended_at or send.at, default=None)

    def all_sends(self) -> list[LoggedSend]:
        """Return each send that is remembered, also one that only waits."""
        listed = (
            send for history in self._histories.values() for send in history.last()
        )
        return list(dict.fromkeys([*listed, *self._queued.values()]))

    def displays(self) -> list[str]:
        """Return the IDs of the displays whose sends are known."""
        return list(self._histories)

    def restore(
        self,
        device_id: str,
        sends: list[LoggedSend],
        handed_over_at: datetime | None = None,
    ) -> None:
        """Take over what was stored, before anything is sent. Pictures never are."""
        for send in sends:
            send.lost_picture = "restarted" if send.was_drawn else None
        self._histories[device_id] = SendHistory(sends, handed_over_at)

    @callback
    def forget(self, device_id: str) -> None:
        """Forget the sends to a display that was removed."""
        if self._histories.pop(device_id, None) is not None:
            self._tell_result(device_id)

    def begin(
        self,
        device_id: str,
        cause: Cause,
        dashboard_id: str = "",
        dashboard_name: str = "",
    ) -> LoggedSend:
        """Note that something is about to be drawn for a display, or was refused."""
        now = dt_util.utcnow()
        send = LoggedSend(device_id, now, cause, dashboard_id, dashboard_name)
        self._add(send)
        return send

    @harmless
    def _add(self, send: LoggedSend) -> None:
        self._histories.setdefault(send.device_id, SendHistory()).add(send)
        self._listeners.tell(send.device_id)

    @harmless
    def end(
        self,
        send: LoggedSend,
        result: Result,
        reason: str | None = None,
        words: str | None = None,
    ) -> None:
        """Note how a send ended, unless that is known or OpenDisplay will tell."""
        if send.result == "sending":
            self._end(send, result, reason, words)

    @harmless
    def withdraw(self, send: LoggedSend) -> None:
        """Forget a send that has to wait after all. It begins again later."""
        history = self._histories.get(send.device_id)
        if history is not None and send.result == "sending":
            history.remove(send)
            self._listeners.tell(send.device_id)

    @harmless
    def follow(self, send: LoggedSend, delivery: Delivery) -> None:
        """Note how an upload ended, and wait for the picture if OpenDisplay does."""
        if delivery.status == "queued":
            send.result = "queued"
            self._queued[delivery] = send
            self._listeners.tell(send.device_id)
        else:
            self._end_with(send, delivery)

    @callback
    def note_change(self, delivery: Delivery, has_ended_waiting: bool) -> None:  # noqa: FBT001
        """Note what became of a picture that waited."""
        if has_ended_waiting and delivery in self._queued:
            self._end_with(self._queued.pop(delivery), delivery)

    def _end_with(self, send: LoggedSend, delivery: Delivery) -> None:
        failure = delivery.failure
        if failure is None:
            has_no_word = delivery.status == "unconfirmed"
            is_handed_over = has_no_word and delivery.counts_from is not None
            self._end(
                send,
                delivery.status,
                delivery.reason,
                None,
                is_handed_over=is_handed_over,
            )
        else:
            self._end(send, "failed", failure.translation_key, failure.reason)

    def _end(
        self,
        send: LoggedSend,
        result: Result,
        reason: str | None,
        words: str | None,
        *,
        is_handed_over: bool = False,
    ) -> None:
        send.end(dt_util.utcnow(), result, reason, words)
        history = self._histories.get(send.device_id)
        if history is not None:
            history.note_end(send, is_handed_over=is_handed_over)
            self._tell_result(send.device_id)
        self._end_listeners.tell(send)

    def tell(self, device_id: str) -> None:
        """Tell whoever shows the sends to a display that they changed."""
        self._listeners.tell(device_id)

    def _tell_result(self, device_id: str) -> None:
        self._note_result()
        self._listeners.tell(device_id)
