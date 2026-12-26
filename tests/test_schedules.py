"""What a schedule may hold, when it is quiet, and when a display is due."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.refresh_rules import Due, RefreshState
from custom_components.opendisplay_studio.schedules import (
    QuietHours,
    Schedule,
    parse_schedule,
    with_changes,
)
from custom_components.opendisplay_studio.send_history import Cause
from custom_components.opendisplay_studio.validation import DashboardValidationError

BERLIN = ZoneInfo("Europe/Berlin")
TEN = datetime(2026, 12, 24, 10, tzinfo=UTC)
HOUR = timedelta(hours=1)
NIGHT = QuietHours(time(22), time(6))
NOON = QuietHours(time(12), time(13, 30))


def at(minute: float) -> datetime:
    return TEN + timedelta(minutes=minute)


def berlin(text: str, fold: int = 0) -> datetime:
    return datetime.fromisoformat(text).replace(tzinfo=BERLIN, fold=fold)


class TestQuietHours:
    @pytest.mark.parametrize(
        ("hours", "moment", "end"),
        [
            (NIGHT, "2026-12-24T21:59", None),
            (NIGHT, "2026-12-24T22:00", "2026-12-25T06:00"),
            (NIGHT, "2026-12-25T00:00", "2026-12-25T06:00"),
            (NIGHT, "2026-12-25T05:59", "2026-12-25T06:00"),
            (NIGHT, "2026-12-25T06:00", None),
            (NOON, "2026-12-24T11:59", None),
            (NOON, "2026-12-24T12:00", "2026-12-24T13:30"),
            (NOON, "2026-12-24T13:30", None),
            # The night is an hour shorter, and an hour longer.
            (NIGHT, "2026-03-28T23:00", "2026-03-29T06:00"),
            (NIGHT, "2026-10-24T23:00", "2026-10-25T06:00"),
        ],
    )
    def test_the_end_in_the_time_of_home_assistant(
        self, hours: QuietHours, moment: str, end: str | None
    ) -> None:
        found = hours.end_after(berlin(moment).astimezone(UTC), BERLIN)

        assert found == (end and berlin(end).astimezone(UTC))

    def test_both_hours_when_the_clock_goes_back(self) -> None:
        """It is half past two twice that night, and the quiet hours end both times."""
        hours = QuietHours(time(1), time(2, 30))
        first = berlin("2026-10-25T02:10").astimezone(UTC)
        second = berlin("2026-10-25T02:10", fold=1).astimezone(UTC)

        assert second - first == HOUR
        for moment in (first, second):
            minutes = timedelta(minutes=20)
            assert hours.end_after(moment, BERLIN) == moment + minutes

    def test_an_end_that_the_clock_jumps_over(self) -> None:
        hours = QuietHours(time(1), time(2, 30))
        before = berlin("2026-03-29T01:59").astimezone(UTC)
        after = before + timedelta(minutes=1)

        found = hours.end_after(before, BERLIN)
        assert found is not None
        assert found > before
        assert hours.end_after(after, BERLIN) is None


FULL = {
    "dashboardId": "6f1c",
    "automatic": True,
    "minimumMinutes": 5,
    "longestMinutes": 120,
    "quietHours": {"from": "22:00", "to": "06:00"},
}


class TestTheEntry:
    def test_it_is_stored_as_it_was_read(self) -> None:
        schedule = parse_schedule("Hall", FULL)

        assert schedule == Schedule("6f1c", True, 5, 120, NIGHT)  # noqa: FBT003
        assert schedule.as_dict() == FULL

    @pytest.mark.parametrize(
        ("changes", "message"),
        [
            ({"dashboardId": 5}, "dashboardId must be a string"),
            ({"dashboardId": None}, "automatic needs a dashboardId"),
            ({"automatic": "on"}, "automatic must be a boolean"),
            ({"minimumMinutes": 0}, "minimumMinutes must be between 1 and 1440"),
            ({"minimumMinutes": 1441}, "minimumMinutes must be between"),
            ({"minimumMinutes": True}, "minimumMinutes must be an integer"),
            ({"longestMinutes": 4}, "longestMinutes must be between 5 and 10080"),
            ({"longestMinutes": 10081}, "longestMinutes must be between"),
            (
                {"minimumMinutes": 121},
                r"longestMinutes must be at least minimumMinutes \(121\)",
            ),
            ({"quietHours": "night"}, "quietHours must be an object"),
            ({"quietHours": {"from": "22:00"}}, "quietHours.to must be a time"),
            ({"quietHours": {"from": "24:00", "to": "06:00"}}, "quietHours.from"),
            ({"quietHours": {"from": "0\u0669:00", "to": "06:00"}}, "quietHours.from"),
            ({"quietHours": {"from": "7:00", "to": "06:00"}}, "quietHours.from"),
            ({"quietHours": {"from": "06:00", "to": "06:00"}}, "end at another time"),
        ],
    )
    def test_an_error_names_the_display_and_the_field(
        self, changes: dict[str, Any], message: str
    ) -> None:
        with pytest.raises(DashboardValidationError, match=f"Hall: .*{message}"):
            parse_schedule("Hall", {**FULL, **changes})

    def test_one_that_is_no_object(self) -> None:
        with pytest.raises(DashboardValidationError, match="Hall: the schedule"):
            parse_schedule("Hall", ["6f1c"])

    def test_the_first_choice_turns_it_on_and_a_later_one_leaves_it(self) -> None:
        first = with_changes(None, {"dashboardId": "a"})
        assert first["automatic"] is True
        off = with_changes(first, {"automatic": False})
        assert with_changes(off, {"dashboardId": "b"})["automatic"] is False
        chosen = with_changes(None, {"dashboardId": "a", "automatic": False})
        assert chosen["automatic"] is False

    def test_other_keys_are_kept(self) -> None:
        entry = with_changes({**FULL, "rules": [1]}, {"minimumMinutes": None})

        assert entry == {**FULL, "rules": [1], "minimumMinutes": None}


OUTSIDE = Cause("entity", "sensor.outside")
INSIDE = Cause("entity", "sensor.inside")


class TestWhenADisplayIsDue:
    def test_a_burst_of_changes_is_one_drawing(self) -> None:
        state = RefreshState(drawn_at=at(-30))
        for second in range(5):
            state.note_change(TEN + timedelta(seconds=second), OUTSIDE)

        assert state.due(at(0.07), HOUR) == Due(TEN + timedelta(seconds=5))

    @pytest.mark.parametrize(
        ("state", "due"),
        [
            (RefreshState(), Due(TEN)),
            (RefreshState(drawn_at=at(-10)), Due(at(50))),
            (RefreshState(drawn_at=at(-70)), Due(TEN)),
            (RefreshState(drawn_at=at(-10), next_change_at=at(3)), Due(at(3))),
            # The next change comes too soon after the drawing, or is over.
            (RefreshState(drawn_at=TEN, next_change_at=at(0.1)), Due(at(1))),
            (RefreshState(drawn_at=at(-9), next_change_at=at(-8)), Due(TEN)),
            (RefreshState(drawn_at=TEN, changed_at=TEN), Due(at(1))),
        ],
    )
    def test_what_comes_first(self, state: RefreshState, due: Due) -> None:
        assert state.due(TEN, HOUR) == due

    def test_a_failure_is_tried_again_less_and_less_often(self) -> None:
        state = RefreshState(drawn_at=TEN)
        waits = []
        for _ in range(7):
            state.note_failure(TEN)
            due = state.due(TEN, HOUR)
            waits.append(due.at - TEN)
        minutes = [1, 5, 15, 30, 60, 60, 60]
        assert waits == [timedelta(minutes=wait) for wait in minutes]
        assert due.reason == "retry"

        state.note_sent(at(61), None)
        state.forget_failures()
        assert state.due(at(62), HOUR) == Due(at(121))

    def test_a_change_during_the_drawing_is_not_forgotten(self) -> None:
        state = RefreshState(drawn_at=at(-30))
        state.note_change(at(-1), OUTSIDE)
        state.note_change(at(1), INSIDE)

        state.note_sent(TEN, None)

        assert state.changed_at == at(1)
        assert state.why(HOUR) == INSIDE
        state.note_sent(at(2), None)
        assert state.changed_at is None

    def test_a_slow_send_does_not_count_as_the_last_drawing(self) -> None:
        state = RefreshState(drawn_at=at(-0.5), changed_at=TEN, last_change_at=TEN)

        state.note_sent(at(-30), None)

        assert state.due(at(0.2), HOUR) == Due(at(0.5))

    def test_a_clock_that_goes_back_a_year_stops_nothing(self) -> None:
        state = RefreshState(drawn_at=at(-30))
        state.note_failure(TEN)
        year_ago = TEN - timedelta(days=365)

        assert state.due(year_ago, HOUR).at <= year_ago + timedelta(minutes=1)
        assert state.due(year_ago + HOUR, HOUR) == Due(year_ago + HOUR)


class TestWhyADisplayIsDue:
    def test_what_came_first(self) -> None:
        state = RefreshState(drawn_at=at(-30), next_change_at=at(5))
        assert state.why(HOUR) == Cause("content_time")

        state.note_change(at(3), OUTSIDE)
        state.note_change(at(4), INSIDE)
        assert state.why(HOUR) == OUTSIDE

        state.next_change_at = at(1)
        assert state.why(HOUR) == Cause("content_time")
        assert state.why(HOUR / 2) == Cause("longest_interval")

    def test_a_beginning_goes_before_what_was_there(self) -> None:
        """The switch was off for a long time."""
        state = RefreshState(drawn_at=at(-500))
        state.note_change(TEN, Cause("chosen"))

        assert state.why(HOUR) == Cause("chosen")

    def test_a_failure_until_it_works(self) -> None:
        state = RefreshState()
        state.note_change(TEN, OUTSIDE)
        state.note_failure(at(1))
        assert state.why(HOUR) == Cause("retry")

        state.forget_failures()
        assert state.why(HOUR) == OUTSIDE

    def test_what_changes_after_a_failure(self) -> None:
        state = RefreshState(drawn_at=at(-30))
        state.note_failure(TEN)
        state.note_change(at(1), Cause("saved"))
        state.note_change(at(2), OUTSIDE)
        assert state.why(HOUR) == Cause("retry")

        state.forget_failures()

        assert state.why(HOUR) == Cause("saved")
        assert state.due(at(2), HOUR) == Due(at(2))

    def test_the_first_of_several_changes_during_a_drawing(self) -> None:
        state = RefreshState()
        state.note_change(TEN, Cause("start"))
        state.drawn_at = at(1)
        state.note_change(at(2), OUTSIDE)
        state.note_failure(at(2.5))
        state.forget_failures()
        state.note_change(at(3), INSIDE)
        state.note_change(at(3), Cause("saved"))

        state.note_sent(at(1), None)
        assert state.why(HOUR) == OUTSIDE

        # Somebody else sent it, and began after the first change.
        state.note_sent(at(2.2), None)
        assert state.why(HOUR) == INSIDE
