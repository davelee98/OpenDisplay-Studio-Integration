"""Hear when an entity that a picture shows changes, unless a send can do that."""

from __future__ import annotations

import re
from datetime import timedelta
from typing import TYPE_CHECKING, Final

from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import TrackStates, async_track_state_change_filtered
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .devices import OPENDISPLAY_DOMAIN
from .private_attributes import HIDDEN_ATTRIBUTES, without_addresses

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable
    from datetime import datetime

    from homeassistant.core import (
        Event,
        EventStateChangedData,
        HomeAssistant,
        State,
    )

    from .expressions import Resolution

# How long an entity has to be unavailable before a display shows that. An integration
# that is loaded again takes less.
UNAVAILABLE_TIME: Final = timedelta(minutes=5)
# The entities of OpenDisplay that never change because a picture was sent: what sensors
# on the display measure, and what somebody does with it. Its image, "Update pending",
# "Last seen", signal, battery and the temperature of its chip do, in one integration or
# the other. A list of those would miss the next one, and a display that refreshes
# itself without end empties its battery.
INDEPENDENT_KEYS: Final = re.compile(r"-(?:sht40|button|touch)_\w+$")
# Their attributes say nothing about the picture. A new one is a new state of an image.
# They can also have addresses that are new every few minutes.
PICTURE_DOMAINS: Final = frozenset({"camera", "image"})


def may_follow_from_a_send(hass: HomeAssistant, entity_id: str) -> bool:
    """
    Return whether sending a picture can change this entity.

    Such a change never makes a picture due, or the display would refresh for ever. It
    is shown with the next refresh.
    """
    entry = er.async_get(hass).async_get(entity_id)
    if entry is None:
        return False
    if entry.platform == DOMAIN:
        return True
    return (
        entry.platform == OPENDISPLAY_DOMAIN
        and INDEPENDENT_KEYS.search(entry.unique_id) is None
    )


def _shown_attributes(state: State) -> dict[str, object]:
    is_picture = state.domain in PICTURE_DOMAINS
    return {
        key: without_addresses(value) if is_picture else value
        for key, value in state.attributes.items()
        if key not in HIDDEN_ATTRIBUTES
    }


def looks_different(old: State | None, new: State | None) -> bool:
    """Return whether a picture of the entity can look different after a change."""
    if old is None or new is None:
        return old is not new
    if old.state != new.state:
        return True
    return _shown_attributes(old) != _shown_attributes(new)


def _is_away(state: State | None) -> bool:
    return state is None or state.state == STATE_UNAVAILABLE


class ShownEntities:
    """Tells of changes to the entities that the last picture of a display used."""

    def __init__(
        self,
        hass: HomeAssistant,
        note_change: Callable[[str], None],
        look_again: Callable[[], None],
    ) -> None:
        """
        Listen to nothing yet.

        `note_change` hears which entity makes that the picture may be out of date, and
        `look_again` that this may become so later.
        """
        self._hass = hass
        self._note_change = note_change
        self._look_again = look_again
        self._shown = TrackStates(all_states=False, entities=set(), domains=set())
        self._tracker = async_track_state_change_filtered(
            hass, self._shown, self._note_event
        )
        # Since when entities are away. The picture shows the last state until then.
        self._away_since: dict[str, datetime] = {}

    def stop(self) -> None:
        """Listen to nothing any more."""
        self._tracker.async_remove()
        self._away_since.clear()

    def show(self, needs: Resolution, begun_at: datetime) -> None:
        """
        Listen to what a picture needs whose drawing began at `begun_at`.

        What it needs is known only after that. So a change of an entity that nobody
        listened to is looked up now.
        """
        shown = TrackStates(
            all_states=needs.all_states,
            entities={entity_id.lower() for entity_id in needs.entities},
            domains={domain.lower() for domain in needs.domains},
        )
        missed = [
            state
            for state in self._states_of(shown)
            if state.last_updated >= begun_at and not self._hears(state)
        ]
        self._shown = shown
        self._tracker.async_update_listeners(shown)
        self._away_since = {
            entity_id: since
            for entity_id, since in self._away_since.items()
            if shown.all_states
            or entity_id in shown.entities
            or entity_id.partition(".")[0] in shown.domains
        }
        changed = (s.entity_id for s in missed if self._was_missed(s, begun_at))
        if (entity_id := next(changed, None)) is not None:
            self._note_change(entity_id)

    def _hears(self, state: State) -> bool:
        shown = self._shown
        return (
            shown.all_states
            or state.entity_id in shown.entities
            or state.domain in shown.domains
        )

    def _states_of(self, shown: TrackStates) -> Iterable[State]:
        states = self._hass.states
        if shown.all_states:
            return states.async_all()
        found = (states.get(entity_id) for entity_id in shown.entities)
        in_domains = states.async_all(shown.domains) if shown.domains else []
        return [*(state for state in found if state is not None), *in_domains]

    def _was_missed(self, state: State, begun_at: datetime) -> bool:
        """Return whether a change during the drawing makes the picture due."""
        if may_follow_from_a_send(self._hass, state.entity_id):
            return False
        if _is_away(state):
            self._away_since.setdefault(state.entity_id, state.last_updated)
            return False
        # The attributes of before are not known here, and those of an image or a camera
        # can change by themselves. So only its state counts.
        is_picture = state.domain in PICTURE_DOMAINS
        return not is_picture or state.last_changed >= begun_at

    @callback
    def _note_event(self, event: Event[EventStateChangedData]) -> None:
        entity_id = event.data["entity_id"]
        old, new = event.data["old_state"], event.data["new_state"]
        if not looks_different(old, new) or may_follow_from_a_send(
            self._hass, entity_id
        ):
            return
        if not _is_away(new):
            self._away_since.pop(entity_id, None)
            self._note_change(entity_id)
        elif not _is_away(old):
            self._away_since[entity_id] = dt_util.utcnow()
            self._look_again()

    def next_away_at(self) -> datetime | None:
        """Return when the next entity has been away for long enough to be shown so."""
        moments = self._away_since.values()
        return min(moments) + UNAVAILABLE_TIME if moments else None

    def take_away(self, now: datetime) -> list[str]:
        """Return each entity once that has been away for long enough."""
        away = [
            entity_id
            for entity_id, since in self._away_since.items()
            # The clock may have gone back meanwhile.
            if abs(now - since) >= UNAVAILABLE_TIME
        ]
        for entity_id in away:
            del self._away_since[entity_id]
        return away
