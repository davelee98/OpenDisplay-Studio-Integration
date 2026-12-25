"""Amounts of meters as bars in the History chart."""

from __future__ import annotations

from copy import deepcopy
from dataclasses import replace
from datetime import datetime, timedelta
from itertools import combinations, pairwise
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio.measure import primitive_box
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk.charts import HOURS, bar_window
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.history_chart.bars import (
    BarColumns,
    amounts_by_period,
    fill_bar,
)
from custom_components.opendisplay_studio.widgets.options import option_defaults
from scripts.widget_devkit.scenario import context_for, draw, load_states, with_options
from tests.widgets.test_catalog import widget_folder
from tests.widgets.test_hourly_weather_chart import assert_inside, overlap

if TYPE_CHECKING:
    from collections.abc import Sequence

    from PIL import Image

    from custom_components.opendisplay_studio.odl import WidgetContext

    type Element = dict[str, Any]

WIDGET = "history-chart"
STATES = load_states(widget_folder(WIDGET))
WARSAW = ZoneInfo("Europe/Warsaw")
NOW = datetime(2026, 9, 30, 12, 0, tzinfo=WARSAW)
BLACK, WHITE = (0, 0, 0), (255, 255, 255)
SPANS = ["hours", "4-weeks", "3-months", "12-months", "5-years"]
BAR_STATES = {
    "hours": "energy-by-hour",
    "4-weeks": "energy-four-weeks",
    "3-months": "water-three-months",
    "12-months": "energy-and-temperature",
    "5-years": "energy-five-years",
}
FRAMES = [(200, 100), (225, 125), (296, 128), (400, 200), (800, 400)]


def meter(
    values: Sequence[float | None], unit: str = "kWh", name: str = "Meter"
) -> dict[str, Any]:
    """Return a meter; its amounts are put into the last periods of the chart."""
    return {
        "name": name,
        "unit": unit,
        "state_unit": unit,
        "state": "4711",
        "available": True,
        "missing": False,
        "points": [],
        "runs": [],
        "values": values,
    }


def temperature(value: float, unit: str = "°C") -> dict[str, Any]:
    long_ago = NOW - timedelta(days=3000)
    ends = [{"datetime": at, "value": value} for at in (long_ago, NOW)]
    return {**meter([], unit, "Outdoor"), "runs": [ends], "values": None}


def chart(
    *entities: dict[str, Any],
    frame: tuple[int, int] = (400, 200),
    now: datetime = NOW,
    language: str = "en",
    colors: Sequence[str | None] = (None, None, None, None),
    **options: Any,
) -> WidgetContext:
    """Return a chart with one amount in each of its last periods."""
    given = {**option_defaults(DEFAULT_REGISTRY.definition(WIDGET)), "bars": True}
    given |= options
    periods = bar_window(given["span"], given["hours"], now).periods()
    data = []
    for entity in entities:
        values = entity["values"]
        rest = {key: value for key, value in entity.items() if key != "values"}
        if values is not None:
            rest["amounts"] = [
                {
                    "start": datetime.fromtimestamp(start, now.tzinfo),
                    "end": datetime.fromtimestamp(end, now.tzinfo),
                    "value": value,
                }
                for (start, end), value in zip(
                    periods[-len(values) :] if values else [], values, strict=True
                )
                if value is not None
            ]
        data.append(rest)
    picks = [
        {"id": f"sensor.number_{index}", **({"color": color} if color else {})}
        for index, (_, color) in enumerate(zip(entities, colors, strict=False))
    ]
    state = {
        "language": language,
        "now": now.isoformat(),
        "options": given,
        "sources": {"entities": picks},
        "data": {"entities": data},
    }
    return replace(context_for(DEFAULT_REGISTRY, WIDGET, state, frame, "bw"), now=now)


def elements(context: WidgetContext) -> list[Element]:
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


async def picture(context: WidgetContext) -> Image.Image:
    image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
    return image.convert("RGB")


def words(drawn: list[Element]) -> list[str]:
    return [element["value"] for element in drawn if element["type"] == "text"]


def grid_top(drawn: list[Element]) -> int:
    """Return the row of the highest dotted line, which is where the chart begins."""
    dots = {"width": 1, "dash_length": 1, "space_length": 4}
    rows = [e["y_start"] for e in drawn if dots.items() <= e.items()]
    return min(rows, default=0)


