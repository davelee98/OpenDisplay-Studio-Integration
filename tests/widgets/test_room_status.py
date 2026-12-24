"""The status of a room or a person: free or busy, until when, and what is next."""

from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.measure import text_size
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.room_status.schedule import DAYS_READ
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_states,
    with_options,
)
from tests.test_widgets import compile_widget, serve_calendars, texts, widget_item

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

WIDGET = "room-status"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "room_status")
DEFAULT_SIZE = (240, 160)
MIN_SIZE = (160, 80)
LARGE = (480, 320)
BERLIN = ZoneInfo("Europe/Berlin")
# A Thursday.
NOON = "2026-12-24T12:00"
BLACK = (0, 0, 0)
DASH = chr(0x2013)


def moment(value: str) -> datetime:
    """Return a time in Berlin; `fold=1` is the second of two equal ones."""
    text, _, fold = value.partition(" fold=")
    return datetime.fromisoformat(text).replace(tzinfo=BERLIN, fold=int(fold or 0))


def event(
    start: str, end: str, summary: str = "Trip", *, all_day: bool = False
) -> dict[str, Any]:
    """Return an event as the provider gives it, in the time zone of Berlin."""
    return {
        "summary": summary,
        "start": moment(start),
        "end": moment(end),
        "all_day": all_day,
        "location": "Secret place",
        "description": "Secret notes",
        "source": "calendar.room",
    }


def today(start: str, end: str, summary: str = "Trip") -> dict[str, Any]:
    return event(f"2026-12-24T{start}", f"2026-12-24T{end}", summary)


def whole_days(first: str, end: str, summary: str = "Trip") -> dict[str, Any]:
    return event(f"{first}T00:00", f"{end}T00:00", summary, all_day=True)


def state_of(
    events: list[dict[str, Any]],
    *,
    now: str = NOON,
    language: str = "en",
    missing: bool = False,
    **options: Any,
) -> dict[str, Any]:
    calendar = {"id": "calendar.room", "missing": missing, "icon": None}
    return {
        "language": language,
        "now": moment(now).isoformat(),
        "options": options,
        "sources": {"calendar": [{"id": "calendar.room"}]},
        "data": {"calendar": [{**calendar, "events": events}]},
    }


