"""The day and week of the calendar widget against the hours."""

from __future__ import annotations

import copy
from datetime import date, datetime
from itertools import combinations
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.calendar.blocks import (
    fills_days,
    piece_of,
    side_by_side,
)
from custom_components.opendisplay_studio.widgets.calendar.events import Event
from custom_components.opendisplay_studio.widgets.calendar.provider import fetch_range
from scripts.widget_devkit.scenario import context_for, load_states, with_options
from tests.widgets.test_catalog import widget_folder

WIDGET = "calendar"
FULL = (800, 480)
STRIPE = 4
BERLIN = ZoneInfo("Europe/Berlin")
WEDNESDAY = date(2026, 8, 12)
HOURS_STATES = ("day", "week", "week-all-day", "week-outside")
SIZES = [
    (240, 140),
    (240, 480),
    (296, 128),
    (333, 199),
    (400, 240),
    (400, 480),
    (560, 300),
    (640, 480),
    (700, 250),
    (800, 240),
    (800, 480),
]

type Element = dict[str, Any]


def _draw(
    state: dict[str, Any],
    size: tuple[int, int] = FULL,
    palette: str = "bw",
    **options: Any,
) -> list[Element]:
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, with_options(state, options), size, palette
    )
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


def _state(state_id: str) -> dict[str, Any]:
    return copy.deepcopy(load_states(widget_folder(WIDGET))[state_id])


def _with(events: list[dict[str, Any]], **options: Any) -> dict[str, Any]:
    """Return a state of one calendar with `events`, by default for one day."""
    state = _state("day")
    state["options"] = {"view": "day", **options}
    state["sources"]["calendars"] = state["sources"]["calendars"][:1]
    state["data"]["calendars"] = state["data"]["calendars"][:1]
    state["data"]["calendars"][0]["events"] = events
    if options.get("view") == "week":
        state["data"]["calendars"][0]["range_start"] = "2026-08-10"
    return state


def _raw(
    title: str, start: str, end: str, *, all_day: bool = False, **more: str
) -> dict[str, Any]:
    """Return an event; a time is written as "12 09:00", a day in August 2026."""

    def moment(value: str) -> str:
        day, clock = value.split()
        return f"2026-08-{day}T{clock}:00+02:00"

    return {
        "summary": title,
        "start": moment(start),
        "end": moment(end),
        "all_day": all_day,
        "location": "",
        "description": "",
        "source": "calendar.work",
        **more,
    }


def _event(start: datetime, end: datetime, *, all_day: bool = False) -> Event:
    return Event("Meeting", "", "", start, end, all_day, "", "black", "calendar")


def _at(day: int, hour: int, minute: int = 0, month: int = 8) -> datetime:
    return datetime(2026, month, day, hour, minute, tzinfo=BERLIN)


