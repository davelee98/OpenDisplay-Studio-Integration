"""
The dashboards that take turns on a display, and whose turn it is.

Which one that is follows from the clock, from the place in the list that Studio
remembers and from what is told here: when a dashboard arrived, and which ones can be
shown. So nothing has to happen at each turn, and after a stop of Home Assistant the
list has gone on.

It knows nothing of Home Assistant, so it can be tested as a table. Where the place is
kept is in `list_places.py`.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final, NamedTuple
from uuid import uuid4

from .delivery_record import stored_time
from .validation import (
    MAX_ID_LENGTH,
    DashboardValidationError,
    fail,
    integer,
    string,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Sequence
    from datetime import datetime

    from .rules import Move

# How many dashboards can take turns.
LIST_LENGTH: Final = (2, 20)
# How long one of them can be shown, in minutes.
TURN_MINUTES: Final = (1, 7 * 24 * 60)
ENTRY_KEYS: Final = frozenset({"id", "dashboardId", "minutes"})
PLACE_KEYS: Final = frozenset({"entryId", "since", "hasArrived"})


@dataclass(frozen=True, slots=True)
class ListEntry:
    """A dashboard in the list. The same one may be there more than once."""

    id: str
    dashboard_id: str
    # How long it is shown. None if it stays until something moves on.
    minutes: int | None
    # What a newer Studio stored beside that.
    more: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        """Return it as it is stored and as the panel gets it."""
        return {
            **self.more,
            "id": self.id,
            "dashboardId": self.dashboard_id,
            "minutes": self.minutes,
        }


class StoredList(NamedTuple):
    """The entries that can be used, and what is wrong with the others."""

    entries: tuple[ListEntry, ...] = ()
    errors: tuple[str, ...] = ()


def _parse_entry(name: str, value: object, entry_id: str | None = None) -> ListEntry:
    if not isinstance(value, dict):
        fail(f"{name} must be an object")
    if "minutes" not in value:
        fail(f"{name}.minutes must be a number, or null for no end")
    minutes = value["minutes"]
    return ListEntry(
        entry_id or string(value.get("id"), f"{name}.id", MAX_ID_LENGTH),
        string(value.get("dashboardId"), f"{name}.dashboardId", MAX_ID_LENGTH),
        None if minutes is None else integer(minutes, f"{name}.minutes", *TURN_MINUTES),
        {key: value[key] for key in value if key not in ENTRY_KEYS},
    )


def parse_list(display: str, value: object) -> StoredList:
    """Return the stored list of a display. An entry that is damaged harms no other."""
    if value is None:
        return StoredList()
    if not isinstance(value, list) or not value:
        return StoredList(errors=(f"{display}: list must have dashboards",))
    entries: dict[str, ListEntry] = {}
    errors = []
    for index, one in enumerate(value):
        name = f"{display}: list[{index}]"
        try:
            entry = _parse_entry(name, one)
            if entry.id in entries:
                fail(f"{name}.id belongs to another entry")
        except DashboardValidationError as err:
            errors.append(str(err))
        else:
            entries[entry.id] = entry
    return StoredList(tuple(entries.values()), tuple(errors))


def changed_list(
    display: str, value: object, known: Iterable[ListEntry]
) -> tuple[ListEntry, ...]:
    """
    Return the list that a user made, or raise what is wrong with it.

    An entry that has the ID of a known one is that one. All others get an ID here.
    """
    fewest, most = LIST_LENGTH
    if not isinstance(value, list) or not fewest <= len(value) <= most:
        fail(f"{display}: list must have {fewest} to {most} dashboards")
    left = {entry.id: entry for entry in known}
    entries = []
    for index, one in enumerate(value):
        entry_id = one.get("id") if isinstance(one, dict) else None
        old = left.pop(entry_id, None) if isinstance(entry_id, str) else None
        entry = _parse_entry(
            f"{display}: list[{index}]", one, old.id if old else uuid4().hex
        )
        entries.append(replace(entry, more=old.more if old else {}))
    return tuple(entries)


@dataclass(frozen=True, slots=True)
class Place:
    """Whose turn it is, and since when."""

    entry_id: str
    # When its first picture arrived. Until then when its turn was due, or if that is
    # later, when the shortest interval lets it go out.
    since: datetime
    has_arrived: bool = False
    # Whether the user wanted this one now. It is not stored.
    is_chosen: bool = False
    # Where a rule went to reach this one, and the name of the rule. Not stored either.
    moved_by: tuple[Move, str] | None = None
    # What a newer Studio stored beside that.
    more: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        """Return it as it is stored."""
        return {
            **self.more,
            "entryId": self.entry_id,
            "since": self.since.isoformat(),
            "hasArrived": self.has_arrived,
        }

    def moved_to(self, entry_id: str, at: datetime) -> Place:
        """Return the place of an entry whose turn begins."""
        return Place(entry_id, at, more=self.more)


def restored_place(value: object) -> Place | None:
    """Return a stored place, or None if it is damaged."""
    if not isinstance(value, dict):
        return None
    entry_id, since = value.get("entryId"), stored_time(value.get("since"))
    if not isinstance(entry_id, str) or since is None:
        return None
    more = {key: value[key] for key in value if key not in PLACE_KEYS}
    return Place(entry_id, since, value.get("hasArrived") is True, more=more)


def _index(entries: Sequence[ListEntry], entry_id: str) -> int | None:
    ids = [entry.id for entry in entries]
    return ids.index(entry_id) if entry_id in ids else None


def _from(entries: Sequence[ListEntry], index: int) -> list[ListEntry]:
    """Return all entries in their order, but beginning with this one."""
    return [*entries[index:], *entries[:index]]


def _end(entry: ListEntry, since: datetime) -> datetime | None:
    if entry.minutes is None:
        return None
    return since + timedelta(minutes=entry.minutes)


def place_at(
    entries: Sequence[ListEntry],
    place: Place | None,
    now: datetime,
    can_show: Callable[[str], bool],
    *,
    longest_wait: timedelta = timedelta(),
) -> Place:
    """
    Return the place in a list at a moment, given an earlier one.

    A dashboard that cannot be shown has no time of its own. If none can, the place
    stays. Without an earlier place the list begins with its first dashboard.

    `longest_wait` is how far ahead the time of a dashboard may begin that has not
    arrived yet. What lies further ahead became so because the clock went back, and then
    the time begins now.
    """
    index = None if place is None else _index(entries, place.entry_id)
    if place is None or index is None:
        first = next((one for one in entries if can_show(one.dashboard_id)), entries[0])
        return Place(first.id, now)
    latest = now if place.has_arrived else now + longest_wait
    if place.since > latest:
        place = replace(place, since=latest)
    shown = [one for one in _from(entries, index) if can_show(one.dashboard_id)]
    if not shown:
        return place
    if shown[0].id != place.entry_id:
        place = place.moved_to(shown[0].id, now)
    return _after_turns(shown, place, now)


def _after_turns(shown: list[ListEntry], place: Place, now: datetime) -> Place:
    """
    Let turns pass until now. The first entry of `shown` is the one of the place.

    If the next entry has the same dashboard, that one has arrived already.
    """
    is_single = len({one.dashboard_id for one in shown}) == 1
    minutes = [one.minutes for one in shown if one.minutes is not None]
    if len(minutes) == len(shown):
        # Home Assistant may have been off for a month.
        lap = timedelta(minutes=sum(minutes))
        laps = max((now - place.since) // lap, 0)
        if laps:
            since = place.since + laps * lap
            has_arrived = place.has_arrived and is_single
            place = replace(
                place.moved_to(place.entry_id, since), has_arrived=has_arrived
            )
    for entry, following in zip(shown, [*shown[1:], shown[0]], strict=True):
        end = _end(entry, place.since)
        if end is None or end > now:
            break
        goes_on = place.has_arrived and entry.dashboard_id == following.dashboard_id
        place = replace(place.moved_to(following.id, end), has_arrived=goes_on)
    return place


def turn_ends_at(
    entries: Sequence[ListEntry], place: Place, can_show: Callable[[str], bool]
) -> datetime | None:
    """Return when it is the turn of another entry, or None if nobody knows."""
    index = _index(entries, place.entry_id)
    if index is None:
        return None
    others = [one for one in entries if one.id != place.entry_id]
    if not any(can_show(one.dashboard_id) for one in others):
        return None
    return _end(entries[index], place.since)


def dashboard_ends_at(
    entries: Sequence[ListEntry], place: Place, can_show: Callable[[str], bool]
) -> datetime | None:
    """Return when it is the turn of another dashboard, or None if nobody knows."""
    index = _index(entries, place.entry_id)
    if index is None:
        return None
    here, end = entries[index].dashboard_id, place.since
    shown = [one for one in _from(entries, index) if can_show(one.dashboard_id)]
    if all(one.dashboard_id == here for one in shown):
        return None
    for one in shown:
        if one.dashboard_id != here:
            break
        next_end = _end(one, end)
        if next_end is None:
            return None
        end = next_end
    return end


def place_after_change(
    old: Sequence[ListEntry], new: Sequence[ListEntry], place: Place, now: datetime
) -> Place:
    """
    Return the place in a list that the user changed.

    The entry of now stays, wherever it is. If it was removed, it is the turn of the one
    that took its place in the order.
    """
    before, after = _index(old, place.entry_id), _index(new, place.entry_id)
    if after is None:
        index = before if before is not None and before < len(new) else 0
        return replace(place.moved_to(new[index].id, now), is_chosen=True)
    if before is not None and old[before].dashboard_id != new[after].dashboard_id:
        return replace(place.moved_to(place.entry_id, now), is_chosen=True)
    return place


def next_with(
    entries: Sequence[ListEntry], place: Place, dashboard_id: str
) -> ListEntry | None:
    """Return the entry that shows a dashboard next, the one of now included."""
    index = _index(entries, place.entry_id) or 0
    following = _from(entries, index)
    return next((one for one in following if one.dashboard_id == dashboard_id), None)


def entry_beside(
    entries: Sequence[ListEntry],
    place: Place,
    move: Move,
    can_show: Callable[[str], bool],
) -> ListEntry | None:
    """
    Return the next or the previous entry, or None if there is nothing else to show.

    After the last one comes the first. An entry with the same dashboard as the one of
    now is passed over too, because nobody would see that anything happened.
    """
    index = _index(entries, place.entry_id)
    if index is None:
        return None
    here, *others = _from(entries, index)
    if move == "previous":
        others.reverse()
    return next(
        (
            one
            for one in others
            if one.dashboard_id != here.dashboard_id and can_show(one.dashboard_id)
        ),
        None,
    )