def drawn(
    events: list[dict[str, Any]],
    size: tuple[int, int] = LARGE,
    palette: str = "bw",
    **state: Any,
) -> list[dict[str, Any]]:
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, state_of(events, **state), size, palette
    )
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def captions(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def said(events: list[dict[str, Any]], **options: Any) -> list[str]:
    return captions(drawn(events, **options))


@pytest.mark.parametrize(
    ("events", "phrases"),
    [
        ([], ["Free", "Nothing planned"]),
        (
            [today("14:00", "15:00")],
            ["Free", "until 14:00", f"Next: 14:00{DASH}15:00"],
        ),
        (
            [today("11:00", "13:00")],
            ["Busy", "until 13:00", "Nothing after that"],
        ),
        (
            [today("11:00", "13:00"), today("15:00", "16:30")],
            ["Busy", "until 13:00", f"Next: 15:00{DASH}16:30"],
        ),
        # Over already.
        ([today("09:00", "11:00")], ["Free", "Nothing planned"]),
        # No more today, so the day is said.
        (
            [event("2026-12-25T09:00", "2026-12-25T10:00")],
            ["Free", "until tomorrow 09:00", f"Next: tomorrow 09:00{DASH}10:00"],
        ),
        (
            [event("2026-12-28T09:00", "2026-12-28T10:00")],
            ["Free", "until Mon 09:00", f"Next: Mon 09:00{DASH}10:00"],
        ),
        # The name of a day is unique for six days only.
        (
            [event("2026-12-30T09:00", "2026-12-30T10:00")],
            ["Free", "until Wed 09:00", f"Next: Wed 09:00{DASH}10:00"],
        ),
        (
            [event("2026-12-31T09:00", "2026-12-31T10:00")],
            ["Free", "until Dec 31, 09:00", f"Next: Dec 31, 09:00{DASH}10:00"],
        ),
        (
            [event("2026-12-20T09:00", "2028-01-02T10:00")],
            ["Busy", "until Jan 2 2028, 10:00"],
        ),
    ],
)
def test_the_status_says_until_when_and_what_is_next(
    events: list[dict[str, Any]], phrases: list[str]
) -> None:
    assert said(events) == phrases


@pytest.mark.parametrize(
    ("now", "status"),
    [
        ("2026-12-24T13:59:59", ["Free", "until 14:00"]),
        ("2026-12-24T14:00:00", ["Busy", "until 15:00"]),
        ("2026-12-24T14:00:30", ["Busy", "until 15:00"]),
        ("2026-12-24T14:59:59", ["Busy", "until 15:00"]),
        ("2026-12-24T15:00:00", ["Free", "Nothing planned"]),
    ],
)
def test_an_event_counts_from_its_first_minute_and_not_in_its_last(
    now: str, status: list[str]
) -> None:
    assert said([today("14:00", "15:00")], now=now)[:2] == status


@pytest.mark.parametrize(
    ("events", "until"),
    [
        ([today("11:00", "12:30"), today("12:30", "13:00")], "until 13:00"),
        ([today("12:30", "13:00"), today("11:00", "12:30")], "until 13:00"),
        ([today("11:00", "13:00"), today("12:30", "14:00")], "until 14:00"),
        # The second one is over before the first.
        ([today("11:00", "14:00"), today("11:30", "13:00")], "until 14:00"),
        ([today("11:00", "14:00"), today("14:01", "15:00")], "until 14:00"),
    ],
)
def test_events_without_a_gap_are_one_busy_time(
    events: list[dict[str, Any]], until: str
) -> None:
    assert said(events)[:2] == ["Busy", until]


@pytest.mark.parametrize(
    ("end", "last"),
    [
        # From today on, 14 days are read: until the end of 6 January.
        ("2027-01-06T23:59", "Nothing after that"),
        ("2027-01-07T00:00", "until Jan 7, 00:00"),
        ("2027-01-20T10:00", "until Jan 20, 10:00"),
    ],
)
def test_nothing_is_said_about_a_time_that_was_not_read(end: str, last: str) -> None:
    assert said([event("2026-12-20T09:00", end)])[-1] == last


def test_the_days_that_are_read_are_those_the_widget_knows_about() -> None:
    manifest = DEFAULT_REGISTRY.definition(WIDGET)

    assert manifest["data"]["calendar_events"]["days"] == DAYS_READ


def test_what_is_next_is_one_busy_time_too() -> None:
    events = [today("14:00", "15:00"), today("15:00", "16:00"), today("17:00", "18:00")]

    assert said(events) == ["Free", "until 14:00", f"Next: 14:00{DASH}16:00"]


def test_an_event_over_midnight_counts_on_both_days() -> None:
    party = event("2026-12-24T22:00", "2026-12-25T02:00")

    assert said([party]) == ["Free", "until 22:00", f"Next: 22:00{DASH}02:00"]
    assert said([party], now="2026-12-24T23:30")[:2] == ["Busy", "until tomorrow 02:00"]
    assert said([party], now="2026-12-25T01:00")[:2] == ["Busy", "until 02:00"]


def test_an_event_of_more_than_a_day_does_not_seem_to_end_on_its_first() -> None:
    trip = event("2026-12-25T09:00", "2026-12-27T10:00")

    assert said([trip])[-1] == "Next: tomorrow 09:00"


@pytest.mark.parametrize(
    ("events", "phrases"),
    [
        (
            [whole_days("2026-12-24", "2026-12-25")],
            ["Busy", "until midnight", "Nothing after that"],
        ),
        (
            [whole_days("2026-12-24", "2026-12-27")],
            ["Busy", "until Sun 00:00", "Nothing after that"],
        ),
        (
            [whole_days("2026-12-25", "2026-12-26")],
            ["Free", "until midnight", "Next: tomorrow, all day"],
        ),
        (
            [whole_days("2026-12-26", "2026-12-28")],
            ["Free", "until Sat 00:00", "Next: Sat, all day"],
        ),
    ],
)
def test_an_event_of_the_whole_day_means_busy(
    events: list[dict[str, Any]], phrases: list[str]
) -> None:
    assert said(events) == phrases


def test_an_event_without_a_length_never_means_busy() -> None:
    assert said([today("12:00", "12:00"), today("14:00", "14:00")]) == [
        "Free",
        "Nothing planned",
    ]


@pytest.mark.parametrize(
    ("now", "end", "status"),
    [
        # On 25 October 2026 the clocks go from 03:00 back to 02:00.
        ("2026-10-25T02:30", "2026-10-25T02:45", "Busy"),
        ("2026-10-25T02:30 fold=1", "2026-10-25T02:45", "Free"),
        ("2026-10-25T02:50", "2026-10-25T02:45 fold=1", "Busy"),
        ("2026-10-25T02:50 fold=1", "2026-10-25T02:45 fold=1", "Free"),
    ],
)
def test_the_hour_that_comes_twice_is_told_apart(
    now: str, end: str, status: str
) -> None:
    assert said([event("2026-10-25T01:00", end)], now=now)[0] == status


def test_the_hour_that_is_skipped_is_no_gap() -> None:
    # On 29 March 2026 the clocks go from 02:00 to 03:00.
    events = [
        event("2026-03-29T01:00", "2026-03-29T03:00"),
        event("2026-03-29T03:00", "2026-03-29T04:00"),
    ]

    assert said(events, now="2026-03-29T01:59")[:2] == ["Busy", "until 04:00"]


@pytest.mark.parametrize(
    ("language", "phrases"),
    [
        ("en", ["Busy", "until 1:00 PM", f"Next: tomorrow 9:00 AM{DASH}10:00 AM"]),
        ("de", ["Besetzt", "bis 1:00 PM", f"Nächster: morgen 9:00 AM{DASH}10:00 AM"]),
        ("pl", ["Zajęte", "do 1:00 PM", f"Następne: jutro 9:00 AM{DASH}10:00 AM"]),
    ],
)
def test_the_clock_and_the_language_are_those_of_the_user(
    language: str, phrases: list[str]
) -> None:
    events = [
        today("11:00", "13:00"),
        event("2026-12-25T09:00", "2026-12-25T10:00"),
    ]

    assert said(events, language=language, use24h=False) == phrases


def test_events_can_be_left_out() -> None:
    birthday = whole_days("2026-12-24", "2026-12-25", "Birthday of Ola")

    assert said([birthday], ignore="birthday")[0] == "Free"
    # The description counts as well, as in the other widgets with this option.
    assert said([birthday], ignore="secret notes")[0] == "Free"


@pytest.mark.parametrize(("start", "end"), [("11:00", "13:00"), ("14:00", "15:00")])
def test_no_word_of_an_event_is_shown_by_default(start: str, end: str) -> None:
    picture = json.dumps(drawn([today(start, end, "Dismissal of Jan")]))

    assert "Dismissal" not in picture
    assert "Secret" not in picture


def test_titles_are_shown_when_asked_for() -> None:
    events = [
        today("11:00", "13:00", "Review"),
        today("15:00", "16:00", "Interview"),
        today("16:00", "17:00", "Planning"),
    ]

    elements = drawn(events, showTitles=True)

    # The time is that of the event with this title and not of all that follow it.
    assert captions(elements) == [
        "Busy",
        "Review",
        "until 13:00",
        "Next: 15:00 · Interview",
    ]
    assert "Secret" not in json.dumps(elements)


def test_the_title_is_that_of_the_event_that_began_last() -> None:
    events = [
        whole_days("2026-12-24", "2026-12-25", "At home"),
        today("11:00", "13:00", "Review"),
        today("11:30", "12:30", "Call\nwith a customer"),
        today("12:30", "13:30", "Later"),
    ]

    assert said(events, showTitles=True)[1] == "Call with a customer"
    assert said(events, showTitles=True, now="2026-12-24T09:00")[1] == "At home"


def test_the_day_of_a_titled_event_of_the_whole_day_is_enough() -> None:
    holiday = whole_days("2026-12-25", "2026-12-26", "Holiday")

    assert said([holiday], showTitles=True)[-1] == "Next: tomorrow · Holiday"


def test_an_event_without_a_title_needs_no_room_for_one() -> None:
    events = [today("11:00", "13:00", " "), today("15:00", "16:00", "")]

    assert said(events, showTitles=True) == [
        "Busy",
        "until 13:00",
        f"Next: 15:00{DASH}16:00",
    ]


def test_the_name_of_the_room_stands_above_its_status() -> None:
    elements = drawn([], DEFAULT_SIZE, title=" Meeting\nroom ")

    assert captions(elements) == ["Meeting room", "Free", "Nothing planned"]


def test_a_calendar_that_cannot_be_read_does_not_look_free() -> None:
    assert said([], missing=True) == ["Calendar not available"]


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("state_id", ["unavailable", "missing-sources"])
def test_the_reason_for_no_status_fits_the_smallest_frame(
    language: str, state_id: str
) -> None:
    state = {**STATES[state_id], "language": language}
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, MIN_SIZE, "bw")

    (message,) = captions(DEFAULT_REGISTRY.renderer(WIDGET)(context))

    assert "…" not in message