def solid_bars(drawn: list[Element], color: str = "black") -> list[Element]:
    """Return the bars of the first meter, without the sample in the legend."""
    top = grid_top(drawn)
    return [
        element
        for element in drawn
        if element["type"] == "rectangle"
        and element["fill"] == color
        and element["y_start"] >= top
    ]


def height(bar: Element) -> int:
    return int(bar["y_end"] - bar["y_start"])


def zero_row(drawn: list[Element]) -> int:
    """Return the row of the number 0 beside the chart."""
    [row] = {
        e["y"]
        for e in drawn
        if e.get("anchor") in {"rm", "lm"} and e["value"] in {"0kWh", "0mm", "0"}
    }
    return int(row)


def assert_labels_fit(drawn: list[Element], frame: tuple[int, int]) -> None:
    assert_inside(drawn, frame)
    labels = [primitive_box(e, frame) for e in drawn if e["type"] == "text"]
    assert not any(overlap(*pair) for pair in combinations(labels, 2)), frame


class TestOneMeter:
    """Bars stand on zero, and their height is the amount."""

    def test_twice_the_amount_is_twice_the_height(self) -> None:
        drawn = elements(chart(meter([2, 4, 8]), frame=(800, 400), showLegend=False))
        two, four, eight = solid_bars(drawn)

        assert abs(height(four) - 2 * height(two)) <= 1
        assert abs(height(eight) - 2 * height(four)) <= 1
        assert {bar["y_end"] for bar in (two, four, eight)} == {zero_row(drawn)}

    def test_a_bar_ends_beside_its_value(self) -> None:
        drawn = elements(chart(meter([10, 5]), frame=(800, 400)))
        rows = {e["value"]: e["y"] for e in drawn if e.get("anchor") == "rm"}

        assert [bar["y_start"] for bar in solid_bars(drawn)] == [
            rows["10kWh"],
            pytest.approx((rows["4kWh"] + rows["6kWh"]) / 2, abs=1),
        ]

    @pytest.mark.parametrize("frame", FRAMES)
    @pytest.mark.parametrize(
        ("span", "hours", "count"),
        [
            ("hours", 1, 1),
            ("hours", 48, 48),
            ("hours", 49, 3),
            ("hours", 168, 8),
            ("4-weeks", 24, 29),
            ("3-months", 24, 14),
            ("12-months", 24, 13),
            ("5-years", 24, 6),
        ],
    )
    def test_bars_have_one_width_and_do_not_touch(
        self, frame: tuple[int, int], span: str, hours: int, count: int
    ) -> None:
        values = [3.0] * count
        drawn = elements(chart(meter(values), frame=frame, span=span, hours=hours))
        bars = solid_bars(drawn)
        [grid, *_] = [e for e in drawn if e.get("dash_length") == 1]

        assert len(bars) == count
        assert len({bar["x_end"] - bar["x_start"] for bar in bars}) == 1
        assert all(b["x_start"] - a["x_end"] > 1 for a, b in pairwise(bars))
        assert bars[0]["x_start"] >= grid["x_start"]
        assert bars[-1]["x_end"] <= grid["x_end"]

    async def test_a_day_of_nothing_does_not_look_like_an_unknown_day(self) -> None:
        context = chart(meter([5, 0, None, 5]), hours=72, showLegend=False)
        drawn = elements(context)
        row = zero_row(drawn)
        first, last = solid_bars(drawn)
        step = (last["x_start"] - first["x_start"]) // 3
        image = await picture(context)

        def pixels(day: int) -> list[Any]:
            left = first["x_start"] + day * step
            return [image.getpixel((x, row)) for x in range(left + 3, left + step - 6)]

        assert set(pixels(1)) == {BLACK}
        assert set(pixels(2)) == {BLACK, WHITE}

    def test_a_little_is_more_than_nothing(self) -> None:
        drawn = elements(chart(meter([1000, 0.001, 0]), showLegend=False))

        assert [height(bar) for bar in solid_bars(drawn)][1:] == [1]

    @pytest.mark.parametrize(
        ("values", "labels"),
        [
            ([0, 0], {"0kWh", "0.5kWh", "1kWh"}),
            ([0.03, 0.01], {"0kWh", "0.01kWh", "0.02kWh", "0.03kWh"}),
            ([0.15], {"0kWh", "0.05kWh", "0.10kWh", "0.15kWh"}),
            ([-2, 1], {"-2kWh", "-1kWh", "0kWh", "1kWh"}),
            ([-2, -1], {"-2kWh", "-1kWh", "0kWh"}),
        ],
    )
    def test_the_scale_has_zero_and_steps_of_its_size(
        self, values: list[float], labels: set[str]
    ) -> None:
        drawn = elements(chart(meter(values), frame=(400, 200)))
        shown = {e["value"] for e in drawn if e.get("anchor") == "rm"}

        assert labels <= shown
        if min(values) >= 0:
            assert not any(label.startswith("-") for label in shown)
        elif max(values) <= 0:
            assert zero_row(drawn) == min(
                e["y"] for e in drawn if e.get("anchor") == "rm"
            )

    def test_a_negative_amount_hangs_below_zero(self) -> None:
        drawn = elements(chart(meter([4, -4]), showLegend=False))
        up, down = solid_bars(drawn)

        assert up["y_end"] == down["y_start"] == zero_row(drawn)
        assert abs(height(up) - height(down)) <= 1

    @pytest.mark.parametrize(
        ("low", "high", "limits"),
        [
            (-10, None, ("-10kWh", "10kWh")),
            (None, 20, ("0kWh", "20kWh")),
            (3, 5, ("0kWh", "8kWh")),
        ],
    )
    def test_the_limits_only_extend_the_scale(
        self, low: float | None, high: float | None, limits: tuple[str, str]
    ) -> None:
        options = {"low": low, "high": high}
        given = {key: value for key, value in options.items() if value is not None}
        drawn = elements(chart(meter([8, 2]), **given))
        rows = {e["y"]: e["value"] for e in drawn if e.get("anchor") == "rm"}

        assert (rows[max(rows)], rows[min(rows)]) == limits

    def test_an_example_of_hours_becomes_a_bar_for_each_day(self) -> None:
        """Examples are picked for the options, but their times can be others."""
        periods = [(0.0, 10.0), (10.0, 20.0)]
        starts = [(-5, 1), (0, 2), (9, 3), (10, 4), (20, 5)]
        amounts = [
            {"start": datetime.fromtimestamp(at, WARSAW), "value": value}
            for at, value in starts
        ]

        assert amounts_by_period(amounts, periods) == {0: 5, 1: 4}

    def test_old_amounts_keep_their_place(self) -> None:
        """A bar never grows towards now while the recorder is not answering."""
        context = chart(meter([3, 3]), span="4-weeks", showLegend=False)
        later = replace(
            context,
            now=NOW + timedelta(days=2),
            old_data={"entities": [NOW]},
        )
        [grid, *_] = [e for e in elements(later) if e.get("dash_length") == 1]
        bars = solid_bars(elements(later))[:2]

        assert len(bars) == 2
        assert bars[1]["x_end"] < grid["x_end"] - 2 * (
            bars[1]["x_start"] - bars[0]["x_start"] - 2
        )


