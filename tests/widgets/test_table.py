"""The table: what a cell and a total say, and what goes when there is no room."""

from __future__ import annotations

import re
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest

from custom_components.opendisplay_studio.dashboard_import import Choices
from custom_components.opendisplay_studio.data_providers.entity_state import (
    EntityStateProvider,
)
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import context_for, load_states, with_options
from tests.test_entity_choices import as_new, with_slots
from tests.test_widgets import compile_widget, texts, widget_item
from tests.widgets.test_catalog import widget_folder
from tests.widgets.text_boxes import outside, overlapping

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

WIDGET = "table"
STATES = load_states(widget_folder(WIDGET))
WIDE = (800, 480)
NUMBER = re.compile(r"[\d.,]+( (%|°C|W|kW|kWh))?")

type Value = tuple[str, str] | None


def entity(value: Value) -> dict[str, Any]:
    """Return what the provider says of an entity with a state and a unit."""
    state, unit = value or ("unavailable", "")
    return {
        "id": "sensor.a",
        "missing": False,
        "name": "Name of the entity",
        "state": state,
        "display_state": state.title(),
        "unit": unit,
        "icon": "eye",
        "device_class": None,
        "available": state not in {"unavailable", "unknown"},
        "last_changed": "",
    }


def table(*rows: list[Value | str], **options: Any) -> dict[str, Any]:
    """Return a state with these values in each row; "" is a cell without entity."""
    fields = [
        {
            f"value{number}": value
            for number, value in enumerate(row[1:], start=2)
            if value != ""
        }
        for row in rows
    ]
    return {
        "language": "en",
        "now": "2026-09-30T08:30:00+02:00",
        "options": {"showDividers": False, **options},
        "sources": {
            "rows": [
                {"id": "sensor.a", "label": f"Row {index}"}
                | dict.fromkeys(row, "sensor.b")
                for index, row in enumerate(fields)
            ]
        },
        "data": {"rows": [entity(row[0]) for row in rows]},
        "field_data": {
            "rows": [
                {key: entity(value) for key, value in row.items()} for row in fields
            ]
        },
    }


def drawn(state: dict[str, Any], size: tuple[int, int] = WIDE) -> list[dict[str, Any]]:
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, size)
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


def lines(state: dict[str, Any], size: tuple[int, int] = WIDE) -> list[list[str]]:
    """Return the texts of each line, from left to right."""
    found: dict[int, list[tuple[int, str]]] = {}
    for element in drawn(state, size):
        if element["type"] == "text":
            middle = element["y"] // 12
            found.setdefault(middle, []).append((element["x"], element["value"]))
    return [[value for _, value in sorted(line)] for _, line in sorted(found.items())]


class TestCells:
    def test_one_entity_is_a_row_with_its_own_name(self) -> None:
        assert lines(STATES["one-entity"]) == [["Living room temperature", "21.4 °C"]]

    def test_a_cell_without_a_value_has_a_dash(self) -> None:
        state = table(
            [("1", "W"), ("2", "W")],
            [("3", "W"), ""],
            [None, ("nan", "W")],
        )

        assert lines(state) == [
            ["Row 0", "1 W", "2 W"],
            ["Row 1", "3 W", "—"],
            ["Row 2", "—", "—"],
        ]

    def test_a_column_that_no_row_uses_is_left_out(self) -> None:
        state = table(
            [("1", "W"), "", ("open", "")],
            title1="Power",
            title2="Nothing",
            title3="Door",
        )

        assert lines(state) == [["Power", "Door"], ["Row 0", "1 W", "Open"]]

    def test_a_unit_in_the_title_is_not_repeated(self) -> None:
        state = table([("1", "kWh")], [("2", "Wh")], title1="Today (kWh)")

        assert lines(state) == [["Today (kWh)"], ["Row 0", "1"], ["Row 1", "2 Wh"]]

    @pytest.mark.parametrize("width", range(90, 200, 5))
    def test_a_cut_title_keeps_the_unit_that_the_cells_lack(self, width: int) -> None:
        state = table([("1234.5", "kWh")], title1="Since the beginning (kWh)")

        title, row = lines(state, (width, 90))

        assert title[0].endswith("(kWh)")
        assert row[-1] == "1234.5"

    def test_a_frame_without_room_for_titles_has_the_unit_in_the_cell(self) -> None:
        state = table([("1", "kWh")], title1="Today (kWh)")

        assert lines(state, (300, 30)) == [["Row 0", "1 kWh"]]

    def test_the_numbers_follow_the_options_and_the_language(self) -> None:
        state = table([("1.25", "W")], [("2", "W")], decimals="1", showUnit=False)

        assert lines({**state, "language": "de"}) == [
            ["Row 0", "1,2"],
            ["Row 1", "2,0"],
        ]