def block(elements: list[dict[str, Any]]) -> dict[str, Any]:
    """Return the block with the status, which lies on the frame of the widget."""
    frame, status = (e for e in elements if e["type"] == "rectangle")
    assert frame["x_start"] < status["x_start"]
    return status


async def test_free_and_busy_differ_without_color() -> None:
    dark = {}
    for state_id in ("free", "busy"):
        context = context_for(
            DEFAULT_REGISTRY, WIDGET, STATES[state_id], DEFAULT_SIZE, "bw"
        )
        image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
        pixels = image.convert("RGB")
        count = sum(
            pixels.getpixel((x, y)) == BLACK
            for x in range(pixels.width)
            for y in range(pixels.height)
        )
        dark[state_id] = count / (pixels.width * pixels.height)

    assert dark["free"] < 0.2
    assert dark["busy"] > 0.35


@pytest.mark.parametrize(
    ("palette", "options", "fill", "ink"),
    [
        ("bw", {}, "black", "white"),
        ("bwr", {}, "red", "white"),
        ("bwy", {}, "yellow", "black"),
        ("spectra6", {"busyColor": "green"}, "green", "black"),
        # A color that could not be told from what lies behind it gives way to the ink.
        ("bw", {"busyColor": "white"}, "black", "white"),
        ("bw", {"busyColor": "transparent"}, "black", "white"),
        ("bw", {"color": "white", "background": "black"}, "white", "black"),
        ("spectra6", {"color": "accent", "background": "red"}, "black", "white"),
    ],
)
def test_the_status_can_be_read_on_every_color(
    palette: str, options: dict[str, Any], fill: str, ink: str
) -> None:
    elements = drawn([today("11:00", "13:00")], palette=palette, **options)
    word = next(element for element in elements if element.get("value") == "Busy")

    assert (block(elements)["fill"], word["color"]) == (fill, ink)