def _texts(elements: list[Element]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def _text(elements: list[Element], value: str) -> Element:
    return next(
        element
        for element in elements
        if element["type"] == "text" and element["value"] == value
    )


def _box_of(element: Element) -> Box:
    return primitive_box(element, FULL)


def _blocks(elements: list[Element]) -> list[Box]:
    """Return the outlines of the blocks and bars; the frame is the first element."""
    return [
        _box_of(element)
        for element in elements[1:]
        if element["type"] == "rectangle" and element["width"] == 1
    ]


def _block_of(elements: list[Element], title: str) -> Box:
    """Return the block a title is written in."""
    text = _text(elements, title)
    return next(box for box in _blocks(elements) if _contains(box, _box_of(text)))


def _contains(outer: Box, inner: Box) -> bool:
    return (
        outer.x <= inner.x
        and outer.y <= inner.y
        and inner.right <= outer.right
        and inner.bottom <= outer.bottom
    )


def _overlap(first: Box, second: Box) -> bool:
    return (
        first.x < second.right
        and second.x < first.right
        and first.y < second.bottom
        and second.y < first.bottom
    )


def _arrows(elements: list[Element]) -> list[Element]:
    return [element for element in elements if element["type"] == "polygon"]


def _hour_lines(elements: list[Element]) -> list[int]:
    return sorted(
        element["y_start"]
        for element in elements
        if element["type"] == "line" and element["y_start"] == element["y_end"]
    )


# ---------------------------------------------------------------- the range


def test_the_day_view_asks_for_today_only() -> None:
    start, days = fetch_range({"view": "day", "lookahead": 9}, _at(12, 10))

    assert (start.day, start.hour, days) == (12, 0, 1)


@pytest.mark.parametrize(("first", "day"), [("monday", 10), ("sunday", 9)])
def test_the_week_view_asks_for_the_week_of_today(first: str, day: int) -> None:
    params = {"view": "week", "firstDay": first, "monthMode": "month"}

    start, days = fetch_range(params, _at(12, 10))

    assert (start.day, days) == (day, 7)


# ---------------------------------------------------------------- pieces of events


def test_an_event_over_midnight_is_a_block_on_both_days() -> None:
    event = _event(_at(12, 22), _at(13, 2))

    evening = piece_of(event, WEDNESDAY)
    night = piece_of(event, date(2026, 8, 13))

    assert not fills_days(event)
    assert evening
    assert (evening.start, evening.end) == (22, 24)
    assert (evening.starts_here, evening.ends_here) == (True, False)
    assert night
    assert (night.start, night.end) == (0, 2)
    assert (night.starts_here, night.ends_here) == (False, True)


def test_an_event_that_ends_at_midnight_is_not_on_the_next_day() -> None:
    event = _event(_at(12, 22), _at(13, 0))

    evening = piece_of(event, WEDNESDAY)

    assert evening
    assert evening.ends_here
    assert piece_of(event, date(2026, 8, 13)) is None


def test_an_event_without_a_length_at_midnight_is_on_the_day_it_starts() -> None:
    event = _event(_at(13, 0), _at(13, 0))

    assert piece_of(event, WEDNESDAY) is None
    assert piece_of(event, date(2026, 8, 13)) is not None


@pytest.mark.parametrize(
    ("end", "expected"), [(_at(13, 8, 59), False), (_at(13, 9), True)]
)
def test_an_event_of_a_whole_day_or_more_is_a_bar(
    end: datetime, *, expected: bool
) -> None:
    assert fills_days(_event(_at(12, 9), end)) is expected


def test_blocks_stand_at_the_clock_when_the_clocks_go_forward() -> None:
    event = _event(_at(29, 1, 30, month=3), _at(29, 4, month=3))

    piece = piece_of(event, date(2026, 3, 29))

    assert piece
    assert (piece.start, piece.end) == (1.5, 4)


def test_blocks_stand_at_the_clock_when_the_clocks_go_back() -> None:
    event = _event(_at(25, 1, month=10), _at(25, 4, month=10))

    piece = piece_of(event, date(2026, 10, 25))

    assert piece
    assert (piece.start, piece.end) == (1, 4)


def test_an_event_that_ends_in_the_repeated_hour_keeps_its_start() -> None:
    end = _at(25, 2, 15, month=10).replace(fold=1)
    event = _event(_at(25, 2, 45, month=10), end)

    piece = piece_of(event, date(2026, 10, 25))

    assert piece
    assert (piece.start, piece.end) == (2.75, 2.75)


@pytest.mark.parametrize("day", [_at(29, 0, month=3), _at(25, 0, month=10)])
def test_a_day_on_which_the_clocks_change_is_a_whole_day(day: datetime) -> None:
    event = _event(day, day.replace(day=day.day + 1))

    assert fills_days(event)


# ---------------------------------------------------------------- side by side


def test_entries_that_overlap_stand_side_by_side() -> None:
    slots = side_by_side([(0, 40), (20, 60)], 5)

    assert [(slot.column, slot.columns) for slot in slots] == [(0, 2), (1, 2)]


def test_entries_one_after_the_other_have_the_whole_width() -> None:
    slots = side_by_side([(0, 40), (40, 60)], 5)

    assert [(slot.column, slot.columns) for slot in slots] == [(0, 1), (0, 1)]


def test_an_entry_covers_the_free_columns_beside_it() -> None:
    slots = side_by_side([(0, 90), (0, 30), (0, 30), (50, 90)], 5)

    last = next(slot for slot in slots if slot.members == [3])
    assert (last.column, last.columns, last.width) == (1, 3, 2)


def test_what_needs_too_many_columns_shares_the_last_one() -> None:
    slots = side_by_side([(0, 90), (0, 80), (10, 30), (20, 50), (60, 70)], 2)

    assert [slot.members for slot in slots] == [[0], [1, 2, 3, 4]]


def test_only_what_overlaps_is_counted_together() -> None:
    slots = side_by_side([(0, 90), (0, 20), (10, 30), (60, 70)], 2)

    assert [slot.members for slot in slots] == [[0], [1, 2], [3]]


# ---------------------------------------------------------------- the pictures


def test_a_block_covers_the_time_of_its_event() -> None:
    elements = _draw(_with([_raw("Workshop", "12 09:00", "12 12:00")]))
    lines = _hour_lines(elements)

    block = _block_of(elements, "Workshop")

    assert len(lines) == 15
    assert block.y == lines[2] + 1
    assert block.bottom == lines[5]


def test_the_first_and_last_hour_can_be_set() -> None:
    elements = _draw(_with([], firstHour=0, lastHour=24))
    evening = _draw(_with([], firstHour=18, lastHour=22))

    assert len(_hour_lines(elements)) == 25
    assert "00:00" in _texts(elements)
    assert _texts(evening)[:4] == ["18:00", "19:00", "20:00", "21:00"]


@pytest.mark.parametrize("last", [5, 20])
def test_a_last_hour_that_is_not_after_the_first_means_midnight(last: int) -> None:
    elements = _draw(_with([], firstHour=20, lastHour=last))

    assert _texts(elements)[:4] == ["20:00", "21:00", "22:00", "23:00"]


def test_the_hours_follow_the_clock_of_twelve_hours() -> None:
    written = _texts(_draw(_with([]), use24h=False))

    assert "11 AM" in written
    assert "12 PM" in written


def test_the_week_starts_on_the_first_fetched_day_and_marks_today() -> None:
    state = _with([], view="week")
    state["data"]["calendars"][0]["range_start"] = "2026-08-09"

    elements = _draw(state)

    days = ["Sun 9", "Mon 10", "Tue 11", "Wed 12", "Thu 13", "Fri 14", "Sat 15"]
    assert [text for text in _texts(elements) if text in days] == days
    assert _text(elements, "Wed 12")["color"] == "white"
    assert _text(elements, "Thu 13")["color"] == "black"


def test_a_calendar_that_failed_still_shows_the_right_week() -> None:
    state = _with([], view="week")
    state["data"]["calendars"][0]["range_start"] = ""

    written = _texts(_draw(state, firstDay="sunday"))

    assert "Sun 9" in written
    assert "Sat 15" in written


def test_events_that_fill_days_are_bars_above_the_hours() -> None:
    elements = _draw(
        _with(
            [
                _raw("Trip", "12 00:00", "15 00:00", all_day=True),
                _raw("Festival", "13 18:00", "16 12:00"),
            ],
            view="week",
        )
    )
    first_line = _hour_lines(elements)[0]

    trip, festival = _block_of(elements, "Trip"), _block_of(elements, "Festival")

    assert trip.bottom < first_line
    assert festival.bottom < first_line
    assert festival.width > trip.width
    assert not _overlap(trip, festival)


def test_bars_without_a_lane_are_counted_on_each_of_their_days() -> None:
    bars = [
        _raw(f"Trip {n}", "12 00:00", "14 00:00", all_day=True) for n in range(1, 8)
    ]

    written = _texts(_draw(_with(bars, view="week")))

    assert [text for text in written if text.startswith("Trip")] == [
        "Trip 1",
        "Trip 2",
        "Trip 3",
    ]
    assert written.count("+4 more") == 2


def test_events_outside_the_hours_are_named_above_and_below_the_grid() -> None:
    elements = _draw(
        _with(
            [
                _raw("Run", "12 06:00", "12 07:00"),
                _raw("Cinema", "12 21:00", "12 23:00"),
            ]
        )
    )
    lines = _hour_lines(elements)

    early, late = _text(elements, "06:00 Run"), _text(elements, "21:00 Cinema")

    assert _box_of(early).bottom <= lines[0]
    assert _box_of(late).y > lines[-1]
    assert len(_arrows(elements)) == 2
    assert _blocks(elements) == []


def test_several_events_outside_the_hours_are_named_or_counted() -> None:
    events = [
        _raw(f"Meeting {n} with a long name", "12 05:00", "12 05:30")
        for n in range(1, 9)
    ]

    few = _texts(_draw(_with(events[:2])))
    many = _texts(_draw(_with(events)))
    narrow = _texts(_draw(_with(events[:2], view="week")))

    assert "05:00 Meeting 1 with a long name, 05:00 Meeting 2 with a long name" in few
    assert "+8 more" in many
    assert "+2 more" in narrow


def test_an_event_from_the_day_before_is_named_with_its_end() -> None:
    written = _texts(_draw(_with([_raw("Night shift", "11 22:00", "12 06:00")])))

    assert "- 06:00 Night shift" in written


def test_an_event_that_is_partly_outside_the_hours_has_an_arrow_there() -> None:
    early = _draw(_with([_raw("Breakfast", "12 06:00", "12 08:00")]))
    late = _draw(_with([_raw("Dinner", "12 20:00", "13 01:00")]))
    inside = _draw(_with([_raw("Lunch", "12 12:00", "12 13:00")]))

    assert _arrows(inside) == []
    for elements, title in ((early, "Breakfast"), (late, "Dinner")):
        (arrow,) = _arrows(elements)
        assert _contains(_block_of(elements, title), _box_of(arrow))
    (up,), (down,) = _arrows(early), _arrows(late)
    assert up["points"][2][1] < up["points"][0][1]
    assert down["points"][2][1] > down["points"][0][1]


@pytest.mark.parametrize("end", ["12 10:00", "12 10:05"])
def test_a_very_short_event_has_a_readable_title(end: str) -> None:
    elements = _draw(_with([_raw("Call the bank", "12 10:00", end)]))

    assert _block_of(elements, "Call the bank").height >= 16


def test_a_short_event_before_the_last_hour_stays_in_the_grid() -> None:
    elements = _draw(_with([_raw("Lights out", "12 20:55", "12 21:00")]))

    assert _block_of(elements, "Lights out").bottom <= _hour_lines(elements)[-1]


def test_an_event_without_a_length_shows_one_time() -> None:
    written = _texts(_draw(_with([_raw("Call the bank", "12 10:00", "12 10:00")])))

    assert "10:00" in written
    assert "10:00 - 10:00" not in written


def test_too_many_events_at_a_time_are_counted_in_the_last_block() -> None:
    events = [_raw(f"Call {n}", "12 10:00", "12 11:00") for n in range(1, 10)]

    written = _texts(_draw(_with(events)))

    assert [text for text in written if text.startswith("Call")] == [
        "Call 1",
        "Call 2",
        "Call 3",
        "Call 4",
    ]
    assert "+5 more" in written


def test_what_matters_least_is_left_out_first() -> None:
    def written(end: str) -> list[str]:
        event = _raw(
            "Workshop",
            "12 09:00",
            end,
            location="Conference centre",
            description="Bring the prototypes",
        )
        state = _with([event], view="week", firstHour=8, lastHour=20)
        found = _texts(_draw(state, showLocation=True))
        return [
            text
            for text in found
            if text.startswith(("Work", "09:00 -", "Conf", "Bring"))
        ]

    assert written("12 09:30") == ["Workshop"]
    assert written("12 10:15") == ["Workshop", "09:00 - 10:15"]
    assert written("12 11:00")[:2] == ["Workshop", "09:00 - 11:00"]
    assert written("12 11:00")[2].startswith("Conf")
    assert written("12 13:00")[-1].startswith("Bring")


def test_times_places_and_descriptions_follow_their_options() -> None:
    event = _raw(
        "Workshop",
        "12 09:00",
        "12 12:00",
        location="Room 4",
        description="Bring the prototypes",
    )
    outside = _raw("Run", "12 06:00", "12 07:00")

    plain = _texts(
        _draw(_with([event, outside]), includeTime=False, includeDescription=False)
    )

    assert "Workshop" in plain
    assert "Run" in plain
    assert not [text for text in plain if "Room" in text or "Bring" in text]
    assert not [text for text in plain if " - " in text]


@pytest.mark.parametrize("palette", ["bw", "spectra6"])
def test_a_color_is_only_a_stripe_and_never_the_ground_of_a_text(palette: str) -> None:
    elements = _draw(_state("week"), palette=palette)

    colored = [
        _box_of(element)
        for element in elements
        if element["type"] == "rectangle" and element["fill"] in ("red", "yellow")
    ]

    assert colored
    assert {box.width for box in colored} == {STRIPE}
    assert {e["color"] for e in elements if e["type"] == "text"} == {"black", "white"}


def test_the_label_tells_the_events_of_several_calendars_apart() -> None:
    several = _texts(_draw(_state("week")))
    state = _with([_raw("Workshop", "12 09:00", "12 14:00")], view="week")

    assert "Kids" in several
    assert "Work" not in _texts(_draw(state))


# ---------------------------------------------------------------- the current time


def _line_of_now(elements: list[Element]) -> list[Element]:
    return [
        element
        for element in elements
        if element["type"] == "rectangle"
        and element["width"] == 0
        and element["y_end"] - element["y_start"] == 1
    ]


def test_there_is_no_line_for_the_current_time_unless_asked_for() -> None:
    assert _line_of_now(_draw(_with([]))) == []


def test_the_line_is_at_the_time_of_the_refresh_in_the_column_of_today() -> None:
    elements = _draw(_with([], view="week"), showNow=True)
    lines = _hour_lines(elements)
    today = _box_of(_text(elements, "Wed 12"))

    (line,) = _line_of_now(elements)

    quarter = lines[3] + round((lines[4] - lines[3]) / 4)
    assert abs(line["y_start"] - quarter) <= 1
    assert line["x_start"] < today.x
    assert today.right < line["x_end"] < today.right + today.width


def test_the_line_never_crosses_a_block() -> None:
    elements = _draw(_state("day"))

    (line,) = _line_of_now(elements)

    first_block = next(
        index
        for index, element in enumerate(elements)
        if index and element["type"] == "rectangle" and element["width"] == 1
    )
    assert elements.index(line) < first_block


def test_the_line_has_the_accent_color_of_the_display() -> None:
    red = _line_of_now(_draw(_with([]), palette="spectra6", showNow=True))
    black = _line_of_now(_draw(_with([]), palette="bw", showNow=True))

    assert red[0]["fill"] == "red"
    assert black[0]["fill"] == "black"


@pytest.mark.parametrize("hours", [(11, 20), (6, 10)])
def test_there_is_no_line_when_the_time_is_outside_the_hours(
    hours: tuple[int, int],
) -> None:
    first, last = hours

    elements = _draw(_with([]), showNow=True, firstHour=first, lastHour=last)

    assert _line_of_now(elements) == []


# ---------------------------------------------------------------- small frames


def test_a_frame_too_small_for_the_hours_shows_the_agenda_of_the_days() -> None:
    small = _texts(_draw(_state("week"), (240, 140)))
    tall = _texts(_draw(_state("week"), (400, 480)))

    assert "Wed, Aug 12" in small
    assert any(text.endswith("more") for text in small)
    assert "Thu, Aug 13" in tall
    assert "Planning Session" not in tall


def test_fewer_hours_make_room_for_the_blocks_in_a_low_frame() -> None:
    state = _with([_raw("Workshop", "12 09:00", "12 11:00")])

    assert _hour_lines(_draw(state, (300, 140))) == []
    assert len(_hour_lines(_draw(state, (300, 140), firstHour=8, lastHour=12))) == 5


def test_a_text_size_that_is_too_large_is_made_smaller() -> None:
    elements = _draw(_state("week"), textSize=60)

    assert _hour_lines(elements)
    assert _text(elements, "Planning")["size"] < 60


def _assert_nothing_is_cut_or_covered(
    elements: list[Element], size: tuple[int, int]
) -> None:
    frame = Box(0, 0, *size)
    texts = [element for element in elements if element["type"] == "text"]
    text_boxes = [_box_of(element) for element in texts]
    arrows = [_box_of(element) for element in _arrows(elements)]
    blocks = _blocks(elements)
    for element, box in zip(texts, text_boxes, strict=True):
        assert _contains(frame, box), element
        for block in blocks:
            assert _contains(block, box) or not _overlap(block, box), element
    for first, second in combinations([*text_boxes, *arrows], 2):
        assert not _overlap(first, second), (first, second)
    for first, second in combinations(blocks, 2):
        assert not _overlap(first, second), (first, second)


@pytest.mark.parametrize("size", SIZES)
@pytest.mark.parametrize("state_id", HOURS_STATES)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("font", ["ppb.ttf", "IBMPlexMono-Medium.ttf"])
def test_nothing_is_cut_off_or_covered(
    size: tuple[int, int], state_id: str, language: str, font: str
) -> None:
    state = _state(state_id)
    state["language"] = language

    elements = _draw(state, size, font=font, use24h=language != "en")

    if _hour_lines(elements):
        _assert_nothing_is_cut_or_covered(elements, size)


@pytest.mark.parametrize("hours", [(0, 24), (8, 9), (6, 23), (23, 24)])
@pytest.mark.parametrize("view", ["day", "week"])
@pytest.mark.parametrize("text_size", [None, 10, 18])
def test_any_hours_and_text_size_keep_the_blocks_apart(
    hours: tuple[int, int], view: str, text_size: int | None
) -> None:
    first, last = hours
    options = {"firstHour": first, "lastHour": last, "textSize": text_size}

    elements = _draw(_state("week-outside"), view=view, **options)

    assert _hour_lines(elements)
    _assert_nothing_is_cut_or_covered(elements, FULL)


@pytest.mark.parametrize(
    ("text_size", "height"), [(24, 140), (40, 160), (60, 240), (60, 404)]
)
def test_a_block_in_a_single_hour_leaves_the_line_above_it_readable(
    text_size: int, height: int
) -> None:
    events = [
        _raw("Breakfast", "12 07:00", "12 08:00"),
        _raw("Lunch", "12 12:00", "12 13:00"),
    ]
    size = (800, height)

    elements = _draw(_with(events), size, firstHour=12, lastHour=13, textSize=text_size)

    assert _hour_lines(elements)
    _assert_nothing_is_cut_or_covered(elements, size)
