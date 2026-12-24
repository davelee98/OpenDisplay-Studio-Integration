"""The countdown: calendar days until a date or until the next event of a calendar."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.sdk import line_height, text_width
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.countdown.target import (
    next_anniversary,
)
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_states,
    with_options,
)
from tests.test_widgets import compile_widget, serve_calendars, texts, widget_item

if TYPE_CHECKING:
    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

WIDGET = "countdown"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "countdown")
DEFAULT_SIZE = (240, 160)
BERLIN = ZoneInfo("Europe/Berlin")
NOON = "2026-12-24T12:00:00+01:00"


def event(
    start: str, end: str, summary: str = "Trip", *, all_day: bool = False, **extra: str
) -> dict[str, Any]:
    """Return an event as the provider gives it, in the time zone of Berlin."""
    return {
        "summary": summary,
        "start": datetime.fromisoformat(start).replace(tzinfo=BERLIN),
        "end": datetime.fromisoformat(end).replace(tzinfo=BERLIN),
        "all_day": all_day,
        "location": "",
        "description": "",
        "source": "calendar.home",
        **extra,
    }


def drawn(
    events: list[dict[str, Any]] | None = None,
    size: tuple[int, int] = DEFAULT_SIZE,
    *,
    now: str = NOON,
    language: str = "en",
    missing: bool = False,
    **options: Any,
) -> list[dict[str, Any]]:
    calendar = {"id": "calendar.home", "missing": missing, "icon": None}
    state = {
        "language": language,
        "now": now,
        "options": options,
        "sources": {"calendar": [] if events is None else [{"id": "calendar.home"}]},
        "data": {
            "calendar": [] if events is None else [{**calendar, "events": events}]
        },
    }
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size, "bw")
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def captions(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def said(events: list[dict[str, Any]] | None = None, **options: Any) -> str:
    """Return the countdown alone, without the title and the date, as one phrase."""
    options = {"showDate": False, **options}
    with_title = captions(drawn(events, **options))
    title = options.get("title") or (events and with_title[0])
    return " ".join(with_title[1:] if title else with_title)


@pytest.mark.parametrize(
    ("language", "phrases"),
    [
        (
            "en",
            {
                "2026-12-24": "Today",
                "2026-12-25": "Tomorrow",
                "2026-12-26": "in 2 days",
                "2027-01-15": "in 22 days",
                "2026-12-23": "Yesterday",
                "2026-12-19": "5 days ago",
            },
        ),
        (
            "de",
            {
                "2026-12-24": "Heute",
                "2026-12-25": "Morgen",
                "2026-12-26": "in 2 Tagen",
                "2027-01-15": "in 22 Tagen",
                "2026-12-23": "Gestern",
                "2026-12-19": "vor 5 Tagen",
            },
        ),
        (
            "pl",
            {
                "2026-12-24": "Dziś",
                "2026-12-25": "Jutro",
                "2026-12-26": "za 2 dni",
                "2026-12-29": "za 5 dni",
                "2027-01-15": "za 22 dni",
                "2026-12-23": "Wczoraj",
                "2026-12-19": "5 dni temu",
            },
        ),
    ],
)
def test_the_distance_is_said_as_people_say_it(
    language: str, phrases: dict[str, str]
) -> None:
    assert {day: said(date=day, language=language) for day in phrases} == phrases


@pytest.mark.parametrize(
    ("now", "phrase"),
    [
        ("2026-12-23T23:59:59+01:00", "in 2 days"),
        ("2026-12-24T00:00:00+01:00", "Tomorrow"),
        ("2026-12-24T23:59:59+01:00", "Tomorrow"),
        ("2026-12-25T00:00:00+01:00", "Today"),
    ],
)
def test_the_number_changes_at_midnight_and_only_then(now: str, phrase: str) -> None:
    assert said(date="2026-12-25", now=now) == phrase


@pytest.mark.parametrize(
    ("now", "day", "phrase"),
    [
        # The night of 29 March 2026 is an hour short, that of 25 October an hour long.
        ("2026-03-28T23:30:00+01:00", "2026-03-30", "in 2 days"),
        ("2026-03-29T00:30:00+01:00", "2026-03-30", "Tomorrow"),
        ("2026-10-24T00:30:00+02:00", "2026-10-26", "in 2 days"),
        ("2026-10-25T23:30:00+01:00", "2026-10-26", "Tomorrow"),
        ("2028-02-28T12:00:00+01:00", "2028-03-01", "in 2 days"),
        ("2027-02-28T12:00:00+01:00", "2027-03-01", "Tomorrow"),
    ],
)
def test_days_are_counted_on_the_calendar_and_not_in_hours(
    now: str, day: str, phrase: str
) -> None:
    assert said(date=day, now=now) == phrase


@pytest.mark.parametrize(
    ("day", "today", "expected"),
    [
        ("1990-05-14", "2026-05-13", "2026-05-14"),
        ("1990-05-14", "2026-05-14", "2026-05-14"),
        ("1990-05-14", "2026-05-15", "2027-05-14"),
        ("2028-05-14", "2026-05-13", "2028-05-14"),
        ("2024-02-29", "2027-01-01", "2027-02-28"),
        ("2024-02-29", "2027-03-01", "2028-02-29"),
        ("2024-02-29", "2028-02-28", "2028-02-29"),
    ],
)
def test_a_yearly_date_comes_back(day: str, today: str, expected: str) -> None:
    found = next_anniversary(date.fromisoformat(day), date.fromisoformat(today))

    assert found == date.fromisoformat(expected)


def test_a_passed_date_that_repeats_counts_to_the_next_one() -> None:
    assert said(date="1990-12-31") != "in 7 days"
    assert said(date="1990-12-31", yearly=True) == "in 7 days"


@pytest.mark.parametrize(
    ("event_of", "phrase"),
    [
        (event("2026-12-27T00:00", "2026-12-28T00:00", all_day=True), "in 3 days"),
        (event("2026-12-24T00:00", "2026-12-25T00:00", all_day=True), "Today"),
        (event("2026-12-24T18:00", "2026-12-24T19:00"), "Today"),
        (event("2026-12-24T11:00", "2026-12-24T13:00"), "Today"),
        # Over since ten o'clock, but the picture may stay on the display all day.
        (event("2026-12-24T09:00", "2026-12-24T10:00"), "Today"),
        (event("2026-12-22T00:00", "2026-12-27T00:00", all_day=True), "Today"),
        (event("2026-12-25T00:15", "2026-12-25T01:00"), "Tomorrow"),
    ],
)
def test_an_event_counts_from_the_day_it_starts_on(
    event_of: dict[str, Any], phrase: str
) -> None:
    assert said([event_of]) == phrase


def test_an_event_that_ended_yesterday_is_not_the_next_one() -> None:
    over = event("2026-12-22T00:00", "2026-12-24T00:00", "Over", all_day=True)
    ahead = event("2026-12-30T10:00", "2026-12-30T11:00", "Ahead")

    assert captions(drawn([over, ahead]))[0] == "Ahead"


def test_an_event_that_starts_today_goes_before_one_that_runs_for_days() -> None:
    running = event("2026-12-20T00:00", "2026-12-30T00:00", "Holiday", all_day=True)
    dinner = event("2026-12-24T19:00", "2026-12-24T22:00", "Dinner")

    assert captions(drawn([running, dinner]))[0] == "Dinner"


def test_the_earlier_of_two_events_on_one_day_goes_first() -> None:
    late = event("2026-12-28T19:00", "2026-12-28T20:00", "Late")
    early = event("2026-12-28T09:00", "2026-12-28T10:00", "Early")

    assert captions(drawn([late, early]))[0] == "Early"


def test_an_event_of_the_whole_day_goes_before_one_at_a_time_of_that_day() -> None:
    party = event("2026-12-28T00:00", "2026-12-28T02:00", "Party")
    birthday = event("2026-12-28T00:00", "2026-12-29T00:00", "Birthday", all_day=True)

    assert captions(drawn([party, birthday]))[0] == "Birthday"


@pytest.mark.parametrize(
    ("other", "title"),
    [
        (event("2026-12-24T18:00", "2026-12-24T19:00", "Ahead"), "Ahead"),
        (event("2026-12-24T11:00", "2026-12-24T13:00", "Running"), "Running"),
        (event("2026-12-24T12:00", "2026-12-24T12:30", "Starting"), "Starting"),
        (event("2026-12-20T10:00", "2026-12-28T10:00", "For days"), "For days"),
        # Ends at noon, which is now.
        (event("2026-12-24T11:00", "2026-12-24T12:00", "Also over"), "Over"),
        # What is over keeps the word "Today" until midnight.
        (event("2026-12-25T09:00", "2026-12-25T10:00", "Next day"), "Over"),
    ],
)
def test_an_event_that_is_over_hides_none_that_still_matters_today(
    other: dict[str, Any], title: str
) -> None:
    over = event("2026-12-24T09:00", "2026-12-24T10:00", "Over")

    shown = captions(drawn([over, other], showDate=False))

    assert shown == [title, "Today"]


def test_the_next_event_can_be_found_among_others() -> None:
    events = [
        event("2026-12-25T10:00", "2026-12-25T11:00", "Team WORK meeting"),
        event("2026-12-26T10:00", "2026-12-26T11:00", "Call", description="work"),
        event("2026-12-28T10:00", "2026-12-28T11:00", "Concert"),
    ]

    assert captions(drawn(events, ignore="work\n"))[0] == "Concert"


def test_a_title_of_your_own_replaces_the_name_of_the_event() -> None:
    concert = event("2026-12-28T10:00", "2026-12-28T11:00", "Concert")

    assert captions(drawn([concert], title="Our evening"))[0] == "Our evening"


def test_a_title_with_line_breaks_stays_on_one_line() -> None:
    concert = event(
        "2026-12-28T10:00", "2026-12-28T11:00", " Concert\n\r\nin the\tpark "
    )

    assert captions(drawn([concert]))[0] == "Concert in the park"
    assert captions(drawn([concert], title="Our\nevening"))[0] == "Our evening"
    assert captions(drawn(date="2026-12-28", title="Our\nevening"))[0] == "Our evening"


def test_a_title_of_only_spaces_is_no_title() -> None:
    concert = event("2026-12-28T10:00", "2026-12-28T11:00", "Concert")
    unnamed = event("2026-12-28T10:00", "2026-12-28T11:00", " \n ")
    without_title = ["in", "4", "days"]

    assert captions(drawn([concert], title="  "))[0] == "Concert"
    assert captions(drawn([unnamed], showDate=False)) == without_title
    assert (
        captions(drawn(date="2026-12-28", title=" ", showDate=False)) == without_title
    )


def test_a_picked_calendar_goes_before_a_typed_date() -> None:
    concert = event("2026-12-28T10:00", "2026-12-28T11:00", "Concert")

    assert "4" in captions(drawn([concert], date="2027-06-01"))


def test_the_date_is_shown_with_its_year_when_that_is_not_obvious() -> None:
    near = captions(drawn(date="2026-12-31", size=(400, 240)))
    far = captions(drawn(date="2028-06-01", size=(400, 240)))

    assert near[-1] == "Thursday, 31 December"
    assert far[-1] == "Thursday, 1 June 2028"
    assert "December" not in " ".join(
        captions(drawn(date="2026-12-31", showDate=False))
    )


@pytest.mark.parametrize(
    ("day", "shown"),
    [
        ("2027-12-23", "Thursday, 23 December"),
        ("2027-12-24", "Friday, 24 December 2027"),
        ("2025-12-25", "Thursday, 25 December"),
        ("2025-12-24", "Wednesday, 24 December 2025"),
    ],
)
def test_the_year_is_shown_from_365_days_on(day: str, shown: str) -> None:
    assert captions(drawn(date=day, size=(600, 240)))[-1] == shown


@pytest.mark.parametrize(
    ("options", "message"),
    [
        ({}, "Choose a date or calendar"),
        ({"date": "24.12.2026"}, "Choose the date again"),
        ({"date": "2026-02-30"}, "Choose the date again"),
        ({"date": ["2026-12-24"]}, "Choose the date again"),
        ({"date": 20261224}, "Choose the date again"),
        ({"events": []}, "Nothing planned"),
        ({"events": [], "missing": True}, "Calendar not available"),
    ],
)
def test_there_is_a_clear_message_when_there_is_nothing_to_count(
    options: dict[str, Any], message: str
) -> None:
    assert captions(drawn(**options)) == [message]


@pytest.mark.parametrize(
    "size", [(160, 80), DEFAULT_SIZE, (480, 320), (800, 240), (160, 400)]
)
def test_the_number_is_the_largest_text(size: tuple[int, int]) -> None:
    elements = drawn(date="2027-01-15", title="Winter holidays", size=size)
    sizes = {e["value"]: e["size"] for e in elements if e["type"] == "text"}

    assert sizes["22"] == max(sizes.values())
    assert sizes["22"] > 1.5 * sizes["days"]


def test_the_size_does_not_depend_on_which_digits_the_number_has() -> None:
    sizes = set()
    for day in ("2027-01-04", "2027-01-15", "2027-03-22"):
        elements = drawn(date=day, showDate=False)
        sizes |= {e["size"] for e in elements if e.get("value") in ("11", "22", "88")}

    assert len(sizes) == 1


@pytest.mark.parametrize("state_id", sorted(STATES))
@pytest.mark.parametrize(
    "size",
    [(24, 24), (60, 400), (160, 80), DEFAULT_SIZE, (296, 128), (800, 240), (800, 480)],
)
@pytest.mark.parametrize("font", ["ppb.ttf", "BarlowCondensed-Bold.ttf"])
def test_nothing_leaves_the_frame_at_any_size(
    state_id: str, size: tuple[int, int], font: str
) -> None:
    state = with_options(STATES[state_id], {"font": font})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size, "bw")
    width, height = size

    for element in DEFAULT_REGISTRY.renderer(WIDGET)(context):
        assert element.get("x_end", 0) <= width
        assert element.get("y_end", 0) <= height
        if element["type"] == "text" and font == "ppb.ttf" and min(size) >= 80:
            shown = text_width(element["value"], element["size"])
            assert element["x"] >= 0
            assert element["x"] + shown <= width
            # Digits have nothing below the line they stand on.
            drawn_height = (
                element["size"] * 1.1
                if element["value"].isdigit()
                else line_height(element["size"])
            )
            assert element["y"] + drawn_height <= height


@pytest.mark.parametrize("state_id", sorted(STATES))
@pytest.mark.parametrize(
    "size", [(1, 1), (8, 8), (24, 24), (400, 1), (400, 18), (1600, 19), (12, 400)]
)
async def test_a_tiny_frame_can_be_drawn(state_id: str, size: tuple[int, int]) -> None:
    context = context_for(DEFAULT_REGISTRY, WIDGET, STATES[state_id], size, "bw")

    image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))

    assert image.size == size


async def test_a_calendar_that_does_not_exist_is_not_an_empty_one(
    hass: HomeAssistant,
) -> None:
    assert await async_setup_component(hass, "calendar", {})
    item = widget_item(WIDGET, sources={"calendar": [{"id": "calendar.gone"}]})

    compiled = await compile_widget(hass, item)

    assert texts(compiled) == ["Calendar not available"]
    sources = [warning.details.get("source") for warning in compiled.warnings]
    assert sources == ["calendar.gone"]


async def test_the_events_come_from_the_calendar_up_to_a_year_ahead(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    await hass.config.async_set_time_zone("Europe/Berlin")
    # Already the 24th in Berlin, still the 23rd in UTC.
    freezer.move_to("2026-12-23T23:30:00+00:00")
    birthday = {"summary": "Birthday", "start": "2026-12-26", "end": "2026-12-27"}
    calls = serve_calendars(hass, {"calendar.home": [birthday]})
    item = widget_item(WIDGET, sources={"calendar": [{"id": "calendar.home"}]})

    compiled = await compile_widget(hass, item)

    assert texts(compiled) == ["Birthday", "in", "2", "days", "Saturday, 26 December"]
    assert compiled.dependencies.entities == {"calendar.home"}
    asked = calls[0].data
    assert asked["start_date_time"] == dt_util.start_of_local_day()
    assert asked["end_date_time"] - asked["start_date_time"] == timedelta(days=367)
