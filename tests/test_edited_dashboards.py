"""
Dashboards that the editor made, with many edits by chance.

The editor stops where the backend would refuse what it makes. Its tests write the
dashboards of the fixture (`edited-dashboards.test.ts`), and this one checks that all of
them can be saved.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

FIXTURE = Path(__file__).parent / "fixtures" / "edited_dashboards.json"
EDITED: list[dict[str, Any]] = json.loads(FIXTURE.read_text(encoding="utf-8"))


def places(dashboard: dict[str, Any]) -> list[tuple[int, ...]]:
    """Return where the containers directly on the display are, and their size."""
    return [
        tuple(item[key] for key in ("x", "y", "width", "height"))
        for item in dashboard["items"]
        if item["kind"] == "container"
    ]


@pytest.mark.parametrize("edited", EDITED)
def test_the_backend_accepts_and_keeps_what_the_editor_makes(
    edited: dict[str, Any],
) -> None:
    accepted = validate_dashboard(edited, DEFAULT_REGISTRY)

    assert accepted["display"]["padding"] == edited["display"]["padding"]
    assert [item["name"] for item in accepted["items"]] == [
        item["name"] for item in edited["items"]
    ]
    # The panel gives a full side the same place and size as the backend.
    assert places(accepted) == places(edited)
