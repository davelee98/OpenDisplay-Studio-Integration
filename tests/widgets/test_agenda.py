"""The agenda: one line for every event, and a count of those without a place."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest

from custom_components.opendisplay_studio.sdk import line_height
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import context_for, load_states, with_options
from tests.widgets.text_boxes import outside, overlapping, text_boxes

WIDGET = "agenda"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / WIDGET)


def _elements(
    state: dict[str, Any], size: tuple[int, int] = (360, 240)
) -> list[dict[str, Any]]:
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size)
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def _with_events(count: int, **options: Any) -> dict[str, Any]:
    """Return an agenda with `count` events of the same day, "Event 1" and so on."""
    state = with_options(deepcopy(STATES["one-event"]), options)
    calendar = state["data"]["calendars"][0]
    event = calendar["events"][0]
    calendar["events"] = [
        event | {"summary": f"Event {number}"} for number in range(1, count + 1)
    ]
    return state


def _drawn_events(elements: list[dict[str, Any]]) -> list[str]:
    return [text for text in _texts(elements) if text.startswith("Event")]


def _counters(elements: list[dict[str, Any]]) -> list[str]:
    return [text for text in _texts(elements) if text.startswith("+")]


def _texts(elements: list[dict[str, Any]]) -> list[str]:
    """Return the texts from the top to the bottom."""
    texts = [element for element in elements if element["type"] == "text"]
    return [text["value"] for text in sorted(texts, key=lambda text: text["y"])]


def _height_for(lines: int) -> int:
    """Return the height of a frame that has room for so many lines of small text."""
    return 2 * 6 + lines * (line_height(10) + 2)


def test_texts_with_line_breaks_are_drawn_on_one_line() -> None:
    options = {"showLocation": True, "showCalendarLabel": True}
    state = with_options(deepcopy(STATES["two-children"]), options)
    state["sources"]["calendars"][0]["label"] = "Ola\nand Jan"
    events = state["data"]["calendars"][0]["events"]
    events[0] |= {"summary": "Swim\n2 pm", "location": "Pool\r\n2nd floor"}

    elements = _elements(state)

    texts = text_boxes(elements)
    assert {"Swim 2 pm", "Pool 2nd floor", "Ola and Jan"} <= texts.keys()
    assert overlapping(elements) == []


def test_a_location_of_blank_lines_has_no_line_of_its_own() -> None:
    state = with_options(deepcopy(STATES["two-children"]), {"showLocation": True})
    for data in state["data"]["calendars"]:
        for event in data["events"]:
            event["location"] = "\n"

    without = _elements(with_options(deepcopy(state), {"showLocation": False}))

    assert _elements(state) == without


@pytest.mark.parametrize("group_by_day", [True, False])
@pytest.mark.parametrize("max_events", [3, 8, 20])
@pytest.mark.parametrize("size", [(180, 90), (360, 240), (800, 480)])
def test_the_last_line_counts_every_event_that_is_not_shown(
    size: tuple[int, int], max_events: int, *, group_by_day: bool
) -> None:
    state = _with_events(18, maxEvents=max_events, groupByDay=group_by_day)

    elements = _elements(state, size)

    shown = len(_drawn_events(elements))
    assert 0 < shown <= max_events
    if shown < 18:
        assert _texts(elements)[-1] == f"+{18 - shown} more"
    assert len(_counters(elements)) == (shown < 18)
    assert outside(elements, size) == []
    assert overlapping(elements) == []


def test_events_of_other_days_and_calendars_count_too() -> None:
    state = deepcopy(STATES["more-events"])

    elements = _elements(state, (800, 480))

    assert _counters(elements) == ["+3 more"]


def test_the_count_is_written_in_the_language_of_the_dashboard() -> None:
    state = _with_events(5, maxEvents=2) | {"language": "de"}

    assert _counters(_elements(state)) == ["+3 weitere"]


def test_ended_events_do_not_count() -> None:
    state = _with_events(3, maxEvents=2)
    state["data"]["calendars"][0]["events"][0] |= {
        "start": "2026-09-30T07:00:00+02:00",
        "end": "2026-09-30T08:00:00+02:00",
    }

    elements = _elements(state)

    assert _drawn_events(elements) == ["Event 2", "Event 3"]
    assert _counters(elements) == []


def test_the_count_takes_the_line_of_the_last_event() -> None:
    size = (180, _height_for(3))

    fitting = _elements(_with_events(3, groupByDay=False), size)
    too_many = _elements(_with_events(4, groupByDay=False), size)

    assert _drawn_events(fitting) == ["Event 1", "Event 2", "Event 3"]
    assert _counters(fitting) == []
    assert _drawn_events(too_many) == ["Event 1", "Event 2"]
    assert _counters(too_many) == ["+2 more"]


@pytest.mark.parametrize("lines", [1, 2])
def test_the_only_event_with_a_place_never_gives_way_to_the_count(lines: int) -> None:
    size = (180, _height_for(lines))
    options = {"groupByDay": lines == 2, "showCalendarLabel": False}

    alone = _elements(_with_events(1, **options), size)
    first_of_many = _elements(_with_events(9, **options), size)

    assert _drawn_events(first_of_many) == ["Event 1"]
    assert first_of_many == alone


def test_no_day_stands_alone_above_the_count() -> None:
    state = _with_events(2)
    events = state["data"]["calendars"][0]["events"]
    events[1] |= {
        "start": "2026-10-01T16:00:00+02:00",
        "end": "2026-10-01T17:00:00+02:00",
    }

    elements = _elements(state, (180, _height_for(3)))

    texts = [text for text in _texts(elements) if text not in {"16:00", "Family"}]
    assert texts == ["Today", "Event 1", "+1 more"]


@pytest.mark.parametrize("text_size", [10, 40, 128])
def test_the_count_is_never_cut(text_size: int) -> None:
    state = _with_events(20, maxEvents=1, textSize=text_size, showTime=False)

    elements = _elements(state, (180, 480))

    assert _counters(elements) == ["+19 more"]
    assert "+19 more" not in outside(elements, (180, 480))
