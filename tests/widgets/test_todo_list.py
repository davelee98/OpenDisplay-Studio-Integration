"""The to-do list: the order of the items, what is late and what cannot be read."""

from __future__ import annotations

from dataclasses import replace
from datetime import timedelta
from time import perf_counter
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.core import SupportsResponse

from custom_components.opendisplay_studio.home_entities import HomeEntities
from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.options import normalize_options
from scripts.widget_devkit.scenario import context_for, draw, load_states
from tests.test_widgets import compile_widget, texts, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, ServiceCall

WIDGET = "todo-list"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "todo_list")
RENDERER = DEFAULT_REGISTRY.renderer(WIDGET)
DEFAULT_SIZE = (280, 200)
MINIMUM = (160, 80)
WIDE = (600, 400)
NOW = "2026-10-28T11:30:00+01:00"
OPEN = "checkbox-blank-outline"
DONE = "checkbox-marked"
LATE = "alert"


def item(
    summary: str, due: str | None = None, *, completed: bool = False
) -> dict[str, Any]:
    """Return what the provider gives for an item; `due` may be a day or a time."""
    has_time = due is not None and "T" in due
    moment = due if due is None or has_time else f"{due}T00:00:00+01:00"
    return {
        "summary": summary,
        "completed": completed,
        "due": moment,
        "due_has_time": has_time,
        "source": "todo.home",
    }


def to_do(*items: dict[str, Any]) -> dict[str, Any]:
    return {"id": "todo.home", "missing": False, "name": "Home", "items": list(items)}


UNREADABLE = {"id": "todo.gone", "missing": True, "name": "todo.gone", "items": []}


def context_of(
    lists: list[dict[str, Any]],
    size: tuple[int, int] = DEFAULT_SIZE,
    picks: list[dict[str, Any]] | None = None,
    language: str = "en",
    now: str = NOW,
    **options: Any,
) -> Any:
    state = {
        "language": language,
        "now": now,
        "options": options,
        "sources": {"lists": picks or [{"id": data["id"]} for data in lists]},
        "data": {"lists": lists},
    }
    return context_for(DEFAULT_REGISTRY, WIDGET, state, size, "bwr")


def drawn(*arguments: Any, **options: Any) -> list[dict[str, Any]]:
    elements: list[dict[str, Any]] = RENDERER(context_of(*arguments, **options))
    return elements


