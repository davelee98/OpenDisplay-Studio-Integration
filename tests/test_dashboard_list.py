"""Whose turn it is in a list follows from the clock and from what arrived."""

from __future__ import annotations

import random
from dataclasses import replace
from datetime import timedelta
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.dashboard_list import (
    ListEntry,
    Place,
    changed_list,
    dashboard_ends_at,
    entry_beside,
    next_with,
    parse_list,
    place_after_change,
    place_at,
    restored_place,
    turn_ends_at,
)
from custom_components.opendisplay_studio.schedules import (
    Schedule,
    parse_schedule,
    with_changes,
)
from custom_components.opendisplay_studio.validation import DashboardValidationError

from .test_paced_sends import at

if TYPE_CHECKING:
    from collections.abc import Callable


def entry(name: str, minutes: int | None = 10) -> ListEntry:
    """Return an entry that shows the dashboard with the letter of its name."""
    return ListEntry(name, name[0], minutes)


A, B, C = entry("a", 30), entry("b"), entry("c", 20)
LIST = (A, B, C)


def place(name: str, minute: float = 0, *, has_arrived: bool = True) -> Place:
    return Place(name, at(minute), has_arrived)


def showing(names: str) -> Callable[[str], bool]:
    return names.__contains__


class TestThePlace:
    @pytest.mark.parametrize(
        ("minute", "expected"),
        [
            (0, place("a")),
            (29.9, place("a")),
            (30, place("b", 30, has_arrived=False)),
            (39.9, place("b", 30, has_arrived=False)),
            (40, place("c", 40, has_arrived=False)),
            (60, place("a", 60, has_arrived=False)),
            (91, place("b", 90, has_arrived=False)),
            # Home Assistant was off for a month.
            (60 * 720 + 35, place("b", 60 * 720 + 30, has_arrived=False)),
        ],
    )
    def test_each_has_its_time(self, minute: float, expected: Place) -> None:
        assert place_at(LIST, place("a"), at(minute), showing("abc")) == expected

    def test_it_begins_with_the_first_that_can_be_shown(self) -> None:
        assert place_at(LIST, None, at(5), showing("abc")).entry_id == "a"
        assert place_at(LIST, None, at(5), showing("bc")).entry_id == "b"
        assert place_at(LIST, None, at(5), showing("")).entry_id == "a"
        # Something else changed the list while Studio did not run.
        gone = place_at(LIST, place("x", -60), at(5), showing("abc"))
        assert gone == place("a", 5, has_arrived=False)

    def test_one_that_cannot_be_shown_has_no_time(self) -> None:
        assert place_at(LIST, place("a"), at(30), showing("ac")) == place(
            "c", 30, has_arrived=False
        )
        # It became a Draft while it was shown.
        now = place_at(LIST, place("b"), at(5), showing("ac"))
        assert now == place("c", 5, has_arrived=False)

    def test_one_alone_stays_and_keeps_its_time(self) -> None:
        now = place_at(LIST, place("a"), at(95), showing("a"))
        assert now == place("a", 90)
        assert turn_ends_at(LIST, now, showing("a")) is None
        # The next one is ready again, and has to wait until the time of this one ends.
        assert turn_ends_at(LIST, now, showing("ab")) == at(120)

    def test_none_can_be_shown(self) -> None:
        assert place_at(LIST, place("b"), at(95), showing("")) == place("b")

    def test_one_without_a_time_stays(self) -> None:
        entries = (A, replace(B, minutes=None), C)
        now = place_at(entries, place("a"), at(600), showing("abc"))
        assert now == place("b", 30, has_arrived=False)
        assert turn_ends_at(entries, now, showing("abc")) is None

    def test_the_same_dashboard_twice_in_a_row_has_arrived(self) -> None:
        entries = (entry("a1"), entry("a2"), B)
        now = place_at(entries, place("a1"), at(12), showing("ab"))
        assert now == place("a2", 10)
        assert turn_ends_at(entries, place("a1"), showing("ab")) == at(10)
        assert dashboard_ends_at(entries, place("a1"), showing("ab")) == at(20)
        assert dashboard_ends_at(entries, place("a1"), showing("a")) is None
        # Another one was between them.
        assert not place_at(entries, place("a1"), at(32), showing("ab")).has_arrived

    def test_the_clock_went_back(self) -> None:
        now = place_at(LIST, place("a", 60), at(5), showing("abc"))
        assert now == place("a", 5)

    def test_a_turn_can_wait_for_the_shortest_interval(self) -> None:
        waits = place("b", 20, has_arrived=False)
        limit = timedelta(minutes=15)
        kept = place_at(LIST, waits, at(10), showing("abc"), longest_wait=limit)
        assert kept == waits
        # So far ahead only because the clock went back.
        late = place_at(LIST, waits, at(-10), showing("abc"), longest_wait=limit)
        assert late.since == at(5)

    @pytest.mark.parametrize("seed", range(50))
    def test_it_is_the_same_as_going_step_by_step(self, seed: int) -> None:
        """Nobody has to look at each turn."""
        dice = random.Random(seed)  # noqa: S311
        names = [f"{dice.choice('abc')}{number}" for number in range(5)]
        entries = [entry(name, dice.randint(1, 9)) for name in names]
        can_show = showing(dice.choice(["abc", "ab", "c"]))
        start = place_at(entries, None, at(0), can_show)
        now = start = replace(start, has_arrived=dice.random() < 0.5)
        for minute in range(200):
            now = place_at(entries, now, at(minute), can_show)
            assert now == place_at(entries, start, at(minute), can_show)
            end = turn_ends_at(entries, now, can_show)
            assert end is None or at(minute) < end <= at(minute + 9)


