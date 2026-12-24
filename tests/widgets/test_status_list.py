"""The status list: which entities need attention, in words and icons."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.sdk import line_height, text_width
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.status_list.activity import (
    QUIET_STATES,
    is_active,
)
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_states,
    with_options,
)
from tests.test_entity_status import word_of
from tests.test_widgets import compile_widget, texts, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

WIDGET = "status-list"
FOLDER = BUILTIN_WIDGET_DIRECTORY / "status_list"
STATES = load_states(FOLDER)
DEFAULT_SIZE = (280, 200)
OPEN_ICON = "door-open"
UNREADABLE_ICON = "help-circle-outline"


def entry(number: int, *, state: str = "on", **fields: Any) -> dict[str, Any]:
    """Return what the provider gives for a door."""
    opened = state == "on"
    return {
        "id": f"binary_sensor.door_{number}",
        "missing": False,
        "name": f"Door {number}",
        "state": state,
        "display_state": "Open" if opened else "Closed",
        "unit": "",
        "icon": OPEN_ICON if opened else "door-closed",
        "device_class": "door",
        "available": True,
        "last_changed": "",
        **fields,
    }


def unreadable(number: int) -> dict[str, Any]:
    return entry(
        number,
        state="unavailable",
        display_state="Unavailable",
        icon=UNREADABLE_ICON,
        available=False,
    )


def drawn(
    entries: list[dict[str, Any]],
    size: tuple[int, int] = DEFAULT_SIZE,
    picks: list[dict[str, Any]] | None = None,
    palette: str = "bwr",
    language: str = "en",
    **options: Any,
) -> list[dict[str, Any]]:
    state = {
        "language": language,
        "now": "2026-09-30T08:30:00+02:00",
        "options": options,
        "sources": {"entities": picks or [{"id": item["id"]} for item in entries]},
        "data": {"entities": entries},
    }
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size, palette)
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def captions(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def icons(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "icon"]


def one(elements: list[dict[str, Any]], value: str) -> dict[str, Any]:
    return next(element for element in elements if element.get("value") == value)


@pytest.mark.parametrize(
    ("entity_id", "device_class", "active", "quiet"),
    [
        ("binary_sensor.a", "door", ["on"], ["off"]),
        ("binary_sensor.a", "motion", ["on"], ["off"]),
        ("binary_sensor.a", "problem", ["on"], ["off"]),
        ("binary_sensor.a", "lock", ["on"], ["off"]),
        ("binary_sensor.a", None, ["on"], ["off"]),
        ("binary_sensor.a", "connectivity", ["off"], ["on"]),
        ("light.a", None, ["on"], ["off"]),
        ("lock.a", None, ["unlocked", "jammed", "open", "locking"], ["locked"]),
        ("cover.a", "garage", ["open", "opening", "closing"], ["closed"]),
        ("valve.a", None, ["open"], ["closed"]),
        (
            "alarm_control_panel.a",
            None,
            ["triggered", "pending", "arming", "armed_home", "armed_away"],
            ["disarmed"],
        ),
        ("person.a", None, ["home"], ["not_home"]),
        ("climate.a", None, ["heat", "cool"], ["off"]),
        ("media_player.a", None, ["playing", "paused"], ["off", "idle", "standby"]),
        ("vacuum.a", None, ["cleaning", "error"], ["docked", "idle", "paused"]),
    ],
)
def test_what_is_active_depends_on_the_kind_of_entity(
    entity_id: str, device_class: str | None, active: list[str], quiet: list[str]
) -> None:
    assert all(is_active(entity_id, state, device_class) for state in active)
    assert not any(is_active(entity_id, state, device_class) for state in quiet)


def test_the_picker_offers_exactly_the_entities_the_table_knows() -> None:
    selector = DEFAULT_REGISTRY.definition(WIDGET)["sources"][0]["selector"]

    assert selector["entity"]["filter"]["domain"] == sorted(QUIET_STATES)


def test_the_documentation_names_every_kind_of_entity() -> None:
    about = (FOLDER / "about.md").read_text(encoding="utf-8")

    assert [domain for domain in QUIET_STATES if f"`{domain}`" not in about] == []


def test_each_row_has_an_icon_a_name_and_a_state() -> None:
    elements = drawn([entry(1), entry(2, state="off")])

    assert captions(elements) == ["Door 1", "Open", "Door 2", "Closed"]
    assert icons(elements) == ["door-open", "door-closed"]


def test_the_label_replaces_the_name() -> None:
    elements = drawn([entry(1)], picks=[{"id": "binary_sensor.door_1", "label": "Us"}])

    assert captions(elements) == ["Us", "Open"]


def test_each_state_can_have_its_own_icon() -> None:
    pick = {"activeIcon": "mdi:bell", "inactiveIcon": "mdi:sleep"}

    elements = drawn(
        [entry(1), entry(2, state="off"), unreadable(3)],
        picks=[{"id": str(number), **pick} for number in range(3)],
    )

    assert icons(elements) == ["mdi:bell", "mdi:sleep", UNREADABLE_ICON]


def test_the_icons_can_be_left_out() -> None:
    assert icons(drawn([entry(1)], showIcon=False)) == []


def test_only_active_leaves_out_what_is_closed_but_never_what_cannot_be_read() -> None:
    entries = [entry(1), entry(2, state="off"), unreadable(3)]

    elements = drawn(entries, onlyActive=True)

    assert captions(elements) == ["Door 1", "Open", "Door 3", "Unavailable"]


def test_nothing_active_is_said_in_a_friendly_way() -> None:
    entries = [entry(1, state="off")]

    assert captions(drawn(entries, onlyActive=True)) == ["All clear"]
    assert captions(drawn(entries, onlyActive=True, emptyText="Good night")) == [
        "Good night"
    ]


def test_an_active_entry_is_drawn_in_the_color_for_it() -> None:
    elements = drawn([entry(1), entry(2, state="off"), unreadable(3)])

    assert one(elements, "Open")["color"] == "red"
    assert one(elements, OPEN_ICON)["color"] == "red"
    assert one(elements, "Closed")["color"] == "black"
    assert one(elements, "Unavailable")["color"] == "black"


def test_a_display_without_colors_draws_active_entries_in_black() -> None:
    elements = drawn([entry(1)], palette="bw")

    assert one(elements, "Open")["color"] == "black"


def test_an_active_color_equal_to_the_background_is_drawn_in_the_ink() -> None:
    elements = drawn([entry(1)], activeColor="red", background="red", color="white")

    assert one(elements, "Open")["color"] == "white"


def test_a_long_name_is_shortened_and_the_state_stays_whole() -> None:
    long = entry(1, name="The door between the garden shed and the greenhouse")

    elements = drawn([long], (160, 80))

    name, state = (element for element in elements if element["type"] == "text")
    assert state["value"] == "Open"
    assert name["value"].endswith("...")
    assert name["x"] + text_width(name["value"], name["size"]) <= state["x"]


@pytest.mark.parametrize("columns", ["1", "2", "3"])
def test_the_number_of_columns_can_be_chosen(columns: str) -> None:
    elements = drawn([entry(n) for n in range(6)], (800, 240), columns=columns)

    names = [one(elements, f"Door {number}") for number in range(6)]
    assert len({name["x"] for name in names}) == int(columns)
    # Filled from left to right, then down.
    assert names == sorted(names, key=lambda name: (name["y"], name["x"]))


def test_a_narrow_frame_has_fewer_columns_than_chosen() -> None:
    elements = drawn([entry(1), entry(2)], (160, 80), columns="3")

    assert one(elements, "Door 1")["x"] == one(elements, "Door 2")["x"]


def test_the_columns_are_added_when_one_is_not_enough() -> None:
    few = drawn([entry(n) for n in range(3)], (400, 200))
    many = drawn([entry(n) for n in range(16)], (400, 200))

    assert one(few, "Door 0")["x"] == one(few, "Door 1")["x"]
    assert one(many, "Door 0")["x"] < one(many, "Door 1")["x"]
    assert one(many, "Door 15")


def test_what_does_not_fit_is_counted() -> None:
    elements = drawn([entry(n) for n in range(12)], (160, 80))

    names = [text for text in captions(elements) if text.startswith("Door")]
    left = 12 - len(names)
    assert captions(elements)[-1] == f"+{left} more, {left} active"
    assert len(names) == 2


def doors(states: str) -> list[dict[str, Any]]:
    """Return a door for each letter: open, closed or unreadable."""
    kinds = {
        "o": entry,
        "c": lambda number: entry(number, state="off"),
        "u": unreadable,
    }
    return [kinds[letter](number) for number, letter in enumerate(states, start=1)]


def names_of(elements: list[dict[str, Any]]) -> list[str]:
    return [text for text in captions(elements) if text.startswith("Door")]


def test_an_open_door_is_never_left_out_for_a_closed_one() -> None:
    elements = drawn(doors("ccccccccocu"))

    names = names_of(elements)
    assert "Door 9" in names
    assert "Door 11" in names
    assert names == sorted(names, key=lambda name: int(name.split()[1]))
    assert captions(elements)[-1] == "+3 more"
    assert one(elements, "+3 more")["color"] == "black"


@pytest.mark.parametrize(
    ("states", "language", "counter", "color"),
    [
        ("ooooo", "en", "+3 more, 3 active", "red"),
        ("oouuc", "en", "+3 more, 2 unavailable", "black"),
        ("ooooc", "de", "+3 weitere, 2 aktiv", "red"),
        ("ooooc", "pl", "+3 więcej, aktywne: 2", "red"),
    ],
)
def test_the_counter_says_when_something_that_matters_is_left_out(
    states: str, language: str, counter: str, color: str
) -> None:
    elements = drawn(doors(states), (180, 80), language=language)

    assert captions(elements)[-1] == counter
    assert one(elements, counter)["color"] == color


def test_a_wide_counter_names_the_active_and_the_unreadable() -> None:
    wide = captions(drawn(doors("oooouu"), (280, 80), columns="1"))[-1]
    narrow = captions(drawn(doors("oooouu"), (160, 80), columns="1"))[-1]

    assert wide == "+4 more, 2 active, 2 unavailable"
    assert narrow == "+4 more, 2 active"


@pytest.mark.parametrize("field", ["activeIcon", "inactiveIcon"])
def test_a_mistyped_icon_leaves_the_icon_of_the_state(field: str) -> None:
    picks = [{"id": str(number), field: "door-opened"} for number in range(2)]

    assert icons(drawn(doors("oc"), picks=picks)) == ["door-open", "door-closed"]


@pytest.mark.parametrize("columns", ["auto", "1", "2", "3"])
@pytest.mark.parametrize(
    "size",
    [
        (1, 1),
        (24, 24),
        (400, 1),
        (400, 18),
        (400, 19),
        (738, 18),
        (1600, 18),
        (400, 30),
        (400, 45),
    ],
)
async def test_a_low_frame_can_be_drawn(size: tuple[int, int], columns: str) -> None:
    state = with_options(STATES["mixed"], {"columns": columns})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size, "bw")

    image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))

    assert image.size == size


def test_a_list_that_fits_counts_nothing() -> None:
    elements = drawn([entry(n) for n in range(3)], (160, 80))

    assert len(captions(elements)) == 6


@pytest.mark.parametrize("state_id", sorted(STATES))
@pytest.mark.parametrize("columns", ["auto", "3"])
@pytest.mark.parametrize(
    "size",
    [(24, 24), (60, 400), (160, 80), DEFAULT_SIZE, (296, 128), (800, 240), (800, 480)],
)
def test_nothing_leaves_the_frame_at_any_size(
    state_id: str, columns: str, size: tuple[int, int]
) -> None:
    state = with_options(STATES[state_id], {"columns": columns})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size, "bw")
    width, height = size

    for element in DEFAULT_REGISTRY.renderer(WIDGET)(context):
        assert element.get("x_end", 0) <= width
        assert element.get("y_end", 0) <= height
        if element["type"] == "text" and min(size) >= 80:
            shown = min(
                text_width(element["value"], element["size"]),
                element.get("max_width") or width,
            )
            assert element["x"] + shown <= width
            assert element["y"] + line_height(element["size"]) <= height


async def test_open_and_closed_differ_without_color() -> None:
    pictures = []
    for state in ("on", "off"):
        scenario = {**STATES["missing-sources"], "options": {"activeColor": "black"}}
        scenario["sources"] = {"entities": [{"id": "binary_sensor.a", "label": "A"}]}
        scenario["data"] = {"entities": [entry(1, state=state)]}
        context = context_for(DEFAULT_REGISTRY, WIDGET, scenario, DEFAULT_SIZE, "bw")
        image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
        pictures.append(image.tobytes())

    assert pictures[0] != pictures[1]


@pytest.mark.parametrize("language", ["en", "de", "pl"])
async def test_a_dashboard_shows_the_states_in_its_language(
    hass: HomeAssistant, language: str
) -> None:
    words = [
        word_of(language, "binary_sensor", "door", "on"),
        word_of(language, "lock", "_", "locked"),
        word_of(language, "light", "_", "off"),
    ]
    hass.states.async_set("binary_sensor.door", "on", {"device_class": "door"})
    hass.states.async_set("lock.front", "locked")
    hass.states.async_set("light.hall", "off")
    picks = [
        {"id": "binary_sensor.door", "label": "A"},
        {"id": "lock.front", "label": "B"},
        {"id": "light.hall", "label": "C"},
    ]
    item = widget_item(WIDGET, sources={"entities": picks})

    compiled = await compile_widget(hass, item, language)

    assert texts(compiled)[1::2] == words
    assert compiled.dependencies.entities == {pick["id"] for pick in picks}