@pytest.mark.parametrize(
    "size", [MIN_SIZE, DEFAULT_SIZE, LARGE, (800, 240), (160, 400), (800, 480)]
)
@pytest.mark.parametrize("state_id", ["free", "busy", "titles"])
def test_the_status_is_by_far_the_largest_text(
    state_id: str, size: tuple[int, int]
) -> None:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size, "bw")
    elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)
    sizes = {e["value"]: e["size"] for e in elements if e["type"] == "text"}
    status = sizes.pop("Free" if state_id == "free" else "Busy")

    assert status >= 24
    assert status >= 1.5 * max(sizes.values())


def test_the_less_important_is_left_out_first() -> None:
    """In a frame that gets lower, lines go one by one and the status goes last."""
    events = [today("11:00", "13:00", "Review"), today("15:00", "16:00", "Interview")]
    counts = set()
    for height in range(200, 20, -4):
        shown = said(events, size=(240, height), showTitles=True, title="Room 1")
        order = ["Busy", "until", "Room", "Next", "Review"]
        present = [any(word in text for text in shown) for word in order]
        assert present == sorted(present, reverse=True), f"{height}: {shown}"
        counts.add(sum(present))

    assert counts == {2, 3, 4, 5}


def longest_cases() -> list[Any]:
    """Return events with the longest texts, for now and next in every language."""
    long_title = "Quarterly planning with everybody from the second floor"
    return [
        pytest.param([], id="nothing"),
        pytest.param([today("11:00", "12:30", long_title)], id="now"),
        pytest.param(
            [
                event("2026-12-20T10:10", "2026-12-25T10:30", long_title),
                event("2026-12-30T10:30", "2026-12-30T12:30", long_title),
            ],
            id="this week",
        ),
        pytest.param(
            [event("2027-01-06T10:30", "2027-01-06T12:30", long_title)], id="later"
        ),
        pytest.param([whole_days("2027-01-06", "2027-01-08", long_title)], id="days"),
        pytest.param(
            [event("2026-12-20T10:10", "2028-09-30T22:30", long_title)], id="years"
        ),
    ]


