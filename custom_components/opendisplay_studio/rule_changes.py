"""Store and delete the rules of a display, for the panel."""

from __future__ import annotations

from typing import TYPE_CHECKING, cast
from uuid import uuid4

from .const import DOMAIN
from .rule_triggers import async_checked
from .rules import Rule, parse_rule
from .send_checks import check_choice, known_name, ready_dashboard
from .validation import fail

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData


async def async_set_rule(hass: HomeAssistant, device_id: str, value: object) -> Rule:
    """
    Store a rule in place of the one with its ID, or a new one if it has none.

    A dashboard and triggers that stay the same are not checked again. So a rule can
    still be turned off when its dashboard is a Draft now, or an integration is gone.

    Raises `ServiceValidationError` for the display and the dashboard, and
    `DashboardValidationError` for everything else that is wrong with the rule.
    """
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    display = known_name(hass, device_id)
    if not isinstance(value, dict):
        fail(f"{display}: rule must be an object")
    is_new = value.get("id") is None
    if is_new:
        value = {**value, "id": uuid4().hex}
    rule = parse_rule(f"{display}: rule", value)
    schedule = studio.schedules.get(device_id)
    known = schedule and schedule.rule(rule.id)
    stored = known if isinstance(known, Rule) else None
    if rule.dashboard_id is not None and (
        stored is None or stored.dashboard_id != rule.dashboard_id
    ):
        dashboard = ready_dashboard(studio.dashboards, rule.dashboard_id)
        check_choice(hass, dashboard, device_id)
    if stored is None or stored.triggers != rule.triggers:
        await async_checked(hass, rule.triggers)
    if is_new:
        await studio.schedules.async_add_rule(device_id, display, rule)
    else:
        await studio.schedules.async_replace_rule(device_id, display, rule.id, rule)
    return rule


async def async_delete_rule(hass: HomeAssistant, device_id: str, rule_id: str) -> None:
    """Delete a rule, also a damaged one, or raise why that is not possible."""
    studio = cast("OpenDisplayStudioData", hass.data[DOMAIN])
    display = known_name(hass, device_id)
    await studio.schedules.async_replace_rule(device_id, display, rule_id, None)
