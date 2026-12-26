"""The schedule of each display, in a file beside the dashboards."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING, Any, Final, override

from .const import DOMAIN, LOGGER
from .devices import power_source
from .display_entries import DisplayEntries, EntryKind
from .rules import MAX_RULES, DamagedRule, Rule, RuleRefusedError, stored_rules
from .schedules import (
    LONGEST_INTERVAL,
    Schedule,
    check_longest,
    parse_schedule,
    with_changes,
)
from .send_rules import MINIMUM_INTERVALS

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

SCHEDULES: Final = EntryKind(
    name="schedules",
    parse=parse_schedule,
    damaged_entry="A schedule cannot be used and is kept unchanged",
    damaged_file=(
        "Could not read which dashboard each display shows. No display is kept up to "
        "date"
    ),
)
SCHEDULES_KEY: Final = f"{DOMAIN}.{SCHEDULES.name}"


def default_minimum(hass: HomeAssistant, device_id: str) -> timedelta:
    """Return the shortest interval of a display that the user did not choose."""
    return MINIMUM_INTERVALS[power_source(hass, device_id)]


class ScheduleStore(DisplayEntries[Schedule]):
    """Keeps which dashboard each display shows by itself, and how often."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no schedule."""
        super().__init__(hass, SCHEDULES)

    @override
    async def async_load(self) -> None:
        """Read what was stored, and name the rules that cannot be used."""
        await super().async_load()
        for schedule in self._entries.values():
            for rule in schedule.rules:
                if isinstance(rule, DamagedRule):
                    LOGGER.warning(
                        "A rule cannot be used and is kept unchanged: %s", rule.error
                    )

    def all(self) -> dict[str, Schedule]:
        """Return the schedules that can be used, by device ID."""
        return dict(self._entries)

    def automatic(self) -> dict[str, Schedule]:
        """Return the schedules of the displays that are kept up to date."""
        return {
            device_id: schedule
            for device_id, schedule in self._entries.items()
            if schedule.is_automatic
        }

    def normal_dashboard_id(self, device_id: str) -> str | None:
        """Return the dashboard that a display shows if nothing takes its place."""
        schedule = self.get(device_id)
        return schedule.dashboard_id if schedule else None

    def minimum_interval(self, device_id: str) -> timedelta:
        """Return how long automatic sends to a display wait after a delivery."""
        schedule = self.get(device_id)
        if schedule is None or schedule.minimum_minutes is None:
            return default_minimum(self._hass, device_id)
        return timedelta(minutes=schedule.minimum_minutes)

    def longest_interval(self, device_id: str) -> timedelta:
        """Return after how long the picture of a display is checked in any case."""
        schedule = self.get(device_id)
        chosen = schedule and schedule.longest_minutes
        longest = timedelta(minutes=chosen) if chosen else LONGEST_INTERVAL
        return max(longest, self.minimum_interval(device_id))

    async def async_change(
        self, device_id: str, name: str, changes: dict[str, Any]
    ) -> None:
        """
        Store what the user changed for a display, or raise what is wrong with it.

        `name` is that of the display, for the error.
        """

        def change(stored: object) -> dict[str, Any]:
            entry = with_changes(stored or self._damaged_rules(device_id), changes)
            schedule = parse_schedule(name, entry)
            # The default can grow. The user can still change everything else then.
            is_changed = "minimumMinutes" in changes or "longestMinutes" in changes
            if is_changed and schedule.minimum_minutes is None:
                minimum = default_minimum(self._hass, device_id)
                check_longest(name, schedule, minimum)
            return entry | schedule.as_dict()

        await self._async_store(device_id, name, change)

    def _damaged_rules(self, device_id: str) -> dict[str, Any]:
        """
        Return the rules beside a schedule that cannot be used.

        A change of that schedule starts from the defaults, but the user made the rules
        apart from it and would not notice that they are gone.
        """
        entry = self._data["displays"].get(device_id)
        if not isinstance(entry, dict) or "rules" not in entry:
            return {}
        return {"rules": entry["rules"]}

    async def async_add_rule(self, device_id: str, name: str, rule: Rule) -> None:
        """
        Store a new rule of a display, or raise why it cannot have one.

        `name` is that of the display, for the error.
        """

        def add(stored: object) -> dict[str, Any]:
            entry = _entry(stored)
            if self.normal_dashboard_id(device_id) is None:
                message = f"{name}: choose the dashboard that it shows without a rule"
                raise RuleRefusedError("no_normal_dashboard", message)
            rules = stored_rules(entry.get("rules"))
            if len(rules) >= MAX_RULES:
                message = f"{name}: a display can have at most {MAX_RULES} rules"
                raise RuleRefusedError("too_many_rules", message)
            return {**entry, "rules": [*rules, rule.as_dict()]}

        await self._async_store(device_id, name, add)

    async def async_replace_rule(
        self, device_id: str, name: str, rule_id: str, rule: Rule | None
    ) -> None:
        """Store a rule in the place of another one, or delete that if it is None."""

        def replace(stored: object) -> dict[str, Any]:
            entry = _entry(stored)
            ids = [known.id for known in parse_schedule(name, entry).rules]
            if rule_id not in ids:
                message = f"{name}: there is no rule with the ID {rule_id}"
                raise RuleRefusedError("rule_unknown", message)
            index = ids.index(rule_id)
            rules = stored_rules(entry["rules"])
            new = [] if rule is None else [rule.as_dict()]
            rules = [*rules[:index], *new, *rules[index + 1 :]]
            if rules:
                return {**entry, "rules": rules}
            # Without rules the entry looks as before the first one.
            return {key: value for key, value in entry.items() if key != "rules"}

        await self._async_store(device_id, name, replace)


def _entry(stored: object) -> dict[str, Any]:
    """Return a stored entry; an empty one without any that can be used."""
    return stored if isinstance(stored, dict) else {}
