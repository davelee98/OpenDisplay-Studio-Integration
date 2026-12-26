"""What a display got last, what waits for it, and what never arrived."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from . import OpenDisplayStudioData
    from .send_history import LoggedSend


def describe_last_deliveries(
    studio: OpenDisplayStudioData, device_id: str
) -> dict[str, Any]:
    """
    Return what the panel is told about the last pictures for a display.

    `lastConfirmed` is not always what the display shows: an upload that failed halfway
    may have left anything there. It never is a picture that was only handed over. That
    is `lastHandedOver`, if there was one since.
    """
    log = studio.send_log
    confirmed = log.last_confirmed(device_id)
    handed_over = log.last_handed_over(device_id)
    problem = log.last_problem(device_id)
    waiting = log.waiting(device_id)
    return {
        "lastConfirmed": confirmed and _describe(studio, confirmed),
        "lastHandedOver": handed_over and _describe(studio, handed_over),
        "lastProblem": problem and problem.for_panel(),
        "waiting": waiting and waiting.for_panel(),
    }


def _describe(studio: OpenDisplayStudioData, send: LoggedSend) -> dict[str, Any]:
    """Return what is known of a send that got to its display, or probably did."""
    told = {
        "sendId": send.id,
        "at": (send.ended_at or send.at).isoformat(),
        "dashboardId": send.dashboard_id,
        "dashboardName": send.dashboard_name,
        "picture": send.picture,
    }
    changed_at = studio.sent_pictures.changed_by_others_at(send.device_id)
    if changed_at is not None:
        told["changedByOthersAt"] = changed_at.isoformat()
    return told
