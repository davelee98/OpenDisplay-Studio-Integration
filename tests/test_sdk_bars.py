"""The bar that Gauge, Sensor list and Battery overview fill as far as a value is."""

from __future__ import annotations

import pytest

from custom_components.opendisplay_studio.sdk import (
    Look,
    bar,
    bar_share,
    colored_bar,
    scale_of,
    spans_of,
)

LOOK = Look(ink="black", paper="white", framed=True, radius=6)
RANGES = [
    {"from": 40, "color": "yellow"},
    {"from": 80, "color": "red"},
]


def parts_of(value: float, ranges: list[dict[str, object]]) -> list[tuple[float, str]]:
    """How far each color of a bar from 0 to 100 reaches, in the order drawn."""
    node = colored_bar(LOOK, value, (0, 100), spans_of(ranges, 0, 100))
    return [(part["progress"], part["fill"]) for part in node["children"]]


@pytest.mark.parametrize(
    ("state", "low", "high", "share"),
    [
        ("25", 0, 100, 25),
        ("0", -10, 10, 50),
        ("-10", -10, 10, 0),
        ("-3", -10, 10, 35),
        ("1", 0, 3, 33),
        ("-40", 0, 100, 0),
        ("250", 0, 100, 100),
        ("1e999", 0, 100, None),
        ("nan", 0, 100, None),
        ("unavailable", 0, 100, None),
        ("", 0, 100, None),
    ],
)
def test_the_share_of_a_scale(
    state: str, low: float, high: float, share: float | None
) -> None:
    assert bar_share(state, (low, high)) == share


def test_a_scale_without_a_length_is_one_unit_long() -> None:
    assert scale_of({"min": 5, "max": 5}) == (5, 6)
    assert scale_of({"min": 5, "max": -5}) == (5, 6)
    assert scale_of({"min": -10, "max": 10}) == (-10, 10)


@pytest.mark.parametrize("end", [1e17, -1e17, 1e308])
def test_a_scale_without_a_length_may_have_a_huge_number(end: float) -> None:
    low, high = scale_of({"min": end, "max": end})

    assert low == end < high


def test_a_bar_accepts_a_scale_without_a_length() -> None:
    assert bar_share("5", (5, 5)) == 0
    assert bar_share("7", (5, 5)) == 100
    assert bar_share("5", (1e17, 1e17)) == 0
    assert colored_bar(LOOK, 7, (5, 5), [])["children"][0]["progress"] == 100


def test_a_bar_has_its_paper_only_in_a_frame() -> None:
    bare = Look(ink="black", paper="white", framed=False, radius=6)

    assert bar(LOOK, 30, color="red", w=80)["background"] == "white"
    assert bar(bare, 30, color="red", w=80)["background"] is None


def test_a_bar_without_ranges_is_in_ink() -> None:
    assert parts_of(60, []) == [(60, "black")]


def test_a_bar_takes_the_color_of_each_range_it_passes() -> None:
    """The longest part is drawn first, and the shorter ones over it."""
    assert parts_of(90, RANGES) == [(90, "red"), (80, "yellow"), (40, "black")]
    assert parts_of(60, RANGES) == [(60, "yellow"), (40, "black")]


def test_a_bar_that_ends_before_the_first_range_is_in_ink() -> None:
    assert parts_of(30, RANGES) == [(30, "black")]


def test_an_empty_bar_still_has_its_outline() -> None:
    assert parts_of(-5, [{"from": None, "color": "green"}]) == [(0, "black")]


def test_only_the_first_part_paints_the_background() -> None:
    node = colored_bar(LOOK, 90, (0, 100), spans_of(RANGES, 0, 100))

    assert [part["background"] for part in node["children"]] == ["white", None, None]
