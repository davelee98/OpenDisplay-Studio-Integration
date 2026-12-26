"""
The files a dashboard or a group is exported to and imported from.

One JSON object holds the whole design of a dashboard: its name, mode, language,
display, elements and, for a basic one, its layout. It carries nothing of the
installation it came from (no store id, no status, no timestamps, no device), so any
installation can import it.

A file made for others can also have `slots`, the sources its user has to fill. They
stand beside the dashboard, because they are no part of it: no dashboard stores them and
an export writes none.

The file of a group has a format of its own. It holds one container with its elements
and what its size and its colors depend on: the size, the padding and the palette of the
display it was made for. Everything else is as in the file of a dashboard.
"""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Final

from custom_components.opendisplay_studio.items import (
    CONTAINER_KIND,
    MAX_DEPTH,
    MAX_ITEMS,
    container_levels,
    count_items,
)
from custom_components.opendisplay_studio.validation import check_nesting, fail

FILE_FORMAT: Final = "opendisplay-studio-dashboard"
FILE_VERSION: Final = 2
GROUP_FORMAT: Final = "opendisplay-studio-group"
GROUP_VERSION: Final = 1
# What a file carries of a dashboard, as far as the dashboard has it.
DESIGN_KEYS: Final = (
    "name",
    "mode",
    "language",
    "timeFormat",
    "display",
    "layout",
    "items",
)
# Version 1 left out the mode and the layout, so what it says of them means nothing.
VERSION_1_KEYS: Final = ("name", "display", "items")
# What belongs to an installation, not to a design.
INSTALLATION_DISPLAY_KEYS: Final = frozenset({"deviceId"})
# What the size and the colors of a group depend on.
GROUP_DISPLAY_KEYS: Final = ("width", "height", "padding", "palette")
# The code for a file of the right format that lacks a part, which the message names.
INCOMPLETE_FILE: Final = "incomplete_file"


class DashboardFileError(ValueError):
    """A file has no dashboard or no group that this version can read."""

    def __init__(self, code: str, message: str) -> None:
        """Keep the stable `code` the panel shows a message for."""
        super().__init__(message)
        self.code = code


@dataclass(frozen=True, slots=True)
class DashboardFile:
    """What was read of a file, not validated yet."""

    version: int
    design: dict[str, Any]
    # The sources the user has to fill, which `source_slots.py` describes and reads.
    slots: object = field(default_factory=list)


def portable_display(display: dict[str, Any]) -> dict[str, Any]:
    """Return the display settings without what belongs to an installation."""
    return {
        key: value
        for key, value in display.items()
        if key not in INSTALLATION_DISPLAY_KEYS
    }


def export_file(dashboard: dict[str, Any]) -> dict[str, Any]:
    """Return the file for a validated dashboard."""
    return {
        **_header(FILE_FORMAT, FILE_VERSION),
        "dashboard": _design(dashboard, DESIGN_KEYS),
    }


def export_group_file(dashboard: dict[str, Any]) -> dict[str, Any]:
    """Return the file for the group that is all there is in a validated dashboard."""
    [group] = dashboard["items"]
    if group["kind"] != CONTAINER_KIND:
        fail("only a group or a container can be a file of its own")
    return {
        **_header(GROUP_FORMAT, GROUP_VERSION),
        "display": _group_display(dashboard["display"]),
        "group": deepcopy(group),
    }


def _header(file_format: str, version: int) -> dict[str, Any]:
    now = datetime.now(UTC).isoformat()
    return {"format": file_format, "version": version, "exportedAt": now}


def _group_display(display: dict[str, Any]) -> dict[str, Any]:
    return {key: display[key] for key in GROUP_DISPLAY_KEYS if key in display}


def _design(dashboard: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    """Return a copy of what a file carries of a dashboard."""
    design = {key: deepcopy(dashboard[key]) for key in keys if key in dashboard}
    design["display"] = portable_display(design["display"])
    return design


def read_file(raw: object) -> DashboardFile:
    """
    Return the design of a file, or refuse the file with a reason.

    A file of version 1 does not say its mode. It is read as an advanced one, also when
    it is empty; whoever imports it has to look for the regions of a basic one.
    """
    file_format = raw.get("format") if isinstance(raw, dict) else None
    if file_format == GROUP_FORMAT:
        raise DashboardFileError(
            "file_is_group", "The file holds a group and not a dashboard"
        )
    if not isinstance(raw, dict) or file_format != FILE_FORMAT:
        raise DashboardFileError(
            "not_a_dashboard_file", "This is not an OpenDisplay Studio dashboard file"
        )
    version = _version(raw, FILE_VERSION)
    dashboard = raw.get("dashboard")
    if not isinstance(dashboard, dict) or not isinstance(dashboard.get("items"), list):
        raise DashboardFileError(INCOMPLETE_FILE, "The file has no elements")
    if not isinstance(dashboard.get("display"), dict):
        raise DashboardFileError(INCOMPLETE_FILE, "The file has no display")
    check_nesting(dashboard)
    if version == 1:
        design = _design(dashboard, VERSION_1_KEYS)
        return DashboardFile(version, {**design, "mode": "advanced"})
    if "mode" not in dashboard:
        raise DashboardFileError(INCOMPLETE_FILE, "The file has no mode")
    slots = raw.get("slots", [])
    return DashboardFile(version, _design(dashboard, DESIGN_KEYS), slots)


def read_group_file(raw: object) -> DashboardFile:
    """
    Return the group of a file as the only element of a design, or refuse the file.

    How many elements it has and how deep they are is known already, so that whoever has
    too many of them learns that and not what else is wrong.
    """
    file_format = raw.get("format") if isinstance(raw, dict) else None
    if file_format == FILE_FORMAT:
        raise DashboardFileError(
            "file_is_dashboard", "The file holds a dashboard and not a group"
        )
    if not isinstance(raw, dict) or file_format != GROUP_FORMAT:
        raise DashboardFileError(
            "not_a_group_file", "This is not an OpenDisplay Studio group file"
        )
    version = _version(raw, GROUP_VERSION)
    group, display = raw.get("group"), raw.get("display")
    if not isinstance(group, dict) or group.get("kind") != CONTAINER_KIND:
        raise DashboardFileError(INCOMPLETE_FILE, "The file has no group")
    if not isinstance(display, dict):
        raise DashboardFileError(INCOMPLETE_FILE, "The file has no display")
    check_nesting(raw, "a group")
    if count_items([group]) > MAX_ITEMS:
        raise DashboardFileError(
            "too_many_elements", f"A dashboard can have at most {MAX_ITEMS} elements"
        )
    if container_levels(group) > MAX_DEPTH:
        raise DashboardFileError(
            "nested_too_deep", f"Containers can be nested at most {MAX_DEPTH} levels"
        )
    design = {
        "name": "Group",
        "mode": "advanced",
        "display": _group_display(display),
        "items": [deepcopy(group)],
    }
    return DashboardFile(version, design, raw.get("slots", []))


def _version(raw: dict[str, Any], newest: int) -> int:
    """Return the version of a file, or refuse one that nobody here can read."""
    version = raw.get("version")
    if not isinstance(version, int) or isinstance(version, bool) or version < 1:
        raise DashboardFileError(INCOMPLETE_FILE, "The file has no version")
    if version > newest:
        raise DashboardFileError(
            "file_too_new",
            "The file was made by a newer version of OpenDisplay Studio; update the "
            "integration to import it",
        )
    return version
