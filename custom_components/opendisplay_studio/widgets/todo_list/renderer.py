"""To-do list: what is left to do, one line for each item, the first due on top."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import TYPE_CHECKING, Any, Final

from custom_components.opendisplay_studio.sdk import (
    LIST_GAP,
    ListRows,
    Look,
    WidgetContext,
    compose,
    earliest,
    fits_counter,
    format_relative_day,
    format_time,
    line_width,
    list_counter,
    list_rows,
    list_text_size,
    most_important,
    next_midnight,
    show_old_data,
    without_line_breaks,
)
from custom_components.opendisplay_studio.widgets.todo_list.tasks import (
    Task,
    tasks_of,
)

if TYPE_CHECKING:
    from datetime import datetime

OPEN_ICON: Final = "checkbox-blank-outline"
COMPLETED_ICON: Final = "checkbox-marked"
LATE_ICON: Final = "alert"
# The label or the day goes when a title would be cut to less than this beside it.
TITLE_BESIDE_LABEL: Final = 100
TITLE_BESIDE_DUE: Final = 80
DETAILS_SIZE: Final = 12
# The share of the width that the label of a list may take.
LABEL_SHARE: Final = 0.25


@dataclass(frozen=True, slots=True)
class Details:
    """What stands beside the titles. All rows show the same, or a date looks absent."""

    label: bool
    due: bool


@dataclass(frozen=True, slots=True)
class Plan:
    """Which tasks are shown, in how many rows, with what beside them and how large."""

    shown: list[Task]
    left_out: list[Task]
    rows: ListRows
    details: Details
    size: int


def _title(context: WidgetContext, task: Task) -> str:
    return task.title or context.t("no_title")


def _due_text(context: WidgetContext, task: Task) -> str:
    """Return the day a task is due, or the time when that is today."""
    if task.due is None:
        return ""
    today = context.now.date()
    if task.has_time and task.due.date() == today:
        return format_time(task.due, use_24h=context.options["use24h"])
    return format_relative_day(task.due.date(), today, context)


def _longest_label(context: WidgetContext) -> int:
    return round(context.box.width * LABEL_SHARE)


def _label_width(context: WidgetContext, label: str, size: int) -> int:
    return min(line_width(label, size), _longest_label(context))


def _title_room(context: WidgetContext, task: Task, details: Details, size: int) -> int:
    """Return the width left for the title beside everything else in its row."""
    beside = [size]
    if task.late:
        beside.append(size)
    if details.label and task.label:
        beside.append(_label_width(context, task.label, size))
    if details.due and task.due is not None:
        beside.append(line_width(_due_text(context, task), size))
    return context.box.width - 2 * LIST_GAP - sum(beside) - LIST_GAP * len(beside)


def _leaves_titles(
    context: WidgetContext, tasks: list[Task], details: Details, enough: int
) -> bool:
    """Return whether every title is whole, or gets `enough` width before it is cut."""
    return all(
        _title_room(context, task, details, DETAILS_SIZE)
        >= min(line_width(_title(context, task), DETAILS_SIZE), enough)
        for task in tasks
    )


def _details(context: WidgetContext, tasks: list[Task]) -> Details:
    """Return what leaves the titles enough room: the label goes first, then the day."""
    everything = Details(label=True, due=context.options["showDue"])
    if _leaves_titles(context, tasks, everything, TITLE_BESIDE_LABEL):
        return everything
    without_label = replace(everything, label=False)
    if _leaves_titles(context, tasks, without_label, TITLE_BESIDE_DUE):
        return without_label
    return Details(label=False, due=False)


def _text_size(
    context: WidgetContext, tasks: list[Task], details: Details, row_height: int
) -> int:
    """Return the largest size at which every title, and every label that can, fits."""
    longest = _longest_label(context)

    def label_fits(label: str, size: int) -> bool:
        return (
            line_width(label, size) <= longest
            or line_width(label, DETAILS_SIZE) > longest
        )

    def fits(size: int) -> bool:
        return all(
            line_width(_title(context, task), size)
            <= _title_room(context, task, details, size)
            and (not details.label or label_fits(task.label, size))
            for task in tasks
        )

    return list_text_size(context.options, row_height, fits)


def _plan(context: WidgetContext, tasks: list[Task], *, has_unreadable: bool) -> Plan:
    """Arrange as many tasks as fit and are allowed; the late ones get a place first."""
    most = context.options["maxItems"]
    places = len(tasks) if most is None else min(len(tasks), int(most))
    # The last line is also needed for a list that cannot be read, as for one more task.
    needed = len(tasks) + has_unreadable
    rows = list_rows(context.box.height, needed, places)
    shown, left_out = most_important(tasks, rows.count, lambda task: not task.late)
    details = _details(context, shown)
    size = _text_size(context, shown, details, rows.height)
    return Plan(shown, left_out, rows, details, size)


def _overdue_color(context: WidgetContext, look: Look) -> str:
    return look.highlight(context.options["overdueColor"], context.display)


def _list_color(context: WidgetContext, look: Look, task: Task) -> str:
    """Return the color picked for the list of a task, as the display can show it."""
    return look.highlight(task.color or look.ink, context.display)


def _row(context: WidgetContext, look: Look, task: Task, plan: Plan) -> dict[str, Any]:
    """Return one task: its box, title and list, a sign if it is late, and its day."""
    size = plan.size
    color = _list_color(context, look, task)
    due_color = _overdue_color(context, look) if task.late else look.ink
    box = COMPLETED_ICON if task.completed else OPEN_ICON
    children = [
        look.icon(box, size=size, color=color),
        look.text(_title(context, task), size=size, truncate=True, grow=1),
    ]
    if plan.details.label and task.label:
        width = _label_width(context, task.label, size)
        children.append(
            look.text(task.label, size=size, color=color, truncate=True, w=width)
        )
    if task.late:
        # Many displays have no color to warn with.
        children.append(look.icon(LATE_ICON, size=size, color=due_color))
    if plan.details.due and task.due is not None:
        due = _due_text(context, task)
        children.append(
            look.text(due, size=size, color=due_color, w=line_width(due, size))
        )
    return {
        "type": "row",
        "gap": LIST_GAP,
        "padding": [0, LIST_GAP],
        "grow": 1,
        "children": children,
    }


def _counter_text(context: WidgetContext, left_out: list[Task], unreadable: int) -> str:
    """
    Return what the list does not show: more tasks, late ones, lists it cannot read.

    A narrow frame has no room for all three. It says what matters most.
    """
    parts = []
    if left_out:
        parts.append(context.t("more", count=len(left_out)))
    if late := sum(task.late for task in left_out):
        parts.append(context.t("more_overdue", count=late))
    if unreadable:
        key = "list_unavailable" if unreadable == 1 else "lists_unavailable"
        parts.append(context.t(key, count=unreadable))
    while len(parts) > 1 and not fits_counter(", ".join(parts), context.box.width):
        del parts[0]
    return ", ".join(parts)


def _list(
    context: WidgetContext, look: Look, tasks: list[Task], unreadable: int
) -> dict[str, Any]:
    """Lay out the tasks one below the other, and say what is not shown."""
    plan = _plan(context, tasks, has_unreadable=unreadable > 0)
    children: list[dict[str, Any]] = []
    for task in plan.shown:
        if children and context.options["showDividers"]:
            children.append(look.divider())
        children.append(_row(context, look, task, plan))
    if plan.rows.has_counter:
        any_late = any(task.late for task in plan.left_out)
        color = _overdue_color(context, look) if any_late else look.ink
        text = _counter_text(context, plan.left_out, unreadable)
        children.append(list_counter(look, text, context.box.width, color))
    return {"type": "column", **look.frame(), "children": children}


def _message(context: WidgetContext, unreadable: int) -> str:
    """Return why there is no task to show. A list that fails is never "all done"."""
    if not context.sources["lists"]:
        return context.t("choose_lists")
    if unreadable:
        return context.t("not_available")
    return without_line_breaks(context.options["emptyText"]) or context.t(
        "nothing_to_do"
    )


def _tasks(context: WidgetContext) -> list[Task]:
    return tasks_of(context.sources["lists"], context.data["lists"], context.now)


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the tasks of all picked lists, or say why there are none."""
    look = Look.of(context)
    unreadable = sum(data["missing"] for data in context.data["lists"])
    tasks = _tasks(context)
    if not tasks:
        message = _message(context, unreadable)
        return compose(context, look.message(context.box, message))
    return compose(context, _list(context, look, tasks, unreadable))


def next_change(context: WidgetContext) -> datetime | None:
    """
    Return when the next task of today is late, or midnight when one has a due date.

    By midnight "tomorrow" has another meaning, and what was due today is late.
    """
    can_change = [
        task
        for task in _tasks(context)
        if task.due
        and (context.options["showDue"] or not (task.completed or task.late))
    ]
    if not can_change:
        return None
    late = [task.late_today(context.now) for task in can_change]
    return earliest(context, [*late, next_midnight(context)])


RENDERER = render
NEXT_CHANGE = next_change
