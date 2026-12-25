"""When the calendars, lists and weather of the built-in Inklets go out of date."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.next_change import first_change
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_next_change import event, may, reported, state_context

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.odl import WidgetContext

WARSAW = ZoneInfo("Europe/Warsaw")
NOON = may("04T12:00")
MIDNIGHT = may("05T00:00")
LUNCH = event("Lunch", "04T11:30", "04T13:00")
TEA = event("Tea", "04T12:30", "04T12:45")
# In the Calendar this is too small for the hours of a day.
SMALL = {"width": 240, "height": 140}


def night(clock: str, *, winter: bool = False) -> datetime:
    """Return a time in the night in which the hour from 02:00 comes twice."""
    moment = datetime.fromisoformat(f"2026-10-25T{clock}")
    return moment.replace(tzinfo=WARSAW, fold=int(winter))


def drawn(context: WidgetContext, widget_id: str) -> list[dict[str, Any]]:
    return DEFAULT_REGISTRY.renderer(widget_id)(context)


def shown_texts(context: WidgetContext, widget_id: str) -> list[str]:
    return [str(element.get("value")) for element in drawn(context, widget_id)]


def with_calendar(
    widget_id: str, *events: dict[str, Any], now: datetime = NOON, **options: Any
) -> WidgetContext:
    """Return an Inklet with one calendar."""
    context = state_context(widget_id, "empty")
    calendar = {
        **context.data["calendars"][0],
        "events": list(events),
        "range_start": now.date().isoformat(),
    }
    return replace(
        context,
        now=now,
        options={**context.options, **options},
        data={"calendars": [calendar]},
    )


def unread(context: WidgetContext) -> WidgetContext:
    """Return the Inklet when none of its sources can be read."""
    return replace(
        context,
        data={
            key: [{**value, "missing": True} for value in values]
            for key, values in context.data.items()
        },
    )


def night_event(title: str, start: datetime, end: datetime) -> dict[str, Any]:
    return {**LUNCH, "summary": title, "start": start, "end": end}


@pytest.mark.parametrize(
    ("widget_id", "options", "frame", "change"),
    [
        ("agenda", {}, {}, None),
        ("school-timetable", {}, {}, None),
        ("calendar", {"view": "upcoming"}, {}, None),
        ("calendar", {"view": "agenda"}, {}, None),
        # These draw their dates also without a calendar.
        ("calendar", {"view": "day"}, {}, MIDNIGHT),
        ("calendar", {"view": "week"}, {}, MIDNIGHT),
        ("calendar", {"view": "weeks"}, {}, MIDNIGHT),
        ("calendar", {"view": "day"}, SMALL, None),
    ],
)
def test_a_calendar_that_cannot_be_read_reports_only_a_date(
    widget_id: str,
    options: dict[str, Any],
    frame: dict[str, int],
    change: datetime | None,
) -> None:
    context = with_calendar(widget_id, **options)
    context = replace(context, box=replace(context.box, **frame))
    lost = unread(context)
    lost = replace(
        lost, data={"calendars": [{**lost.data["calendars"][0], "range_start": ""}]}
    )

    assert reported(context, widget_id) == MIDNIGHT
    assert reported(lost, widget_id) == change
    after = drawn(replace(lost, now=MIDNIGHT), widget_id)
    assert (after == drawn(lost, widget_id)) is (change is None)


@pytest.mark.parametrize("widget_id", ["agenda", "calendar"])
def test_one_calendar_that_can_be_read_is_enough(widget_id: str) -> None:
    context = with_calendar(widget_id, LUNCH)
    lost = unread(context).data["calendars"]
    both = replace(
        context,
        sources={"calendars": context.sources["calendars"] * 2},
        data={"calendars": [*lost, *context.data["calendars"]]},
    )

    assert reported(both, widget_id) == LUNCH["end"]


class TestAgenda:
    def test_an_event_that_ends_with_all_years_is_no_problem(self) -> None:
        """In UTC that is a time that Python cannot write."""
        end = datetime.fromisoformat("9999-12-31T23:59:00-05:00")
        context = with_calendar("agenda", LUNCH, {**TEA, "end": end})

        assert reported(context, "agenda") == LUNCH["end"]

    @pytest.mark.parametrize("count", [1, 2, 3])
    def test_the_end_of_an_event_that_is_only_counted_changes_the_picture(
        self, count: int
    ) -> None:
        context = with_calendar("agenda", LUNCH, TEA, maxEvents=count)
        after = replace(context, now=TEA["end"])

        assert reported(context, "agenda") == TEA["end"]
        assert drawn(after, "agenda") != drawn(context, "agenda")

    def test_the_days_have_other_names_at_midnight(self) -> None:
        tomorrow = event("Trip", "05T10:00", "05T11:00")
        context = with_calendar("agenda", tomorrow)

        assert reported(context, "agenda") == MIDNIGHT

    def test_an_event_ends_when_it_says_so_in_the_hour_that_comes_twice(self) -> None:
        """At 02:40 of summer time, an event until 02:30 of winter time still runs."""
        end = night("02:30", winter=True)
        context = with_calendar(
            "agenda", night_event("Ball", night("01:00"), end), now=night("02:40")
        )

        assert "Ball" in shown_texts(context, "agenda")
        assert reported(context, "agenda") == end.astimezone(UTC)
        after = replace(context, now=end)
        assert "Ball" not in shown_texts(after, "agenda")

    def test_the_event_that_begins_first_is_kept_in_the_hour_that_comes_twice(
        self,
    ) -> None:
        """02:40 of summer time is before 02:10 of winter time."""
        summer = night_event("Summer", night("02:40"), night("04:00"))
        winter = night_event("Winter", night("02:10", winter=True), night("05:00"))
        context = with_calendar(
            "agenda", winter, summer, now=night("01:00"), maxEvents=1
        )

        assert "Summer" in shown_texts(context, "agenda")
        assert reported(context, "agenda") == summer["end"]


class TestCalendar:
    @pytest.mark.parametrize(
        ("view", "frame", "hide_past", "change"),
        [
            ("upcoming", {}, True, "04T12:45"),
            ("upcoming", {}, False, "05T00:00"),
            ("agenda", {}, True, "04T12:45"),
            ("agenda", {}, False, "05T00:00"),
            ("day", {}, True, "05T00:00"),
            ("week", {}, True, "05T00:00"),
            # In a frame that is too small for the hours these are a list too.
            ("day", SMALL, True, "04T12:45"),
            ("week", SMALL, True, "04T12:45"),
            ("day", SMALL, False, "05T00:00"),
            ("weeks", {}, True, "05T00:00"),
        ],
    )
    def test_the_end_of_an_event_counts_where_it_is_hidden_then(
        self, *, view: str, frame: dict[str, int], hide_past: bool, change: str
    ) -> None:
        context = with_calendar("calendar", LUNCH, TEA, view=view, hidePast=hide_past)
        context = replace(context, box=replace(context.box, **frame))
        after = replace(context, now=TEA["end"])

        assert reported(context, "calendar") == may(change)
        is_hidden = drawn(after, "calendar") != drawn(context, "calendar")
        assert is_hidden is (change == "04T12:45")

    def test_the_strip_for_old_data_can_leave_no_room_for_the_hours(self) -> None:
        context = with_calendar("calendar", TEA, view="day")
        context = replace(context, old_data={"calendars": [may("04T09:00")]})
        after = replace(context, now=TEA["end"])
        found = set()

        for height in range(140, 260, 5):
            box = replace(context.box, height=height)
            is_hidden = drawn(replace(context, box=box), "calendar") != drawn(
                replace(after, box=box), "calendar"
            )
            change = reported(replace(context, box=box), "calendar")
            assert change == (TEA["end"] if is_hidden else MIDNIGHT), height
            found.add(is_hidden)

        assert found == {True, False}

    def test_events_that_the_user_leaves_out_do_not_count(self) -> None:
        context = with_calendar("calendar", LUNCH, TEA, ignore="tea")

        assert reported(context, "calendar") == LUNCH["end"]

    def test_an_event_ends_when_it_says_so_in_the_hour_that_comes_twice(self) -> None:
        end = night("02:30", winter=True)
        context = with_calendar(
            "calendar", night_event("Ball", night("01:00"), end), now=night("02:40")
        )

        assert reported(context, "calendar") == end.astimezone(UTC)
        after = replace(context, now=end)
        assert drawn(context, "calendar") != drawn(after, "calendar")


class TestSchoolTimetable:
    def test_a_lesson_is_marked_from_its_start_to_its_end(self) -> None:
        lesson = event("Art", "04T13:00", "04T13:45")
        context = with_calendar("school-timetable", lesson)

        assert reported(context, "school-timetable") == lesson["start"]
        during = replace(context, now=lesson["start"])
        assert reported(during, "school-timetable") == lesson["end"]
        after = replace(context, now=lesson["end"])
        assert reported(after, "school-timetable") == MIDNIGHT

    def test_what_is_not_in_the_table_does_not_count(self) -> None:
        trip = {**event("Trip", "04T00:00", "05T00:00"), "all_day": True}
        broken = event("Broken", "04T14:00", "04T13:00")
        context = with_calendar(
            "school-timetable", trip, broken, event("Art", "05T09:00", "05T09:45")
        )

        assert reported(context, "school-timetable") == MIDNIGHT

    def test_a_lesson_is_marked_to_its_end_in_the_hour_that_comes_twice(self) -> None:
        start, end = night("01:00"), night("02:30", winter=True)
        context = with_calendar(
            "school-timetable",
            night_event("Astronomy", start, end),
            now=night("02:40"),
            days="7",
            showFooter=False,
        )

        assert reported(context, "school-timetable") == end.astimezone(UTC)
        during = replace(context, now=night("02:00"))
        after = replace(context, now=night("02:35", winter=True))
        elements = drawn(context, "school-timetable")
        assert elements == drawn(during, "school-timetable")
        assert elements != drawn(after, "school-timetable")


def with_tasks(
    *tasks: dict[str, Any], now: datetime = NOON, **options: Any
) -> WidgetContext:
    context = state_context("todo-list", "nothing-to-do")
    chosen, _ = context.sources["lists"]
    values, _ = context.data["lists"]
    return replace(
        context,
        now=now,
        options={**context.options, **options},
        sources={"lists": [chosen]},
        data={"lists": [{**values, "items": list(tasks)}]},
    )


def task(
    due: datetime | None, *, has_time: bool = True, completed: bool = False
) -> dict[str, Any]:
    return {
        "summary": "Call",
        "completed": completed,
        "due": due,
        "due_has_time": has_time,
        "source": "todo.home",
    }


class TestTodoList:
    DUE = may("04T15:00")
    ALL_DAY = may("04T00:00")

    def test_an_item_is_late_right_after_its_time(self) -> None:
        """The action gives whole seconds, and at the time itself nothing changes."""
        context = with_tasks(task(may("04T16:00")), task(self.DUE), task(None))

        change = reported(context, "todo-list")

        assert change is not None
        assert first_change([change], NOON) == may("04T15:00:01")
        at_due = drawn(replace(context, now=self.DUE), "todo-list")
        assert at_due == drawn(context, "todo-list")
        assert at_due != drawn(replace(context, now=change), "todo-list")
        late = replace(context, now=change)
        assert first_change([reported(late, "todo-list")], NOON) == may("04T16:00:01")

    @pytest.mark.parametrize("show_due", [True, False])
    @pytest.mark.parametrize("has_time", [True, False])
    def test_an_open_item_is_late_after_its_day_with_or_without_its_date(
        self, *, show_due: bool, has_time: bool
    ) -> None:
        due = may("06T09:00") if has_time else self.ALL_DAY
        context = with_tasks(task(due, has_time=has_time), showDue=show_due)

        assert reported(context, "todo-list") == MIDNIGHT

    @pytest.mark.parametrize(("show_due", "change"), [(True, MIDNIGHT), (False, None)])
    def test_a_completed_item_is_never_late(
        self, *, show_due: bool, change: datetime | None
    ) -> None:
        done = task(self.DUE, completed=True)
        context = with_tasks(done, showCompleted=True, showDue=show_due)

        assert reported(context, "todo-list") == change

    def test_an_item_for_the_whole_day_is_not_late_right_after_midnight(self) -> None:
        context = with_tasks(task(self.ALL_DAY, has_time=False), now=self.ALL_DAY)

        assert reported(context, "todo-list") == MIDNIGHT

    def test_a_late_item_changes_no_more_when_its_date_is_hidden(self) -> None:
        late = task(may("03T00:00"), has_time=False)
        context = with_tasks(late, showDue=False)

        assert reported(context, "todo-list") is None
        for days in (1, 30):
            after = replace(context, now=NOON + timedelta(days=days))
            assert drawn(after, "todo-list") == drawn(context, "todo-list")
        with_date = with_tasks(late, showDue=True)
        assert reported(with_date, "todo-list") == MIDNIGHT

    def test_without_a_due_date_nothing_changes(self) -> None:
        assert reported(with_tasks(task(None, has_time=False)), "todo-list") is None

    def test_a_date_that_stands_for_never_is_no_problem(self) -> None:
        never = datetime.max.replace(tzinfo=UTC)

        context = with_tasks(task(never), task(self.DUE))

        change = first_change([reported(context, "todo-list")], NOON)
        assert change == may("04T15:00:01")

    def test_an_item_is_due_when_it_says_so_in_the_hour_that_comes_twice(self) -> None:
        due = night("02:30", winter=True)
        context = with_tasks(task(due), now=night("02:40"))

        change = first_change([reported(context, "todo-list")], night("02:40"))

        assert change == due.astimezone(UTC) + timedelta(seconds=1)


class TestWasteCollection:
    @pytest.mark.parametrize(
        ("dates", "change"),
        [
            ([None, may("09T00:00")], MIDNIGHT),
            ([may("04T06:00")], MIDNIGHT),
            ([None, None], None),
        ],
    )
    def test_the_days_are_counted_until_midnight(
        self, dates: list[datetime | None], change: datetime | None
    ) -> None:
        context = state_context("waste-collection", "one-bin")
        (pick,), (value,) = context.sources["bins"], context.data["bins"]
        context = replace(
            context,
            now=NOON,
            sources={"bins": [pick] * len(dates)},
            data={"bins": [{**value, "start": date} for date in dates]},
        )

        assert reported(context, "waste-collection") == change


def with_forecast(
    widget_id: str, *moments: datetime | None, now: datetime = NOON, **options: Any
) -> WidgetContext:
    """Return an Inklet with a forecast that differs from one entry to the next."""
    state = {
        "weather": "daily",
        "hourly-weather-chart": "rain-in-the-afternoon",
        "hero-weather": "partly-cloudy",
    }[widget_id]
    context = state_context(widget_id, state)
    (value,) = context.data["weather"]
    forecast = [
        {
            "datetime": moment,
            "condition": "sunny",
            "temperature": 20 + index,
            "templow": 10 + index,
            "precipitation": index,
        }
        for index, moment in enumerate(moments)
    ]
    return replace(
        context,
        now=now,
        options={**context.options, **options},
        data={"weather": [{**value, "forecast": forecast}]},
    )


class TestWeather:
    @pytest.mark.parametrize(
        ("first", "change"),
        [
            ("04T12:00", "04T13:00"),
            # It stays on the list for the whole hour that it is about.
            ("04T13:00", "04T14:00"),
            ("04T13:30", "04T14:00"),
            ("04T09:00", "04T16:00"),
        ],
    )
    def test_an_hour_drops_out_when_it_is_over(self, first: str, change: str) -> None:
        context = with_forecast(
            "weather",
            None,
            may(first),
            may("04T15:00"),
            now=may("04T12:20"),
            forecastType="hourly",
        )
        before = replace(context, now=may(change) - timedelta(seconds=1))

        assert reported(context, "weather") == may(change)
        assert drawn(before, "weather") == drawn(context, "weather")
        after = replace(context, now=may(change))
        assert drawn(after, "weather") != drawn(context, "weather")

    @pytest.mark.parametrize(("day", "change"), [("04", "05"), ("05", "06")])
    def test_a_day_drops_out_when_it_is_over(self, day: str, change: str) -> None:
        context = with_forecast("weather", may(f"{day}T12:00"), may("09T12:00"))

        assert reported(context, "weather") == may(f"{change}T00:00")

    def test_the_first_hour_of_two_with_one_name_is_not_shown_in_the_second(
        self,
    ) -> None:
        """At 02:10 of winter time, 02:00 of summer time is an hour ago."""
        context = with_forecast(
            "weather",
            night("02:00"),
            night("02:00", winter=True),
            night("03:00"),
            now=night("02:10", winter=True),
            forecastType="hourly",
        )

        assert reported(context, "weather") == night("03:00").astimezone(UTC)
        assert shown_texts(context, "weather").count("02:00") == 1
        summer = replace(context, now=night("02:10"))
        assert reported(summer, "weather") == night("02:00", winter=True).astimezone(
            UTC
        )
        assert shown_texts(summer, "weather").count("02:00") == 2

    @pytest.mark.parametrize(
        ("moment", "change"),
        [
            # The clock goes from 02:00 on to 02:30, and from 02:00 back to 01:30.
            ("2026-10-04T01:00:00+10:30", "2026-10-04T02:30:00+11:00"),
            ("2026-04-05T01:00:00+11:00", "2026-04-05T02:00:00+10:30"),
        ],
    )
    def test_an_hour_drops_out_where_the_clock_moves_by_half_an_hour(
        self, moment: str, change: str
    ) -> None:
        zone = ZoneInfo("Australia/Lord_Howe")
        first = datetime.fromisoformat(moment).astimezone(zone)
        end = datetime.fromisoformat(change)
        later = first.replace(hour=12)
        context = with_forecast(
            "weather", first, later, now=first, forecastType="hourly"
        )
        before = replace(context, now=(end - timedelta(seconds=1)).astimezone(zone))
        after = replace(context, now=end.astimezone(zone))

        assert reported(context, "weather") == end
        assert drawn(before, "weather") == drawn(context, "weather")
        assert drawn(after, "weather") != drawn(context, "weather")

    @pytest.mark.parametrize(
        ("forecast_type", "change"), [("daily", MIDNIGHT), ("hourly", may("04T13:00"))]
    )
    def test_an_entry_at_the_end_of_all_years_is_no_problem(
        self, forecast_type: str, change: datetime
    ) -> None:
        last = datetime(9999, 12, 31, 23, tzinfo=NOON.tzinfo)
        context = with_forecast("weather", last, NOON, forecastType=forecast_type)
        after = replace(context, now=change)

        assert reported(context, "weather") == change
        assert drawn(after, "weather") != drawn(context, "weather")

    @pytest.mark.parametrize("moments", [[], [may("03T12:00")], [None]])
    def test_without_a_forecast_nothing_changes(
        self, moments: list[datetime | None]
    ) -> None:
        assert reported(with_forecast("weather", *moments), "weather") is None


class TestHourlyWeatherChart:
    @pytest.mark.parametrize(
        ("hours", "change"),
        [((11, 12, 13, 14), 13), ((13, 14, 15), 14), ((10, 13, 16), 13)],
        ids=["this hour", "from the next hour", "every third hour"],
    )
    def test_the_first_bar_drops_out_when_its_time_is_over(
        self, hours: tuple[int, ...], change: int
    ) -> None:
        moments = [may(f"04T{hour}:00") for hour in hours]
        context = with_forecast("hourly-weather-chart", *moments, now=may("04T12:20"))

        assert reported(context, "hourly-weather-chart") == may(f"04T{change}:00")

    @pytest.mark.parametrize(
        ("key", "index"), [("temperature", 7), ("precipitation", 6)]
    )
    def test_what_is_beyond_the_hours_shown_comes_in_an_hour_later(
        self, key: str, index: int
    ) -> None:
        """The curve ends with the seventh hour and the bars with the sixth."""
        moments = [NOON + timedelta(hours=hour) for hour in range(index + 1)]
        context = with_forecast("hourly-weather-chart", *moments, hours=6)
        (value,) = context.data["weather"]
        nothing = {"temperature": None, "precipitation": None}
        without = [{**entry, **nothing} for entry in value["forecast"]]
        without[index][key] = 5
        value = {**value, "forecast": without}
        context = replace(context, data={"weather": [value]})
        message = context.t("no_hourly_forecast")
        after = replace(context, now=may("04T13:00"))

        assert message in shown_texts(context, "hourly-weather-chart")
        assert reported(context, "hourly-weather-chart") == after.now
        assert message not in shown_texts(after, "hourly-weather-chart")
        never = {"weather": [{**value, "forecast": without[:6]}]}
        assert reported(replace(context, data=never), "hourly-weather-chart") is None

    def test_an_entity_that_is_unavailable_reports_nothing(self) -> None:
        """It can still have a forecast, but only a message is drawn."""
        context = with_forecast("hourly-weather-chart", NOON, may("04T13:00"))
        (value,) = context.data["weather"]
        gone = {"weather": [{**value, "condition": "unavailable"}]}

        context = replace(context, data=gone)

        assert reported(context, "hourly-weather-chart") is None


class TestHeroWeather:
    @pytest.mark.parametrize(
        ("days", "midnights"),
        [
            (("04", "05"), 1),
            (("04",), 1),
            # The lowest and highest of another day appear when it begins.
            (("05",), 1),
            (("06",), 2),
        ],
    )
    def test_the_extremes_are_those_of_today(
        self, days: tuple[str, ...], midnights: int
    ) -> None:
        moments = [may(f"{day}T12:00") for day in days]
        context = with_forecast("hero-weather", *moments)
        later = context

        for number in range(1, midnights + 1):
            assert drawn(later, "hero-weather") == drawn(context, "hero-weather")
            change = reported(later, "hero-weather")
            assert change == MIDNIGHT + timedelta(days=number - 1)
            later = replace(context, now=change.astimezone(NOON.tzinfo))

        assert drawn(later, "hero-weather") != drawn(context, "hero-weather")

    @pytest.mark.parametrize("moments", [[], [may("03T12:00")]])
    def test_without_a_forecast_from_today_on_nothing_changes(
        self, moments: list[datetime]
    ) -> None:
        context = with_forecast("hero-weather", *moments)
        after = replace(context, now=MIDNIGHT)

        assert reported(context, "hero-weather") is None
        assert drawn(after, "hero-weather") == drawn(context, "hero-weather")

    def test_an_entity_that_is_unavailable_reports_nothing(self) -> None:
        context = with_forecast("hero-weather", NOON)
        (value,) = context.data["weather"]
        gone = {"weather": [{**value, "condition": "unavailable"}]}

        assert reported(replace(context, data=gone), "hero-weather") is None


class TestClock:
    @pytest.mark.parametrize(
        ("shown", "change"), [("both", MIDNIGHT), ("date", MIDNIGHT), ("time", None)]
    )
    def test_the_date_goes_out_of_date_and_the_time_does_not(
        self, shown: str, change: datetime | None
    ) -> None:
        context = state_context("clock", "time-and-date")
        options = {**context.options, "format": shown}

        assert reported(replace(context, now=NOON, options=options), "clock") == change
