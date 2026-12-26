"""Sensor cards of one frame draw the same layout, whatever they show."""

from __future__ import annotations

from typing import Any

import pytest
from PIL import Image

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import context_for, draw, load_states
from tests.widgets.text_boxes import REACH, outside, overlapping, text_boxes

# The frame of the cards of the "Sensory" dashboard, in the palette it uses.
FRAME = (200, 300)
PALETTE = "grayscale16"
INK = (0, 0, 0)

ROOMS = (
    ("Salon", "24.1"),
    ("Biuro", "25.4"),
    ("Sypialnia", "23.8"),
)

# Frames of the three shapes a card has: a column, a square and a strip.
SHAPES = {"tall": (200, 300), "square": (220, 220), "wide": (360, 120)}


def card_state(name: str, value: str, **options: Any) -> dict[str, Any]:
    """A sensor card showing `value` under the label `name`."""
    entity = f"sensor.{name.lower()}"
    return {
        "language": "pl",
        "now": "2026-10-07T20:00:00+02:00",
        "options": {"showFrame": False, "decimals": "1", **options},
        "sources": {"entities": [{"id": entity, "label": name}]},
        "data": {
            "entities": [
                {
                    "id": entity,
                    "missing": False,
                    "name": name,
                    "state": value,
                    "display_state": value,
                    "unit": "°C",
                    "icon": "thermometer",
                    "device_class": "temperature",
                    "available": True,
                    "last_changed": "",
                }
            ]
        },
    }


async def draw_card(
    name: str, value: str, size: tuple[int, int] = FRAME, **options: Any
) -> tuple[Image.Image, list[dict[str, Any]]]:
    context = context_for(
        DEFAULT_REGISTRY,
        "sensor-card",
        card_state(name, value, **options),
        size,
        PALETTE,
    )
    return await draw(context, DEFAULT_REGISTRY.renderer("sensor-card"))


def skeleton(elements: list[dict[str, Any]]) -> list[tuple[Any, ...]]:
    """What must not depend on the words and digits: kinds, rows and sizes."""
    return [
        (
            element["type"],
            element.get("y", element.get("y_start")),
            element.get("y_end"),
            element.get("size"),
        )
        for element in elements
    ]


def rows_with_ink(image: Image.Image, column_range: range) -> list[int]:
    """The rows of the picture that have a dark pixel in the columns."""
    return [
        y
        for y in range(image.height)
        if any(image.getpixel((x, y)) == INK for x in column_range)
    ]


@pytest.mark.parametrize("shape", sorted(SHAPES))
async def test_cards_of_one_frame_have_the_same_layout(shape: str) -> None:
    drawn = [await draw_card(name, value, SHAPES[shape]) for name, value in ROOMS]

    layouts = [skeleton(elements) for _, elements in drawn]

    assert layouts[0] == layouts[1] == layouts[2]


async def test_the_lines_under_the_names_are_on_one_row() -> None:
    pictures = [(await draw_card(name, value))[0] for name, value in ROOMS]

    # The separator is the row with a long run of ink: the same row on every card.
    def separator_row(picture: Image.Image) -> int:
        long_run = [
            y
            for y in range(picture.height)
            if sum(picture.getpixel((x, y)) == INK for x in range(picture.width)) > 150
        ]
        assert len(long_run) == 1
        return long_run[0]

    rows = [separator_row(picture) for picture in pictures]
    assert rows[0] == rows[1] == rows[2]


async def test_every_card_puts_its_name_icon_and_value_on_the_same_rows() -> None:
    pictures = [(await draw_card(name, value))[0] for name, value in ROOMS]

    first_ink_rows = [
        rows_with_ink(picture, range(picture.width))[0] for picture in pictures
    ]
    last_ink_rows = [
        rows_with_ink(picture, range(picture.width))[-1] for picture in pictures
    ]

    # The icon starts on the same row, and the last ink is within a pixel of each other.
    assert first_ink_rows[0] == first_ink_rows[1] == first_ink_rows[2]
    assert abs(last_ink_rows[0] - last_ink_rows[1]) <= 1
    assert abs(last_ink_rows[1] - last_ink_rows[2]) <= 1


