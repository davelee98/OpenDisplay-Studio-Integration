"""How a display hangs, for a picture that is of no dashboard."""

from __future__ import annotations

from typing import TYPE_CHECKING, Final

from .const import DOMAIN

if TYPE_CHECKING:
    from collections.abc import Iterator

    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData

# The results of a send after which the display shows its dashboard, as far as known.
SHOWN: Final = frozenset({"delivered", "unconfirmed"})


def hanging_rotation(hass: HomeAssistant, device_id: str) -> int:
    """
    Return how far a picture is turned clockwise to be upright on a display.

    Only dashboards know that. The one that the display should show counts first, then
    the last one that a send showed there, then those that were made for it, if they
    agree.
    """
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    for dashboard_id in _shown_dashboards(studio, device_id):
        dashboard = studio.dashboards.get(dashboard_id)
        if dashboard is not None:
            return int(dashboard["display"]["rotation"])
    rotations = {
        int(dashboard["display"]["rotation"])
        for dashboard in studio.dashboards.list()
        if dashboard["display"]["deviceId"] == device_id
    }
    return rotations.pop() if len(rotations) == 1 else 0


def _shown_dashboards(studio: OpenDisplayStudioData, device_id: str) -> Iterator[str]:
    """Go through what a display should show and what it showed, the newest first."""
    schedule = studio.schedules.get(device_id)
    if schedule is not None and schedule.dashboard_id is not None:
        yield schedule.dashboard_id
    for send in studio.send_log.sends(device_id):
        if send.result in SHOWN:
            yield send.dashboard_id
