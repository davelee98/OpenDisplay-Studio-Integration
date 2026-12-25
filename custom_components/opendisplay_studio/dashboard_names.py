"""Names that tell the dashboards apart, for lists that show nothing but names."""

from __future__ import annotations

from typing import TYPE_CHECKING, Literal, NamedTuple

if TYPE_CHECKING:
    from collections.abc import Iterable


class DashboardSummary(NamedTuple):
    """What a list needs to know about a stored dashboard, also about a broken one."""

    id: str
    # Empty for a broken one that has no name either.
    name: str
    created_at: str
    status: Literal["ready", "draft", "broken"]
    # The display it is made for, and the size of its picture as it is sent. Both are
    # None for a broken one.
    own_display: str | None = None
    picture_size: tuple[int, int] | None = None


def _by_age(dashboard: DashboardSummary) -> tuple[bool, str, str]:
    # A broken one may have lost the time, and must not rename the others.
    return not dashboard.created_at, dashboard.created_at, dashboard.id


def unique_names(dashboards: Iterable[DashboardSummary]) -> dict[str, str]:
    """
    Return a name for each dashboard that has one, by its ID.

    Of those with the same name, all but the oldest get a number: "Weather (2)". It
    depends only on the names and ages of all stored dashboards. So a name stands for
    the same dashboard on each display, and stays when one of them becomes a Draft.
    """
    named = sorted((entry for entry in dashboards if entry.name), key=_by_age)
    given = {entry.name for entry in named}
    used: set[str] = set()
    names: dict[str, str] = {}
    for entry in named:
        name, number = entry.name, 1
        while name in used or (number > 1 and name in given):
            number += 1
            name = f"{entry.name} ({number})"
        used.add(name)
        names[entry.id] = name
    return names
