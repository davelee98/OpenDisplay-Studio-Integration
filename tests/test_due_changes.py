"""Which change of its dashboard a display still has to get, as a table."""

from __future__ import annotations

from dataclasses import replace
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.delivery_record import Delivery
from custom_components.opendisplay_studio.due_changes import (
    Change,
    after_news,
    due_now,
    new_change,
    showing,
)
from custom_components.opendisplay_studio.send_history import Cause, LoggedSend
from custom_components.opendisplay_studio.what_runs import Running

from .test_paced_sends import at

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.send_rules import Origin

# It counts from request 5, and picture 7 brings it.
CHANGE = Change(1, "paced", Cause("rule", "G"), since=5, brought_by=7)


def picture(
    status: str = "sending",
    *,
    generation: int = 7,
    origin: Origin = "switch",
    request: int = 6,
    **known: Any,
) -> Delivery:
    if status in ("delivered", "accepted"):
        known["counts_from"] = at(0)
    return Delivery(
        "hall",
        "picture",
        generation,
        dashboard_id="G",
        origin=origin,
        request=request,
        status="unconfirmed" if status == "accepted" else status,  # type: ignore[arg-type]
        **known,
    )


def of_person(status: str, request: int) -> Delivery:
    return picture(status, generation=8, origin="person", request=request)


@pytest.mark.parametrize(
    ("latest", "is_due"),
    [
        (None, True),
        # It brings the change.
        (picture("sending"), False),
        (picture("queued"), False),
        (picture("delivered"), False),
        (picture("accepted"), False),
        # Unless it is lost.
        (picture("dropped"), True),
        (picture("dropped", reason="expired"), True),
        (picture("failed"), True),
        (picture("unconfirmed"), True),
        # Somebody sent another picture past Studio.
        (picture("dropped", reason="replaced"), False),
        # One of Studio from before.
        (picture("delivered", generation=6), True),
        (picture("queued", generation=6), True),
        # What a person asked for since is newer, but not if it is lost.
        (of_person("sending", 6), False),
        (of_person("queued", 6), False),
        (of_person("delivered", 6), False),
        (of_person("dropped", 6), True),
        (of_person("failed", 6), True),
        # What was asked for before is not.
        (of_person("queued", 5), True),
        (of_person("delivered", 5), True),
    ],
)
def test_whether_it_is_due(latest: Delivery | None, *, is_due: bool) -> None:
    assert due_now(None, latest) is None
    assert due_now(CHANGE, latest) == (CHANGE if is_due else None)


@pytest.mark.parametrize(
    ("news", "latest", "is_left"),
    [
        (picture("queued"), None, True),
        (picture("delivered"), None, False),
        (picture("accepted"), None, False),
        (picture("dropped"), None, True),
        (picture("dropped", reason="replaced"), None, False),
        # Another one of Studio took its place, and may be lost itself.
        (picture("dropped", reason="replaced"), of_person("queued", 6), True),
        (picture("delivered", generation=6), None, True),
        (of_person("queued", 6), None, True),
        (of_person("delivered", 6), None, False),
        (of_person("delivered", 5), None, True),
    ],
)
def test_what_is_left_after_news(
    news: Delivery, latest: Delivery | None, *, is_left: bool
) -> None:
    left = after_news(CHANGE, news, latest or news)

    assert left == (CHANGE if is_left else None)


@pytest.mark.parametrize(
    ("status", "dashboard_id", "expected"),
    [
        ("delivered", "G", None),
        ("queued", "G", CHANGE),
        ("sending", "G", CHANGE),
        ("failed", "G", replace(CHANGE, brought_by=None)),
        ("delivered", "N", replace(CHANGE, brought_by=None)),
    ],
)
def test_a_picture_that_is_there_already(
    status: str, dashboard_id: str, expected: Change | None
) -> None:
    change = replace(CHANGE, brought_by=None)

    assert new_change(change, dashboard_id, picture(status)) == expected
    assert new_change(change, dashboard_id, None) == change


@pytest.mark.parametrize(
    ("latest", "is_left"),
    [
        (of_person("delivered", 6), False),
        (of_person("delivered", 5), True),
        (of_person("queued", 6), True),
        (of_person("failed", 6), True),
    ],
)
def test_somebody_else_sent_something(latest: Delivery, *, is_left: bool) -> None:
    change = replace(CHANGE, brought_by=None)

    assert new_change(change, "N", latest) == (change if is_left else None)


def test_a_pause_takes_its_hurry() -> None:
    hurried = replace(CHANGE, pace="at_once", is_return=True, is_press=True)

    assert hurried.is_hurried
    assert replace(CHANGE, is_return=True).is_hurried
    assert hurried.in_pause() == CHANGE
    assert not CHANGE.is_hurried


def logged(who: str, minute: int) -> LoggedSend:
    return LoggedSend("hall", at(minute), Cause(who), "N", "N")  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("latest", "last", "dashboards"),
    [
        (None, None, ""),
        (None, logged("entity", 1), "N"),
        (picture("delivered"), logged("entity", 1), "G"),
        # One that is not there for sure leaves both possible.
        (picture("sending"), logged("entity", 1), "GN"),
        (picture("queued"), logged("entity", 1), "GN"),
        (picture("failed"), logged("entity", 1), "GN"),
        (picture("failed"), None, "G"),
        (picture("failed"), logged("person", 1), "G"),
        # That of a person is none of Studio itself.
        (of_person("queued", 6), logged("entity", 1), "N"),
        (of_person("delivered", 6), logged("entity", 1), ""),
        (None, logged("person", 1), ""),
    ],
)
def test_which_dashboards_a_display_may_show(
    latest: Delivery | None, last: LoggedSend | None, dashboards: str
) -> None:
    assert showing(latest, last).dashboards == set(dashboards)


@pytest.mark.parametrize(
    ("latest", "last", "is_newer"),
    [
        (of_person("delivered", 6), None, True),
        (of_person("delivered", 5), None, False),
        (None, logged("person", 6), True),
        (None, logged("automation", 6), True),
        (None, logged("person", 5), False),
        (None, logged("entity", 6), False),
        (None, None, False),
        # The rule may be there already.
        (picture("failed"), logged("person", 6), False),
    ],
)
def test_whether_a_person_sent_something_after_a_start(
    latest: Delivery | None, last: LoggedSend | None, *, is_newer: bool
) -> None:
    now = showing(latest, last)

    assert now.is_newer_than(Running("rule", at(5), asked=5)) is is_newer
    assert now.is_newer_than(None) is (now.is_of_others and not now.dashboards)