class TestAnotherList:
    @pytest.mark.parametrize(
        ("new", "expected"),
        [
            # It stays, also at another place and with another time.
            ((C, B, A), place("b", 20)),
            ((A, replace(B, minutes=5), C), place("b", 20)),
            # The one that is there now follows, or the first.
            ((A, C), place("c", 25, has_arrived=False)),
            ((A,), place("a", 25, has_arrived=False)),
            ((A, replace(B, dashboard_id="x")), place("b", 25, has_arrived=False)),
        ],
    )
    def test_where_it_goes_on(
        self, new: tuple[ListEntry, ...], expected: Place
    ) -> None:
        now = place_after_change(LIST, new, place("b", 20), at(25))

        assert replace(now, is_chosen=False) == expected
        # Only what the user moved counts as chosen.
        assert now.is_chosen == (not expected.has_arrived)

    def test_a_choice_goes_forward(self) -> None:
        entries = (entry("a1"), entry("b1"), entry("a2"))
        chosen = next_with(entries, place("b1"), "a")
        assert chosen is not None
        assert chosen.id == "a2"
        assert next_with(entries, place("b1"), "x") is None

    @pytest.mark.parametrize(
        ("names", "can_show", "here", "following", "previous"),
        [
            ("abc", "abc", "a", "b", "c"),
            ("abc", "abc", "c", "a", "b"),
            ("abcd", "abd", "b", "d", "a"),
            ("abcd", "ad", "d", "a", "a"),
            # Only this one can be shown, or not even that.
            ("abc", "a", "a", None, None),
            ("abc", "", "a", None, None),
            ("abc", "bc", "a", "b", "c"),
            # Another dashboard, not only another entry.
            (("a1", "b", "a2", "c"), "abc", "a2", "c", "b"),
            (("a1", "a2", "b"), "ab", "a1", "b", "b"),
            (("a1", "b1", "a2"), "a", "a1", None, None),
            ("abc", "abc", "gone", None, None),
        ],
    )
    def test_the_one_beside_it(
        self,
        names: tuple[str, ...],
        can_show: str,
        here: str,
        following: str | None,
        previous: str | None,
    ) -> None:
        entries = [entry(name) for name in names]
        beside = [
            entry_beside(entries, place(here), move, showing(can_show))
            for move in ("next", "previous")
        ]
        assert [one and one.id for one in beside] == [following, previous]


STORED = [
    {"id": "a", "dashboardId": "a", "minutes": 30},
    {"id": "b", "dashboardId": "b", "minutes": 10, "newer": 1},
]


