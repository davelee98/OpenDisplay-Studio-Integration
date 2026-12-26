"""
Keeps a rule that fires again and again from emptying the battery of a display.

A rule with an end does not wait for the shortest interval. So a sensor that jumps to
and fro could change the display all day long. Only this limit stops that.
"""

from __future__ import annotations

from collections import deque
from datetime import timedelta
from typing import TYPE_CHECKING, Final

from homeassistant.core import HassJob, callback
from homeassistant.helpers.event import async_call_later
from homeassistant.util import dt as dt_util

from .const import LOGGER
from .devices import display_name
from .listeners import Listeners

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

MOST_CHANGES: Final = 12
CHANGES_TIME: Final = timedelta(hours=1)

# The display, and what changes it there: the ID of a rule.
type Source = tuple[str, str]


class RuleLimit:
    """
    Counts how often each rule brings its dashboard to a display.

    After `MOST_CHANGES` in an hour Studio ignores it until the first of them is an hour
    ago. What somebody does with a button never counts. Nothing of this is stored.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know of no change."""
        self._hass = hass
        self._changes: dict[Source, deque[datetime]] = {}
        # Until when rules are ignored that fired although they may not.
        self._ignored: dict[Source, datetime] = {}
        # When the log was told of a rule, or it was ignored again since.
        self._logged_at: dict[Source, datetime] = {}
        self._timers: dict[Source, CALLBACK_TYPE] = {}
        self._listeners = Listeners[str]("Could not tell that a rule is ignored")

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """Call `listener` with the display when `ignored_until` changes there."""
        return self._listeners.add(listener)

    @callback
    def note_change(self, source: Source) -> None:
        """Note that a rule brings another dashboard to its display."""
        changes = self._changes.setdefault(source, deque(maxlen=MOST_CHANGES))
        changes.append(dt_util.utcnow())

    def _ends_at(self, source: Source) -> datetime | None:
        """Return until when a rule may change nothing, or None if it may."""
        now = dt_util.utcnow()
        changes = self._changes.get(source, ())
        # One that lies ahead is from before the clock went back.
        recent = [one for one in changes if one <= now < one + CHANGES_TIME]
        if len(recent) < MOST_CHANGES:
            return None
        return min(recent) + CHANGES_TIME

    def is_reached(self, source: Source) -> bool:
        """Return whether a rule brought too many changes within an hour."""
        return self._ends_at(source) is not None

    @callback
    def ignores(self, source: Source, name: str) -> bool:
        """Return whether a rule that fires now is ignored. `name` is for the log."""
        until = self._ends_at(source)
        if until is None:
            return False
        self._log(source, name, until)
        if self._ignored.get(source) != until:
            self._ignored[source] = until
            self._plan_end(source, until)
            self._listeners.tell(source[0])
        return True

    def _log(self, source: Source, name: str, until: datetime) -> None:
        """Say it once, and again only if the rule was quiet for an hour."""
        now = dt_util.utcnow()
        last = self._logged_at.get(source)
        self._logged_at[source] = now
        if last is not None and abs(now - last) < CHANGES_TIME:
            return
        LOGGER.warning(
            'The rule "%s" changed the display "%s" %d times within an hour. Studio '
            "ignores it until %s, to spare the battery",
            name,
            display_name(self._hass, source[0]) or source[0],
            MOST_CHANGES,
            dt_util.as_local(until).strftime("%H:%M"),
        )

    def ignored_until(self, source: Source) -> datetime | None:
        """Return until when a rule is ignored that fired too often, else None."""
        return self._ignored.get(source)

    def _plan_end(self, source: Source, until: datetime) -> None:
        self._stop_timer(source)

        @callback
        def end(_now: datetime) -> None:
            del self._timers[source]
            self._ignored.pop(source, None)
            self._listeners.tell(source[0])

        self._timers[source] = async_call_later(
            self._hass,
            until - dt_util.utcnow(),
            HassJob(end, cancel_on_shutdown=True),
        )

    def _stop_timer(self, source: Source) -> None:
        if (cancel := self._timers.pop(source, None)) is not None:
            cancel()

    @callback
    def close(self) -> None:
        """Leave no timer. The changes still count if Studio is loaded again."""
        for source in list(self._timers):
            self._stop_timer(source)
        self._ignored.clear()
