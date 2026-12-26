"""What the panel is told about the rules of the displays, and what is wrong there."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any, Final, cast

from homeassistant.core import CoreState, callback
from homeassistant.exceptions import ServiceValidationError

from .const import DOMAIN
from .rule_triggers import (
    async_checked,
    names_something_missing,
    used_entities,
    uses_something_missing,
)
from .rules import DamagedRule, Rule, RuleRefusedError
from .send_checks import check_choice, ready_dashboard

if TYPE_CHECKING:
    from asyncio import Task
    from collections.abc import Callable, Iterator

    from homeassistant.core import EventStateChangedData, HomeAssistant

    from . import OpenDisplayStudioData

    type RuleKey = tuple[str, str]
    type Triggers = list[dict[str, Any]]

# What can be wrong with the dashboard of a rule. A display that is out of reach is no
# reason: nobody knows whether the dashboard fits it.
DASHBOARD_PROBLEMS: Final = frozenset(
    {"dashboard_unknown", "dashboard_draft", "dashboard_broken", "display_size"}
)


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
        # The checked triggers beside those they were made from, None for refused ones.
        self._checked: dict[RuleKey, tuple[Triggers, Triggers | None]] = {}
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
            self._entities = set().union(*map(used_entities, filter(None, checked)))
            self._tell()

    def _rules(self) -> Iterator[tuple[RuleKey, Rule]]:
        for device_id, schedule in self._studio.schedules.all().items():
            for rule in schedule.rules:
                if isinstance(rule, Rule):
                    yield (device_id, rule.id), rule

    async def _async_checked(self, rule: Rule) -> Triggers | None:
        try:
            return await async_checked(self._hass, rule.triggers)
        except RuleRefusedError:
            return None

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
        problem = self._trigger_problem(device_id, rule) or self._dashboard_problem(
            device_id, rule
        )
        return {**rule.as_dict(), **({"problem": problem} if problem else {})}

    def _trigger_problem(self, device_id: str, rule: Rule) -> str | None:
        triggers, checked = self._checked.get((device_id, rule.id), (None, None))
        if triggers != rule.triggers:
            return None
        if checked is None:
            is_missing = names_something_missing(self._hass, rule.triggers)
            return "trigger_missing" if is_missing else "invalid_trigger"
        if self._hass.state is not CoreState.running:
            # Many entities come late. While it still starts, `is_running` is true.
            return None
        is_missing = uses_something_missing(self._hass, checked)
        return "trigger_missing" if is_missing else None

    def _dashboard_problem(self, device_id: str, rule: Rule) -> str | None:
        if rule.dashboard_id is None:
            schedule = self._studio.schedules.get(device_id)
            has_normal_one = schedule is not None and schedule.dashboard_id is not None
            return None if has_normal_one else "no_normal_dashboard"
        dashboards = self._studio.dashboards
        try:
            dashboard = ready_dashboard(dashboards, rule.dashboard_id)
            check_choice(self._hass, dashboard, device_id)
        except ServiceValidationError as err:
            problem = str(err.translation_key)
            return problem if problem in DASHBOARD_PROBLEMS else None
        return None
