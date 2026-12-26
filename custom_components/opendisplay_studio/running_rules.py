"""
Which rules run on each display, and what it should show because of them.

If none does, that is its normal dashboard, or the one in its list whose turn it is.

It draws and sends nothing. `AutoRefresh` hears of a change and asks here which
dashboard a display should show, and how fast it has to get there.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Final, NamedTuple, cast

from homeassistant.core import HassJob, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER, LONGEST_TIMER
from .delivery_record import stored_time
from .devices import display_name
from .due_changes import (
    Change,
    Pace,
    Showing,
    after_news,
    due_now,
    is_overtaken,
    new_change,
    showing,
    was_replaced,
)
from .list_places import ListPlaces
from .listeners import Listeners
from .rule_limit import RuleLimit
from .rules import MOVES, Rule
from .send_checks import dashboard_problem
from .send_history import Cause
from .send_rules import OTHERS
from .stored_file import SparingSave
from .what_runs import (
    Running,
    Target,
    ends_at,
    restored_running,
    still_running,
    what_should_show,
    with_started,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable

    from homeassistant.core import CALLBACK_TYPE, Context, Event, HomeAssistant

    from . import OpenDisplayStudioData
    from .dashboard_list import Place
    from .delivery_record import Delivery
    from .rules import Move
    from .send_history import CauseKind

RUNNING_KEY: Final = f"{DOMAIN}.running"
RUNNING_VERSION: Final = 1
# A start is written soon, but a trigger can fire each second, and the file may be on an
# SD card.
SAVE_DELAY: Final = timedelta(seconds=1)
SAVE_INTERVAL: Final = timedelta(minutes=1)
# Whose turn it is follows from an older file too, so that is not written at each turn.
SAVE_TURNS_INTERVAL: Final = timedelta(minutes=15)
# A rule whose dashboard is shown and that fires again so soon only lasts longer.
AGAIN_TIME: Final = timedelta(hours=1)
# A touch is told many times a second. Of those only the first one draws anew.
PRESS_TIME: Final = timedelta(seconds=10)
# A trigger can fire at the begin and at the end of a press, or a rule can have two for
# it. Yet it moves a list by one only.
STEP_TIME: Final = timedelta(seconds=1)
# A timer may be late, so a fixed time counts as missed until this has passed.
LATENESS: Final = timedelta(seconds=2)


class _IgnoredStart(NamedTuple):
    """The start of a rule without an end that fired too often."""

    rule_id: str
    # Another rule since then if the user gave it others.
    triggers: list[dict[str, Any]]
    at: datetime
    # What somebody asked for after this number is newer.
    asked: int
    context: Context | None


class RunningRules:
    """
    Keeps what runs, also over a restart, and which change a display still has to get.

    `places` has the lists of dashboards that take turns. They go on under a rule.

    What runs belongs to an owner, which is the display itself so far. A change belongs
    to a display, because each one gets there by itself. It is not stored: after a
    restart it follows from what runs and from the last sends.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Know of nothing that runs."""
        self._hass = hass
        self._store = Store[dict[str, Any]](
            hass, RUNNING_VERSION, RUNNING_KEY, atomic_writes=True
        )
        self._save = SparingSave(self._store, self._data, SAVE_DELAY, SAVE_INTERVAL)
        # What was read. It may hold things that only a newer Studio knows.
        self._stored: dict[str, Any] = {}
        # What runs, the newest last, and what each display has to get. A change stays
        # until the display has it, see `due_changes.py`.
        self._running: dict[str, tuple[Running, ...]] = {}
        self._changes: dict[str, Change] = {}
        # What each display should show, as of the last look.
        self._targets: dict[str, Target | None] = {}
        # Up to when no start was missed on a display, and where that is now, because
        # Studio listens to all triggers there.
        self._checked_at: dict[str, datetime] = {}
        self._watched: set[str] = set()
        # When Studio last began to draw for a display, and the last change it drew.
        self._drawn_at: dict[str, datetime] = {}
        self._drawn_change: dict[str, int] = {}
        # Which dashboard of Studio got to a display last.
        self._arrived: dict[str, str] = {}
        # What ran when Studio was loaded, with the rules of then. It is needed until
        # all missed times are made up for.
        self._ran: dict[str, list[tuple[Running, Rule]]] = {}
        self.places = ListPlaces(hass, self._plan_save, self._plan_save_of_turn)
        # Whether a turn has passed that is not in the file.
        self._has_unsaved_turn = False
        self.limit = RuleLimit(hass)
        # When each rule moved the list of a display last.
        self._moved_at: dict[tuple[str, str], datetime] = {}
        # The last start on each display that the limit kept back.
        self._ignored_starts: dict[str, _IgnoredStart] = {}
        self._listeners = Listeners[str]("Could not tell which rule runs")
        self._stops: list[CALLBACK_TYPE] = []
        self._cancel_timer: CALLBACK_TYPE | None = None
        # A file that could not be read is never written over. A newer Studio may need
        # it.
        self._is_readable = True

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """
        Call `listener` with a display when a rule starts or ends there.

        Returns what stops this.
        """
        return self._listeners.add(listener)

    async def async_load(self) -> None:
        """Read what ran when Home Assistant was stopped."""
        try:
            data = await self._store.async_load()
        except Exception as err:  # noqa: BLE001 - whatever is wrong with the file
            self._is_readable = False
            self._note_damage(str(err))
            return
        if data is None:
            return
        displays = data.get("displays") if isinstance(data, dict) else None
        if not isinstance(displays, dict):
            self._note_damage("it has no displays")
            return
        self._stored = data
        damaged = [
            device_id
            for device_id, entry in displays.items()
            if not self._restore(device_id, entry)
        ]
        if damaged:
            self._note_damage(f"{len(damaged)} displays cannot be read")

    def _note_damage(self, reason: str) -> None:
        LOGGER.warning(
            "Could not read which rules run. The displays concerned show their normal "
            "dashboards until the next rule starts: %s",
            reason,
        )

    def _restore(self, device_id: str, entry: object) -> bool:
        """Take in what is stored for a display. Return false if it is damaged."""
        if not isinstance(entry, dict):
            return False
        if "place" in entry and not self.places.restore(device_id, entry["place"]):
            LOGGER.warning(
                "Could not read whose turn it is in the list of dashboards of a "
                "display. It begins with the first one"
            )
        stored = entry.get("running", [])
        if not isinstance(stored, list):
            return False
        known = [value for value in stored if not _is_of_newer_studio(value)]
        running = [restored_running(value) for value in known]
        readable = tuple(one for one in running if one is not None)
        if readable:
            self._running[device_id] = readable
        checked_at = stored_time(entry.get("checkedAt"))
        if checked_at is not None:
            self._checked_at[device_id] = checked_at
        return len(readable) == len(running)

    @callback
    def open(self) -> None:
        """
        Go on with what runs, once Studio is loaded.

        What ended meanwhile is over now. That is the same after a restart and after
        Studio was only loaded again.
        """
        studio = self._studio
        self._stops = [
            studio.sent_pictures.async_listen(self._note_delivery),
            studio.sent_pictures.async_listen_to_senders(self.note_hold),
            studio.pauses.async_listen(self.check_change),
            self.limit.async_listen(self._note_limit),
            self._hass.bus.async_listen(
                dr.EVENT_DEVICE_REGISTRY_UPDATED, self._note_device
            ),
        ]
        self._ran = {
            owner: [
                (one, rule)
                for one in running
                if (rule := self._find_rule(owner, one.rule_id)) is not None
            ]
            for owner, running in self._running.items()
        }
        self.look_at_all()
        self.places.begin()

    @callback
    def close(self) -> None:
        """Leave no timer and no listener. What runs is still stored."""
        for stop in self._stops:
            stop()
        self._stops = []
        self._stop_timer()
        if self._has_unsaved_turn:
            # Home Assistant writes it when it stops.
            self._plan_save()
        self.limit.close()
        self._targets.clear()
        self._changes.clear()
        self._ignored_starts.clear()

    @property
    def is_open(self) -> bool:
        """Whether rules can start."""
        return bool(self._stops)

    def checked_at(self, owner: str) -> datetime | None:
        """
        Return up to when no start of a rule was missed. None if nobody knows.

        A fixed time after that has to be made up for.
        """
        if owner in self._watched:
            return dt_util.utcnow() - LATENESS
        return self._checked_at.get(owner)

    @callback
    def note_watched(self, owner: str, *, is_watched: bool) -> None:
        """Note whether Studio listens to all triggers of a display now."""
        if is_watched == (owner in self._watched):
            return
        if is_watched:
            self._watched.add(owner)
            self._ran.pop(owner, None)
        else:
            self._checked_at[owner] = dt_util.utcnow() - LATENESS
            self._watched.remove(owner)
        if self._rules_of(owner):
            self._plan_save()

    def _find_rule(self, owner: str, rule_id: str) -> Rule | None:
        """Return a rule that can run."""
        schedule = self._studio.schedules.get(owner)
        rule = schedule.rule(rule_id) if schedule else None
        return rule if isinstance(rule, Rule) and rule.is_enabled else None

    def _still_running(self, owner: str) -> tuple[Running, ...]:
        return self._not_over(owner, self._running.get(owner, ()))

    def _not_over(
        self,
        owner: str,
        running: tuple[Running, ...],
        moment: datetime | None = None,
    ) -> tuple[Running, ...]:
        """Return what is not over now, or was not at a moment."""
        return still_running(
            running,
            lambda rule_id: self._find_rule(owner, rule_id),
            moment or dt_util.utcnow(),
            dt_util.get_default_time_zone(),
        )

    def target(self, device_id: str) -> Target | None:
        """
        Return which dashboard a display should show at this moment.

        None if it has no normal dashboard and no rule runs.
        """
        return self._target_of(device_id, self._still_running(device_id))

    def _target_of(self, device_id: str, running: tuple[Running, ...]) -> Target | None:
        return what_should_show(
            running,
            lambda rule_id: self._find_rule(device_id, rule_id),
            self._studio.schedules.normal_dashboard_id(device_id),
            lambda dashboard_id: (
                dashboard_problem(self._hass, dashboard_id, device_id) is None
            ),
        )

    def may_return(self, device_id: str) -> set[str]:
        """Return the dashboards that a display can go back to when a rule ends."""
        normal_id = self._studio.schedules.normal_dashboard_id(device_id)
        shown = self._dashboards_of(device_id, self._still_running(device_id))
        return {*shown, normal_id} if normal_id else shown

    def decides_about(self, device_id: str) -> bool:
        """Return whether a rule runs, or a display still has to get a change."""
        return bool(self._running.get(device_id)) or device_id in self._changes

    def describe(self, device_id: str) -> dict[str, Any] | None:
        """Return what the panel is told: the rule whose dashboard is shown."""
        target = self.target(device_id)
        if target is None or target.running is None or target.rule is None:
            return None
        zone = dt_util.get_default_time_zone()
        end = ends_at(target.rule, target.running.started_at, zone)
        return {
            "kind": target.running.kind,
            "ruleId": target.running.rule_id,
            "dashboardId": target.dashboard_id,
            **({"endsAt": end.isoformat()} if end else {}),
        }

    def change(self, device_id: str) -> Change | None:
        """
        Return the change that a display should get before anything else, if any.

        None while a picture that brings it, or a newer one of somebody else, is on its
        way.
        """
        return due_now(self._changes.get(device_id), self._latest(device_id))

    @callback
    def start(
        self,
        owner: str,
        rule_id: str,
        at: datetime | None = None,
        *,
        is_press: bool = False,
        context: Context | None = None,
    ) -> bool:
        """
        Start a rule, or count it again from now if it runs already.

        With `at` it was missed while Studio did not run, and counts from then. Returns
        whether it asks for a picture, and false too if it cannot run or is over.

        One that is shown and fires again within an hour only lasts longer, unless
        somebody pressed a button. So a trigger that fires all the time leaves alone
        what a person sent meanwhile.

        A rule that moves a list does that, and nothing runs then. What it missed is
        never made up for.
        """
        rule = self._find_rule(owner, rule_id)
        if not self.is_open or rule is None or display_name(self._hass, owner) is None:
            return False
        if rule.move is not None:
            return at is None and self._move(
                owner, rule, rule.move, is_press=is_press, context=context
            )
        # What is over by now ends first, also if its timer comes later. That is told
        # after the start, so that nothing is drawn in between.
        has_news = self.look_again(owner)
        if is_press or self._is_new_start(owner, rule, at, context):
            wanted = _change_by(
                rule,
                self._number(),
                is_press=is_press,
                has_fired=at is None,
                context=context,
            )
            has_change = self._begin(owner, rule, at or dt_util.utcnow(), wanted)
        else:
            has_change = False
        if has_news:
            self._listeners.tell(owner)
        return has_change

    def _move(
        self,
        owner: str,
        rule: Rule,
        move: Move,
        *,
        is_press: bool,
        context: Context | None,
    ) -> bool:
        """
        Go to the dashboard beside the one of now, and end what runs.

        In a pause nothing moves, also not later. Else somebody who presses in vain
        would find another dashboard afterwards.
        """
        now, source = dt_util.utcnow(), (owner, rule.id)
        moved_at = self._moved_at.get(source)
        # The clock may have gone back meanwhile.
        is_same = moved_at is not None and abs(now - moved_at) < STEP_TIME
        if is_same or self._studio.pauses.current(owner) is not None:
            return False
        has_news = self.look_again(owner)
        has_moved = self.places.move(owner, move, rule.name)
        if has_moved is None or not (has_moved or self._running.get(owner)):
            if has_news:
                self._listeners.tell(owner)
            return False
        # What is older counts no more, and its rule may be gone.
        recent = {
            key: at for key, at in self._moved_at.items() if abs(now - at) < STEP_TIME
        }
        self._moved_at = {**recent, source: now}
        if not has_moved:
            # The list only takes the place of the rules, as if they were over by now.
            self._forget_starts(owner)
            self._look(owner, ends_all=True)
            self._plan_save()
            self._listeners.tell(owner)
            return owner in self._changes
        wanted = _change_by(rule, self._number(), is_press=is_press, context=context)
        if not is_press and self.limit.is_reached(source):
            # Each step counts, because it may be the button of a remote. But the
            # battery is spared.
            wanted = replace(wanted, pace="paced")
        self._forget_starts(owner)
        self._look(owner, moved=wanted)
        self._studio.pending_sends.note_served(owner, wanted.since)
        self._plan_save()
        self._listeners.tell(owner)
        return owner in self._changes

    def _is_new_start(
        self, owner: str, rule: Rule, at: datetime | None, context: Context | None
    ) -> bool:
        """Return whether a trigger does more than let its rule last longer."""
        if at is not None:
            running = self._running.get(owner, ())
            if any(one.rule_id == rule.id and one.started_at >= at for one in running):
                return False
            return not self._goes_on(owner, rule.id, at, self._ran.get(owner, ()))
        now = dt_util.utcnow()
        if self._goes_on(owner, rule.id, now):
            change = self._changes.get(owner)
            if change is not None:
                self._changes[owner] = replace(change, has_fired=True)
            return False
        if not self.limit.ignores((owner, rule.id), rule.name):
            return True
        if not rule.has_end:
            self._ignored_starts[owner] = _IgnoredStart(
                rule.id, rule.triggers, now, self._number(), context
            )
        return False

    def _goes_on(
        self,
        owner: str,
        rule_id: str,
        moment: datetime,
        ran_before: Iterable[tuple[Running, Rule]] = (),
    ) -> bool:
        """
        Let a rule last longer that was shown already when it fired.

        `ran_before` is what else may have run at that moment. Returns false if the rule
        was not shown, or if it would be over by now.
        """
        ran = {
            one.rule_id: one
            for one in (*(one for one, _ in ran_before), *self._running.get(owner, ()))
            if one.started_at <= moment
        }
        by_start = sorted(ran.values(), key=lambda one: one.started_at)
        shown = self._target_of(owner, self._not_over(owner, tuple(by_start), moment))
        last = shown.running if shown else None
        if last is None or last.rule_id != rule_id:
            return False
        longer = last.lasting_from(moment)
        if moment - last.started_at >= AGAIN_TIME or not self._not_over(
            owner, (longer,)
        ):
            return False
        self._running[owner] = with_started(
            self._running.get(owner, ()),
            longer,
            lambda one: self._find_rule(owner, one),
        )
        self._forget_ignored_start(owner, rule_id)
        self._look(owner)
        self._plan_save()
        self._listeners.tell(owner)
        return True

    def _begin(self, owner: str, rule: Rule, moment: datetime, wanted: Change) -> bool:
        """Start a rule as of a moment. Return whether it asks for a picture."""
        started_at = min(moment, dt_util.utcnow())
        new = Running(rule.id, started_at, asked=wanted.since)
        if not self._not_over(owner, (new,)):
            return False
        self._forget_ignored_start(owner, rule.id)
        shown, was_waiting = self._targets.get(owner), owner in self._changes
        self._look(owner, started=(new, wanted))
        self._plan_save()
        self._listeners.tell(owner)
        target = self._targets.get(owner)
        is_another = (shown and shown.dashboard_id) != (target and target.dashboard_id)
        return owner in self._changes and (is_another or not was_waiting)

    @callback
    def _note_limit(self, owner: str) -> None:
        """
        Make up for the last start that was ignored, once its rule may start again.

        Else a display would show for good that a door is open after it was closed. It
        counts from when the rule fired, so whatever was started or sent since then is
        newer.
        """
        has_news = self.look_again(owner)
        self._make_up(owner)
        if has_news:
            self._listeners.tell(owner)

    def _make_up(self, owner: str) -> None:
        ignored = self._ignored_starts.get(owner)
        if ignored is None:
            return
        rule = self._find_rule(owner, ignored.rule_id)
        if rule is None or self.limit.ignored_until((owner, rule.id)) is not None:
            return
        wanted = _change_by(rule, ignored.asked, context=ignored.context)
        self._begin(owner, rule, ignored.at, wanted)

    def _forget_ignored_start(self, owner: str, started_id: str) -> None:
        """Forget it if a rule starts that takes its place, or that is the same one."""
        rule = self._find_rule(owner, started_id)
        if rule is not None and not rule.has_end:
            self._ignored_starts.pop(owner, None)

    def _forget_changed(self, owner: str, now: datetime) -> None:
        """Forget earlier starts of a rule that the user has made another one since."""
        if owner in self._ran:
            self._ran[owner] = [
                (one, before)
                for one, before in self._ran[owner]
                if (rule := self._find_rule(owner, one.rule_id)) is not None
                and rule.runs_like(before)
            ]
        ignored = self._ignored_starts.get(owner)
        if ignored is None:
            return
        rule = self._find_rule(owner, ignored.rule_id)
        if (
            rule is None
            or rule.has_end
            or rule.move is not None
            or rule.triggers != ignored.triggers
        ):
            del self._ignored_starts[owner]
        elif ignored.at > now:
            # The clock went back, and what runs has started now too.
            self._ignored_starts[owner] = ignored._replace(at=now)

    @callback
    def end_all(self, owner: str, cause: CauseKind = "rule_ended") -> None:
        """End what runs, because the user wants the normal dashboard."""
        had_unknown = self._forget_starts(owner)
        if not self._running.get(owner):
            if had_unknown:
                self._plan_save()
            return
        self._look(owner, ended_for=cause)
        self._plan_save()
        self._listeners.tell(owner)

    def _forget_starts(self, owner: str) -> bool:
        """
        Forget what could still be made up for, and what a newer Studio had started.

        That runs as well. Returns whether there may have been something of it.
        """
        self._ignored_starts.pop(owner, None)
        self._ran.pop(owner, None)
        displays = self._stored.get("displays", {})
        entry = displays.get(owner)
        if not isinstance(entry, dict) or "running" not in entry:
            return False
        left = {key: value for key, value in entry.items() if key != "running"}
        self._stored = {**self._stored, "displays": {**displays, owner: left}}
        return True

    @callback
    def show_from_list(self, owner: str, dashboard_id: str) -> bool:
        """
        Go to a dashboard that takes turns on a display, because somebody chose it.

        Returns false if it does not.
        """
        if not self.places.go_to(owner, dashboard_id):
            return False
        self.end_all(owner, "chosen")
        self.look_again(owner)
        self._listeners.tell(owner)
        return True

    @callback
    def _note_device(self, event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        """Forget what runs on a display that was removed. Its rules stay."""
        if event.data["action"] != "remove":
            return
        owner = event.data["device_id"]
        self._targets.pop(owner, None)
        self._changes.pop(owner, None)
        self._checked_at.pop(owner, None)
        self._ignored_starts.pop(owner, None)
        self._ran.pop(owner, None)
        self.places.forget(owner)
        if self._running.pop(owner, None):
            self._plan_save()

    @callback
    def look_again(self, owner: str) -> bool:
        """
        Take in what ended, or what follows from another schedule or dashboard.

        Returns whether the display should show something else now, or get there faster.
        """
        ran, change = self._running.get(owner, ()), self._changes.get(owner)
        target = self._targets.get(owner)
        self._look(owner)
        if ran != self._running.get(owner, ()):
            self._plan_save()
        return target != self._targets[owner] or change != self._changes.get(owner)

    @callback
    def end_what_is_over(self, owner: str) -> None:
        """Do the same if the time of a rule or a turn is over, and tell of it."""
        is_over = self._still_running(owner) != self._running.get(owner, ())
        if (is_over or self.places.is_over(owner)) and self.look_again(owner):
            self._listeners.tell(owner)

    @callback
    def look_at_all(self) -> None:
        """Do the same for each display that has a schedule, if a dashboard changed."""
        self.places.note_dashboards()
        for owner in {**self._studio.schedules.all(), **self._running}:
            self.look_again(owner)

    def _latest(self, device_id: str) -> Delivery | None:
        return self._studio.sent_pictures.latest(device_id)

    def _set_change(self, device_id: str, change: Change | None) -> None:
        latest = self._latest(device_id)
        if change is not None and latest is not None:
            # It may be there already, or something newer.
            change = after_news(change, latest, latest)
        if change is None:
            self._changes.pop(device_id, None)
        else:
            self._changes[device_id] = self._as_paused(device_id, change)

    @callback
    def check_change(self, device_id: str) -> None:
        """Drop the change of a display that is superfluous, or slow it in a pause."""
        self._set_change(device_id, self._changes.get(device_id))

    @callback
    def note_shown(self, device_id: str, picture: Delivery | None) -> None:
        """
        Note that a display gets the dashboard that it should show.

        `picture` is what brings it, or None if nothing had to be sent.
        """
        change = self._changes.get(device_id)
        if picture is None or picture.status != "queued":
            moment = dt_util.utcnow() if picture is None else picture.counts_from
            if (target := self._targets.get(device_id)) is not None:
                self._note_arrival(device_id, target.dashboard_id, moment)
            self._set_change(device_id, None)
            return
        if change is None:
            return
        # It may even have arrived before this answer that it waits.
        change = replace(change, brought_by=picture.generation)
        self._set_change(device_id, change)

    @callback
    def note_drawing(self, device_id: str, change: Change | None) -> None:
        """
        Note that Studio begins to draw for a display, and what for.

        A change counts for the limit of its rule only now, and once: of many starts in
        a row most are never drawn.
        """
        self._drawn_at[device_id] = dt_util.utcnow()
        if change is None or change.number == self._drawn_change.get(device_id):
            return
        self._drawn_change[device_id] = change.number
        if change.rule_id is not None:
            self.limit.note_change((device_id, change.rule_id))

    @callback
    def _note_delivery(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        device_id = delivery.device_id
        if delivery.counts_from is not None:
            self._note_arrival(device_id, delivery.dashboard_id, delivery.counts_from)
        change = self._changes.get(device_id)
        if change is not None:
            latest = self._latest(device_id)
            self._set_change(device_id, after_news(change, delivery, latest))
            if latest is not None and was_replaced(change, latest):
                self._note_replaced(device_id)
        self._go_on_with_turn(delivery)
        if (
            delivery.counts_from is not None
            and delivery.dashboard_id != self._arrived.get(device_id)
        ):
            self._arrived[device_id] = delivery.dashboard_id
            if delivery.origin != "turn" and self._rules_of(device_id):
                # Without it nobody would know after a power failure what is there.
                self._studio.delivery_times.save_soon()

    def _note_arrival(
        self, device_id: str, dashboard_id: str, moment: datetime | None = None
    ) -> None:
        """Let the time of a dashboard in the list count from its first picture."""
        self.places.note_shown(device_id, dashboard_id, moment)
        self._plan_look()

    def _note_replaced(self, device_id: str) -> None:
        """Let a picture stay for the rest of a turn that somebody sent past Studio."""
        target = self._target_from_list(device_id)
        if target is not None:
            self._note_arrival(device_id, target.dashboard_id)

    def _target_from_list(self, device_id: str) -> Target | None:
        """Return what a display should show if the next turn changes it."""
        target = self._targets.get(device_id)
        return target if target is not None and _is_from_list(target) else None

    def _go_on_with_turn(self, delivery: Delivery) -> None:
        """
        Take in what became of a picture while a dashboard waits for its turn.

        That may also be the last one of the dashboard before, or one that took the
        place of the return after a rule. The dashboard still has its turn after it.
        """
        device_id = delivery.device_id
        target = self._target_from_list(device_id)
        if target is None or self.places.outstanding(device_id) is None:
            return
        if delivery.counts_from is not None:
            self._let_turn_wait(device_id)
        if device_id not in self._changes:
            self._set_change(device_id, self._change_by_turn(device_id, target, None))
            self._listeners.tell(device_id)

    @callback
    def note_hold(self, device_id: str) -> None:
        """
        Let the time of a turn stand still while the display is about to get a picture.

        That is so while anybody sends to it, or if it only waits for other displays.
        Else an upload that takes longer than a turn would leave out dashboards, and
        with bad luck the same ones each time.
        """
        is_held = self._target_from_list(device_id) is not None and (
            self._studio.sent_pictures.is_busy(device_id)
            or self._studio.auto_refresh.waits_for_others(device_id)
        )
        if self.places.hold(device_id, is_held=is_held):
            self._plan_look()

    def _let_turn_wait(self, device_id: str) -> None:
        """Let the time of the next dashboard not pass during the shortest interval."""
        delivered_at = self._studio.delivery_times.last(device_id)
        if delivered_at is not None:
            interval = self._studio.schedules.minimum_interval(device_id)
            self.places.note_wait(device_id, delivered_at + interval)
            self._plan_look()

    def _as_paused(self, device_id: str, change: Change) -> Change:
        is_paused = self._studio.pauses.current(device_id) is not None
        return change.in_pause() if is_paused else change

    def _look(
        self,
        owner: str,
        *,
        started: tuple[Running, Change] | None = None,
        moved: Change | None = None,
        ended_for: CauseKind | None = None,
        ends_all: bool = False,
    ) -> None:
        """
        Take in what ended, and decide what the display has to get.

        `started` is what begins now and how it wants to be shown. With `ended_for` the
        user ends everything, and so does a rule with `moved`, because the list moved.
        With `ends_all` everything ends as if its time were over.
        """
        now = dt_util.utcnow()
        self.places.look(owner)
        self._forget_changed(owner, now)
        before = self._running.get(owner, ())
        ends_all = ends_all or bool(ended_for or moved)
        left = () if ends_all else self._not_over(owner, before, now)
        ids = {one.rule_id for one in left}
        ended = [one for one in before if one.rule_id not in ids]
        running = left
        if started is not None:
            running = with_started(
                left, started[0], lambda one: self._find_rule(owner, one)
            )
        if running:
            self._running[owner] = running
        else:
            self._running.pop(owner, None)
        target = self.target(owner)
        if target is None:
            change = None
        elif started and target.running == started[0]:
            change = self._change_by_start(owner, target, started[1])
        elif moved is not None:
            change = self._change_by_move(owner, target, moved, ended)
        elif owner not in self._targets:
            change = self._change_after_restart(owner, target, ended)
        else:
            change = self._next_change(owner, target, ended, ended_for)
        self._targets[owner] = target
        self.note_hold(owner)
        if target is not None and (change is None or change.is_turn):
            change = self._change_by_turn(owner, target, change)
        self._set_change(owner, change)
        self._plan_look()
        if target is not None and target.running is not None:
            # What an automation asked for before that is older. But a rule that cannot
            # show its dashboard takes the place of nothing.
            self._studio.pending_sends.note_served(owner, target.running.asked)

    def _next_change(
        self,
        device_id: str,
        target: Target,
        ended: list[Running],
        ended_for: CauseKind | None,
    ) -> Change | None:
        """Return what the display has to get, given what it should show before."""
        shown = self._targets[device_id]
        change = self._changes.get(device_id)
        if shown is None:
            # Its first dashboard is refreshed like any other.
            return self._change_to(target) if target.rule else None
        # Somebody else may have sent something, but the user wants the usual one.
        is_wanted = ended_for == "rule_ended"
        if shown.dashboard_id == target.dashboard_id and not is_wanted:
            if change is None or not ended:
                return change
            if not self._what_is_over(device_id, target, ended):
                return change
            return replace(change, is_return=True)
        if shown.is_normal and target.is_normal and not is_wanted:
            return self._change_to_normal(device_id, target, change)
        return self._change_back(device_id, shown, target, ended, ended_for)

    def _change_to_normal(
        self, device_id: str, target: Target, change: Change | None
    ) -> Change | None:
        """
        Return what is left of a change if another dashboard is the normal one now.

        The user chose that, or it is its turn in a list. The first is refreshed like
        any other, unless the display may still show what is over.
        """
        if change is None or change.is_turn:
            return None
        if change.is_move:
            # Whoever pressed wanted to see the one before, and that had its time.
            if not change.is_return:
                return None
            change = replace(change, is_press=False)
        place = self.places.outstanding(device_id)
        change = replace(
            change,
            number=self._number(),
            cause=_cause_of(place) if place else Cause("chosen"),
            brought_by=None,
            rule_id=None,
        )
        return new_change(change, target.dashboard_id, self._latest(device_id))

    def _change_by_move(
        self, device_id: str, target: Target, wanted: Change, ended: list[Running]
    ) -> Change | None:
        """Return what the display has to get because a rule moved its list."""
        before = self._changes.get(device_id)
        # Nothing may keep what is over, now that all rules are.
        over = self._dashboards_of(device_id, ended) - {target.dashboard_id}
        is_shown = not over.isdisjoint(self._showing(device_id).dashboards)
        was_return = before is not None and before.is_return
        change = replace(wanted, is_return=is_shown or was_return)
        if not change.is_hurried:
            change = replace(change, rule_id=None)
            self._let_turn_wait(device_id)
        if change.is_press and self._is_old_picture(device_id, target):
            # Whoever presses wants the data of now, and does not wait for it.
            return change
        if self._is_there(device_id, target):
            return None
        return new_change(change, target.dashboard_id, self._latest(device_id))

    def _is_old_picture(self, device_id: str, target: Target) -> bool:
        """Return whether a turn begins, and a display has its dashboard from before."""
        if not self.places.is_waiting(device_id):
            return False
        now, latest = self._showing(device_id), self._latest(device_id)
        if latest is None:
            is_there = now.dashboards == {target.dashboard_id}
        else:
            has_arrived = latest.counts_from is not None
            is_there = has_arrived and latest.dashboard_id == target.dashboard_id
        return is_there and (now.is_of_others or not self._was_just_drawn(device_id))

    def _change_by_turn(
        self, device_id: str, target: Target, change: Change | None
    ) -> Change | None:
        """
        Return the change to the dashboard whose turn it is, if it has not arrived.

        `change` is the one that there was for it already.
        """
        place = self.places.outstanding(device_id)
        if place is None or not _is_from_list(target):
            return None
        if change is not None:
            return change
        latest = self._latest(device_id)
        # After a failure anything may be there.
        has_failed = latest is not None and latest.has_failed
        is_there = self._showing(device_id).dashboards == {target.dashboard_id}
        if is_there and not has_failed:
            self.places.note_shown(device_id, target.dashboard_id)
            return None
        self._let_turn_wait(device_id)
        return Change(self._number(), "paced", _cause_of(place), is_turn=True)

    def next_dashboard_at(self, device_id: str) -> datetime | None:
        """Return when a display gets the next dashboard of its list, if known."""
        target = self._targets.get(device_id)
        if target is None or not _is_from_list(target):
            return None
        return self.places.next_dashboard_at(device_id)

    def _number(self) -> int:
        return self._studio.sent_pictures.number_request()

    def _change_back(
        self,
        device_id: str,
        shown: Target,
        target: Target,
        ended: list[Running],
        ended_for: CauseKind | None,
    ) -> Change | None:
        """
        Return the change from one dashboard to another without a start.

        What somebody else sent stays until the next refresh, unless a rule that still
        runs is newer. But the user who ends the rules wants to see the dashboard.
        """
        now = self._showing(device_id)
        if ended_for is None and now.is_newer_than(target.running):
            return None
        # The dashboard of a rule may also be a Draft now, or the rule has another one.
        is_over = bool(self._what_is_over(device_id, target, ended)) or (
            shown.rule is not None and shown.dashboard_id in now.dashboards
        )
        if ended_for == "chosen" and not is_over:
            # It is refreshed like any other that the user chose.
            return None
        change = self._change_to(target)
        cause = self._why(device_id, target)
        if ended_for:
            change = replace(change, since=change.number)
        if ended_for == "chosen":
            cause = Cause("chosen")
        is_return = is_over or ended_for is not None
        change = replace(change, cause=cause, is_return=is_return)
        if self._is_there(device_id, target):
            return None
        return new_change(change, target.dashboard_id, self._latest(device_id))

    def _showing(self, device_id: str) -> Showing:
        logged = self._studio.send_log.last_shown(device_id)
        return showing(self._latest(device_id), logged)

    def _is_there(self, device_id: str, target: Target) -> bool:
        """Return whether a display shows a dashboard since before the restart."""
        is_same = self._showing(device_id).dashboards == {target.dashboard_id}
        return is_same and self._latest(device_id) is None

    def _why(self, device_id: str, target: Target) -> Cause:
        """Return why a display goes to another dashboard than before, for the log."""
        shown = self._targets.get(device_id)
        ids = {one.rule_id for one in self._running.get(device_id, ())}
        before = shown.running if shown else None
        if shown and shown.rule and before and before.rule_id not in ids:
            return Cause("rule_ended", shown.rule.name)
        now = target.running
        if target.rule and now and not (before and before.started_at > now.started_at):
            return Cause("rule", target.rule.name)
        # The dashboard of a rule cannot be shown any more.
        return Cause("returned")

    def _change_by_start(
        self, device_id: str, target: Target, wanted: Change
    ) -> Change | None:
        """Return what the display has to get because a rule starts."""
        shown = self._targets.get(device_id)
        latest = self._latest(device_id)
        change = self._changes.get(device_id)
        # Nothing may keep what is over, whoever else sends something meanwhile.
        is_return = change is not None and change.is_return
        if change is not None and is_overtaken(change, latest):
            change = None
        wanted = replace(wanted, is_return=is_return)
        # Somebody who presses its button again wants the data of now.
        again = (
            wanted if wanted.is_press and not self._was_just_drawn(device_id) else None
        )
        if shown is None or shown.dashboard_id != target.dashboard_id:
            # The picture may still be there from before the rule was over.
            return new_change(wanted, target.dashboard_id, latest) or again
        if change is not None:
            # It is still on its way. The new start makes it newer, and never slower.
            # But only a press is another attempt after a failure.
            return replace(
                wanted,
                number=wanted.number if wanted.is_press else change.number,
                pace="at_once" if "at_once" in (change.pace, wanted.pace) else "paced",
                is_press=change.is_press or wanted.is_press,
                brought_by=change.brought_by,
            )
        # It is there already, unless somebody else sent something since.
        is_on_its_way = (
            latest is not None and latest.origin in OTHERS and not latest.has_failed
        )
        if not is_on_its_way and not self._showing(device_id).is_of_others:
            return again
        return new_change(wanted, target.dashboard_id, latest)

    def _was_just_drawn(self, device_id: str) -> bool:
        drawn_at = self._drawn_at.get(device_id)
        # The clock may have gone back meanwhile.
        return drawn_at is not None and abs(dt_util.utcnow() - drawn_at) < PRESS_TIME

    def _change_to(self, target: Target) -> Change:
        """
        Return the change to a dashboard that nothing starts right now.

        It is as fast as the start of its rule was, and as new as that.
        """
        running, rule = target.running, target.rule
        is_hurried = rule is not None and (rule.is_urgent or rule.has_end)
        cause = Cause("rule", rule.name if rule else None)
        pace: Pace = "at_once" if is_hurried else "paced"
        since = running.asked if running else 0
        return Change(self._number(), pace, cause, since)

    def _change_after_restart(
        self, device_id: str, target: Target, ended: list[Running]
    ) -> Change | None:
        """
        Return what the display has to get after a start of Studio.

        Nothing says what was still to do. So it follows from what the display showed
        last, as far as the log of the last sends tells.
        """
        now = self._showing(device_id)
        if now.is_newer_than(target.running):
            return None
        shown_by_ended = self._dashboards_of(device_id, ended)
        over = [
            dashboard_id
            for dashboard_id in now.dashboards - {target.dashboard_id}
            if dashboard_id in shown_by_ended
            or self._was_of_rule(device_id, dashboard_id, target)
        ]
        latest = self._latest(device_id)
        change = replace(self._change_to(target), is_return=bool(over))
        if target.rule is not None:
            if target.rule.has_end:
                # It would be over before a refresh may go, so it is sent once more.
                change = replace(change, cause=Cause("start"))
            elif self._is_there(device_id, target):
                return None
            return new_change(change, target.dashboard_id, latest)
        if not ended and not over:
            return None
        name = self._name_of(device_id, ended, next(iter(over), None))
        change = replace(change, cause=Cause("rule_ended", name), is_return=True)
        return new_change(change, target.dashboard_id, latest)

    def _was_of_rule(self, device_id: str, dashboard_id: str, target: Target) -> bool:
        """
        Return whether a display showed a dashboard only because of a rule.

        A rule without an end waits for the shortest interval, unless it replaces one
        that had an end.
        """
        normal_id = self._studio.schedules.normal_dashboard_id(device_id)
        # All but the first bring a normal one, perhaps also that of a rule.
        kinds = {"rule", "chosen", "turn", *MOVES}
        # The newest is the first. A refresh does not tell why the dashboard is there.
        brought_by = next(
            (
                send.cause.kind
                for send in self._studio.send_log.sends(device_id)
                if send.dashboard_id == dashboard_id and send.cause.kind in kinds
            ),
            None,
        )
        rules = [
            rule
            for rule in self._rules_of(device_id)
            if rule.move is None and (rule.dashboard_id or normal_id) == dashboard_id
        ]
        if target.rule is not None and not any(rule.has_end for rule in rules):
            return False
        if brought_by is not None:
            return brought_by == "rule"
        # The log may have forgotten the start, or it came at the end of another rule,
        # as a normal one does too. Then only the rule tells.
        return any(rule.is_enabled for rule in rules)

    def _name_of(
        self, device_id: str, ended: list[Running], dashboard_id: str | None
    ) -> str | None:
        """Return the name of the rule that ended while Studio did not run."""
        ids = {one.rule_id for one in ended[-1:]}
        for rule in self._rules_of(device_id):
            if rule.id in ids if ids else rule.dashboard_id == dashboard_id:
                return rule.name
        return None

    def _rules_of(self, device_id: str) -> list[Rule]:
        """Return the rules of a display that can be used, also those turned off."""
        schedule = self._studio.schedules.get(device_id)
        rules = schedule.rules if schedule else ()
        return [rule for rule in rules if isinstance(rule, Rule)]

    def _dashboards_of(self, device_id: str, running: Iterable[Running]) -> set[str]:
        """Return the dashboards of what runs or ran, as the rules say it now."""
        normal_id = self._studio.schedules.normal_dashboard_id(device_id)
        ids = {one.rule_id for one in running}
        shown = {
            rule.dashboard_id or normal_id
            for rule in self._rules_of(device_id)
            if rule.id in ids and rule.move is None
        }
        return {dashboard_id for dashboard_id in shown if dashboard_id}

    def _what_is_over(
        self, device_id: str, target: Target, ended: list[Running]
    ) -> set[str]:
        """
        Return the dashboards that a display may show although nothing asks for them.

        The normal one is among them only if a rule that just ended showed it.
        """
        normal_id = self._studio.schedules.normal_dashboard_id(device_id)
        wanted = self._dashboards_of(device_id, self._still_running(device_id))
        if normal_id and normal_id not in self._dashboards_of(device_id, ended):
            wanted.add(normal_id)
        shown = self._showing(device_id).dashboards
        return set(shown - wanted - {target.dashboard_id})

    def _stop_timer(self) -> None:
        if self._cancel_timer is not None:
            self._cancel_timer()
            self._cancel_timer = None

    def _plan_look(self) -> None:
        """
        Look again at the next end of a rule or a turn.

        The clock can jump, so nothing waits for longer than `LONGEST_TIMER` as long as
        anything runs.
        """
        self._stop_timer()
        turns = self.places.next_turns()
        if not self.is_open or not (self._running or turns):
            return
        zone = dt_util.get_default_time_zone()
        ends = [
            end
            for owner, running in self._running.items()
            for one in running
            if (rule := self._find_rule(owner, one.rule_id)) is not None
            and (end := ends_at(rule, one.started_at, zone)) is not None
        ]
        now = dt_util.utcnow()
        wait = min([LONGEST_TIMER, *(end - now for end in (*ends, *turns))])
        self._cancel_timer = async_call_later(
            self._hass, max(wait, timedelta()), HassJob(self._note_time)
        )

    @callback
    def _note_time(self, _now: datetime) -> None:
        self._cancel_timer = None
        for owner in {**self._running, **self._studio.schedules.all()}:
            # Nobody tells of an upload that never ends.
            self.note_hold(owner)
            self.end_what_is_over(owner)
        self._plan_look()

    def _plan_save(self) -> None:
        if self._is_readable:
            self._save.plan()

    def _plan_save_of_turn(self) -> None:
        self._has_unsaved_turn = True
        if self._is_readable:
            self._save.plan_unless_saved_since(SAVE_TURNS_INTERVAL)

    def _data(self) -> dict[str, Any]:
        """Return what is written now, without displays that were removed."""
        self._has_unsaved_turn = False
        devices = dr.async_get(self._hass)
        stored = self._stored.get("displays", {})
        entries = {
            device_id: self._entry(device_id, stored.get(device_id))
            for device_id in {**stored, **self._running, **self._studio.schedules.all()}
            if devices.async_get(device_id) is not None
        }
        displays = {device_id: entry for device_id, entry in entries.items() if entry}
        return {**self._stored, "displays": displays}

    def _entry(self, device_id: str, stored: object) -> dict[str, Any]:
        """Return the entry of a display. What Studio does not know in it stays."""
        known = dict(stored) if isinstance(stored, dict) else {}
        checked_at = self.checked_at(device_id)
        if not self._rules_of(device_id):
            known.pop("checkedAt", None)
        elif checked_at is not None:
            known["checkedAt"] = checked_at.isoformat()
        known.pop("place", None)
        if (place := self.places.stored(device_id)) is not None:
            known["place"] = place
        more = {key: value for key, value in known.items() if key != "running"}
        values = known.get("running")
        unknown = [
            value
            for value in (values if isinstance(values, list) else [])
            if _is_of_newer_studio(value)
        ]
        running = [one.as_dict() for one in self._running.get(device_id, ())]
        if unknown or running:
            return {**more, "running": [*unknown, *running]}
        return more


def _change_by(
    rule: Rule,
    asked: int,
    *,
    is_press: bool = False,
    has_fired: bool = True,
    context: Context | None = None,
) -> Change:
    """Return the change that the start of a rule asks for."""
    is_hurried = is_press or rule.is_urgent or rule.has_end
    return Change(
        asked,
        "at_once" if is_hurried else "paced",
        Cause(rule.move or "rule", rule.name),
        since=asked,
        is_press=is_press,
        has_fired=has_fired,
        rule_id=None if is_press else rule.id,
        context=context,
    )


def _is_from_list(target: Target) -> bool:
    """Return whether the next turn of a list changes it: no rule names a dashboard."""
    return target.rule is None or target.rule.dashboard_id is None


def _cause_of(place: Place) -> Cause:
    if place.moved_by is not None:
        return Cause(*place.moved_by)
    return Cause("chosen" if place.is_chosen else "turn")


def _is_of_newer_studio(value: object) -> bool:
    """Return whether something else runs than a rule."""
    return isinstance(value, dict) and value.get("kind", "rule") != "rule"
