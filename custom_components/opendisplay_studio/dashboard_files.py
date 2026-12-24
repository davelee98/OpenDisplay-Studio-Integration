"""
The file a dashboard is exported to and imported from.

One JSON object holds the whole design of a dashboard: its name, mode, language,
display, elements and, for a basic one, its layout. It carries nothing of the
installation it came from (no store id, no status, no timestamps, no device), so any
installation can import it.

A file made for others can also have `slots`, the sources its user has to fill. They
stand beside the dashboard, because they are no part of it: no dashboard stores them and
an export writes none.
"""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Final

from custom_components.opendisplay_studio.validation import check_nesting

FILE_FORMAT: Final = "opendisplay-studio-dashboard"
FILE_VERSION: Final = 2
# What a file carries of a dashboard, as far as the dashboard has it. `timeFormat` is
# for ROADMAP 16.5; until then no dashboard has one.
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


class DashboardFileError(ValueError):
    """A file is not a dashboard this version can read."""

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
        "format": FILE_FORMAT,
        "version": FILE_VERSION,
        "exportedAt": datetime.now(UTC).isoformat(),
        "dashboard": _design(dashboard, DESIGN_KEYS),
    }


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
    if not isinstance(raw, dict) or raw.get("format") != FILE_FORMAT:
        raise DashboardFileError(
            "not_a_dashboard_file", "This is not an OpenDisplay Studio dashboard file"
        )
    version = raw.get("version")
    if not isinstance(version, int) or isinstance(version, bool) or version < 1:
        raise DashboardFileError("not_a_dashboard_file", "The file has no version")
    if version > FILE_VERSION:
        raise DashboardFileError(
            "file_too_new",
            "The file was made by a newer version of OpenDisplay Studio; update the "
            "integration to import it",
        )
    dashboard = raw.get("dashboard")
    if not isinstance(dashboard, dict) or not isinstance(dashboard.get("items"), list):
        raise DashboardFileError("not_a_dashboard_file", "The file has no elements")
    if not isinstance(dashboard.get("display"), dict):
        raise DashboardFileError("not_a_dashboard_file", "The file has no display")
    check_nesting(dashboard)
    if version == 1:
        design = _design(dashboard, VERSION_1_KEYS)
        return DashboardFile(version, {**design, "mode": "advanced"})
    if "mode" not in dashboard:
        raise DashboardFileError("not_a_dashboard_file", "The file has no mode")
    slots = raw.get("slots", [])
    return DashboardFile(version, _design(dashboard, DESIGN_KEYS), slots)