class TestSeveral:
    """Several meters, and lines of other sensors beside them."""

    @pytest.mark.parametrize("width", [1, 2, 3, 4, 9])
    def test_four_patterns_differ_in_black_and_white(self, width: int) -> None:
        """Compare the rows of the bars, as far as they are drawn."""
        patterns = set()
        for index in range(4):
            bar = Box(0, 0, width, 40)
            drawn = list(fill_bar(index, "black", bar, is_narrow=width < 4))
            patterns.add(
                tuple(
                    (e["type"], e.get("fill"), e.get("dash_length"), e["y_start"])
                    for e in drawn
                )
            )
            assert all(e["y_start"] >= 0 and e["y_end"] <= 39 for e in drawn)
            assert all(e.get("outline", "black") == "black" for e in drawn)
        assert len(patterns) == 4

    @pytest.mark.parametrize("hangs", [False, True])
    @pytest.mark.parametrize("bar_height", range(1, 14))
    @pytest.mark.parametrize("index", [0, 1, 2, 3])
    def test_the_end_of_a_bar_is_always_drawn(
        self, index: int, bar_height: int, *, hangs: bool
    ) -> None:
        bar = Box(5, 5, 3, bar_height)
        drawn = fill_bar(index, "black", bar, is_narrow=True, hangs=hangs)
        end = bar.bottom - 1 if hangs else bar.y

        first = next(iter(drawn))
        if first["type"] == "rectangle":
            assert end in {first["y_start"], first["y_end"]}
        else:
            assert first["y_start"] == end

    @pytest.mark.parametrize("hangs", [False, True])
    @pytest.mark.parametrize("width", range(1, 11))
    @pytest.mark.parametrize("index", [0, 1, 2, 3])
    async def test_a_bar_covers_its_own_columns_and_rows(
        self, index: int, width: int, *, hangs: bool
    ) -> None:
        """The renderer puts an even width on another side for each direction."""
        # A bar in the chart is never lower than two pixels.
        for bar_height in (2, 5, 8, 20, 33):
            bar = Box(20, 10, width, bar_height)
            drawn = list(
                fill_bar(index, "black", bar, is_narrow=width < 4, hangs=hangs)
            )
            context = chart(meter([1]), frame=(60, 60))
            image, _ = await draw(context, lambda _, drawn=drawn: drawn)
            pixels = image.convert("L").point(lambda value: 255 * (value < 128))
            found = pixels.getbbox()

            assert found is not None
            assert (found[0], found[2]) == (bar.x, bar.right), bar_height
            assert bar.y <= found[1]
            assert found[3] <= bar.bottom
            # The value is at the top, or at the bottom of a bar below zero.
            assert (found[3] if hangs else found[1]) == (bar.bottom if hangs else bar.y)

    @pytest.mark.parametrize("sign", [1, -1])
    @pytest.mark.parametrize(
        ("options", "frame"),
        [
            ({"hours": 48}, (296, 128)),
            ({"span": "4-weeks"}, (200, 100)),
            ({"span": "4-weeks"}, (400, 200)),
            ({"span": "3-months"}, (296, 128)),
        ],
    )
    async def test_no_bar_touches_the_next_period(
        self, options: dict[str, Any], frame: tuple[int, int], sign: int
    ) -> None:
        span, hours = options.get("span", HOURS), options.get("hours", 24)
        periods = bar_window(span, hours, NOW).periods()
        full = [10.0 * sign] * len(periods)
        context = chart(
            meter(full),
            meter(full),
            frame=frame,
            colors=["red", "blue"],
            showLegend=False,
            **options,
        )
        image = await picture(context)
        first, second = [
            [e for e in solid_bars(elements(context), "red") if e["y_end"] < 1000],
            [e for e in elements(context) if e.get("fill") == "blue"],
        ]
        assert first
        assert second
        # The row of the value, which each pattern has.
        row = first[0]["y_start"] if sign > 0 else first[0]["y_end"]
        colors = [image.getpixel((x, row)) for x in range(frame[0])]
        red, blue = (255, 0, 0), (0, 0, 255)

        assert colors.count(red) == colors.count(blue) > 0
        assert (blue, red) not in list(pairwise(colors))

    @pytest.mark.parametrize("frame", FRAMES)
    @pytest.mark.parametrize("line_first", [True, False])
    async def test_a_line_has_a_free_pixel_on_both_sides(
        self, frame: tuple[int, int], *, line_first: bool
    ) -> None:
        zigzag = temperature(20)
        zigzag["runs"] = [
            [
                {"datetime": NOW - timedelta(hours=26 - k), "value": 20 + k % 4 * 3}
                for k in range(27)
            ]
        ]
        bars = meter([30] * 24)
        both = [zigzag, bars] if line_first else [bars, zigzag]
        colors = ["blue", "red"] if line_first else ["red", "blue"]
        context = chart(*both, frame=frame, colors=colors, showLegend=False)
        image = await picture(context)
        assert {"blue", "red"} <= {e.get("fill") for e in elements(context)}
        red, blue = (255, 0, 0), (0, 0, 255)

        for y in range(frame[1] - 1):
            for x in range(frame[0] - 1):
                here = image.getpixel((x, y))
                beside = {image.getpixel((x + 1, y)), image.getpixel((x, y + 1))}
                assert not (here == blue and red in beside), (x, y)
                assert not (here == red and blue in beside), (x, y)

    @pytest.mark.parametrize("meters", [1, 2, 3, 4])
    @pytest.mark.parametrize("period", range(1, 30))
    def test_the_bars_share_a_period(self, meters: int, period: int) -> None:
        columns = BarColumns.of([(0, period), (period, 2 * period)], meters)
        last = columns.left(0, columns.count - 1) + columns.width

        assert columns.width >= 1
        assert columns.count == min(meters, max(1, period - 1))
        assert columns.left(0, 0) >= 0
        assert last <= period
        if period > 1:
            assert last < columns.left(1, 0)

    def test_meters_without_room_are_only_in_the_legend(self) -> None:
        values = [3.0] * 48
        meters = [meter(values, name=name) for name in ("One", "Two", "Six", "Ten")]
        colors = ["red", "blue", "green", "yellow"]
        drawn = elements(chart(*meters, frame=(200, 100), hours=48, colors=colors))
        below = [e for e in drawn if max(e.get("y", 0), e.get("y_start", 0)) > 25]
        fills = {e.get("fill") for e in below}

        assert "red" in fills
        assert not fills & {"green", "yellow"}
        assert_labels_fit(drawn, (200, 100))

    @staticmethod
    def units_beside(drawn: list[Element]) -> set[str]:
        """Return the units that the numbers beside the chart have."""
        top = grid_top(drawn)
        return {
            e["value"].lstrip("-0123456789.")
            for e in drawn
            if e.get("anchor") in {"rm", "lm"} and e["y"] >= top
        }

    def test_a_unit_without_room_for_bars_has_no_scale(self) -> None:
        """Its scale over an empty chart would say that it did not rain."""
        drawn = elements(
            chart(
                meter([1453] * 48, "Wh", "Strom"),
                meter([3] * 48, "mm", "Regen"),
                frame=(225, 125),
                hours=48,
                colors=["red", "blue"],
            )
        )

        assert self.units_beside(drawn) == {"Wh"}
        assert any(text.startswith("Reg") for text in words(drawn))
        assert len(solid_bars(drawn, "red")) == 48
        assert not solid_bars(drawn, "blue")

    def test_the_room_of_a_missing_scale_is_for_the_other_bars(self) -> None:
        values = [1453] * 48
        drawn = elements(
            chart(
                meter(values, "Wh", "One"),
                meter([3] * 48, "mm", "Rain"),
                meter(values, "Wh", "Two"),
                frame=(225, 125),
                hours=48,
                colors=["red", "blue", "green"],
            )
        )
        chart_top = grid_top(drawn)
        fills = {
            e.get("fill")
            for e in drawn
            if e["type"] != "text" and e["y_start"] >= chart_top
        }

        assert {"red", "green"} <= fills
        assert "blue" not in fills
        assert self.units_beside(drawn) == {"Wh"}

    def test_a_line_keeps_the_scale_of_bars_without_room(self) -> None:
        drawn = elements(
            chart(
                meter([1453] * 48, "Wh"),
                meter([3] * 48, "mm"),
                temperature(2, "mm"),
                frame=(225, 125),
                hours=48,
            )
        )

        assert self.units_beside(drawn) == {"Wh", "mm"}

    @pytest.mark.parametrize("frame", FRAMES)
    @pytest.mark.parametrize("hours", [24, 48, 168])
    def test_each_unit_beside_the_chart_is_drawn(
        self, frame: tuple[int, int], hours: int
    ) -> None:
        count = len(bar_window(HOURS, hours, NOW).periods())
        for units in (("Wh", "mm"), ("Wh", "Wh", "mm"), ("Wh", "mm", "mm", "Wh")):
            colors = ["red", "blue", "green", "yellow"]
            drawn = elements(
                chart(
                    *(meter([1453] * count, unit) for unit in units),
                    frame=frame,
                    hours=hours,
                    colors=colors,
                    showLegend=False,
                )
            )
            fills = {e.get("fill") for e in drawn}
            shown = {
                u for u, color in zip(units, colors, strict=False) if color in fills
            }
            assert self.units_beside(drawn) <= shown | {""}, units

    def test_a_third_unit_is_only_in_the_legend(self) -> None:
        drawn = elements(
            chart(
                meter([3, 4], "kWh", "Power"),
                meter([3, 4], "mm", "Rain"),
                meter([3, 4], "m³", "Water"),
                frame=(800, 400),
                colors=["red", "blue", "green"],
            )
        )

        assert "Water m³ per hour" in words(drawn)
        greens = [e for e in drawn if e.get("fill") == "green"]
        # One sample, above the chart.
        assert max(e["y_end"] for e in greens) < 100
        assert len(solid_bars(drawn, "red")) == 2

    def test_zero_is_at_one_height_for_both_units(self) -> None:
        drawn = elements(
            chart(
                meter([5, -1], "kWh"),
                meter([70, 20], "mm"),
                frame=(800, 400),
                showLegend=False,
            )
        )
        rows = [e["y"] for e in drawn if e.get("value") in {"0kWh", "0mm"}]

        assert len(rows) == 2
        assert len(set(rows)) == 1

    async def test_a_black_line_stays_visible_on_black_bars(self) -> None:
        context = chart(
            meter([10] * 24),
            temperature(20),
            frame=(800, 400),
            showLegend=False,
        )
        drawn = elements(context)
        [stroke] = [e for e in drawn if e["type"] == "line" and e["width"] > 1]
        bar = solid_bars(drawn)[3]
        image = await picture(context)
        middle = (bar["x_start"] + bar["x_end"]) // 2
        column = [
            image.getpixel((middle, y)) for y in range(bar["y_start"], bar["y_end"])
        ]

        # Black, one free pixel, the line or its gap, one free pixel, and black again.
        changes = sum(a != b for a, b in pairwise(column))
        assert changes in {2, 4}
        assert bar["y_start"] < stroke["y_start"] < bar["y_end"]

    def test_a_line_on_the_scale_of_bars_starts_at_zero_too(self) -> None:
        drawn = elements(chart(meter([10, 12]), temperature(11, "kWh")))

        assert zero_row(drawn) == max(e["y"] for e in drawn if e.get("anchor") == "rm")

    def test_a_line_alone_keeps_its_scale(self) -> None:
        with_bars = elements(chart(temperature(20), span="4-weeks"))

        assert not any(text.startswith("0") for text in words(with_bars))

    def test_an_edge_needs_no_frame(self) -> None:
        drawn = elements(
            chart(
                meter([10] * 24),
                temperature(20),
                showFrame=False,
                background="yellow",
            )
        )

        assert any(e.get("fill") == "yellow" for e in drawn)
        assert not any(
            e.get("fill") == "yellow" and e["x_end"] - e["x_start"] > 30 for e in drawn
        )