class TestWhatIsStored:
    def test_it_is_stored_as_it_was_read(self) -> None:
        entries, errors = parse_list("Hall", STORED)

        assert [one.as_dict() for one in entries] == STORED
        assert not errors

    @pytest.mark.parametrize(
        ("damaged", "message"),
        [
            (5, "must be an object"),
            ({**STORED[0], "id": None}, "id must be a string"),
            ({**STORED[0], "id": "a"}, "id belongs to another"),
            ({"id": "c", "minutes": 5}, "dashboardId must be a string"),
            ({"id": "c", "dashboardId": "c"}, "minutes must be a number, or null"),
            ({"id": "c", "dashboardId": "c", "minutes": 0}, "between 1 and 10080"),
            ({"id": "c", "dashboardId": "c", "minutes": 10081}, "between 1 and"),
        ],
    )
    def test_a_damaged_entry_harms_no_other(self, damaged: Any, message: str) -> None:
        value = {"list": [STORED[0], damaged, STORED[1]], "automatic": True}

        schedule = parse_schedule("Hall", value)

        assert [one.id for one in schedule.entries] == ["a", "b"]
        [error] = schedule.list_errors
        with pytest.raises(DashboardValidationError, match=f"Hall: list.*{message}"):
            raise DashboardValidationError(error)

    @pytest.mark.parametrize("damaged", ["a", {}, [5], [[]]])
    def test_a_damaged_list_leaves_the_schedule(self, damaged: Any) -> None:
        value = {"list": damaged, "automatic": True, "longestMinutes": 120}

        schedule = parse_schedule("Hall", value)

        assert (schedule.longest_minutes, schedule.uses_list) == (120, False)
        assert schedule.list_errors

    @pytest.mark.parametrize(
        "value", [None, "a", STORED[:1], STORED * 11, [STORED[0], {"minutes": 5}]]
    )
    def test_what_a_user_cannot_make(self, value: Any) -> None:
        with pytest.raises(DashboardValidationError, match="Hall: list"):
            changed_list("Hall", value, ())

    def test_each_entry_gets_an_id_and_keeps_it(self) -> None:
        new = [{"dashboardId": "a", "minutes": 5}, {"dashboardId": "a", "minutes": 5}]
        made = changed_list("Hall", new, ())
        assert len({one.id for one in made}) == 2

        known = parse_list("Hall", STORED).entries
        changed = [
            {"id": "b", "dashboardId": "b", "minutes": None},
            {"id": "b", "dashboardId": "c", "minutes": 7},
            {"id": "other", "dashboardId": "c", "minutes": 7},
        ]
        first, *others = changed_list("Hall", changed, known)
        # What only a newer Studio knows stays.
        assert first == ListEntry("b", "b", None, {"newer": 1})
        assert not {one.id for one in others} & {"b", "other"}

    @pytest.mark.parametrize(
        "damaged",
        [
            None,
            {},
            {"entryId": 5, "since": at(0).isoformat()},
            {"entryId": "a", "since": "ten"},
            {"entryId": "a", "since": "0001-01-01T00:00:00+00:00"},
            {"entryId": "a", "since": "2026-12-24T10:00:00"},
        ],
    )
    def test_a_damaged_place(self, damaged: Any) -> None:
        assert restored_place(damaged) is None

    def test_a_place(self) -> None:
        stored = {
            "entryId": "a",
            "since": at(0).isoformat(),
            "hasArrived": True,
            "newer": 1,
        }
        known = restored_place(stored)
        assert known == replace(place("a"), more={"newer": 1})
        assert known.as_dict() == stored


class TestTheSwitch:
    def test_the_first_list_turns_it_on_and_a_later_choice_leaves_it(self) -> None:
        first = with_changes(None, {"list": STORED})
        assert first["automatic"] is True
        off = with_changes(first, {"automatic": False})
        # The list is in use, so there is no dashboard, but this is no first choice.
        assert with_changes(off, {"dashboardId": "x"})["automatic"] is False
        assert with_changes(off, {"list": STORED[::-1]})["automatic"] is False

    def test_a_list_beside_a_dashboard_is_kept(self) -> None:
        entry = with_changes({"list": STORED, "automatic": True}, {"dashboardId": "x"})
        schedule = parse_schedule("Hall", entry)

        assert not schedule.uses_list
        assert schedule.normal_dashboards == {"x"}
        assert schedule.as_dict()["list"] == STORED

        again = parse_schedule("Hall", with_changes(entry, {"dashboardId": None}))
        assert again.uses_list
        assert again.normal_dashboards == {"a", "b"}

    def test_without_a_list_the_entry_is_as_before(self) -> None:
        entry = with_changes({"dashboardId": "x", "list": STORED}, {"list": None})
        assert "list" not in entry
        assert "list" not in Schedule().as_dict()