def words(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def icons(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "icon"]


def letters(elements: list[dict[str, Any]]) -> str:
    """Return the titles of items that have a single letter as their title."""
    return "".join(word for word in words(elements) if len(word) == 1)


def one(elements: list[dict[str, Any]], value: str) -> dict[str, Any]:
    return next(element for element in elements if element.get("value") == value)


def is_late(due: str, now: str = NOW) -> bool:
    return LATE in icons(drawn([to_do(item("A", due))], now=now))


def test_two_lists_become_one_sorted_by_due_date_and_then_as_in_the_lists() -> None:
    home = to_do(
        item("G"),
        item("D", "2026-10-29T09:00:00+01:00"),
        item("A", "2026-10-26"),
        item("J", completed=True),
        item("H"),
    )
    work = to_do(
        item("I"),
        item("K", "2026-10-20", completed=True),
        item("C", "2026-10-29"),
        item("E", "2026-10-29T15:00:00+01:00"),
        item("B", "2026-10-28"),
        item("F", "2026-11-02"),
    )

    elements = drawn([home, work], WIDE, showCompleted=True)

    assert letters(elements) == "ABCDEFGHIJK"
    assert icons(elements).count(DONE) == 2


def test_the_order_of_the_picks_decides_between_equal_items() -> None:
    first, second = to_do(item("B"), item("A")), to_do(item("C"), item("A"))

    assert letters(drawn([first, second])) == "BACA"
    assert letters(drawn([second, first])) == "CABA"


@pytest.mark.parametrize(
    ("due", "now", "late"),
    [
        ("2026-10-27", NOW, True),
        ("2026-10-28", "2026-10-28T00:00:00+01:00", False),
        ("2026-10-28", "2026-10-28T23:59:59+01:00", False),
        ("2026-10-28", "2026-10-29T00:00:00+01:00", True),
        ("2026-10-28T11:29:00+01:00", NOW, True),
        ("2026-10-28T11:30:00+01:00", NOW, False),
        ("2026-10-28T11:31:00+01:00", NOW, False),
        # Midnight is a time like any other when the item has one.
        ("2026-10-28T00:00:00+01:00", NOW, True),
        ("2026-10-29T00:00:00+01:00", "2026-10-28T23:59:00+01:00", False),
        # The night that has the hour from two to three twice.
        ("2026-10-25T02:30:00+02:00", "2026-10-25T02:10:00+01:00", True),
        ("2026-10-25T02:10:00+01:00", "2026-10-25T02:30:00+02:00", False),
    ],
)
def test_an_item_is_late_after_its_day_or_its_minute(
    due: str, now: str, *, late: bool
) -> None:
    assert is_late(due, now) is late


def test_a_late_item_is_marked_by_a_sign_and_a_color() -> None:
    elements = drawn([to_do(item("A", "2026-10-26"), item("B", "2026-10-30"))])

    assert icons(elements) == [OPEN, LATE, OPEN]
    assert one(elements, LATE)["color"] == "red"
    assert one(elements, "Mon 26.10")["color"] == "red"
    assert one(elements, "Fri 30.10")["color"] == "black"


def test_an_item_that_became_late_since_the_last_read_shows_both_warnings() -> None:
    context = context_of([to_do(item("A", "2026-10-28T11:00:00+01:00"))])
    last_read = context.now - timedelta(hours=1)

    elements = RENDERER(replace(context, old_data={"lists": [last_read]}))

    assert "A" in words(elements)
    assert LATE in icons(elements)
    assert "clock-alert-outline" in icons(elements)


def test_a_completed_item_is_never_late() -> None:
    elements = drawn([to_do(item("A", "2026-10-26", completed=True))])

    assert icons(elements) == [DONE]
    assert one(elements, "Mon 26.10")["color"] == "black"


@pytest.mark.parametrize(
    ("language", "days"),
    [
        ("en", ["Today", "Tomorrow", "Wed 4.11"]),
        ("de", ["Heute", "Morgen", "Mi 4.11"]),
        ("pl", ["Dzisiaj", "Jutro", "śr. 4.11"]),
    ],
)
def test_the_day_is_in_the_language_of_the_dashboard(
    language: str, days: list[str]
) -> None:
    items = [item("A", "2026-10-28"), item("B", "2026-10-29"), item("C", "2026-11-04")]

    assert words(drawn([to_do(*items)], language=language))[1::2] == days


def test_an_item_of_today_shows_its_time_and_one_of_another_day_the_day() -> None:
    items = [
        item("A", "2026-10-28T15:00:00+01:00"),
        item("B", "2026-10-29T15:00:00+01:00"),
    ]

    assert words(drawn([to_do(*items)])) == ["A", "15:00", "B", "Tomorrow"]
    assert words(drawn([to_do(*items)], use24h=False))[1] == "3:00 PM"


def test_without_due_dates_a_late_item_still_has_its_sign() -> None:
    late, later = item("A", "2026-10-26"), item("B", "2026-10-30")

    elements = drawn([to_do(later, late)], showDue=False)

    assert words(elements) == ["A", "B"]
    assert icons(elements) == [OPEN, LATE, OPEN]


def test_a_list_shows_its_label_and_its_color() -> None:
    picks = [{"id": "1", "label": "Flat\n 7", "color": "red"}, {"id": "2"}]

    elements = drawn([to_do(item("A")), to_do(item("B"))], picks=picks)

    assert words(elements) == ["A", "Flat 7", "B"]
    boxes = [element for element in elements if element["type"] == "icon"]
    assert [box["color"] for box in boxes] == ["red", "black"]


def test_a_color_that_is_the_background_is_not_used() -> None:
    picks = [{"id": "1", "color": "white"}]
    late = item("A", "2026-10-26")

    elements = drawn([to_do(late)], picks=picks, overdueColor="white")

    assert {e["color"] for e in elements if e["type"] in {"icon", "text"}} == {"black"}


@pytest.mark.parametrize(
    ("language", "word"),
    [("en", "Nothing to do"), ("de", "Nichts zu tun"), ("pl", "Nic do zrobienia")],
)
def test_a_list_with_nothing_left_says_so(language: str, word: str) -> None:
    assert words(drawn([to_do()], language=language)) == [word]


def test_the_text_for_an_empty_list_can_be_chosen() -> None:
    assert words(drawn([to_do()], emptyText=" Well\ndone ")) == ["Well done"]
    assert words(drawn([to_do()], emptyText=" ")) == ["Nothing to do"]


@pytest.mark.parametrize("size", [MINIMUM, DEFAULT_SIZE, WIDE])
@pytest.mark.parametrize(
    ("language", "word", "words_for_two"),
    [
        ("en", "1 list unavailable", "2 lists unavailable"),
        ("de", "1 Liste nicht verfügbar", "2 Listen nicht verfügbar"),
        ("pl", "1 lista niedostępna", "Niedostępne listy: 2"),
    ],
)
def test_the_last_line_says_that_a_list_cannot_be_read(
    language: str, word: str, words_for_two: str, size: tuple[int, int]
) -> None:
    readable = to_do(item("A"))

    one_gone = drawn([UNREADABLE, readable], size, language=language)
    two_gone = drawn([UNREADABLE, readable, UNREADABLE], size, language=language)

    assert words(one_gone) == ["A", word]
    assert words(two_gone) == ["A", words_for_two]


@pytest.mark.parametrize("others", [[], [to_do()]])
@pytest.mark.parametrize(
    ("language", "word"),
    [
        ("en", "List not available"),
        ("de", "Liste nicht verfügbar"),
        ("pl", "Lista niedostępna"),
    ],
)
def test_a_list_that_cannot_be_read_is_never_nothing_to_do(
    language: str, word: str, others: list[dict[str, Any]]
) -> None:
    elements = drawn([*others, UNREADABLE], language=language, emptyText="All done")

    assert words(elements) == [word]


@pytest.mark.parametrize(
    ("language", "word"),
    [
        ("en", "Choose a to-do list"),
        ("de", "To-do-Liste wählen"),
        ("pl", "Wybierz listę zadań"),
    ],
)
def test_without_a_list_it_asks_for_one(language: str, word: str) -> None:
    assert words(drawn([], language=language, emptyText="All done")) == [word]


def test_what_has_no_place_is_counted() -> None:
    items = [item(letter) for letter in "ABCDEFGHIJKL"]

    elements = drawn([to_do(*items)])

    assert letters(elements) == "ABCDEFGH"
    assert words(elements)[-1] == "+4 more"
    assert one(elements, "+4 more")["color"] == "black"


@pytest.mark.parametrize("most", [1, 2.7, 50])
def test_the_number_of_items_can_be_limited(most: float) -> None:
    definition = DEFAULT_REGISTRY.definition(WIDGET)
    options = normalize_options(definition, {"maxItems": most})

    elements = drawn([to_do(item("A"), item("B"), item("C"))], **options)

    assert len(letters(elements)) == min(int(most), 3)


def test_a_late_item_gets_a_place_before_one_that_is_not() -> None:
    all_day = item("A", "2026-10-28")
    late = item("B", "2026-10-28T09:00:00+01:00")

    elements = drawn([to_do(all_day, late)], maxItems=1)

    assert words(elements) == ["B", "09:00", "+1 more"]


@pytest.mark.parametrize(
    ("language", "counter"),
    [
        ("en", "+3 more, 2 overdue"),
        ("de", "+3 weitere, 2 überfällig"),
        ("pl", "+3 więcej, 2 po terminie"),
    ],
)
def test_late_items_without_a_place_are_counted(language: str, counter: str) -> None:
    late = [item(letter, "2026-10-26") for letter in "ABC"]

    elements = drawn([to_do(*late, item("D"))], language=language, maxItems=1)

    assert words(elements)[-1] == counter
    assert one(elements, counter)["color"] == "red"


@pytest.mark.parametrize(
    ("width", "counter"),
    [
        (400, "+2 more, 1 overdue, 1 list unavailable"),
        (230, "1 overdue, 1 list unavailable"),
        (160, "1 list unavailable"),
    ],
)
def test_a_narrow_last_line_says_what_matters_most(width: int, counter: str) -> None:
    items = [item("A", "2026-10-26"), item("B", "2026-10-26"), item("C")]

    elements = drawn([to_do(*items), UNREADABLE], (width, 80), maxItems=1)

    assert words(elements)[-1] == counter


def test_a_small_frame_leaves_out_the_label_first_and_then_the_day() -> None:
    items = [item("Pay the electricity bill", "2026-10-26"), item("Milk")]
    picks = [{"id": "1", "label": "Home"}]

    def shown(width: int) -> tuple[bool, bool, bool]:
        elements = drawn([to_do(*items)], (width, 80), picks=picks)
        found = words(elements)
        return "Home" in found, "Mon 26.10" in found, LATE in icons(elements)

    assert shown(300) == (True, True, True)
    assert shown(230) == (False, True, True)
    assert shown(160) == (False, False, True)


def test_a_large_frame_has_larger_text_up_to_a_limit() -> None:
    def size_in(size: tuple[int, int], **options: Any) -> int:
        size_of_text: int = one(drawn([to_do(item("A"))], size, **options), "A")["size"]
        return size_of_text

    assert size_in((160, 30)) < size_in((160, 40)) < size_in(WIDE) == 28
    assert size_in(WIDE, textSize=40) == 40
    assert size_in(WIDE, textSize=14) == 14


def test_dividers_can_be_turned_off() -> None:
    lists = [to_do(item("A"), item("B"))]

    assert sum(element["type"] == "line" for element in drawn(lists)) == 1
    assert all(e["type"] != "line" for e in drawn(lists, showDividers=False))


@pytest.mark.parametrize(
    ("language", "word"),
    [("en", "No title"), ("de", "Ohne Titel"), ("pl", "Bez tytułu")],
)
@pytest.mark.parametrize("summary", ["", " \n "])
def test_an_item_without_a_text_says_so(summary: str, language: str, word: str) -> None:
    assert words(drawn([to_do(item(summary))], language=language)) == [word]


def test_a_text_stays_on_one_line_and_brackets_are_not_colors() -> None:
    items = [item("Buy\nmilk\t and  bread"), item("[red]Hot[/red]")]

    elements = drawn([to_do(*items)])

    assert words(elements) == ["Buy milk and bread", "[red]Hot[/red]"]


async def test_very_long_texts_are_cut_and_drawn_in_good_time() -> None:
    long = to_do(*(item("wash up " * 500, "2026-10-26") for _ in range(30)))
    started = perf_counter()

    image, elements = await draw(context_of([long], (800, 480)), RENDERER)

    assert perf_counter() - started < 5
    assert image.size == (800, 480)
    assert words(elements)[0].endswith("...")


@pytest.mark.parametrize(
    "size", [(1, 1), (8, 8), (24, 24), (60, 400), (100, 40), (400, 1), (400, 18)]
)
async def test_a_tiny_or_low_frame_can_be_drawn(size: tuple[int, int]) -> None:
    lists = [to_do(item("Task", "2026-10-26"), item("Other")), UNREADABLE]

    image, _ = await draw(context_of(lists, size), RENDERER)

    assert image.size == size


@pytest.mark.parametrize("state_id", sorted(STATES))
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("text_size", [None, 128])
@pytest.mark.parametrize("size", [MINIMUM, (200, 100), DEFAULT_SIZE, (296, 128), WIDE])
def test_nothing_leaves_the_frame_or_overlaps(
    state_id: str, language: str, text_size: int | None, size: tuple[int, int]
) -> None:
    state = {**STATES[state_id], "language": language}
    state["options"] = {**state["options"], "textSize": text_size}
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size)

    boxes = [
        primitive_box(element, size)
        for element in RENDERER(context)
        if element["type"] in {"text", "icon"}
    ]

    for index, box in enumerate(boxes):
        assert box.x >= 0
        assert box.y >= 0
        assert box.right <= size[0]
        assert box.bottom <= size[1]
        for other in boxes[index + 1 :]:
            beside = box.right <= other.x or other.right <= box.x
            assert beside or box.bottom <= other.y or other.bottom <= box.y