class TestWords:
    """The legend says what a bar means, and the dates belong to their bars."""

    @pytest.mark.parametrize(
        ("language", "texts"),
        [
            ("en", ["hour", "day", "week", "month", "year"]),
            ("de", ["Stunde", "Tag", "Woche", "Monat", "Jahr"]),
            ("pl", ["godzinę", "dzień", "tydzień", "miesiąc", "rok"]),
        ],
    )
    def test_the_legend_says_what_a_bar_is(
        self, language: str, texts: list[str]
    ) -> None:
        per = {"en": "per", "de": "pro", "pl": "na"}[language]
        for span, text in zip(SPANS, texts, strict=True):
            for unit, before in (("kWh", "Meter kWh"), ("", "Meter")):
                context = chart(meter([3], unit), span=span, language=language)
                assert f"{before} {per} {text}" in words(elements(context))

    @pytest.mark.parametrize(
        ("language", "per"), [("en", "per"), ("de", "pro"), ("pl", "na")]
    )
    def test_the_unit_gives_way_before_the_name(self, language: str, per: str) -> None:
        month = {"en": "month", "de": "Monat", "pl": "miesiąc"}[language]

        def legend(name: str, frame: tuple[int, int]) -> str:
            two = meter([3], "m³", "Two")
            both = chart(
                meter([3], name=name),
                two,
                frame=frame,
                span="12-months",
                language=language,
            )
            return words(elements(both))[0]

        assert legend("Heating", (800, 400)) == f"Heating kWh {per} {month}"
        assert legend("Heating", (400, 200)) == f"Heating {per} {month}"
        long = legend("Heat pump of the house", (400, 200))
        assert long.startswith("Heat")
        assert long.endswith(f"… {per} {month}")
        # Not even three letters fit beside the words, so the name stands alone.
        assert legend("Heating", (200, 100)) == "Heating"

    @pytest.mark.parametrize("frame", [(400, 200), (400, 300)])
    @pytest.mark.parametrize(
        ("language", "names"),
        [
            ("en", ["Energy solar", "Energy grid"]),
            ("de", ["Energie Solar", "Energie Netz"]),
            ("pl", ["Energia solarna", "Energia z sieci"]),
        ],
    )
    def test_names_that_begin_alike_stay_apart(
        self, language: str, names: list[str], frame: tuple[int, int]
    ) -> None:
        meters = [meter([3], name=name) for name in names]
        both = chart(*meters, frame=frame, span="12-months", language=language)

        assert words(elements(both))[:2] == names

    def test_only_the_names_that_begin_alike_stand_alone(self) -> None:
        names = ["Energy solar", "Energy grid", "Water in the garden"]
        meters = [meter([3], name=name) for name in names]
        legend = words(elements(chart(*meters, frame=(400, 300), span="12-months")))

        assert legend[:2] == names[:2]
        assert legend[2].startswith("Wat")
        assert legend[2].endswith("… per month")

    def test_names_that_are_cut_alike_keep_what_a_bar_means(self) -> None:
        names = [f"Energy of the whole house and garden {end}" for end in "AB"]
        meters = [meter([3], name=name) for name in names]
        legend = words(elements(chart(*meters, span="12-months")))

        assert legend[0] == legend[1]
        assert legend[0].endswith("… per month")

    def test_two_meters_in_a_small_chart_keep_their_names(self) -> None:
        drawn = elements(
            chart(
                meter([3], name="Grid"),
                meter([3], name="Solar"),
                frame=(200, 100),
                span="4-weeks",
            )
        )

        assert words(drawn)[:2] == ["Grid per day", "Sol… per day"]

    @pytest.mark.parametrize(
        ("change", "beside", "alone"),
        [
            ({"values": []}, "no statistics", "No long-term statistics"),
            ({"values": None, "runs": None}, "Unavailable", "Unavailable"),
        ],
    )
    @pytest.mark.parametrize("span", ["hours", "4-weeks"])
    def test_a_meter_without_bars_says_why(
        self, change: dict[str, Any], beside: str, alone: str, span: str
    ) -> None:
        missing = {**meter([], name="Gas"), **change}
        if missing["runs"] is None:
            del missing["runs"]
        beside_other = elements(chart(missing, meter([3]), frame=(800, 400), span=span))

        assert f"Gas {beside}" in words(beside_other)
        assert solid_bars(beside_other) == []
        drawn = elements(chart(missing, frame=(800, 400), span=span))
        assert " ".join(words(drawn)) == alone

    def test_an_unavailable_meter_keeps_its_bars(self) -> None:
        gone = {**meter([3, 4]), "available": False, "state": "unavailable"}
        drawn = elements(chart(gone))

        assert "Meter kWh per hour" in words(drawn)
        assert len(solid_bars(drawn)) == 2

    @pytest.mark.parametrize(
        ("options", "marks"),
        [
            ({"hours": 168}, ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"]),
            ({"span": "4-weeks"}, ["Sep 7", "Sep 14", "Sep 21", "Sep 28"]),
            ({"span": "5-years"}, [str(year) for year in range(2021, 2027)]),
        ],
    )
    def test_a_date_is_below_the_middle_of_its_bar(
        self, options: dict[str, Any], marks: list[str]
    ) -> None:
        window = bar_window(options.get("span", HOURS), options.get("hours", 24), NOW)
        values = [3.0] * len(window.periods())
        drawn = elements(chart(meter(values), frame=(800, 400), **options))
        labels = [e for e in drawn if e.get("anchor") == "mm"]
        middles = [(bar["x_start"] + bar["x_end"]) / 2 for bar in solid_bars(drawn)]

        assert [label["value"] for label in labels] == marks
        assert all(
            min(abs(label["x"] - middle) for middle in middles) <= 2 for label in labels
        )

    def test_months_have_their_names_below(self) -> None:
        year = elements(chart(meter([3] * 13), frame=(800, 400), span="12-months"))
        quarter = elements(chart(meter([3] * 14), frame=(800, 400), span="3-months"))

        def marks(drawn: list[Element]) -> list[str]:
            return [e["value"] for e in drawn if e.get("anchor") == "mm"]

        assert marks(year) == ["Sep", "Nov", "2026", "Mar", "May", "Jul", "Sep"]
        assert marks(quarter) == ["Jul", "Aug", "Sep", "Oct"]

    @pytest.mark.parametrize("language", ["en", "de", "pl"])
    @pytest.mark.parametrize("font", ["ppb.ttf", "IBMPlexMono-Medium.ttf"])
    @pytest.mark.parametrize("span", SPANS)
    def test_labels_fit_on_every_day_of_a_year(
        self, span: str, font: str, language: str
    ) -> None:
        first = datetime(2026, 1, 1, 9, tzinfo=WARSAW)
        for days in range(0, 365, 9):
            now = first + timedelta(days=days)
            for hours in (24, 168) if span == HOURS else (24,):
                count = len(bar_window(span, hours, now).periods())
                drawn = elements(
                    chart(
                        meter([1453.27] * count),
                        meter([0.03] * count, "mm"),
                        frame=(200, 100),
                        now=now,
                        language=language,
                        font=font,
                        span=span,
                        hours=hours,
                    )
                )
                assert_labels_fit(drawn, (200, 100))
                marks = [e for e in drawn if e.get("anchor") == "mm"]
                assert len(marks) >= 2, now

    @pytest.mark.parametrize("language", ["en", "de", "pl"])
    @pytest.mark.parametrize(
        "state_id",
        [state_id for state_id, s in STATES.items() if s["options"].get("bars")],
    )
    def test_labels_of_the_examples_fit(self, state_id: str, language: str) -> None:
        for frame in FRAMES:
            state = {**deepcopy(STATES[state_id]), "language": language}
            context = context_for(DEFAULT_REGISTRY, WIDGET, state, frame, "spectra6")
            assert_labels_fit(elements(context), frame)


class TestExamples:
    """The editor shows an example with bars only to those who want them."""

    @staticmethod
    def example(**options: Any) -> str:
        defaults = option_defaults(DEFAULT_REGISTRY.definition(WIDGET))
        examples = DEFAULT_REGISTRY.package(WIDGET).examples
        state = examples.select({**defaults, **options})
        assert state is not None
        return str(state["name"])

    @pytest.mark.parametrize(("span", "state_id"), BAR_STATES.items())
    def test_every_span_has_an_example_with_bars(
        self, span: str, state_id: str
    ) -> None:
        assert self.example(bars=True, span=span) == STATES[state_id]["name"]
        assert STATES[state_id]["language"] == "en"

    @pytest.mark.parametrize(
        ("hours", "state_id"),
        [
            (12, "energy-by-hour"),
            (48, "energy-by-hour"),
            (72, "energy-by-hour"),
            (168, "rain-for-7-days"),
        ],
    )
    def test_other_hours_have_one_too(self, hours: int, state_id: str) -> None:
        assert self.example(bars=True, hours=hours) == STATES[state_id]["name"]
        state = with_options(STATES[state_id], {"hours": hours})
        drawn = elements(context_for(DEFAULT_REGISTRY, WIDGET, state, (400, 200)))
        color = "blue" if state_id == "rain-for-7-days" else "black"
        bars = solid_bars(drawn, color)
        assert bars
        assert all(b["x_start"] > a["x_end"] for a, b in pairwise(bars))

    @pytest.mark.parametrize("span", SPANS)
    @pytest.mark.parametrize("hours", [12, 24, 48, 72, 168])
    def test_without_bars_nobody_gets_one(self, span: str, hours: int) -> None:
        name = self.example(span=span, hours=hours)
        [state] = [state for state in STATES.values() if state["name"] == name]
        assert "bars" not in state["options"]
