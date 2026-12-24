"""Choose readings in a stable order, independent of availability."""

from __future__ import annotations

from typing import Any, Final

from custom_components.opendisplay_studio.sdk import number_of

type Entity = dict[str, Any]

STATES: Final = (
    "lock",
    "cover",
    "climate",
    "light",
    "switch",
    "fan",
    "vacuum",
    "media_player",
    "alarm_control_panel",
    "valve",
    "humidifier",
    "siren",
    "water_heater",
    "lawn_mower",
    "device_tracker",
    "binary_sensor",
)
CONTACTS: Final = {
    "door",
    "window",
    "opening",
    "garage_door",
    "motion",
    "presence",
    "occupancy",
    "smoke",
    "moisture",
}
READINGS: Final = ("temperature", "humidity", "power", "battery")


def _group(entity: Entity) -> int | None:
    domain = entity["domain"]
    kind = entity["device_class"]
    if domain == "sensor":
        if (
            entity["state"] not in {"unknown", "unavailable"}
            and number_of(entity["state"]) is None
        ):
            return None
        if kind in READINGS:
            return 1 + READINGS.index(kind)
        measured = entity["unit"] and kind not in {"timestamp", "date", "enum"}
        return len(READINGS) + 1 if measured else None
    if domain == "binary_sensor" and kind not in CONTACTS:
        return None
    if domain in STATES and entity["category"] != "diagnostic":
        return 0
    return None


def choose(entities: list[Entity]) -> list[Entity]:
    """Show one of each preferred kind before duplicates and other measurements."""
    buckets: list[list[Entity]] = [[] for _ in range(len(READINGS) + 2)]
    for entity in sorted(entities, key=lambda item: item["id"]):
        if (group := _group(entity)) is not None:
            buckets[group].append(entity)
    buckets[0].sort(
        key=lambda item: (bool(item["short_name"]), STATES.index(item["domain"]))
    )
    first = [group[0] for group in buckets[:-1] if group]
    rest = [item for group in buckets[:-1] for item in group[1:]]
    return first + rest + buckets[-1]
