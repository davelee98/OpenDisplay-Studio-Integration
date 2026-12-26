"""
Where the list of dashboards of each display stands.

It draws and sends nothing. `RunningRules` asks it which dashboard is the normal one,
looks again when the next turn is due, and keeps the places in its file.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final, NamedTuple, cast

from homeassistant.core import callback
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .dashboard_list import (
    ListEntry,
    Place,
    dashboard_ends_at,
    entry_beside,
    next_with,
    place_after_change,
    place_at,
    restored_place,
    turn_ends_at,
)
from .listeners import Listeners
from .send_checks import dashboard_problem

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

    from . import OpenDisplayStudioData
    from .rules import Move
    from .schedules import Schedule


# How soon to look again at a turn that is held beyond its end. Mostly somebody tells
# before when that is over, but not of an upload that never ends.
HELD_TIME: Final = timedelta(seconds=10)


class _Known(NamedTuple):
    """What decides about the turns of a list, as of the last look."""

    schedule: Schedule
    # The dashboards of it that can be shown.
    can_show: frozenset[str]

    @property
    def entries(self) -> tuple[ListEntry, ...]:
        """The entries. Nothing moves on while the display is not kept up to date."""
        entries = self.schedule.entries
        if self.schedule.is_automatic:
            return entries
        return tuple(replace(entry, minutes=None) for entry in entries)


class ListPlaces:
    """
    Knows whose turn it is on each display whose normal dashboard is a list.

    A place belongs to an owner, which is the display itself so far. When something
    arrived is told by the caller.
    """

    def __init__(
        self,
        hass: HomeAssistant,
        save: Callable[[], None],
        save_sometimes: Callable[[], None],
    ) -> None:
        """
        Know of no place.

        `save` is called when the user moved a list, and `save_sometimes` when it went
        on by itself. That also follows from an older place.
        """
        self._hass = hass
        self._save = save
        self._save_sometimes = save_sometimes
        self._places: dict[str, Place] = {}
        self._known: dict[str, _Known] = {}
        # Since when the time stands still of a turn that waits for its first picture.
        self._held_since: dict[str, datetime] = {}
        # Those for which another dashboard may be shown than at the last look.
        self._outdated: set[str] = set()
        # Whether a list that has no place was only just made.
        self._is_begun = False
        self._listeners = Listeners[str]("Could not tell whose turn it is")

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """
        Call `listener` with a display when it is the turn of another entry.

        Also while a rule shows something else there. Returns what stops this.
        """
        return self._listeners.add(listener)

    def restore(self, owner: str, stored: object) -> bool:
        """Take in a stored place. Return false if it is damaged."""
        place = restored_place(stored)
        if place is not None:
            self._places[owner] = place
        return place is not None

    def stored(self, owner: str) -> dict[str, Any] | None:
        """Return the place as it is stored, or None if there is none."""
        place = self._places.get(owner)
        return place.as_dict() if place else None

    @callback
    def begin(self) -> None:
        """Take what has no place from now on for a list that the user just made."""
        self._is_begun = True

    @callback
    def forget(self, owner: str) -> None:
        """Forget the place on a display that was removed."""
        self._places.pop(owner, None)
        self._known.pop(owner, None)
        self._held_since.pop(owner, None)

    @callback
    def note_dashboards(self) -> None:
        """Find out again at the next look which dashboards can be shown."""
        self._outdated.update(self._known)

    def dashboard_id(self, owner: str) -> str | None:
        """Return the dashboard whose turn it is now, or None without a list."""
        found = self._now(owner)
        return found and _dashboard_of(*found)

    def _now(self, owner: str) -> tuple[_Known, Place] | None:
        """Return the place at this moment. None if no list is in use."""
        schedule = self._studio.schedules.get(owner)
        if schedule is None or not schedule.uses_list:
            return None
        known, place = self._known.get(owner), self._places.get(owner)
        if known is not None and place is not None:
            # What was known until now decides about the turns until now.
            place = self._moved(owner, known, place)
            if known.schedule is schedule and owner not in self._outdated:
                return known, place
            place = _after_change(known.schedule, schedule, place)
        dashboard_ids = {entry.dashboard_id for entry in schedule.entries}
        can_show = frozenset(
            dashboard_id
            for dashboard_id in dashboard_ids
            if dashboard_problem(self._hass, dashboard_id, owner) is None
        )
        known = _Known(schedule, can_show)
        now = self._moved(owner, known, place)
        is_new = place is None and self._is_begun
        return known, replace(now, is_chosen=True) if is_new else now

    def _moved(self, owner: str, known: _Known, place: Place | None) -> Place:
        now = dt_util.utcnow()
        held_since = self._held_since.get(owner)
        if place is not None and not place.has_arrived and held_since is not None:
            now = min(now, max(held_since, place.since))
        return place_at(
            known.entries,
            place,
            now,
            known.can_show.__contains__,
            longest_wait=self._studio.schedules.minimum_interval(owner),
        )

    def is_over(self, owner: str) -> bool:
        """Return whether something moved the place since the last look."""
        found = self._now(owner)
        return (found and found[1]) != self._places.get(owner)

    @callback
    def look(self, owner: str) -> None:
        """Take in the turns that passed, and what the user changed."""
        before, found = self._places.get(owner), self._now(owner)
        self._outdated.discard(owner)
        if found is None:
            self.forget(owner)
            place = None
        else:
            self._known[owner], place = found
            self._places[owner] = place
        if before == place:
            return
        is_same = before and place and before.entry_id == place.entry_id
        if place is None or (place.is_chosen and not is_same):
            self._save()
        else:
            self._save_sometimes()
        if not is_same:
            self._listeners.tell(owner)

    @callback
    def go_to(self, owner: str, dashboard_id: str) -> bool:
        """
        Begin the turn of a dashboard that somebody chose.

        Returns false if no list is in use, or if it is not in that.
        """
        found = self._now(owner)
        if found is None:
            return False
        known, place = found
        entry = next_with(known.entries, place, dashboard_id)
        if entry is None:
            return False
        chosen = place.moved_to(entry.id, dt_util.utcnow())
        self._known[owner] = known
        self._places[owner] = replace(chosen, is_chosen=True)
        self._save()
        self._listeners.tell(owner)
        return True

    @callback
    def move(self, owner: str, move: Move, rule_name: str) -> bool | None:
        """
        Begin the turn of the dashboard beside the one of now, because of a rule.

        Returns false if it stays, because no other one can be shown. None if there is
        nothing at all to show, or if no list is in use.
        """
        found = self._now(owner)
        if found is None:
            return None
        known, place = found
        can_show = known.can_show.__contains__
        if not can_show(_dashboard_of(known, place) or ""):
            return None
        entry = entry_beside(known.entries, place, move, can_show)
        if entry is None:
            return False
        moved = place.moved_to(entry.id, dt_util.utcnow())
        self._known[owner] = known
        self._places[owner] = replace(moved, moved_by=(move, rule_name))
        self._save()
        self._listeners.tell(owner)
        return True

    @callback
    def note_shown(
        self, owner: str, dashboard_id: str, moment: datetime | None = None
    ) -> None:
        """
        Note that the first picture of a turn is there, from when its time counts.

        Without a moment nothing more is to be done for it, and its time counts as
        before. What is of another turn is ignored.
        """
        place, known = self._places.get(owner), self._known.get(owner)
        if (
            place is not None
            and known is not None
            and not place.has_arrived
            and _dashboard_of(known, place) == dashboard_id
        ):
            since = moment or min(place.since, dt_util.utcnow())
            self._places[owner] = replace(place, since=since, has_arrived=True)
            self._save_sometimes()

    @callback
    def note_wait(self, owner: str, until: datetime) -> None:
        """
        Let the time of a turn begin only when its first picture may go out.

        Else it could be over by then, and the dashboard would be left out.
        """
        place = self._places.get(owner)
        if place is not None and not place.has_arrived and until > place.since:
            self._places[owner] = replace(place, since=until)

    @callback
    def hold(self, owner: str, *, is_held: bool) -> bool:
        """
        Let the time of a turn stand still that waits for its first picture, or go on.

        So nobody has to know how it ended, and a display that fails does not stop the
        list for good. Return whether that changes when the turn is over.
        """
        since, now = self._held_since.get(owner), dt_util.utcnow()
        if is_held is (since is not None):
            return False
        place, is_waiting = self._places.get(owner), self.is_waiting(owner)
        if since is None:
            self._held_since[owner] = now
            return is_waiting
        del self._held_since[owner]
        if place is not None:
            self.note_wait(owner, place.since + (now - max(since, place.since)))
        return is_waiting

    def _is_held(self, owner: str) -> bool:
        return self.is_waiting(owner) and owner in self._held_since

    def is_waiting(self, owner: str) -> bool:
        """Return whether a turn has begun, and its first picture is not there yet."""
        place = self._places.get(owner)
        return place is not None and not place.has_arrived

    def outstanding(self, owner: str) -> Place | None:
        """Return the place if the display has to get the dashboard whose turn it is."""
        place, known = self._places.get(owner), self._known.get(owner)
        if place is None or known is None or not known.schedule.is_automatic:
            return None
        return None if place.has_arrived else place

    def next_dashboard_at(self, owner: str) -> datetime | None:
        """
        Return when it is the turn of another dashboard, or None if nobody knows.

        That is so too as long as the one of now has not arrived.
        """
        place, known = self._places.get(owner), self._known.get(owner)
        if place is None or known is None or not place.has_arrived:
            return None
        return dashboard_ends_at(known.entries, place, known.can_show.__contains__)

    def next_turn_at(self, owner: str) -> datetime | None:
        """Return when it is the turn of another entry, or None if nobody knows."""
        place, known = self._places.get(owner), self._known.get(owner)
        if place is None or known is None:
            return None
        return turn_ends_at(known.entries, place, known.can_show.__contains__)

    def next_turns(self) -> list[datetime]:
        """Return when to look at the turns of now again, as far as that is known."""
        ends = []
        for owner in self._places:
            end = self.next_turn_at(owner)
            if end is not None:
                is_held = end <= dt_util.utcnow() and self._is_held(owner)
                ends.append(dt_util.utcnow() + HELD_TIME if is_held else end)
        return ends

    def describe(self, owner: str) -> dict[str, Any]:
        """Return what the panel is told about the list of a display, if it has one."""
        found = self._now(owner)
        if found is None:
            return {}
        known, place = found
        end = turn_ends_at(known.entries, place, known.can_show.__contains__)
        # Nobody knows until when a turn is held.
        is_known = end is not None and not self._is_held(owner)
        ends_at = {"endsAt": end.isoformat()} if end and is_known else {}
        return {"turn": {"entryId": place.entry_id, **ends_at}}


def _dashboard_of(known: _Known, place: Place) -> str | None:
    entries = known.schedule.entries
    return next((one.dashboard_id for one in entries if one.id == place.entry_id), None)


def _after_change(old: Schedule, new: Schedule, place: Place) -> Place:
    """Return the place after the user changed the schedule."""
    now = dt_util.utcnow()
    if new.is_automatic and not old.is_automatic:
        # The time stood still, and the dashboard of now gets all of it.
        place = replace(place.moved_to(place.entry_id, now), is_chosen=True)
    return place_after_change(old.entries, new.entries, place, now)
