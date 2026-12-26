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
from .listeners import Listeners
from .rules import Rule
from .send_checks import dashboard_problem
from .send_history import Cause
from .send_rules import OTHERS
from .stored_file import SparingSave
from .what_runs import (
    Change,
    Pace,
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
PACES: Final[frozenset[Pace]] = frozenset({"at_once", "paced"})


class RunningRules:
    """
    Keeps what runs, also over a restart, and which change a display still has to get.

    What runs belongs to an owner, which is the display itself so far. A change belongs
    to a display, because each one gets there by itself.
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
        # What runs, the newest last, and what each display still has to get.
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
        if not isinstance(entry, dict) or not isinstance(stored, list):
            return False
        known = [value for value in stored if not _is_of_newer_studio(value)]
        running = [restored_running(value) for value in known]
        readable = tuple(one for one in running if one is not None)
        if readable:
            self._running[device_id] = readable
        pace = entry.get("change")
        if pace in PACES:
            self._changes[device_id] = Change(pace, Cause("start"))
        return len(readable) == len(running) and (pace is None or pace in PACES)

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

        None while OpenDisplay keeps its picture, and while there is a newer one of
        somebody else.
        """
        change = self._changes.get(device_id)
        if change is None or change.is_queued:
            return None
        latest = self._good_picture(device_id)
        is_outdated = latest is not None and _is_newer(latest, change)
        return None if is_outdated else change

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
        self._running[owner] = with_started(
            self._not_over(owner, self._running.get(owner, ())),
            new,
            lambda one: self._find_rule(owner, one),
        )
        asked = self._studio.sent_pictures.number_request()
        is_hurried = is_press or rule.is_urgent or _has_end(rule)
        wanted = Change(
            "at_once" if is_hurried else "paced",
            Cause("rule", rule.name),
            asked,
            is_press,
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
        if not self._running.pop(owner, None):
            if had_unknown:
                self._save.plan()
            return
        self._look(owner, cause=None if cause == "rule_ended" else Cause(cause))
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
        was_running = self._running.pop(owner, None)
        if self._changes.pop(owner, None) or was_running:
            self._save.plan()

    @callback
    def look_again(self, owner: str) -> bool:
        """
        Take in what ended, or what follows from another schedule or dashboard.

        Returns whether the display should show something else now, or get there faster.
        """
        known = self._running.get(owner, ()), self._changes.get(owner)
        target = self._targets.get(owner)
        self._look(owner)
        is_new = known != (self._running.get(owner, ()), self._changes.get(owner))
        if is_new:
            self._save.plan()
        return is_new or target != self._targets[owner]

    @callback
    def end_what_is_over(self, owner: str) -> None:
        """Do the same if the time of a rule is over, and tell of it."""
        is_over = self._still_running(owner) != self._running.get(owner, ())
        if is_over and self.look_again(owner):
            self._listeners.tell(owner)

    @callback
    def look_at_all(self) -> None:
        """Do the same for each display on which something runs."""
        for owner in {**self._running, **self._changes}:
            self.look_again(owner)

    @callback
    def note_shown(self, device_id: str, *, is_queued: bool) -> None:
        """Note that a display has the dashboard, or that OpenDisplay keeps it."""
        change = self._changes.get(device_id)
        if change is None:
            return
        if is_queued:
            self._changes[device_id] = replace(change, is_queued=True)
        else:
            self._forget_change(device_id)

    @callback
    def note_lost(self, device_id: str) -> None:
        """Note that OpenDisplay dropped the picture that it kept."""
        change = self._changes.get(device_id)
        if change is not None:
            self._changes[device_id] = replace(change, is_queued=False)

    def _forget_change(self, device_id: str) -> None:
        del self._changes[device_id]
        self._save.plan()

    @callback
    def _note_delivery(self, delivery: Delivery, _has_ended_waiting: bool) -> None:  # noqa: FBT001
        """
        Drop a change once a newer picture of somebody else got there.

        The dashboard comes back with the next refresh then.
        """
        change = self._changes.get(delivery.device_id)
        if (
            change is not None
            and delivery.counts_from is not None
            and _is_newer(delivery, change)
        ):
            self._forget_change(delivery.device_id)

    @callback
    def _note_pause(self, device_id: str) -> None:
        change = self._changes.get(device_id)
        if change is not None:
            self._changes[device_id] = self._as_paused(device_id, change)
            self._save.plan()

    def _as_paused(self, device_id: str, change: Change) -> Change:
        """Take the hurry from a change in a pause: its end passes no interval."""
        if self._studio.pauses.current(device_id) is None:
            return change
        return replace(change, pace="paced", is_press=False)

    def _look(
        self,
        owner: str,
        *,
        started: tuple[Running, Change] | None = None,
        cause: Cause | None = None,
    ) -> None:
        """
        Take in what ended, and decide how the display gets to what it should show.

        `started` is what has just begun and how it wants to be shown, and `cause` why
        everything ended.
        """
        before = self._running.get(owner, ())
        running = self._still_running(owner)
        if running:
            self._running[owner] = running
        else:
            self._running.pop(owner, None)
        target = self.target(owner)
        change = self._next_change(owner, target, before, started, cause)
        self._targets[owner] = target
        if change is None:
            self._changes.pop(owner, None)
        else:
            self._changes[owner] = self._as_paused(owner, change)
        self._plan_look()

    def _next_change(
        self,
        device_id: str,
        target: Target | None,
        ran: tuple[Running, ...],
        started: tuple[Running, Change] | None,
        cause: Cause | None,
    ) -> Change | None:
        """Return what the display has to get now. `ran` ran at the last look."""
        if target is None:
            return None
        if started is not None and target.running == started[0]:
            return self._change_by_start(device_id, target, started[1])
        if device_id not in self._targets:
            return self._change_after_restart(device_id, target, ran)
        shown = self._targets[device_id]
        if shown is None:
            # Its first dashboard is refreshed like any other.
            return None
        return self._change_since(device_id, shown, target, cause)

    def _change_since(
        self, device_id: str, shown: Target, target: Target, cause: Cause | None
    ) -> Change | None:
        """Return what the display has to get, given what it should show before."""
        change = self._changes.get(device_id)
        if shown.dashboard_id == target.dashboard_id:
            if change is None or not self._shows_what_is_over(device_id):
                return change
            return replace(change, pace="at_once")
        if shown.is_normal and target.is_normal:
            # Only the choice of the user is another one.
            return change and replace(change, cause=Cause("chosen"))
        return self._change_back(
            device_id, target, cause or self._why(device_id, target)
        )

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
        shown = self._targets.get(device_id)
        change = self._changes.get(device_id)
        if shown is None or shown.dashboard_id != target.dashboard_id:
            return wanted
        if change is not None and not change.is_queued:
            # It is still on its way. The new start makes it newer, and never slower.
            return replace(
                wanted,
                pace="at_once" if "at_once" in (change.pace, wanted.pace) else "paced",
                is_press=change.is_press or wanted.is_press,
                has_fired=change.has_fired or wanted.has_fired,
            )
        latest = self._good_picture(device_id)
        if latest is None:
            # Nobody knows what the display shows, for example after a restart.
            schedule = self._studio.schedules.get(device_id)
            is_refreshed = schedule is not None and schedule.is_automatic
            return change if is_refreshed else wanted
        return change if latest.dashboard_id == target.dashboard_id else wanted

    def _change_after_restart(
        self, device_id: str, target: Target, ran: tuple[Running, ...]
    ) -> Change | None:
        """Return what follows from what was stored."""
        ids = {one.rule_id for one in self._running.get(device_id, ())}
        is_over = bool(ran) and ran[-1].rule_id not in ids
        if is_over:
            schedule = self._studio.schedules.get(device_id)
            rule = schedule.rule(ran[-1].rule_id) if schedule else None
            name = rule.name if isinstance(rule, Rule) else None
            return self._change_back(device_id, target, Cause("rule_ended", name))
        if (change := self._changes.get(device_id)) is not None:
            return change
        if target.rule is not None and _has_end(target.rule):
            # It would be over before a refresh may go. Nobody knows whether the display
            # still shows it.
            return self._change_back(device_id, target, Cause("start"))
        return None

    def _change_back(
        self, device_id: str, target: Target, cause: Cause
    ) -> Change | None:
        """
        Return the change to what was shown before, or None if there is no hurry.

        The display may never have left that dashboard. And what somebody else sent
        stays until the next refresh. If that is still on its way, the change is older
        than it, and counts only if that never arrives.
        """
        asked = self._studio.sent_pictures.number_request()
        latest = self._good_picture(device_id)
        if latest is not None:
            if latest.origin in OTHERS:
                asked = latest.request - 1
            if latest.dashboard_id == target.dashboard_id or (
                latest.origin in OTHERS and latest.counts_from is not None
            ):
                return None
        return Change("at_once", cause, asked)

    def _good_picture(self, device_id: str) -> Delivery | None:
        """Return the newest picture for a display, unless it did not get there."""
        latest = self._studio.sent_pictures.latest(device_id)
        return None if latest is None or latest.has_failed else latest

    def _shows_what_is_over(self, device_id: str) -> bool:
        """Return whether a display shows a dashboard that nothing asks for any more."""
        latest = self._good_picture(device_id)
        return (
            latest is not None
            and latest.origin not in OTHERS
            and latest.dashboard_id not in self.may_return(device_id)
        )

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
            for device_id in {**stored, **self._running, **self._changes}
            if devices.async_get(device_id) is not None
        }
        displays = {device_id: entry for device_id, entry in entries.items() if entry}
        return {**self._stored, "displays": displays}

    def _entry(self, device_id: str, stored: object) -> dict[str, Any]:
        """Return the entry of a display. What Studio does not know in it stays."""
        known = stored if isinstance(stored, dict) else {}
        more = {
            key: value
            for key, value in known.items()
            if key not in ("running", "change")
        }
        values = known.get("running")
        unknown = [
            value
            for value in (values if isinstance(values, list) else [])
            if _is_of_newer_studio(value)
        ]
        running = [one.as_dict() for one in self._running.get(device_id, ())]
        change = self._changes.get(device_id)
        if not (more or unknown or running or change):
            return {}
        return {
            **more,
            "running": [*unknown, *running],
            "change": change and change.pace,
        }


def _is_of_newer_studio(value: object) -> bool:
    """Return whether something else runs than a rule."""
    return isinstance(value, dict) and value.get("kind", "rule") != "rule"


def _has_end(rule: Rule) -> bool:
    return rule.for_minutes is not None or rule.until is not None


def _is_newer(delivery: Delivery, change: Change) -> bool:
    """Return whether somebody else sent this after the change was asked for."""
    return delivery.origin in OTHERS and delivery.request > change.asked
