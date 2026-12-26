"""Which way up a display hangs, for a picture that is of no dashboard."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

import pytest

from custom_components.opendisplay_studio.hanging_rotation import hanging_rotation
from custom_components.opendisplay_studio.send_history import Cause

from .test_send_dashboard import LANDSCAPE, PORTRAIT, add_display, save

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.send_history import Result

AUTOMATION: Final = Cause("automation")


@pytest.fixture
def hall(hass: HomeAssistant) -> str:
    return add_display(hass, "Hall")


async def turned(
    studio: OpenDisplayStudioData, rotation: int, device_id: str | None = None
) -> str:
    """Save a dashboard with this rotation and return its ID."""
    width, height = PORTRAIT if rotation in (90, 270) else LANDSCAPE
    display: dict[str, Any] = {"width": width, "height": height}
    dashboard = await save(studio, rotation=rotation, deviceId=device_id, **display)
    return str(dashboard["id"])


def note_send(
    studio: OpenDisplayStudioData,
    device_id: str,
    dashboard_id: str,
    result: Result = "delivered",
) -> None:
    """Note what became of a send, as `sending.py` does."""
    log = studio.send_log
    log.end(log.begin(device_id, AUTOMATION, dashboard_id, "Hall view"), result)


async def test_the_usual_dashboard_comes_first(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str
) -> None:
    usual = await turned(studio, 270)
    note_send(studio, hall, await turned(studio, 90))
    await turned(studio, 180, hall)

    await studio.schedules.async_change(
        hall, "Hall", {"dashboardId": usual, "automatic": False}
    )

    assert hanging_rotation(hass, hall) == 270


async def test_without_one_the_last_dashboard_that_was_shown_counts(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str
) -> None:
    await turned(studio, 180, hall)
    shown = await turned(studio, 90)
    note_send(studio, hall, await turned(studio, 270))
    note_send(studio, hall, shown, "unconfirmed")

    assert hanging_rotation(hass, hall) == 90


@pytest.mark.parametrize("result", ["failed", "dropped", "replaced", "paused"])
async def test_a_send_that_did_not_arrive_does_not_count(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str, result: Result
) -> None:
    note_send(studio, hall, await turned(studio, 90))
    note_send(studio, hall, await turned(studio, 270), result)

    assert hanging_rotation(hass, hall) == 90


async def test_what_is_no_dashboard_any_more_is_passed_over(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str
) -> None:
    gone = await turned(studio, 270)
    note_send(studio, hall, await turned(studio, 90))
    note_send(studio, hall, gone)
    # The card of `orientation_card.py` is of no dashboard.
    note_send(studio, hall, "")
    await studio.schedules.async_change(hall, "Hall", {"dashboardId": gone})
    await studio.dashboards.async_delete(gone)

    assert hanging_rotation(hass, hall) == 90


async def test_else_the_linked_dashboards_tell_if_they_agree(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str
) -> None:
    kitchen = add_display(hass, "Kitchen")
    note_send(studio, kitchen, await turned(studio, 270, kitchen))
    await turned(studio, 90, hall)
    await turned(studio, 90, hall)
    assert hanging_rotation(hass, hall) == 90

    await turned(studio, 180, hall)

    assert hanging_rotation(hass, hall) == 0


async def test_without_anything_it_hangs_as_opendisplay_says(
    hass: HomeAssistant, studio: OpenDisplayStudioData, hall: str
) -> None:
    await turned(studio, 90)

    assert hanging_rotation(hass, hall) == 0
