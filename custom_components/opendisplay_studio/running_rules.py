"""
Which rules run on each display, and what it should show because of them.

It draws and sends nothing. `AutoRefresh` hears of a change and asks here which
dashboard a display should show, and how fast it has to get there.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Final, cast

from homeassistant.core import HassJob, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER, LONGEST_TIMER
from .devices import display_name
from .due_changes import Change, after_news, due_now, new_change
from .listeners import Listeners
from .rules import Rule
from .send_checks import dashboard_problem
from .send_history import Cause
from .send_rules import OTHERS, OWN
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
    from collections.abc import Callable

    from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant

    from . import OpenDisplayStudioData
    from .delivery_record import Delivery
    from .send_history import CauseKind

RUNNING_KEY: Final = f"{DOMAIN}.running"
RUNNING_VERSION: Final = 1
# A start is written soon, but a trigger can fire each second, and the file may be on an
# SD card.
SAVE_DELAY: Final = timedelta(seconds=1)
SAVE_INTERVAL: Final = timedelta(minutes=1)


class RunningRules:
    """
    Keeps what runs, also over a restart, and which change a display still has to get.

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
        self._listeners = Listeners[str]("Could not tell which rule runs")
        self._stops: list[CALLBACK_TYPE] = []
        self._cancel_timer: CALLBACK_TYPE | None = None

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
        stored = entry.get("running", []) if isinstance(entry, dict) else None
        if not isinstance(stored, list):
            return False
        known = [value for value in stored if not _is_of_newer_studio(value)]
        running = [restored_running(value) for value in known]
        readable = tuple(one for one in running if one is not None)
        if readable:
            self._running[device_id] = readable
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
            studio.pauses.async_listen(self._note_pause),
            self._hass.bus.async_listen(
                dr.EVENT_DEVICE_REGISTRY_UPDATED, self._note_device
            ),
        ]
        self.look_at_all()

    @callback
    def close(self) -> None:
        """Leave no timer and no listener. What runs is still stored."""
        for stop in self._stops:
            stop()
        self._stops = []
        self._stop_timer()
        self._targets.clear()
        self._changes.clear()

    @property
    def is_open(self) -> bool:
        """Whether rules can start."""
        return bool(self._stops)

    def _find_rule(self, owner: str, rule_id: str) -> Rule | None:
        """Return a rule that can run."""
        schedule = self._studio.schedules.get(owner)
        rule = schedule.rule(rule_id) if schedule else None
        return rule if isinstance(rule, Rule) and rule.is_enabled else None

    def _still_running(self, owner: str) -> tuple[Running, ...]:
        return self._not_over(owner, self._running.get(owner, ()))

    def _not_over(
        self, owner: str, running: tuple[Running, ...]
    ) -> tuple[Running, ...]:
        return still_running(
            running,
            lambda rule_id: self._find_rule(owner, rule_id),
            dt_util.utcnow(),
            dt_util.get_default_time_zone(),
        )

    def target(self, device_id: str) -> Target | None:
        """
        Return which dashboard a display should show at this moment.

        None if it has no normal dashboard and no rule runs.
        """
        return what_should_show(
            self._still_running(device_id),
            lambda rule_id: self._find_rule(device_id, rule_id),
            self._studio.schedules.normal_dashboard_id(device_id),
            lambda dashboard_id: (
                dashboard_problem(self._hass, dashboard_id, device_id) is None
            ),
        )

    def may_return(self, device_id: str) -> set[str]:
        """Return the dashboards that a display can go back to when a rule ends."""
        normal_id = self._studio.schedules.normal_dashboard_id(device_id)
        rules = (
            self._find_rule(device_id, one.rule_id)
            for one in self._still_running(device_id)
        )
        shown = {rule.dashboard_id for rule in rules if rule is not None}
        return {dashboard_id for dashboard_id in (normal_id, *shown) if dashboard_id}

    def is_running(self, device_id: str) -> bool:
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
    ) -> bool:
        """
        Start a rule, or count it again from now if it runs already.

        With `at` it was missed while Studio did not run, and counts from then. Returns
        whether it asks for a picture, and false too if it cannot run or is over.
        """
        rule = self._find_rule(owner, rule_id)
        if not self.is_open or rule is None or display_name(self._hass, owner) is None:
            return False
        if owner not in self._targets:
            self.look_again(owner)
        now = dt_util.utcnow()
        new = Running(rule_id, now if at is None else min(at, now))
        if not self._not_over(owner, (new,)):
            return False
        asked = self._number()
        new = replace(new, asked=asked)
        is_hurried = is_press or rule.is_urgent or _has_end(rule)
        wanted = Change(
            asked,
            "at_once" if is_hurried else "paced",
            Cause("rule", rule.name),
            since=asked,
            is_press=is_press,
            has_fired=at is None,
        )
        shown, was_waiting = self._targets.get(owner), owner in self._changes
        self._look(owner, started=(new, wanted))
        self._save.plan()
        self._listeners.tell(owner)
        # What an automation asked for before is older than this.
        self._studio.pending_sends.note_served(owner, asked)
        target = self._targets.get(owner)
        is_another = (shown and shown.dashboard_id) != (target and target.dashboard_id)
        return is_another or (not was_waiting and owner in self._changes)

    @callback
    def end_all(self, owner: str, cause: CauseKind = "rule_ended") -> None:
        """End what runs, because the user wants the normal dashboard."""
        had_unknown = self._forget_unknown(owner)
        if not self._running.get(owner):
            if had_unknown:
                self._save.plan()
            return
        self._look(owner, ended_for=cause)
        self._save.plan()
        self._listeners.tell(owner)

    def _forget_unknown(self, owner: str) -> bool:
        """
        Forget what a newer Studio had started, because that runs as well.

        Returns whether there may have been something.
        """
        displays = self._stored.get("displays", {})
        entry = displays.get(owner)
        if not isinstance(entry, dict) or "running" not in entry:
            return False
        left = {key: value for key, value in entry.items() if key != "running"}
        self._stored = {**self._stored, "displays": {**displays, owner: left}}
        return True

    @callback
    def _note_device(self, event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        """Forget what runs on a display that was removed. Its rules stay."""
        if event.data["action"] != "remove":
            return
        owner = event.data["device_id"]
        self._targets.pop(owner, None)
        self._changes.pop(owner, None)
        if self._running.pop(owner, None):
            self._save.plan()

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
            self._save.plan()
        return target != self._targets[owner] or change != self._changes.get(owner)

    @callback
    def end_what_is_over(self, owner: str) -> None:
        """Do the same if the time of a rule is over, and tell of it."""
        is_over = self._still_running(owner) != self._running.get(owner, ())
        if is_over and self.look_again(owner):
            self._listeners.tell(owner)

    @callback
    def look_at_all(self) -> None:
        """Do the same for each display that has a schedule."""
        for owner in {**self._studio.schedules.all(), **self._running}:
            self.look_again(owner)

    def _latest(self, device_id: str) -> Delivery | None:
        return self._studio.sent_pictures.latest(device_id)

    def _set_change(self, device_id: str, change: Change | None) -> None:
        if change is None:
            self._changes.pop(device_id, None)
        else:
            self._changes[device_id] = self._as_paused(device_id, change)

    @callback
    def note_shown(self, device_id: str, picture: Delivery | None) -> None:
        """
        Note that a display gets the dashboard that it should show.

        `picture` is what brings it, or None if nothing had to be sent.
        """
        change = self._changes.get(device_id)
        if change is None:
            return
        if picture is not None and picture.status == "queued":
            change = replace(change, brought_by=picture.generation)
        else:
            change = None
        self._set_change(device_id, change)

    @callback
    def _note_delivery(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        device_id = delivery.device_id
        change = self._changes.get(device_id)
        if change is not None:
            latest = self._latest(device_id)
            self._set_change(device_id, after_news(change, delivery, latest))

    @callback
    def _note_pause(self, device_id: str) -> None:
        self._set_change(device_id, self._changes.get(device_id))

    def _as_paused(self, device_id: str, change: Change) -> Change:
        is_paused = self._studio.pauses.current(device_id) is not None
        return change.in_pause() if is_paused else change

    def _look(
        self,
        owner: str,
        *,
        started: tuple[Running, Change] | None = None,
        ended_for: CauseKind | None = None,
    ) -> None:
        """
        Take in what ended, and decide what the display has to get.

        `started` is what begins now and how it wants to be shown. With `ended_for` the
        user ends everything.
        """
        before = self._running.get(owner, ())
        left = () if ended_for else self._not_over(owner, before)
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
            change = self._change_by_start(owner, target, started[1], ended)
        elif owner not in self._targets:
            change = self._change_after_restart(owner, target, ended)
        else:
            change = self._next_change(owner, target, ended, ended_for)
        self._targets[owner] = target
        self._set_change(owner, change)
        self._plan_look()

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
        if shown.dashboard_id == target.dashboard_id:
            if change is None or not ended or not self._shows_what_is_over(device_id):
                return change
            return replace(change, is_return=True)
        if shown.is_normal and target.is_normal:
            # The user chose another one. It is refreshed like any other, unless the
            # display may still show what is over.
            chosen = change and replace(
                change, number=self._number(), cause=Cause("chosen"), brought_by=None
            )
            return chosen and new_change(
                chosen, target.dashboard_id, self._latest(device_id)
            )
        return self._change_back(device_id, shown, target, ended_for)

    def _number(self) -> int:
        return self._studio.sent_pictures.number_request()

    def _change_back(
        self,
        device_id: str,
        shown: Target,
        target: Target,
        ended_for: CauseKind | None,
    ) -> Change | None:
        """
        Return the change from one dashboard to another without a start.

        If the newest picture is of somebody else, it stays until the next refresh,
        unless it is older than the rule that is shown now. But the user who ends a rule
        wants to see it.
        """
        number = self._number()
        latest = self._latest(device_id)
        begun = target.running or shown.running
        begun_at = begun.started_at if begun else None
        if ended_for:
            since = number
        elif latest is None and self._was_sent_by_others(device_id, begun_at):
            return None
        else:
            since = target.running.asked if target.running else 0
        cause = self._why(device_id, target)
        if ended_for and ended_for != "rule_ended":
            cause = Cause(ended_for)
        change = Change(number, "paced", cause, since, is_return=True)
        return new_change(change, target.dashboard_id, latest)

    def _was_sent_by_others(self, device_id: str, since: datetime | None) -> bool:
        """
        Return whether a display shows what somebody else sent after a rule began.

        That is what the log of the last sends tells, also after a restart.
        """
        there = self._studio.send_log.last_shown(device_id)
        if there is None or there.is_of_studio:
            return False
        return since is None or there.at > since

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
        self, device_id: str, target: Target, wanted: Change, ended: list[Running]
    ) -> Change | None:
        """
        Return what the display has to get because a rule starts.

        If it may show what is over, nothing may wait.
        """
        shown = self._targets.get(device_id)
        latest = self._latest(device_id)
        change = self._changes.get(device_id)
        is_return = change is not None and change.is_return
        if ended and self._shows_what_is_over(device_id):
            is_return = True
        wanted = replace(wanted, is_return=is_return)
        if shown is None or shown.dashboard_id != target.dashboard_id:
            return new_change(wanted, target.dashboard_id, latest)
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
        if latest is None:
            is_other_there = self._was_sent_by_others(device_id, None)
        else:
            is_other_there = not latest.has_failed and latest.origin in OTHERS
        if not is_other_there:
            return None
        return new_change(wanted, target.dashboard_id, latest)

    def _change_to(self, target: Target) -> Change:
        """Return the change to the dashboard of a rule that runs already."""
        rule = target.rule
        is_hurried = rule is not None and (rule.is_urgent or _has_end(rule))
        cause = Cause("rule", rule.name if rule else None)
        return Change(self._number(), "at_once" if is_hurried else "paced", cause)

    def _change_after_restart(
        self, device_id: str, target: Target, ended: list[Running]
    ) -> Change | None:
        """
        Return what the display has to get after a start of Studio.

        Nothing says what was still to do. So it follows from what the display showed
        last, as far as the log of the last sends tells.
        """
        there = self._studio.send_log.last_shown(device_id)
        latest = self._latest(device_id)
        begun = target.running or (ended[-1] if ended else None)
        begun_at = begun.started_at if begun else None
        if self._was_sent_by_others(device_id, begun_at):
            return None
        there_id = there.dashboard_id if there and there.is_of_studio else None
        is_over = there_id not in (None, target.dashboard_id) and (
            self._was_of_rule(device_id, str(there_id), target)
        )
        if target.rule is not None:
            change = replace(self._change_to(target), is_return=is_over)
            if _has_end(target.rule):
                # It would be over before a refresh may go, so it is sent once more.
                change = replace(change, cause=Cause("start"))
            elif there_id == target.dashboard_id:
                return None
            return new_change(change, target.dashboard_id, latest)
        if not ended and not is_over:
            return None
        cause = Cause("rule_ended", self._name_of(device_id, ended, there_id))
        change = Change(self._number(), "paced", cause, is_return=True)
        return new_change(change, target.dashboard_id, latest)

    def _was_of_rule(self, device_id: str, dashboard_id: str, target: Target) -> bool:
        """
        Return whether a display showed a dashboard only because of a rule.

        A rule without an end waits for the shortest interval, unless it replaces one
        that had an end.
        """
        schedule = self._studio.schedules.get(device_id)
        rules = [
            rule
            for rule in (schedule.rules if schedule else ())
            if isinstance(rule, Rule) and rule.dashboard_id == dashboard_id
        ]
        if target.rule is not None:
            return any(_has_end(rule) for rule in rules)
        return bool(rules) or any(
            send.dashboard_id == dashboard_id and send.cause.kind == "rule"
            for send in self._studio.send_log.sends(device_id)
        )

    def _name_of(
        self, device_id: str, ended: list[Running], dashboard_id: str | None
    ) -> str | None:
        """Return the name of the rule that ended while Studio did not run."""
        schedule = self._studio.schedules.get(device_id)
        ids = {one.rule_id for one in ended[-1:]}
        for rule in schedule.rules if schedule else ():
            if isinstance(rule, Rule) and (
                rule.id in ids if ids else rule.dashboard_id == dashboard_id
            ):
                return rule.name
        return None

    def _shows_what_is_over(self, device_id: str) -> bool:
        """Return whether a display may show a dashboard that nothing asks for now."""
        latest = self._latest(device_id)
        there = self._studio.send_log.last_shown(device_id)
        shown = {
            *([latest.dashboard_id] if latest and latest.origin in OWN else []),
            *([there.dashboard_id] if there and there.is_of_studio else []),
        }
        return bool(shown - self.may_return(device_id))

    def _stop_timer(self) -> None:
        if self._cancel_timer is not None:
            self._cancel_timer()
            self._cancel_timer = None

    def _plan_look(self) -> None:
        """
        Look again at the next end.

        The clock can jump, so nothing waits for longer than `LONGEST_TIMER` as long as
        anything runs.
        """
        self._stop_timer()
        if not self.is_open or not self._running:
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
        wait = min([LONGEST_TIMER, *(end - now for end in ends)])
        self._cancel_timer = async_call_later(
            self._hass, max(wait, timedelta()), HassJob(self._note_time)
        )

    @callback
    def _note_time(self, _now: datetime) -> None:
        self._cancel_timer = None
        for owner in list(self._running):
            self.end_what_is_over(owner)
        self._plan_look()

    def _data(self) -> dict[str, Any]:
        """Return what is written now, without displays that were removed."""
        devices = dr.async_get(self._hass)
        stored = self._stored.get("displays", {})
        entries = {
            device_id: self._entry(device_id, stored.get(device_id))
            for device_id in {**stored, **self._running}
            if devices.async_get(device_id) is not None
        }
        displays = {device_id: entry for device_id, entry in entries.items() if entry}
        return {**self._stored, "displays": displays}

    def _entry(self, device_id: str, stored: object) -> dict[str, Any]:
        """Return the entry of a display. What Studio does not know in it stays."""
        known = stored if isinstance(stored, dict) else {}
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


def _is_of_newer_studio(value: object) -> bool:
    """Return whether something else runs than a rule."""
    return isinstance(value, dict) and value.get("kind", "rule") != "rule"


def _has_end(rule: Rule) -> bool:
    return rule.for_minutes is not None or rule.until is not None
