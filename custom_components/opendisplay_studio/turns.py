"""Let the sends that Studio begins by itself go one after the other."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from typing import TYPE_CHECKING, Final

from homeassistant.util import dt as dt_util

from .listeners import Listeners
from .send_rules import SENDING_LIMIT, is_stuck

if TYPE_CHECKING:
    import asyncio
    from collections.abc import Callable, Coroutine
    from datetime import datetime
    from typing import Any

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

# How long one that is in a hurry waits for another one that is.
HURRIED_LIMIT: Final = timedelta(minutes=1)


@dataclass(eq=False, slots=True)
class _Turn:
    begun_at: datetime
    is_hurried: bool = False
    # None only in the step in which it starts.
    task: asyncio.Task[None] | None = None


class Turns:
    """
    One turn at a time, for all displays.

    A Bluetooth adapter has few connections, and none of these sends is tried again at
    once. One that hangs holds the others up only for a while.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Begin with nobody's turn."""
        self._hass = hass
        self._turns: list[_Turn] = []
        self._listeners = Listeners[()]("Could not go on with the next send")

    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """
        Call `listener` at the end of each turn, and return what stops this.

        The one that was added first may take the next turn.
        """
        return self._listeners.add(listener)

    def taken_until(self) -> datetime | None:
        """Return until when others may be on their way, or None if none is."""
        now = dt_util.utcnow()
        begun = [turn.begun_at for turn in self._turns]
        busy = [begun_at for begun_at in begun if not is_stuck(now, begun_at)]
        return max(busy) + SENDING_LIMIT if busy else None

    def taken_from_hurried_until(self) -> datetime | None:
        """
        Return until when a send in a hurry has to wait, or None if it does not.

        It waits only for others in a hurry, and not for long.
        """
        now = dt_util.utcnow()
        begun = [turn.begun_at for turn in self._turns if turn.is_hurried]
        busy = [begun_at for begun_at in begun if abs(now - begun_at) < HURRIED_LIMIT]
        return max(busy) + HURRIED_LIMIT if busy else None

    def begin(
        self,
        send: Coroutine[Any, Any, None],
        name: str,
        *,
        is_hurried: bool = False,
    ) -> asyncio.Task[None]:
        """Take the turn, which ends with `send`. It starts in this step."""
        turn = _Turn(dt_util.utcnow(), is_hurried)
        self._turns.append(turn)
        turn.task = task = self._hass.async_create_background_task(send, name)

        def note_end(_task: asyncio.Task[None]) -> None:
            self._turns.remove(turn)
            self._listeners.tell()

        task.add_done_callback(note_end)
        return task

    def stop(self) -> None:
        """Stop what is being drawn. An upload goes on."""
        for turn in self._turns:
            if turn.task is not None:
                turn.task.cancel()