SIZES = [
    MIN_SIZE,
    (163, 80),
    (160, 120),
    (176, 81),
    (200, 88),
    (211, 95),
    (212, 96),
    (240, 80),
    (240, 107),
    (240, 111),
    (160, 160),
    DEFAULT_SIZE,
    (296, 128),
    (400, 240),
    (160, 400),
    (480, 480),
    (800, 120),
    (800, 240),
    (800, 480),
]


@pytest.mark.parametrize("events", longest_cases())
@pytest.mark.parametrize("size", SIZES)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("font", ["ppb.ttf", "BarlowCondensed-Bold.ttf"])
def test_every_text_has_a_place_of_its_own(
    events: list[dict[str, Any]], size: tuple[int, int], language: str, font: str
) -> None:
    """Nothing is cut off or touches another text, and only titles are shortened."""
    for options in (
        {},
        {"title": "Meeting room on the ground floor", "showTitles": True},
    ):
        elements = drawn(
            events, size, language=language, font=font, use24h=False, **options
        )
        spans = []
        for element in elements:
            if element["type"] != "text":
                continue
            value = element["value"]
            wide, high = text_size(value, element["size"], font)
            assert "\n" not in value
            assert element["x"] >= 0
            assert element["x"] + wide <= size[0]
            assert element["y"] >= 0
            assert element["y"] + high <= size[1]
            spans.append((element["x"], element["y"], wide, high))
            if "…" in value:
                assert options
                assert value.startswith(("Meeting", "Quarterly")) or " · Q" in value
        for index, (x, y, wide, height) in enumerate(spans):
            for other_x, other_y, other_wide, other_height in spans[index + 1 :]:
                beside = x + wide <= other_x or other_x + other_wide <= x
                above = y + height <= other_y or other_y + other_height <= y
                assert beside or above


@pytest.mark.parametrize("state_id", sorted(STATES))
@pytest.mark.parametrize(
    "size", [(1, 1), (8, 8), (24, 24), (400, 1), (400, 18), (1600, 19), (12, 400)]
)
async def test_a_tiny_frame_can_be_drawn(state_id: str, size: tuple[int, int]) -> None:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size, "bw")

    image, elements = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))

    assert image.size == size
    if state_id == "busy":
        assert [text for text in captions(elements) if "…" in text] == []


def test_the_lines_beside_the_status_keep_a_distance() -> None:
    elements = drawn([today("14:00", "15:00")], (296, 128))
    status = block(elements)
    lines = [e for e in elements if e["type"] == "text" and e["value"] != "Free"]

    assert len(lines) == 2
    assert min(line["x"] for line in lines) >= status["x_end"] + 4


def test_both_shapes_of_the_layout_show_the_same() -> None:
    events = [today("11:00", "13:00"), today("15:00", "16:00")]

    assert said(events, size=(800, 120)) == said(events, size=(160, 400))


def test_the_missing_state_asks_for_a_calendar() -> None:
    state = with_options(STATES["missing-sources"], {})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, DEFAULT_SIZE, "bw")

    assert captions(DEFAULT_REGISTRY.renderer(WIDGET)(context)) == ["Choose a calendar"]


class RoomCalendar(CalendarEntity):
    """A calendar of Home Assistant with one event that is under way."""

    _attr_name = "Room"
    entity_id = "calendar.room"

    def __init__(self, event_of: CalendarEvent, *, available: bool = True) -> None:
        """Offer one event, or nothing at all."""
        self._event = event_of
        self._attr_available = available

    @property
    def event(self) -> CalendarEvent:
        """Return the event that decides the state of the entity."""
        return self._event

    async def async_get_events(
        self, hass: HomeAssistant, start_date: datetime, end_date: datetime
    ) -> list[CalendarEvent]:
        """Return the event, as a calendar does that finds it in the range."""
        del hass
        inside = (
            self._event.end_datetime_local > start_date
            and self._event.start_datetime_local < end_date
        )
        return [self._event] if inside else []


