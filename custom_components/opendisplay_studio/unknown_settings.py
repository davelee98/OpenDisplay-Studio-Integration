"""
Refuse the settings of an edited dashboard that Studio does not know.

Validation returns only the settings it knows. So what a text says and a validated
dashboard does not have would be lost without a word, for example because of a typing
mistake. Comparing the two needs no list of settings of its own.
"""

from __future__ import annotations

from typing import Any, Final

from custom_components.opendisplay_studio.bindings import BINDINGS
from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.items import (
    CONTAINER_KIND,
    element_label,
    validate_background,
)
from custom_components.opendisplay_studio.validation import fail

# Validation leaves these out on purpose: templates and bindings when there are none,
# and the former background of a group when the container is no group.
OPTIONAL_KEYS: Final = frozenset({"expressions", BINDINGS})
OPTIONAL_CONTAINER_KEYS: Final = OPTIONAL_KEYS | {"savedBackground"}
# What a migration of an Inklet can rename. Validation refuses unknown keys in both.
MIGRATED_KEYS: Final = frozenset({"options", "sources"})


def refuse_unknown_settings(raw_file: Any, design: dict[str, Any]) -> None:
    """Name the first setting of a valid file that its validated design lacks."""
    known_file = export_file(design)
    dashboard, known = raw_file["dashboard"], known_file["dashboard"]
    _check_keys(raw_file, known_file, "")
    _check_keys(dashboard, known, "dashboard.")
    for part in ("display", "layout"):
        _check(dashboard.get(part), known.get(part), part)
    _check_items(dashboard["items"], known["items"], "items")


def _check_items(
    raw_items: list[dict[str, Any]], known_items: list[dict[str, Any]], place: str
) -> None:
    for index, (raw, known) in enumerate(zip(raw_items, known_items, strict=True)):
        label = element_label(raw, f"{place}[{index}]")
        is_container = known["kind"] == CONTAINER_KIND
        optional = OPTIONAL_CONTAINER_KEYS if is_container else OPTIONAL_KEYS
        settings = {
            key: value
            for key, value in raw.items()
            if key != "children" and (key in known or key not in optional)
        }
        if known["kind"] == "widget":
            settings["widget"] = _without_migrated(raw["widget"], known["widget"])
        _check(settings, known, label)
        if is_container:
            _check_unused_backgrounds(raw, known, label)
            children = raw.get("children", [])
            _check_items(children, known["children"], f"{label}.children")


def _without_migrated(raw: dict[str, Any], known: dict[str, Any]) -> dict[str, Any]:
    """Leave out what cannot be compared once a widget has another version."""
    if raw.get("version", known["version"]) == known["version"]:
        return raw
    return {key: value for key, value in raw.items() if key not in MIGRATED_KEYS}


def _check_unused_backgrounds(
    raw: dict[str, Any], known: dict[str, Any], label: str
) -> None:
    """Check the background a group does not have and the former one of a container."""
    known_background = validate_background({}, "background")
    assert known_background is not None
    for key in ("background", "savedBackground"):
        if isinstance(raw.get(key), dict) and known.get(key) is None:
            _check_keys(raw[key], known_background, f"{label}.{key}.")


def _check(raw: object, known: object, name: str) -> None:
    """Compare a part of a file at any depth."""
    if isinstance(raw, dict) and isinstance(known, dict):
        _check_keys(raw, known, f"{name}.")
        for key, value in raw.items():
            _check(value, known[key], f"{name}.{key}")
    elif isinstance(raw, list) and isinstance(known, list):
        for index, (entry, known_entry) in enumerate(zip(raw, known, strict=False)):
            _check(entry, known_entry, f"{name}[{index}]")


def _check_keys(raw: dict[str, Any], known: dict[str, Any], prefix: str) -> None:
    for key in raw:
        if key not in known:
            fail(f"{prefix}{key} is not a setting that the YAML can change")
