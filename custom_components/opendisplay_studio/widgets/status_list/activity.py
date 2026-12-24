"""Which states of an entity are active, so that a list can show only those."""

from __future__ import annotations

from typing import Final

# The states of each domain in which nothing is going on. Every other state is active,
# so a jammed lock or a state that a later Home Assistant adds is shown, not hidden.
QUIET_STATES: Final[dict[str, frozenset[str]]] = {
    "alarm_control_panel": frozenset({"disarmed"}),
    "binary_sensor": frozenset({"off"}),
    "climate": frozenset({"off"}),
    "cover": frozenset({"closed"}),
    "device_tracker": frozenset({"not_home"}),
    "fan": frozenset({"off"}),
    "humidifier": frozenset({"off"}),
    "input_boolean": frozenset({"off"}),
    "lawn_mower": frozenset({"docked", "paused"}),
    "light": frozenset({"off"}),
    "lock": frozenset({"locked"}),
    "media_player": frozenset({"off", "idle", "standby"}),
    "person": frozenset({"not_home"}),
    "siren": frozenset({"off"}),
    "switch": frozenset({"off"}),
    "update": frozenset({"off"}),
    "vacuum": frozenset({"off", "docked", "idle", "paused"}),
    "valve": frozenset({"closed"}),
    "water_heater": frozenset({"off"}),
}

# The device classes whose quiet states are not those of their domain. A connection
# needs attention when it is lost, and Home Assistant reports that as "off".
QUIET_STATES_BY_DEVICE_CLASS: Final[dict[tuple[str, str | None], frozenset[str]]] = {
    ("binary_sensor", "connectivity"): frozenset({"on"}),
}

QUIET_ELSEWHERE: Final = frozenset({"off"})


def is_active(entity_id: str, state: str, device_class: str | None) -> bool:
    """Return whether a state that could be read is active: open, on or unlocked."""
    domain = entity_id.split(".", maxsplit=1)[0]
    quiet = QUIET_STATES_BY_DEVICE_CLASS.get(
        (domain, device_class), QUIET_STATES.get(domain, QUIET_ELSEWHERE)
    )
    return state not in quiet
