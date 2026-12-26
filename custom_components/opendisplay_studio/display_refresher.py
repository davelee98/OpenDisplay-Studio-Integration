"""Keep one display up to date with the dashboard that the user chose for it."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, Final, Literal, NamedTuple, cast

from homeassistant.core import callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.event import async_call_later
from homeassistant.util import dt as dt_util

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER, LONGEST_TIMER
from .delivery_record import Delivery
from .devices import display_name
from .refresh_entities import ShownEntities
from .refresh_rules import BEGINNINGS, Due, RefreshState
from .rendering import OdlRenderError
from .send_checks import check_display, ready_dashboard
from .send_history import Cause
from .send_rules import SENDING_LIMIT, Paused, Send, Wait, is_stuck
from .sending import (
    UNCHANGED,
    SendRequest,
    async_send_dashboard,
    decision_for,
    traceback_without_addresses,
    without_addresses,
)

if TYPE_CHECKING:
    import asyncio
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

    from . import OpenDisplayStudioData
    from .compiler import CompiledDashboard
    from .due_changes import Change
    from .running_rules import RunningRules
    from .send_rules import Origin, WaitReason
    from .sending import Outcome

    type HoldReason = Literal[
        "dashboard_broken",
        "dashboard_draft",
        "dashboard_missing",
        "display_size",
        "display_unavailable",
    ]
    type RefreshReason = (
        WaitReason
        | HoldReason
        | Literal["other_display", "paused", "retry", "starting"]
    )

# A display that was away for this long is tried again as soon as it is back. One that
# is only loaded again may do so because of the picture, and must not begin a loop.
AWAY_TIME: Final = timedelta(minutes=1)
# What the checks of the action say, for those that have another name here.
HOLD_REASONS: Final = {
    "dashboard_unknown": "dashboard_missing",
    "display_unknown": "display_unavailable",
}


class Waiting(NamedTuple):
    """Why a display does not get its next picture yet."""

    reason: RefreshReason
    dashboard_id: str
    # The earliest time as far as anybody knows. None if something has to happen first.
    send_at: datetime | None = None


class _NotSentError(Exception):
    """The picture was drawn, but the display did not get it."""

    def __init__(self, reason: HomeAssistantError) -> None:
        super().__init__()
        self.reason = reason


def _is_hurried(change: Change | None) -> bool:
    return change is not None and change.is_hurried


def _origin_of(change: Change | None) -> Origin:
    """Return how the dashboard goes out: as a change of it, or only its content."""
    if change is None:
        return "refresh"
    if _is_hurried(change):
        return "switch"
    return "turn" if change.is_turn else "rule"


class DisplayRefresher:
    """
    Sends the dashboard of a display again when it may look different.

    It decides nothing about other sends. It asks `decide` like they do, waits for its
    turn, and draws with the data of then.
    """

    def __init__(
        self,
        hass: HomeAssistant,
        device_id: str,
        dashboard_id: str,
        cause: Cause,
        tell: Callable[[], None],
    ) -> None:
        """Be due at once. `tell` hears each time that `waiting` changes."""
        self._hass = hass
        self._studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
        self._device_id = device_id
        self._dashboard_id = dashboard_id
        self._tell = tell
        self.waiting: Waiting | None = None
        self._state = RefreshState()
        self._state.note_change(dt_util.utcnow(), cause)
        self._entities = ShownEntities(hass, self._note_change, self.look_again)
        self._version = self._current_version()
        self._cancel_timer: CALLBACK_TYPE | None = None
        self._task: asyncio.Task[None] | None = None
        # While a drawing for this display goes on, or its upload.
        self._begun_at: datetime | None = None
        # The picture that OpenDisplay keeps for the display, see `Delivery.generation`.
        self._queued: int | None = None
        self._away_since: datetime | None = None
        self._is_resting = False
        # The last change of the dashboard that was taken in, and whether it was still
        # to do at the last look.
        self._change_number: int | None = None
        self._had_change = False
        # Whether the content is refreshed too, and not only a change of the dashboard.
        self.is_automatic = True

    @property
    def dashboard_id(self) -> str:
        """Which dashboard the display is kept up to date with."""
        return self._dashboard_id

    @property
    def waits_for_others(self) -> bool:
        """Whether only other displays keep a picture away that has not failed."""
        reason = self.waiting.reason if self.waiting else None
        return reason == "other_display" and not self._state.failures

    @callback
    def take_over_failures(self, before: DisplayRefresher) -> None:
        """
        Go on with the failures of the display after another refresher.

        No turn passes while an attempt can still succeed. So one that goes on has just
        failed, and only the one before does not know it yet.
        """
        self._state.take_over_failures(before._state)
        if before._begun_at is not None:
            self._state.note_earlier_failure(dt_util.utcnow())

    @property
    def drawn_at(self) -> datetime | None:
        """When Studio last began to draw for the display."""
        return self._state.drawn_at

    @drawn_at.setter
    def drawn_at(self, moment: datetime | None) -> None:
        self._state.drawn_at = moment

    @callback
    def note_automatic(self, *, is_automatic: bool) -> None:
        """Take in whether the user wants the content to be refreshed."""
        was_automatic, self.is_automatic = self.is_automatic, is_automatic
        if is_automatic and not was_automatic:
            self._state.begin_again(dt_util.utcnow(), Cause("chosen"))

    @callback
    def rest(self) -> None:
        """Send nothing while a rule shows another dashboard. Only note what changes."""
        self._is_resting = True
        self._stop_timer()
        self._stop_drawing()
        self._wait(None)

    @callback
    def wake(self) -> None:
        """
        Show this dashboard again.

        Unless `RunningRules` asks for it, it goes out only if something changed.
        """
        self._is_resting = False
        # A return is another one than before, so earlier failures do not delay it.
        self._had_change = False

    @callback
    def stop(self) -> None:
        """Send nothing any more. An upload that has begun goes on."""
        self._stop_timer()
        self._entities.stop()
        self._stop_drawing()

    def _stop_drawing(self) -> None:
        if self._task is not None:
            self._task.cancel()

    def _current_version(self) -> tuple[object, object]:
        """Return what changes when the dashboard is saved or Inklets are reloaded."""
        dashboard = self._studio.dashboards.get(self._dashboard_id)
        return (dashboard and dashboard.get("updatedAt"), self._studio.widgets)

    @callback
    def note_dashboards(self) -> None:
        """Draw anew if the dashboard was saved, or the Inklets were loaded again."""
        version = self._current_version()
        if version != self._version:
            was_saved = version[0] != self._version[0]
            self._version = version
            self.draw_anew(Cause("saved" if was_saved else "reloaded"))
        else:
            self.look_again()

    @callback
    def draw_anew(self, cause: Cause) -> None:
        """Be due, because the user changed what the picture is made of."""
        self._state.forget_failures()
        self._state.note_change(dt_util.utcnow(), cause)
        # What is being drawn is out of date already.
        self._stop_drawing()
        self.look_again()

    def _note_change(self, entity_id: str) -> None:
        """Note that an entity changed that the picture shows."""
        was_changed = self._state.changed_at is not None
        self._state.note_change(dt_util.utcnow(), Cause("entity", entity_id))
        if not was_changed:
            self.look_again()

    @callback
    def note_sent(
        self, compiled: CompiledDashboard, begun_at: datetime, outcome: Outcome
    ) -> None:
        """Note how a send of the saved dashboard to this display ended, by anybody."""
        if not self._is_shown(outcome):
            return
        self._state.note_sent(begun_at, compiled.next_change_at)
        self._entities.show(compiled.dependencies, begun_at)
        picture = outcome if isinstance(outcome, Delivery) else None
        if not self._is_resting:
            self._rules.note_shown(self._device_id, picture)
        if picture is not None and picture.status == "queued":
            self._queued = picture.generation
        else:
            self._queued = None
            self._state.forget_failures()
        self.look_again()

    def _is_shown(self, outcome: Outcome) -> bool:
        """Return whether the display has the picture or gets it, as far as is known."""
        if outcome == UNCHANGED:
            return True
        if not isinstance(outcome, Delivery):
            return False
        if outcome.status != "unconfirmed" or outcome.counts_from is not None:
            return True
        # It was stopped halfway. The picture of another sender stays for now, but after
        # one of Studio the usual dashboard comes back.
        return self._is_latest(outcome)

    def _is_latest(self, delivery: Delivery) -> bool:
        """Return whether Studio sent nothing else to the display since."""
        latest = self._studio.sent_pictures.latest(self._device_id)
        return latest is None or latest.generation == delivery.generation

    @callback
    def note_delivery(self, delivery: Delivery) -> None:
        """Note how the wait of a picture for the sleeping display ended."""
        self._note_end_of_wait(delivery)
        # It may also have been the picture of somebody else that this waited for.
        self.look_again()

    def _note_end_of_wait(self, picture: Delivery | None) -> None:
        if picture is None or picture.generation != self._queued:
            return
        if picture.status == "queued":
            return
        self._queued = None
        # The picture of another sender that replaced it is no failure.
        was_lost = picture.status == "dropped" and picture.reason != "replaced"
        if picture.status == "delivered":
            self._state.forget_failures()
        elif was_lost and self._is_latest(picture):
            self._state.note_failure(dt_util.utcnow())

    @callback
    def look_again(self) -> None:
        """Draw and send the dashboard if it is due and may go now, else wait."""
        self._stop_timer()
        # Others may hear of a lost picture before this does, and look here.
        self._note_end_of_wait(self._studio.sent_pictures.latest(self._device_id))
        if self._is_resting:
            return
        now = dt_util.utcnow()
        if not self._is_wanted():
            # `AutoRefresh` hears of it. A clock that was set ahead ends a rule before
            # the timer does.
            self._look_at(now + LONGEST_TIMER)
            self._rules.end_what_is_over(self._device_id)
            return
        if self._begun_at is not None:
            if not is_stuck(now, self._begun_at):
                self._look_at(self._begun_at + SENDING_LIMIT)
                return
            # Waiting longer each time leaves the turns to the other displays.
            begun_at, self._begun_at = self._begun_at, None
            self._studio.update_problems.note_failure(
                self._device_id, begun_at, "not_ended"
            )
            self._note_failure(
                "The last attempt did not end in time", is_of_display=True
            )
        if self._studio.pauses.current(self._device_id) is not None:
            # Nothing is tried in a pause, and after it nothing waits for that.
            self._state.forget_failures()
        change = self._rules.change(self._device_id)
        if change is None and not self.is_automatic:
            self._wait(None)
            return
        self._take_in(now, change)
        reason = self._hold_reason(now)
        if reason is not None:
            self._wait(reason)
            self._note_held(now, reason, change)
            return
        if away := self._entities.take_away(now):
            self._state.note_change(now, Cause("entity", away[0]))
        due = self._due(now, change)
        if due.at > now:
            self._wait(due.reason, due.at)
            self._look_at(min(due.at, self._entities.next_away_at() or due.at))
            return
        decision = self._decision(change)
        if isinstance(decision, Paused):
            # `Pauses` tells when that changes.
            self._wait("paused", decision.until)
        elif isinstance(decision, Wait):
            self._wait(decision.reason, decision.until)
            self._look_at(decision.until)
        elif (turn := self._turn_taken_until(change)) is not None:
            self._wait("other_display")
            self._look_at(turn)
        else:
            self._begin(now, change)

    @property
    def _rules(self) -> RunningRules:
        return self._studio.running_rules

    def _is_wanted(self) -> bool:
        """Return whether the display should show this dashboard at this moment."""
        target = self._rules.target(self._device_id)
        return target is not None and target.dashboard_id == self._dashboard_id

    def _take_in(self, now: datetime, change: Change | None) -> None:
        """
        Be due because of a change of the dashboard.

        Failures from before a new one do not delay it. But a rule may start again each
        second, and a display that fails must not be tried as often.
        """
        had_change, self._had_change = self._had_change, change is not None
        if change is None:
            return
        is_new = change.number != self._change_number
        self._change_number = change.number
        if is_new and (change.is_press or not had_change):
            if change.is_next_turn:
                self._state.begin_turn(now, change.cause)
            else:
                self._state.begin_again(now, change.cause)
        elif self._state.changed_at is None:
            self._state.note_change(now, change.cause)

    def _due(self, now: datetime, change: Change | None) -> Due:
        if change is not None and (change.is_hurried or change.is_turn):
            return self._state.due_at_once(now)
        longest = self._studio.schedules.longest_interval(self._device_id)
        due = self._state.due(now, longest)
        if change is not None or self._state.failures:
            return due
        return self._due_before_the_turn(due)

    def _due_before_the_turn(self, due: Due) -> Due:
        """
        Leave the content as it is if the next dashboard of the list comes soon.

        That one would have to wait for the shortest interval, because of a picture that
        is gone in minutes.
        """
        turn_at = self._rules.next_dashboard_at(self._device_id)
        if turn_at is None:
            return due
        interval = self._studio.schedules.minimum_interval(self._device_id)
        delivered_at = self._studio.delivery_times.last(self._device_id)
        earliest = due.at
        if delivered_at is not None:
            earliest = max(earliest, delivered_at + interval)
        return Due(turn_at) if turn_at - earliest < interval else due

    def _decision(self, change: Change | None) -> Send | Wait | Paused:
        is_press = change is not None and change.is_press
        return decision_for(
            self._hass, self._device_id, _origin_of(change), is_press=is_press
        )

    def _turn_taken_until(self, change: Change | None) -> datetime | None:
        turns = self._studio.pending_sends.turns
        if _is_hurried(change):
            return turns.taken_from_hurried_until()
        return turns.taken_until()

    def _note_held(
        self, now: datetime, reason: HoldReason, change: Change | None
    ) -> None:
        """Note a picture that would go out now if nothing kept it back."""
        due_at = self._due(now, change).at
        if due_at > now:
            self._look_at(due_at)
            return
        if isinstance(self._decision(change), Send):
            self._studio.update_problems.note_failure(self._device_id, now, reason)
        # Nobody else would notice how long this goes on.
        self._look_at(now + LONGEST_TIMER)

    def _hold_reason(self, now: datetime) -> HoldReason | None:
        """Return what keeps the dashboard away until somebody changes that."""
        try:
            dashboard = ready_dashboard(self._studio.dashboards, self._dashboard_id)
            check_display(self._hass, dashboard, self._device_id)
        except ServiceValidationError as err:
            key = str(err.translation_key)
            reason = cast("HoldReason", HOLD_REASONS.get(key, key))
            if reason == "display_unavailable":
                self._away_since = self._away_since or now
            return reason
        if self._away_since is not None:
            if abs(now - self._away_since) >= AWAY_TIME:
                self._state.forget_failures()
            self._away_since = None
        return None

    def _wait(
        self, reason: RefreshReason | None, send_at: datetime | None = None
    ) -> None:
        if self.waits_for_others and reason != "other_display":
            self._rules.note_wait_for_others(self._device_id)
        waiting = reason and Waiting(reason, self._dashboard_id, send_at)
        if waiting != self.waiting:
            self.waiting = waiting or None
            self._tell()

    def _stop_timer(self) -> None:
        if self._cancel_timer is not None:
            self._cancel_timer()
            self._cancel_timer = None

    def _look_at(self, moment: datetime) -> None:
        self._stop_timer()

        @callback
        def is_due(_now: datetime) -> None:
            self._cancel_timer = None
            self.look_again()

        wait = min(moment - dt_util.utcnow(), LONGEST_TIMER)
        self._cancel_timer = async_call_later(self._hass, wait, is_due)

    def _begin(self, now: datetime, change: Change | None) -> None:
        # One that never ended may still draw.
        self._stop_drawing()
        self._wait(None)
        cause = self._cause()
        self._begun_at = now
        self._state.note_begun(now)
        self._rules.note_drawing(self._device_id, change)
        self._look_at(now + SENDING_LIMIT)
        self._task = self._studio.pending_sends.turns.begin(
            self._async_refresh(now, cause, change),
            f"Refresh the OpenDisplay display {self._device_id}",
            is_hurried=_is_hurried(change),
        )

    def _cause(self) -> Cause:
        """Return why the dashboard is sent now, for the log."""
        longest = self._studio.schedules.longest_interval(self._device_id)
        cause = self._state.why(longest)
        if cause.kind == "retry" or cause.kind in BEGINNINGS:
            return cause
        latest = self._studio.sent_pictures.latest(self._device_id)
        was_other_shown = (
            latest is not None
            and latest.counts_from is not None
            and latest.dashboard_id != self._dashboard_id
        )
        return Cause("returned") if was_other_shown else cause

    async def _async_refresh(
        self, begun_at: datetime, cause: Cause, change: Change | None
    ) -> None:
        """Send the dashboard. The end of the turn makes this look again."""
        try:
            await self._async_send(cause, change)
        except _NotSentError as err:
            self._note_failure(without_addresses(err.reason), is_of_display=True)
        except (HomeAssistantError, DashboardCompileError, OdlRenderError) as err:
            self._note_failure(without_addresses(err))
        except Exception as err:  # noqa: BLE001 - nobody else would hear of it
            self._note_failure(f"\n{traceback_without_addresses(err)}")
        finally:
            if self._begun_at is begun_at:
                self._begun_at = None

    async def _async_send(self, cause: Cause, change: Change | None) -> None:
        dashboard = ready_dashboard(self._studio.dashboards, self._dashboard_id)
        request = SendRequest(
            _origin_of(change),
            force=False,
            context=change.context if change else None,
            cause=cause,
            is_press=change is not None and change.is_press,
        )
        sent = await async_send_dashboard(
            self._hass, dashboard, [self._device_id], request
        )
        outcome = sent.outcomes[self._device_id]
        if isinstance(outcome, HomeAssistantError):
            raise _NotSentError(outcome)
        if not self._is_shown(outcome):
            # Somebody else was faster, or it has to wait now. It stays due.
            self._state.note_change(dt_util.utcnow(), cause)

    def _note_failure(self, reason: str, *, is_of_display: bool = False) -> None:
        """
        Try again later, and log only the first failure of a row.

        If it is of the display, the next dashboard of a list would fail too.
        """
        log = LOGGER.debug if self._state.failures else LOGGER.warning
        log(
            'The display "%s" could not be kept up to date with dashboard %s. Studio '
            "tries again: %s",
            display_name(self._hass, self._device_id) or self._device_id,
            self._dashboard_id,
            reason,
        )
        self._state.note_failure(dt_util.utcnow(), is_of_display=is_of_display)
