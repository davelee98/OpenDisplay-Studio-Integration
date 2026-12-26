"""What a display last got for sure, what waits for it, and what never arrived."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from . import OpenDisplayStudioData


def describe_last_deliveries(
    studio: OpenDisplayStudioData, device_id: str
) -> dict[str, Any]:
    """
    Return what the panel is told about the last pictures for a display.

    `lastConfirmed` is not always what the display shows: an upload that failed halfway
    may have left anything there. It never is a picture that was only handed over.
    """
    log = studio.send_log
    problem = log.last_problem(device_id, studio.delivery_times.last(device_id))
    waiting = log.waiting(device_id)
    return {
        "lastConfirmed": _last_confirmed(studio, device_id),
        "lastProblem": problem and problem.for_panel(),
        "waiting": waiting and waiting.for_panel(),
    }


def _last_confirmed(
    studio: OpenDisplayStudioData, device_id: str
) -> dict[str, Any] | None:
    send = studio.kept_pictures.last_confirmed(device_id)
    if send is None:
        return None
    arrived_at = send.ended_at or send.at
    changed_at = studio.sent_pictures.changed_by_others_at(device_id)
    told = {
        "sendId": send.id,
        "at": arrived_at.isoformat(),
        "dashboardId": send.dashboard_id,
        "dashboardName": send.dashboard_name,
        "picture": send.picture,
    }
    if changed_at is not None and changed_at > arrived_at:
        told["changedByOthersAt"] = changed_at.isoformat()
    return told
