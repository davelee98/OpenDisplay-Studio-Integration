"""
Listens to the triggers of the rules, with the means of Home Assistant.

A trigger that fires starts its rule in `RunningRules`, and does nothing else: Studio
runs no action, and looks at nothing that the trigger brings along but which entity it
was.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import timedelta
from functools import partial
from typing import TYPE_CHECKING, Any, Final, cast

from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryState
from homeassistant.core import Context, CoreState, HassJob, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER
from .devices import display_name
from .listeners import Listeners
from .rule_clock import LOOK_BACK, FixedTime, fixed_times, last_time
from .rule_triggers import (
    CAN_ARM_BEFORE_THE_START,
    Steps,
    async_before_the_start,
    async_listen_to,
    async_validated,
    press_in,
    stop_trigger,
)
from .rules import Rule, RuleRefusedError

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import datetime

    from homeassistant.config_entries import ConfigEntry, ConfigEntryChange
    from homeassistant.core import CALLBACK_TYPE, Event

    from . import OpenDisplayStudioData

    type RuleKey = tuple[str, str]

# How long after the last integration was loaded refused triggers are tried again.
RETRY_DELAY: Final = timedelta(seconds=5)
# How long the start of Home Assistant waits for the triggers. The rest goes on alone.
START_SECONDS: Final = 10


@dataclass(eq=False, slots=True)
class _ArmedRule:
    """A rule whose triggers Studio listens to, or tries to."""

    # The triggers that Home Assistant refused so far, all of them at first.
    refused: list[dict[str, Any]]
    # What it said about one of them.
    error: str | None = None
    # What stops those that work, and which fixed times they have.
    stops: list[CALLBACK_TYPE] = field(default_factory=list)
    times: list[FixedTime] = field(default_factory=list)
    # Which times that they fire move a list, if the rule does that.
    steps: Steps = field(default_factory=Steps)
    # Whether each trigger was tried once.
    is_ready: bool = False
    is_logged: bool = False


class ArmedRules:
    """
    Has the triggers of each rule that is turned on, as long as Studio is loaded.

    One that Home Assistant refuses harms no other one. It is tried again when an
    integration was loaded and when the rule is saved. A rule is armed anew only if its
    triggers change, because a "for 5 minutes" begins again then.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Listen to nothing yet."""
        self._hass = hass
        self._armed: dict[RuleKey, _ArmedRule] = {}
        # The rules that are turned on, as of the last look at each display.
        self._known: dict[str, dict[str, Rule]] = {}
        # Whether the triggers were armed since Studio was loaded.
        self._is_begun = False
        self._stops: list[CALLBACK_TYPE] = []
        self._cancel_retry: CALLBACK_TYPE | None = None
        self._listeners = Listeners[str]("Could not tell that a trigger does not work")

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    def async_listen(self, listener: Callable[[str], None]) -> CALLBACK_TYPE:
        """Call `listener` with a display when `problem` changes for its rules."""
        return self._listeners.add(listener)

    def problem(self, device_id: str, rule_id: str) -> str | None:
        """Return why a trigger of a rule does not work, in Home Assistant's words."""
        armed = self._armed.get((device_id, rule_id))
        return armed.error if armed else None

    @callback
    def start(self) -> None:
        """Listen to the triggers, or do so once Home Assistant starts."""
        self._stops = [
            self._studio.schedules.async_listen(self._look_again),
            async_dispatcher_connect(
                self._hass, SIGNAL_CONFIG_ENTRY_CHANGED, self._note_entry
            ),
            self._hass.bus.async_listen(
                dr.EVENT_DEVICE_REGISTRY_UPDATED, self._note_device
            ),
        ]
        if self._hass.state is not CoreState.running:
            self._stops.append(async_at_started(self._hass, self._plan_retry))
        if self._hass.state is not CoreState.not_running:
            self._begin()
        elif CAN_ARM_BEFORE_THE_START:
            # Before the event of the start, so that a trigger can hear that.
            self._stops.append(async_before_the_start(self._hass, self._async_begin))
        else:
            # Before 2026.8 the trigger is told of the start when it is armed.
            self._stops.append(async_at_started(self._hass, self._begin_after_start))

    @callback
    def stop(self) -> None:
        """Listen to nothing any more, and leave no timer."""
        for stop in self._stops:
            stop()
        self._stops = []
        self._stop_retry()
        for key in list(self._armed):
            self._disarm(key)
        for device_id in self._known:
            self._studio.running_rules.note_watched(device_id, is_watched=False)
        self._known.clear()
        self._is_begun = False

    async def _async_begin(self) -> None:
        tasks = self._begin()
        if tasks:
            # One that takes longer goes on, but the start does not wait for it.
            await asyncio.wait(tasks, timeout=START_SECONDS)

    @callback
    def _begin_after_start(self, _hass: HomeAssistant) -> None:
        self._begin(is_start=True)
        self._plan_retry(self._hass)

    def _begin(self, *, is_start: bool = False) -> list[asyncio.Task[None]]:
        """Arm all rules, and make up for the fixed times since Studio last did so."""
        self._is_begun = True
        return [
            task
            for device_id in self._studio.schedules.all()
            for task in self._look(device_id, is_first=True, is_start=is_start)
        ]

    @callback
    def _note_device(self, event: Event[dr.EventDeviceRegistryUpdatedData]) -> None:
        """Listen no longer for a display that was removed."""
        self._look_again(event.data["device_id"])

    @callback
    def _look_again(self, device_id: str) -> None:
        """Take in what the user changed, or that the display is gone."""
        if self._is_begun and self._studio.schedules.get(device_id) is not None:
            self._look(device_id)

    def _look(
        self, device_id: str, *, is_first: bool = False, is_start: bool = False
    ) -> list[asyncio.Task[None]]:
        """Arm the rules that are new or do not work, and disarm the others."""
        known = self._known.get(device_id, {})
        rules = self._known[device_id] = self._rules_of(device_id)
        for rule_id, rule in known.items():
            now = rules.get(rule_id)
            if now is None or now.triggers != rule.triggers:
                self._disarm((device_id, rule_id))
        tasks = []
        for rule in rules.values():
            key = (device_id, rule.id)
            since = None
            if is_first:
                since = self._studio.running_rules.checked_at(device_id)
            elif _may_run_now(known.get(rule.id), rule):
                # Morning, made at seven, is meant for today already.
                since = dt_util.utcnow() - LOOK_BACK
            if key not in self._armed:
                self._armed[key] = _ArmedRule(refused=rule.triggers)
            if self._armed[key].refused:
                tasks.append(self._try(key, rule.name, since, is_start=is_start))
            elif since is not None:
                self._make_up(key, since)
        self._note_watched(device_id)
        return tasks

    def _rules_of(self, device_id: str) -> dict[str, Rule]:
        """Return the rules of a display that can start, by ID."""
        schedule = self._studio.schedules.get(device_id)
        if schedule is None or display_name(self._hass, device_id) is None:
            return {}
        rules = (rule for rule in schedule.rules if isinstance(rule, Rule))
        return {rule.id: rule for rule in rules if rule.is_enabled}

    def _disarm(self, key: RuleKey) -> None:
        for stop in self._armed.pop(key).stops:
            stop_trigger(stop)

    def _note_watched(self, device_id: str) -> None:
        """Tell whether no start can be missed, because all triggers were tried."""
        is_ready = all(
            armed.is_ready for key, armed in self._armed.items() if key[0] == device_id
        )
        self._studio.running_rules.note_watched(device_id, is_watched=is_ready)

    def _try(
        self,
        key: RuleKey,
        name: str,
        since: datetime | None = None,
        *,
        is_start: bool = False,
    ) -> asyncio.Task[None]:
        """Arm the triggers of a rule that do not work so far."""
        return self._hass.async_create_background_task(
            self._async_try(key, name, since, is_start=is_start),
            "Listen to the triggers of a rule",
        )

    async def _async_try(
        self, key: RuleKey, name: str, since: datetime | None, *, is_start: bool
    ) -> None:
        armed = self._armed.get(key)
        if armed is None:
            return
        # Meanwhile nobody else tries the same ones.
        triggers, armed.refused = armed.refused, []
        # All at once, so that one that hangs holds up no other.
        errors = await asyncio.gather(
            *(
                self._async_arm(key, armed, trigger, name, is_start=is_start)
                for trigger in triggers
            )
        )
        if self._armed.get(key) is not armed:
            # The rule was changed meanwhile, or Studio was unloaded.
            return
        armed.refused += [
            trigger
            for trigger, error in zip(triggers, errors, strict=True)
            if error is not None
        ]
        was_known = armed.error
        armed.error = next((error for error in errors if error is not None), None)
        armed.is_ready = True
        if since is not None:
            self._make_up(key, since)
        self._note_watched(key[0])
        if armed.error is not None:
            self._log(key[0], name, armed)
        if armed.error != was_known:
            self._listeners.tell(key[0])

    async def _async_arm(
        self,
        key: RuleKey,
        armed: _ArmedRule,
        trigger: dict[str, Any],
        name: str,
        *,
        is_start: bool,
    ) -> str | None:
        """Listen to one trigger. Return why that is not possible, or None."""
        stops: list[CALLBACK_TYPE] = []
        try:
            # A trigger can hold a list of others.
            checked = await async_validated(self._hass, [trigger])
            action = partial(self._note_fired, key, armed)
            for one in checked:
                stop = await async_listen_to(
                    self._hass, one, action, name, is_start=is_start
                )
                stops.append(stop)
        except RuleRefusedError as err:
            for stop in stops:
                stop_trigger(stop)
            return str(err)
        if self._armed.get(key) is armed:
            armed.stops += stops
            armed.times += fixed_times(checked)
        else:
            for stop in stops:
                stop_trigger(stop)
        return None

    @callback
    def _note_fired(
        self,
        key: RuleKey,
        armed: _ArmedRule,
        variables: dict[str, Any],
        context: Context | None = None,
    ) -> None:
        """Start a rule, as an automation would run."""
        if self._armed.get(key) is not armed:
            return
        press = press_in(variables)
        if press == "came_back":
            return
        moves_list = self._known[key[0]][key[1]].move is not None
        if moves_list and not armed.steps.is_one(variables):
            return
        self._studio.running_rules.start(
            *key,
            is_press=press == "pressed",
            context=Context(parent_id=context.id if context else None),
        )

    def _make_up(self, key: RuleKey, since: datetime) -> None:
        """Start a rule whose fixed time came after a moment, as if it did so then."""
        times = self._armed[key].times
        zone = dt_util.get_default_time_zone()
        moment = last_time(times, since, dt_util.utcnow(), zone)
        if moment is not None:
            self._studio.running_rules.start(*key, at=moment)

    def _log(self, device_id: str, name: str, armed: _ArmedRule) -> None:
        """
        Say once that a rule does not work, unless its integration may only be late.

        What Home Assistant said can have parts of a template in it, so that is told in
        the panel only.
        """
        if armed.is_logged or self._hass.state is not CoreState.running:
            return
        armed.is_logged = True
        LOGGER.warning(
            'Home Assistant refuses a trigger of the rule "%s" for the display "%s". '
            "Studio tries again when an integration was loaded",
            name,
            display_name(self._hass, device_id) or device_id,
        )

    @callback
    def _note_entry(self, _change: ConfigEntryChange, entry: ConfigEntry) -> None:
        if entry.state is ConfigEntryState.LOADED:
            self._plan_retry(self._hass)

    @callback
    def _plan_retry(self, _hass: HomeAssistant) -> None:
        """Try again what does not work, once no more integrations are loaded."""
        self._stop_retry()
        if all(rule.is_ready and not rule.refused for rule in self._armed.values()):
            return

        @callback
        def retry(_now: datetime) -> None:
            self._cancel_retry = None
            for key, armed in self._armed.items():
                if armed.refused:
                    self._try(key, self._known[key[0]][key[1]].name)

        job = HassJob(retry, cancel_on_shutdown=True)
        self._cancel_retry = async_call_later(self._hass, RETRY_DELAY, job)

    def _stop_retry(self) -> None:
        if self._cancel_retry is not None:
            self._cancel_retry()
            self._cancel_retry = None


def _may_run_now(before: Rule | None, now: Rule) -> bool:
    """Return whether a rule that was saved may have begun today already."""
    if not now.has_end:
        return False
    return before is None or not now.runs_like(before)
