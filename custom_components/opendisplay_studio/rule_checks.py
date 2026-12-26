"""What the panel is told about the rules of the displays, and what is wrong there."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any, cast

from homeassistant.core import CoreState, callback

from .const import DOMAIN
from .rule_triggers import (
    async_checked,
    names_something_missing,
    used_entities,
    uses_something_missing,
)
from .rules import DamagedRule, Rule, RuleRefusedError
from .send_checks import dashboard_problem

if TYPE_CHECKING:
    from asyncio import Task
    from collections.abc import Callable, Iterator

    from homeassistant.core import EventStateChangedData, HomeAssistant

    from . import OpenDisplayStudioData

    type RuleKey = tuple[str, str]
    type Triggers = list[dict[str, Any]]


class RuleChecks:
    """
    Checks the stored rules while a panel is open.

    Home Assistant may have to load an integration to check a trigger. So `describe`
    says what is known, and `tell` is called when there may be more to say.
    """

    def __init__(self, hass: HomeAssistant, tell: Callable[[], None]) -> None:
        """Know nothing of any trigger."""
        self._hass = hass
        self._tell = tell
        # The checked triggers beside those they were made from, or why Home Assistant
        # refused them.
        self._checked: dict[RuleKey, tuple[Triggers, Triggers | str]] = {}
        self._entities: set[str] = set()
        self._task: Task[None] | None = None
        self._is_outdated = False
        self._is_stopped = False

    @property
    def _studio(self) -> OpenDisplayStudioData:
        return cast("OpenDisplayStudioData", self._hass.data[DOMAIN])

    @callback
    def look_again(self, *_change: Any) -> None:
        """Check all triggers, also those of an integration that was loaded since."""
        self._is_outdated = True
        if self._task is None or self._task.done():
            self._task = self._hass.async_create_background_task(
                self._async_check(), "Check the rules of the displays"
            )

    @callback
    def stop(self) -> None:
        """Tell nothing any more. What is being loaded for a check goes on."""
        self._is_stopped = True

    async def _async_check(self) -> None:
        while self._is_outdated and not self._is_stopped:
            self._is_outdated = False
            rules = dict(self._rules())
            # All at once, so that one that hangs holds up no other for long.
            checked = await asyncio.gather(*map(self._async_checked, rules.values()))
            if not rules or self._is_stopped:
                continue
            self._checked = {
                key: (rule.triggers, triggers)
                for (key, rule), triggers in zip(rules.items(), checked, strict=True)
            }
            self._entities = {
                entity_id
                for triggers in checked
                if not isinstance(triggers, str)
                for entity_id in used_entities(triggers)
            }
            self._tell()

    def _rules(self) -> Iterator[tuple[RuleKey, Rule]]:
        for device_id, schedule in self._studio.schedules.all().items():
            for rule in schedule.rules:
                if isinstance(rule, Rule):
                    yield (device_id, rule.id), rule

    async def _async_checked(self, rule: Rule) -> Triggers | str:
        try:
            return await async_checked(self._hass, rule.triggers)
        except RuleRefusedError as err:
            return str(err)

    @callback
    def is_coming_or_going(self, event: EventStateChangedData) -> bool:
        """Return whether an entity in a trigger gets its first state or loses it."""
        is_new, is_gone = event["old_state"] is None, event["new_state"] is None
        return is_new != is_gone and event["entity_id"] in self._entities

    def describe(self, device_id: str) -> list[dict[str, Any]]:
        """Return the rules of a display, each with its `problem` if it has one."""
        schedule = self._studio.schedules.get(device_id)
        rules = schedule.rules if schedule else ()
        return [self._describe(device_id, rule) for rule in rules]

    def _describe(self, device_id: str, rule: Rule | DamagedRule) -> dict[str, Any]:
        if isinstance(rule, DamagedRule):
            return {"id": rule.id, "name": rule.name, "problem": "invalid_rule"}
        told = self._trigger_problem(device_id, rule)
        if not told and (problem := self._dashboard_problem(device_id, rule)):
            told = {"problem": problem}
        return {**rule.as_dict(), **(told or self._limit_problem(device_id, rule))}

    def _limit_problem(self, device_id: str, rule: Rule) -> dict[str, str]:
        """Return until when a rule is ignored that changed its display too often."""
        until = self._studio.running_rules.limit.ignored_until((device_id, rule.id))
        # One that moves a list is never ignored, but it may have been another before.
        if until is None or rule.move is not None:
            return {}
        return {"problem": "too_often", "ignoredUntil": until.isoformat()}

    def _trigger_problem(self, device_id: str, rule: Rule) -> dict[str, str]:
        """Return what is wrong with the triggers, in Home Assistant's words if any."""
        triggers, checked = self._checked.get((device_id, rule.id), (None, []))
        # One that is right may still not work.
        words = self._studio.armed_rules.problem(device_id, rule.id)
        if triggers == rule.triggers:
            if self._is_missing(rule, checked):
                return {"problem": "trigger_missing"}
            if isinstance(checked, str):
                words = checked
        return {"problem": "invalid_trigger", "problemText": words} if words else {}

    def _is_missing(self, rule: Rule, checked: Triggers | str) -> bool:
        """Return whether a trigger uses an entity or a device that is gone."""
        if isinstance(checked, str):
            return names_something_missing(self._hass, rule.triggers)
        if self._hass.state is not CoreState.running:
            # Many entities come late. While it still starts, `is_running` is true.
            return False
        return uses_something_missing(self._hass, checked)

    def _dashboard_problem(self, device_id: str, rule: Rule) -> str | None:
        if rule.move is not None:
            schedule = self._studio.schedules.get(device_id)
            return None if schedule and schedule.uses_list else "no_list"
        if rule.dashboard_id is None:
            normal_id = self._studio.schedules.normal_dashboard_id(device_id)
            return None if normal_id else "no_normal_dashboard"
        return dashboard_problem(self._hass, rule.dashboard_id, device_id)