class TestTotal:
    @pytest.mark.parametrize(
        ("values", "total"),
        [
            ([("0.1", "kWh"), ("0.2", "kWh")], "0.3 kWh"),
            ([("1.50", "€"), ("-2", "€")], "-0.50 €"),
            ([("2", ""), ("3", "")], "5"),
            ([("1", "kWh"), None], "—"),
            ([None, ("1", "kWh")], "—"),
            ([("1", "kWh"), ("nan", "kWh")], "—"),
            ([("1", "kWh"), ("1", "Wh")], None),
            ([("1", "kWh"), ("on", "")], None),
            ([("20", "°C"), ("21", "°C")], None),
            ([("20", "%"), None], None),
        ],
    )
    def test_only_numbers_of_one_unit_are_added(
        self, values: list[Value], total: str | None
    ) -> None:
        found = lines(table(*([value] for value in values), showTotal=True))

        assert len(found) == len(values) + (total is not None)
        if total is not None:
            assert found[-1] == ["Total", total]

    def test_a_cell_without_an_entity_is_not_missing_in_the_sum(self) -> None:
        state = table(
            [("1", "W"), ("5", "%")],
            [("2", "W"), ""],
            [("3", "W"), ("6", "%")],
            showTotal=True,
        )
        assert lines(state)[-1] == ["Total", "6 W"]
        state = table([("5", ""), ("1", "W")], [("6", ""), ""], showTotal=True)
        assert lines(state)[-1] == ["Total", "11", "1 W"]

    def test_it_counts_the_rows_without_a_place(self) -> None:
        state = table(*([("1", "W")] for _ in range(20)), showTotal=True)

        found = lines(state, (300, 130))

        assert found[-2] == [f"+{20 - len(found) + 2} more"]
        assert found[-1] == ["Total", "20 W"]

    def test_the_decimals_are_those_of_the_exact_sum(self) -> None:
        state = table([("1.4", "W")], [("1.4", "W")], showTotal=True, decimals="0")

        assert [line[-1] for line in lines(state)] == ["1 W", "1 W", "3 W"]


ALL_NUMBERS = {
    state_id: {
        value for line in lines(state) for value in line if NUMBER.fullmatch(value)
    }
    for state_id, state in STATES.items()
}


@pytest.mark.parametrize(
    "state_id", [name for name in STATES if name != "missing-sources"]
)
@pytest.mark.parametrize("height", [80, 120, 200])
def test_numbers_are_whole_or_left_out(state_id: str, height: int) -> None:
    columns = []
    for width in range(100, 420, 7):
        size = (width, height)
        elements = drawn(STATES[state_id], size)
        found = lines(STATES[state_id], size)
        numbers = {
            value
            for line in found
            for value in line
            if any(letter.isdigit() for letter in value) and not value.startswith("+")
        }

        assert numbers
        assert numbers <= ALL_NUMBERS[state_id], size
        assert outside(elements, size) == []
        assert overlapping(elements) == []
        columns.append(max(map(len, found)))
    assert columns == sorted(columns)


def test_names_are_cut_first_and_then_columns_go_from_the_right() -> None:
    state = STATES["icons-polish"]
    whole, cut, fewer = (lines(state, (width, 160)) for width in (400, 290, 200))

    assert whole[3] == ["Łazienka", "23,0 °C", "61 %", "100 %", "Wilgotne"]
    assert cut[3][0].startswith("Łazi")
    assert cut[3][0].endswith("...")
    assert cut[3][1:4] == whole[3][1:4]
    assert fewer[3][1:] == whole[3][1:3]


def test_a_number_wider_than_the_frame_is_not_cut() -> None:
    state = table([("123456789.123", "kWh")])

    assert lines(state, (60, 40)) == [["..."]]


def test_a_long_text_leaves_room_for_the_other_columns() -> None:
    state = table([("a song with a very long title that never ends", ""), ("5", "W")])

    [[name, song, power]] = lines(state, (300, 60))

    assert (name, power) == ("Row 0", "5 W")
    assert song.endswith("...")


def test_an_icon_that_does_not_exist_is_left_out() -> None:
    state = table([("1", "W")], [("2", "W")])
    state["sources"]["rows"][0]["icon"] = "mdi:sofa"
    state["sources"]["rows"][1]["icon"] = "mdi:no-such-icon"

    icons = [one["value"] for one in drawn(state) if one["type"] == "icon"]

    assert icons == ["mdi:sofa"]


def test_the_text_size_is_a_limit() -> None:
    state = with_options(STATES["rooms"], {"textSize": 14})

    assert max(one["size"] for one in drawn(state) if one["type"] == "text") == 14


ROWS = [
    {"id": "sensor.hall", "label": "Hall", "value2": "sensor.hall_humidity"},
    {"id": "sensor.attic", "value2": "sensor.hall_humidity", "value4": "sensor.gone"},
]


async def test_the_entities_of_all_columns_are_read(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hall", "20.5", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.hall_humidity", "51", {"unit_of_measurement": "%"})
    hass.states.async_set("sensor.attic", "9", {"friendly_name": "Attic"})
    item = widget_item(WIDGET, sources={"rows": ROWS})
    read = EntityStateProvider.async_fetch

    with patch.object(
        EntityStateProvider, "async_fetch", autospec=True, side_effect=read
    ) as fetch:
        result = await compile_widget(hass, item)

    assert texts(result) == ["Hall", "20.5 °C", "51 %", "—", "Attic", "9", "51 %", "—"]
    entities = {"sensor.hall", "sensor.hall_humidity", "sensor.attic", "sensor.gone"}
    assert result.dependencies.entities == entities
    assert fetch.await_count == len(entities)
    assert result.warnings == []


async def test_an_import_replaces_the_entities_of_all_columns(
    hass: HomeAssistant,
) -> None:
    hass.states.async_set("sensor.mine", "1")
    file = with_slots([widget_item(WIDGET, sources={"rows": ROWS})])
    choices = Choices(entities={"sensor.hall_humidity": "sensor.mine"})

    asked = as_new(file, hass, Choices())["entities"]["entities"]
    [item] = as_new(file, hass, choices)["items"]

    assert {one["id"] for one in asked} == {
        "sensor.hall",
        "sensor.hall_humidity",
        "sensor.attic",
        "sensor.gone",
    }
    assert item["widget"]["sources"]["rows"] == [
        {**row, "value2": "sensor.mine"} for row in ROWS
    ]