@asynccontextmanager
async def calendar_entity(
    hass: HomeAssistant, calendar: RoomCalendar
) -> AsyncIterator[None]:
    """Offer a calendar for a while; it waits for its next event until it is removed."""
    assert await async_setup_component(hass, "calendar", {})
    component = hass.data["calendar"]
    await component.async_add_entities([calendar])
    await hass.async_block_till_done()
    yield
    await component.async_remove_entity(calendar.entity_id)


def picked(entity_id: str = "calendar.room", **options: Any) -> dict[str, Any]:
    return widget_item(
        WIDGET, sources={"calendar": [{"id": entity_id}]}, options=options
    )


async def test_an_event_of_the_whole_day_agrees_with_home_assistant(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    await hass.config.async_set_time_zone("Europe/Berlin")
    freezer.move_to("2026-12-24T11:00:00+00:00")
    day = moment("2026-12-24T00:00").date()
    holiday = CalendarEvent(start=day, end=day + timedelta(days=1), summary="Holiday")

    async with calendar_entity(hass, RoomCalendar(holiday)):
        compiled = await compile_widget(hass, picked())
        state = hass.states.get("calendar.room")

    assert state is not None
    assert state.state == "on"
    assert texts(compiled)[:2] == ["Busy", "until midnight"]


@pytest.mark.parametrize("entity_id", ["calendar.room", "calendar.gone"])
async def test_a_calendar_without_an_answer_never_looks_free(
    hass: HomeAssistant, entity_id: str
) -> None:
    """An unavailable calendar and one that is gone are both said to be so."""
    now = dt_util.now()
    review = CalendarEvent(start=now, end=now + timedelta(hours=1), summary="Review")

    async with calendar_entity(hass, RoomCalendar(review, available=False)):
        compiled = await compile_widget(hass, picked(entity_id))

    assert texts(compiled) == ["Calendar not available"]
    sources = [warning.details.get("source") for warning in compiled.warnings]
    assert sources == [entity_id]


async def test_titles_leave_no_trace_unless_they_are_shown(
    hass: HomeAssistant,
    freezer: FrozenDateTimeFactory,
    caplog: pytest.LogCaptureFixture,
) -> None:
    await hass.config.async_set_time_zone("Europe/Berlin")
    freezer.move_to("2026-12-24T11:00:00+00:00")
    caplog.set_level(logging.DEBUG)
    events = [
        {
            "summary": "Dismissal of Jan",
            "location": "Hospital",
            "description": "Do not tell anybody",
            "start": f"2026-12-24T{hour}:00:00+01:00",
            "end": f"2026-12-24T{hour + 1}:00:00+01:00",
        }
        for hour in (11, 12, 15)
    ]
    serve_calendars(hass, {"calendar.room": events})
    # Service calls of the test itself are logged with their answer.
    caplog.clear()

    compiled = await compile_widget(hass, picked())

    assert texts(compiled) == ["Busy", "until 13:00", f"Next: 15:00{DASH}16:00"]
    traces = json.dumps([compiled.elements, compiled.warnings], default=str)
    for secret in ("Dismissal", "Hospital", "anybody"):
        assert secret not in traces
        assert secret not in caplog.text


async def test_the_events_come_from_the_next_two_weeks_in_the_local_time_zone(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    await hass.config.async_set_time_zone("Europe/Berlin")
    # Already the 24th in Berlin, still the 23rd in UTC.
    freezer.move_to("2026-12-23T23:30:00+00:00")
    call = {
        "summary": "Call",
        "start": "2026-12-24T09:00:00-05:00",
        "end": "2026-12-24T10:00:00-05:00",
    }
    calls = serve_calendars(hass, {"calendar.room": [call]})

    compiled = await compile_widget(hass, picked())

    assert texts(compiled) == ["Free", "until 15:00", f"Next: 15:00{DASH}16:00"]
    assert compiled.dependencies.entities == {"calendar.room"}
    asked = calls[0].data
    assert asked["start_date_time"] == dt_util.start_of_local_day()
    assert asked["end_date_time"] - asked["start_date_time"] == timedelta(days=14)