@pytest.mark.parametrize("shape", sorted(SHAPES))
async def test_the_digits_do_not_change_the_size_of_the_value(shape: str) -> None:
    sizes = set()
    for value in ("20.0", "11.1", "88.8", "10.7", "19.9"):
        _, elements = await draw_card("Salon", value, SHAPES[shape])
        sizes.add(max(element["size"] for element in elements if "size" in element))

    assert len(sizes) == 1


@pytest.mark.parametrize("shape", sorted(SHAPES))
async def test_values_of_one_length_have_the_same_layout_with_a_sign_too(
    shape: str,
) -> None:
    drawn = [
        await draw_card("Salon", value, SHAPES[shape])
        for value in ("-24.1", "-8.7", "-31.9")
    ]

    layouts = [skeleton(elements) for _, elements in drawn]

    # -8.7 is one character shorter than the others, so it may be drawn larger; the two
    # that are as long as each other are laid out identically.
    assert layouts[0] == layouts[2]


def lines_of(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The separators: a line, or the one pixel wide rectangle a vertical divider is."""
    return [element for element in elements if element["type"] in ("line", "rectangle")]


@pytest.mark.parametrize("shape", sorted(SHAPES))
async def test_the_separator_lines_are_identical_on_every_card(shape: str) -> None:
    drawn = [await draw_card(name, value, SHAPES[shape]) for name, value in ROOMS]

    separators = [lines_of(elements) for _, elements in drawn]

    # Tall cards have a horizontal line under the name, wide ones a vertical line
    # beside the icon, and a square one has none; it is the same on all three cards.
    assert separators[0] == separators[1] == separators[2]
    assert len(separators[0]) == (0 if shape == "square" else 1)


@pytest.mark.parametrize("frame", [(150, 300), (200, 300), (240, 400), (180, 460)])
async def test_the_horizontal_line_of_a_tall_card_is_level_at_any_width(
    frame: tuple[int, int],
) -> None:
    drawn = [await draw_card(name, value, frame) for name, value in ROOMS]

    lines = [lines_of(elements) for _, elements in drawn]

    assert len(lines[0]) == 1
    assert lines[0] == lines[1] == lines[2]
    line = lines[0][0]
    assert line["y_start"] == line["y_end"]


@pytest.mark.parametrize("frame", [(300, 100), (360, 120), (420, 140)])
async def test_the_vertical_line_of_a_wide_card_is_upright_at_any_size(
    frame: tuple[int, int],
) -> None:
    drawn = [await draw_card(name, value, frame) for name, value in ROOMS]

    lines = [lines_of(elements) for _, elements in drawn]

    assert len(lines[0]) == 1
    assert lines[0] == lines[1] == lines[2]
    divider = lines[0][0]
    assert divider["x_start"] == divider["x_end"]


async def test_a_card_without_the_separator_has_no_line_and_keeps_its_rows() -> None:
    drawn = [
        await draw_card(name, value, FRAME, showSeparator=False)
        for name, value in ROOMS
    ]

    assert all(not lines_of(elements) for _, elements in drawn)
    layouts = [skeleton(elements) for _, elements in drawn]
    assert layouts[0] == layouts[1] == layouts[2]


@pytest.mark.parametrize("size", [(120, 90), (121, 81), (127, 87), (134, 90)])
def test_a_small_card_shows_everything_inside_its_frame(size: tuple[int, int]) -> None:
    state = load_states(BUILTIN_WIDGET_DIRECTORY / "sensor_card")["single"]
    context = context_for(DEFAULT_REGISTRY, "sensor-card", state, size)

    elements = DEFAULT_REGISTRY.renderer("sensor-card")(context)

    assert {"21.4", "°C"} <= text_boxes(elements).keys()
    assert outside(elements, size) == []
    assert overlapping(elements) == []


# The second line and the colors by state. A card stored before has neither.

LOCK = {"state": "unlocked", "display_state": "Unlocked", "unit": "", "icon": "lock"}
FEELS_LIKE = {
    "id": "sensor.feels_like",
    "missing": False,
    "name": "Feels like temperature",
    "state": "21.34",
    "display_state": "21.34",
    "unit": "°C",
    "icon": "thermometer",
    "device_class": "temperature",
    "available": True,
    "last_changed": "",
}


def drawn_elements(
    state: dict[str, Any], size: tuple[int, int], palette: str = "spectra6"
) -> list[dict[str, Any]]:
    context = context_for(DEFAULT_REGISTRY, "sensor-card", state, size, palette)
    elements: list[dict[str, Any]] = DEFAULT_REGISTRY.renderer("sensor-card")(context)
    return elements


def with_second(card: dict[str, Any], /, **changes: Any) -> dict[str, Any]:
    """The card with a second entity whose data has these changes."""
    second = {**FEELS_LIKE, **changes}
    return {
        **card,
        "sources": {**card["sources"], "secondary": [{"id": second["id"]}]},
        "data": {**card["data"], "secondary": [second]},
    }


def with_reading(card: dict[str, Any], /, **changes: Any) -> dict[str, Any]:
    """The card with other data of its main entity."""
    main = {**card["data"]["entities"][0], **changes}
    return {**card, "data": {**card["data"], "entities": [main]}}


def text_starting(elements: list[dict[str, Any]], start: str) -> dict[str, Any]:
    found = [e for e in elements if str(e.get("value", "")).startswith(start)]
    assert len(found) == 1, elements
    return found[0]


@pytest.mark.parametrize("shape", sorted(SHAPES))
def test_a_text_is_the_second_line(shape: str) -> None:
    size = SHAPES[shape]
    state = card_state("Haustür", "24.1", secondaryText="Next to\nthe stairs")

    elements = drawn_elements(state, size)

    line = text_starting(elements, "Next to the stairs")
    value = text_starting(elements, "24,1")
    boxes = text_boxes(elements)
    assert boxes["Next to the stairs"].y >= boxes["24,1"].bottom - REACH
    assert line["size"] < value["size"]
    assert outside(elements, size) == []
    assert overlapping(elements) == []


@pytest.mark.parametrize("shape", sorted(SHAPES))
def test_a_second_entity_follows_the_text(shape: str) -> None:
    state = with_second(card_state("Balkon", "24.1", secondaryText="Gefühlt"))

    elements = drawn_elements(state, SHAPES[shape])

    # The decimals and the decimal sign are those of the card.
    text_starting(elements, "Gefühlt 21,3 °C")


def test_a_second_entity_without_a_text_has_its_name() -> None:
    state = with_second(card_state("Balkon", "24.1"))

    elements = drawn_elements(state, (400, 240))

    text_starting(elements, "Feels like temperature 21,3 °C")


def test_the_second_line_keeps_its_unit_when_the_card_hides_the_one_of_the_value() -> (
    None
):
    state = with_second(card_state("Balkon", "24.1", showUnit=False))

    elements = drawn_elements(state, (400, 240))

    text_starting(elements, "Feels like temperature 21,3 °C")


@pytest.mark.parametrize(
    "changes",
    [
        {"state": "unavailable", "display_state": "Unavailable", "available": False},
        {"state": "unknown", "display_state": "Unknown", "available": False},
        {
            "missing": True,
            "state": "unavailable",
            "display_state": "—",
            "available": False,
        },
    ],
)
def test_a_second_entity_without_a_value_is_a_dash(changes: dict[str, Any]) -> None:
    state = with_second(card_state("B", "24.1", secondaryText="Feels"), **changes)

    elements = drawn_elements(state, (400, 240))

    line = text_starting(elements, "Feels")
    assert line["value"] == "Feels —"


def test_the_text_of_the_second_line_is_cut_before_its_value() -> None:
    state = with_second(
        card_state("Balkon", "24.1", secondaryText="What it feels like in the shade")
    )

    elements = drawn_elements(state, (160, 400))

    line = text_starting(elements, "What")
    assert line["value"].endswith("… 21,3 °C")


def test_only_the_value_is_left_when_there_is_no_room_for_the_text() -> None:
    state = with_second(
        card_state("Balkon", "24.1", secondaryText="Outside"),
        state="a word that is as wide as this",
        display_state="a word that is as wide as this",
        unit="",
    )

    elements = drawn_elements(state, (120, 160))

    text_starting(elements, "a word")


@pytest.mark.parametrize("second", ["text", "entity"])
@pytest.mark.parametrize(
    "size", [(120, 80), (120, 90), (121, 81), (127, 87), (134, 90)]
)
def test_a_small_card_stays_inside_its_frame_with_a_second_line(
    size: tuple[int, int], second: str
) -> None:
    state = card_state("Kitchen", "21.4", secondaryText="Feels like")
    if second == "entity":
        state = with_second(state)

    elements = drawn_elements(state, size)

    assert {"21,4", "°C"} <= text_boxes(elements).keys()
    assert outside(elements, size) == []
    assert overlapping(elements) == []


@pytest.mark.parametrize("size", [(120, 40), (90, 62), (400, 44)])
def test_the_second_line_goes_first_when_the_card_is_too_low(
    size: tuple[int, int],
) -> None:
    state = card_state("Kitchen", "21.4")
    with_line = with_second(card_state("Kitchen", "21.4", secondaryText="Feels like"))

    assert drawn_elements(with_line, size) == drawn_elements(state, size)


def test_an_empty_second_line_is_no_line() -> None:
    state = card_state("Kitchen", "21.4")

    for text in ("", "  "):
        blank = card_state("Kitchen", "21.4", secondaryText=text)
        assert drawn_elements(blank, FRAME) == drawn_elements(state, FRAME)


def test_the_limits_of_the_card_are_not_for_the_second_line() -> None:
    state = with_second(
        card_state("B", "24.1", alertAbove="23", alertColor="red", secondaryText="Now")
    )

    elements = drawn_elements(state, (400, 240))

    assert text_starting(elements, "24,1")["color"] == "red"
    assert text_starting(elements, "Now")["color"] == "black"


COLORED = {
    "coloredStates": "2",
    "state1": "unlocked",
    "stateColor1": "red",
    "state2": "locked",
    "stateColor2": "green",
}


def lock_colors(
    state: str, shown: str, palette: str = "spectra6", **options: Any
) -> set[str]:
    """The colors of the value and the icon of a lock."""
    card = with_reading(
        card_state("Door", "", **{**COLORED, **options}),
        **{**LOCK, "state": state, "display_state": shown},
    )
    elements = drawn_elements(card, (400, 240), palette)
    icon = next(element for element in elements if element["type"] == "icon")
    return {text_starting(elements, shown)["color"], icon["color"]}


def test_the_value_and_the_icon_have_the_color_of_the_state() -> None:
    assert lock_colors("unlocked", "Entriegelt") == {"red"}
    assert lock_colors("locked", "Verriegelt") == {"green"}
    assert lock_colors("jammed", "Blockiert") == {"black"}


def test_the_state_counts_and_not_the_word_on_the_card() -> None:
    assert lock_colors("jammed", "unlocked") == {"black"}


def test_only_as_many_states_count_as_the_user_asked_for() -> None:
    assert lock_colors("locked", "Locked", coloredStates="1") == {"black"}
    assert lock_colors("unlocked", "Unlocked", coloredStates="none") == {"black"}


def test_the_first_of_two_colors_for_one_state_wins() -> None:
    assert lock_colors("locked", "Locked", state1="locked") == {"red"}


def test_a_state_that_is_not_chosen_yet_colors_nothing() -> None:
    card = with_reading(
        card_state("Door", "", coloredStates="1", stateColor1="red"),
        state="",
        display_state="—",
    )

    assert text_starting(drawn_elements(card, (400, 240)), "—")["color"] == "black"


def test_a_state_in_the_color_of_the_card_stays_readable() -> None:
    colors = lock_colors("unlocked", "Unlocked", stateColor1="white", showFrame=True)

    assert colors == {"black"}


def test_the_accent_is_no_red_on_a_display_without_colors() -> None:
    colors = lock_colors("unlocked", "Unlocked", "bw", stateColor1="accent")

    assert colors == {"black"}


def test_the_limit_wins_over_the_color_of_the_state() -> None:
    state = card_state(
        "B",
        "24.1",
        alertAbove="23",
        alertColor="red",
        coloredStates="1",
        state1="24.1",
        stateColor1="blue",
    )

    assert text_starting(drawn_elements(state, FRAME), "24,1")["color"] == "red"
    below = card_state(
        "B", "24.1", coloredStates="1", state1="24.1", stateColor1="blue"
    )
    assert text_starting(drawn_elements(below, FRAME), "24,1")["color"] == "blue"


def test_the_state_of_an_attribute_is_colored() -> None:
    card = with_reading(
        card_state("Hall", "", coloredStates="1", state1="heating", stateColor1="red"),
        attribute="hvac_action",
        state="heating",
        display_state="Heizt",
        unit="",
    )

    assert text_starting(drawn_elements(card, (400, 240)), "Heizt")["color"] == "red"


WIDE_UNITS = [
    ("0.31", "EUR/kWh"),
    ("12.4", "µg/m³"),
    ("1013.25", "hPa"),
    ("12345.6", "kWh"),
]
SQUARE_AND_WIDE = [
    (160, 160),
    (176, 200),
    (200, 212),
    (240, 240),
    (280, 240),
    (200, 128),
    (240, 160),
    (280, 160),
    (400, 120),
]


@pytest.mark.parametrize("size", [*SQUARE_AND_WIDE, (120, 200), (160, 400)])
@pytest.mark.parametrize(("value", "unit"), WIDE_UNITS)
def test_a_wide_unit_leaves_room_for_the_second_line(
    size: tuple[int, int], value: str, unit: str
) -> None:
    card = card_state("Balcony", value, decimals="auto", secondaryText="Feels like")
    state = with_second(with_reading(card, unit=unit))

    elements = drawn_elements(state, size)

    shown = text_starting(elements, value.replace(".", ","))
    assert text_starting(elements, unit)["size"] <= shown["size"]
    assert text_starting(elements, "Fe")["size"] <= shown["size"]
    assert outside(elements, size) == []
    assert overlapping(elements) == []


def test_a_unit_that_does_not_fit_beside_the_value_drops_the_line() -> None:
    def card(**options: Any) -> dict[str, Any]:
        state = card_state("Balcony", "0.31", decimals="auto", **options)
        return with_reading(state, unit="EUR/kWh")

    low = (140, 100)

    with_line = drawn_elements(card(secondaryText="Now"), low)

    assert with_line == drawn_elements(card(), low)


@pytest.mark.parametrize("size", [(375, 297), (240, 240), (160, 400), (280, 160)])
def test_the_second_line_is_never_larger_than_the_value(size: tuple[int, int]) -> None:
    word = "Heating, cooling, automatic"
    card = with_reading(
        card_state("Hall", "", secondaryText="Now"),
        state=word,
        display_state=word,
        unit="",
    )

    elements = drawn_elements(card, size)

    value = text_starting(elements, "Heating")
    assert text_starting(elements, "Now")["size"] <= value["size"]