@pytest.mark.parametrize("show_completed", [False, True])
async def test_lists_are_read_from_home_assistant_and_never_changed(
    hass: HomeAssistant, *, show_completed: bool
) -> None:
    calls: list[ServiceCall] = []

    async def get_items(call: ServiceCall) -> dict[str, Any]:
        calls.append(call)
        items = [
            {"summary": "Bread", "status": "completed"},
            {"summary": "Milk", "status": "needs_action"},
        ]
        return {call.data["entity_id"]: {"items": items}}

    hass.services.async_register(
        "todo", "get_items", get_items, supports_response=SupportsResponse.ONLY
    )
    hass.states.async_set("todo.home", "1")
    picks = [{"id": "todo.home"}, {"id": "todo.removed"}]
    options = {"showCompleted": show_completed}

    compiled = await compile_widget(
        hass, widget_item(WIDGET, sources={"lists": picks}, options=options)
    )

    items = ["Milk", "Bread"] if show_completed else ["Milk"]
    assert texts(compiled) == [*items, "1 list unavailable"]
    assert [call.service for call in calls] == ["get_items"]
    assert compiled.dependencies.entities == {"todo.home", "todo.removed"}


async def test_the_picker_offers_to_do_lists_only(hass: HomeAssistant) -> None:
    hass.states.async_set("todo.home", "1")
    hass.states.async_set("calendar.home", "on")
    selector = DEFAULT_REGISTRY.definition(WIDGET)["sources"][0]["selector"]["entity"]

    assert HomeEntities(hass).offered(selector) == {"todo.home"}
