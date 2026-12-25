"""The items of several to-do lists as one list: their order, and which are late."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any

from custom_components.opendisplay_studio.sdk import without_line_breaks
from custom_components.opendisplay_studio.sdk.changes import in_utc


@dataclass(frozen=True, slots=True)
class Task:
    """One item, with the label and the color picked for the list it is on."""

    title: str
    label: str
    color: str | None
    due: datetime | None
    has_time: bool
    completed: bool
    late: bool

    def late_today(self, now: datetime) -> datetime | None:
        """Return when the task is late if it is due at a time of today, else None."""
        if self.completed or self.due is None or not self.has_time:
            return None
        if self.due.date() != now.date():
            return None
        # At the time itself it is not late yet.
        return in_utc(self.due) + datetime.resolution


def _is_late(item: dict[str, Any], now: datetime) -> bool:
    """Return whether the time of an open item has passed, or else its whole day."""
    due: datetime | None = item["due"]
    if due is None or item["completed"]:
        return False
    if item["due_has_time"]:
        # The clock shows an hour twice when summer time ends, so it cannot tell.
        return due.timestamp() < now.timestamp()
    return due.date() < now.date()


def _order(task: Task) -> tuple[Any, ...]:
    """
    Return what sorts the tasks: by due date, then those without one, then the done.

    Within a day those without a time come first. A tie keeps the order of the lists.
    """
    if task.completed:
        return (2,)
    if task.due is None:
        return (1,)
    return 0, task.due.date(), task.has_time, task.due.timestamp()


def tasks_of(
    picks: list[dict[str, Any]], lists: list[dict[str, Any]], now: datetime
) -> list[Task]:
    """Merge the lists into one, in the order in which the tasks are shown."""
    tasks = [
        Task(
            title=without_line_breaks(item["summary"]),
            label=without_line_breaks(pick.get("label") or ""),
            color=pick.get("color"),
            due=item["due"],
            has_time=item["due_has_time"],
            completed=item["completed"],
            late=_is_late(item, now),
        )
        for pick, data in zip(picks, lists, strict=True)
        for item in data["items"]
    ]
    return sorted(tasks, key=_order)
