"""The battery overview: which batteries are low, unreadable or left out."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.home_entities import HomeEntities
from custom_components.opendisplay_studio.sdk import line_height, text_width
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.options import normalize_options
from scripts.widget_devkit.scenario import context_for, draw, load_states
from tests.test_widgets import compile_widget, texts, widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from PIL import Image

WIDGET = "battery-overview"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "battery_overview")
DEFAULT_SIZE = (280, 200)
WARNING = "alert"


def battery(name: str, state: str, **fields: Any) -> dict[str, Any]:
    """Return what the provider gives for a battery sensor."""
    return {
        "id": f"sensor.{name}",
        "missing": False,
        "name": name,
        "state": state,
        "display_state": state,
        "unit": "%",
        "icon": "battery",
        "device_class": "battery",
        "available": state not in {"unavailable", "unknown"},
        "last_changed": "",
        **fields,
    }


def batteries(*states: str) -> list[dict[str, Any]]:
    """Return a battery for each state, named A, B, C and so on."""
    return [battery(chr(ord("A") + index), state) for index, state in enumerate(states)]


def context_of(
    entries: list[dict[str, Any]],
    size: tuple[int, int] = DEFAULT_SIZE,
    picks: list[dict[str, Any]] | None = None,
    palette: str = "bwr",
    language: str = "en",
    **options: Any,
) -> Any:
    state = {
        "language": language,
        "now": "2026-10-31T11:30:00+01:00",
        "options": options,
        "sources": {"entities": picks or [{"id": item["id"]} for item in entries]},
        "data": {"entities": entries},
    }
    return context_for(DEFAULT_REGISTRY, WIDGET, state, size, palette)


def drawn(entries: list[dict[str, Any]], *args: Any, **kwargs: Any) -> list[Any]:
    return DEFAULT_REGISTRY.renderer(WIDGET)(context_of(entries, *args, **kwargs))


async def picture(
    entries: list[dict[str, Any]], *args: Any, **kwargs: Any
) -> Image.Image:
    context = context_of(entries, *args, **kwargs)
    image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
    return image


def captions(elements: list[dict[str, Any]]) -> list[str]:
    return [element["value"] for element in elements if element["type"] == "text"]


def names(elements: list[dict[str, Any]]) -> str:
    return "".join(text for text in captions(elements) if len(text) == 1)


def bars(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [element for element in elements if element["type"] == "progress_bar"]


def warnings(elements: list[dict[str, Any]]) -> int:
    return sum(element.get("value") == WARNING for element in elements)


def one(elements: list[dict[str, Any]], value: str) -> dict[str, Any]:
    return next(element for element in elements if element.get("value") == value)


def test_each_row_has_a_name_a_bar_and_a_percentage() -> None:
    elements = drawn(batteries("40", "75.6"))

    assert captions(elements) == ["A", "40%", "B", "76%"]
    assert [bar["progress"] for bar in bars(elements)] == [40, 76]


def test_the_label_replaces_the_name_and_stays_on_one_line() -> None:
    entries = [battery("Door\nbattery", "40"), battery("B", "50"), battery("C", "60")]
    picks = [{"id": "1"}, {"id": "2", "label": "Hall\n sensor"}, {"id": "3"}]
    picks[2]["label"] = " "

    elements = drawn(entries, picks=picks)

    assert captions(elements)[::2] == ["Door battery", "Hall sensor", "C"]


def test_a_battery_at_or_below_the_limit_is_drawn_as_low() -> None:
    elements = drawn(batteries("20", "21"), lowLevel=20)

    low, enough = bars(elements)
    assert (low["fill"], enough["fill"]) == ("red", "black")
    assert one(elements, "20%")["color"] == "red"
    assert one(elements, "21%")["color"] == "black"
    assert warnings(elements) == 1


def test_the_limit_is_compared_with_the_percentage_that_is_shown() -> None:
    elements = drawn(batteries("20.6", "20.4"), lowLevel=20)

    assert one(elements, "21%")["color"] == "black"
    assert one(elements, "20%")["color"] == "red"


def test_a_warning_can_be_seen_without_color() -> None:
    elements = drawn(batteries("5"), palette="bw")

    assert one(elements, "5%")["color"] == "black"
    assert warnings(elements) == 1


def test_with_a_limit_of_zero_only_an_empty_battery_is_low() -> None:
    assert warnings(drawn(batteries("0", "1"), lowLevel=0)) == 1


def test_the_lowest_comes_first_and_unreadable_ones_before_the_good_ones() -> None:
    entries = [
        *batteries("60", "unavailable", "7", "30"),
        battery("Y", "off", id="binary_sensor.y"),
        battery("Z", "on", id="binary_sensor.z"),
    ]

    assert names(drawn(entries)) == "ZCBDAY"
    assert names(drawn(entries, sortLowest=False)) == "ABCDYZ"


@pytest.mark.parametrize(
    ("language", "low", "good"),
    [("en", "Low", "OK"), ("de", "Schwach", "OK"), ("pl", "Słaba", "OK")],
)
def test_a_yes_no_sensor_says_low_or_ok_and_has_no_bar(
    language: str, low: str, good: str
) -> None:
    elements = drawn(batteries("on", "off"), language=language, lowLevel=0)

    assert captions(elements) == ["A", low, "B", good]
    assert bars(elements) == []
    assert one(elements, low)["color"] == "red"
    assert warnings(elements) == 1


@pytest.mark.parametrize("state", ["100.4", "101", "255", "1e300"])
def test_more_than_a_hundred_percent_is_shown_as_full(state: str) -> None:
    elements = drawn(batteries(state))

    assert captions(elements) == ["A", "100%"]
    assert [bar["progress"] for bar in bars(elements)] == [100]


@pytest.mark.parametrize(
    "state", ["unknown", "", "medium", "nan", "inf", "-inf", "-1", "-0.4", "1e999"]
)
@pytest.mark.parametrize(
    ("language", "word"),
    [("en", "Unknown"), ("de", "Unbekannt"), ("pl", "Nieznany")],
)
def test_a_state_that_is_no_percentage_is_unknown(
    state: str, language: str, word: str
) -> None:
    elements = drawn(batteries(state), language=language)

    assert captions(elements) == ["A", word]
    assert bars(elements) == []
    assert warnings(elements) == 0


def test_a_yes_no_sensor_for_something_else_says_nothing_about_a_battery() -> None:
    elements = drawn([battery("A", "on", device_class="door")])

    assert captions(elements) == ["A", "Unknown"]


@pytest.mark.parametrize(
    ("language", "word"),
    [("en", "Unavailable"), ("de", "Nicht verfügbar"), ("pl", "Niedostępny")],
)
async def test_entities_are_read_from_home_assistant(
    hass: HomeAssistant, language: str, word: str
) -> None:
    attributes = {"device_class": "battery"}
    hass.states.async_set("sensor.good", "55", attributes)
    hass.states.async_set("sensor.lost", "unavailable", attributes)
    picks = [
        {"id": "sensor.good", "label": "A"},
        {"id": "sensor.lost", "label": "B"},
        {"id": "sensor.removed", "label": "C"},
    ]
    item = widget_item(WIDGET, sources={"entities": picks})

    compiled = await compile_widget(hass, item, language)

    assert texts(compiled) == ["B", word, "C", word, "A", "55%"]
    assert compiled.dependencies.entities == {pick["id"] for pick in picks}


async def test_the_picker_offers_batteries_only(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.battery", "5", {"device_class": "battery"})
    hass.states.async_set("binary_sensor.battery", "on", {"device_class": "battery"})
    hass.states.async_set("sensor.humidity", "5", {"device_class": "humidity"})
    selector = DEFAULT_REGISTRY.definition(WIDGET)["sources"][0]["selector"]["entity"]

    offered = HomeEntities(hass).offered(selector)

    assert offered == {"sensor.battery", "binary_sensor.battery"}


def test_the_number_of_rows_can_be_limited() -> None:
    elements = drawn(batteries("50", "3", "40", "unknown"), maxRows=2)

    assert names(elements) == "BD"
    assert captions(elements)[-1] == "+2 more"


@pytest.mark.parametrize("rows", [1, 2.7, 50])
def test_any_number_the_editor_accepts_limits_the_rows(rows: float) -> None:
    definition = DEFAULT_REGISTRY.definition(WIDGET)
    options = normalize_options(definition, {"maxRows": rows})

    elements = drawn(batteries("50", "3", "40"), **options)

    assert len(names(elements)) == min(int(rows), 3)


def test_without_sorting_the_low_ones_still_get_a_place_first() -> None:
    entries = batteries("90", "80", "9", "unknown", "2")

    elements = drawn(entries, sortLowest=False, maxRows=3)

    assert names(elements) == "CDE"


@pytest.mark.parametrize(
    ("language", "width", "counter"),
    [
        ("en", 280, "+4 more, 2 low, 1 unavailable"),
        ("de", 280, "+4 weitere, 2 schwach, 1 nicht verfügbar"),
        ("pl", 280, "+4 więcej, słabe: 2, niedostępne: 1"),
        ("en", 160, "+4 more, 3 to check"),
        ("de", 160, "+4 weitere, 3 prüfen"),
        ("pl", 160, "+4 więcej, sprawdź: 3"),
    ],
)
def test_the_counter_says_when_a_battery_that_matters_is_left_out(
    language: str, width: int, counter: str
) -> None:
    entries = batteries("1", "2", "3", "unknown", "99")

    elements = drawn(entries, (width, 80), language=language, maxRows=1)

    assert captions(elements)[-1] == counter
    assert one(elements, counter)["color"] == "red"


def test_the_counter_is_not_a_warning_when_only_good_ones_are_left_out() -> None:
    elements = drawn(batteries("1", "98", "99"), maxRows=1)

    assert one(elements, "+2 more")["color"] == "black"


def test_a_long_name_is_shortened_and_the_percentage_stays_whole() -> None:
    long = battery("The sensor between the garden shed and the greenhouse", "12")

    name, percentage = (
        element for element in drawn([long], (160, 80)) if element["type"] == "text"
    )

    assert percentage["value"] == "12%"
    assert name["value"].endswith("...")


def test_all_bars_are_equally_long() -> None:
    entries = [battery("A", "5"), battery("A battery with a longer name", "100")]

    sizes = {(bar["x_start"], bar["x_end"]) for bar in bars(drawn(entries, (400, 200)))}

    assert len(sizes) == 1


async def test_without_a_frame_the_bar_does_not_hide_how_full_it_is() -> None:
    look = {"showFrame": False, "color": "black", "alertColor": "black"}

    pictures = {
        (await picture(batteries(state), background="black", **look)).tobytes()
        for state in ("20", "21", "80")
    }
    bar = bars(drawn(batteries("50"), background="black", **look))[0]

    assert len(pictures) == 3
    assert bar["background"] is None


@pytest.mark.parametrize(
    "size",
    [
        *[(1, 1), (8, 8), (24, 24), (60, 400), (100, 40), (119, 60), (120, 60)],
        *[(400, 1), (400, 18), (400, 30), (400, 45), (1600, 18)],
    ],
)
@pytest.mark.parametrize("framed", [True, False])
async def test_a_tiny_or_low_frame_can_be_drawn(
    size: tuple[int, int], *, framed: bool
) -> None:
    entries = [*batteries("5", "on", "unknown", "100"), battery("", "50")]

    image = await picture(entries, size, showFrame=framed)

    assert image.size == size


@pytest.mark.parametrize("state_id", sorted(STATES))
@pytest.mark.parametrize("text_size", [None, 128])
@pytest.mark.parametrize(
    "size",
    [(60, 400), (120, 80), (160, 80), DEFAULT_SIZE, (296, 128), (800, 240), (800, 480)],
)
def test_nothing_leaves_the_frame_or_overlaps(
    state_id: str, text_size: int | None, size: tuple[int, int]
) -> None:
    state = STATES[state_id]
    state = {**state, "options": {**state["options"], "textSize": text_size}}
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size, "bw")
    width, height = size

    ends: dict[int, int] = {}
    for element in DEFAULT_REGISTRY.renderer(WIDGET)(context):
        if element["type"] == "text":
            assert element["y"] + line_height(element["size"]) <= height
            start = element["x"]
            end = start + text_width(element["value"], element["size"])
            row = element["y"]
        elif element["type"] == "progress_bar":
            start, end = element["x_start"], element["x_end"]
            row = max(ends)
        else:
            continue
        assert ends.get(row, 0) <= start
        assert end <= width
        ends[row] = end
