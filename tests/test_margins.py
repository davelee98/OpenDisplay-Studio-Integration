"""How margins turn with a picture, and where a dashboard fits between them."""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.opendisplay_studio.margins import (
    NO_MARGINS,
    Margins,
    check_room,
    fit_between,
    parse_margins,
    turned,
)
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.validation import DashboardValidationError

MARGINS = Margins(top=7, right=13, bottom=21, left=2)


@pytest.mark.parametrize(
    ("rotation", "expected"),
    [
        (0, Margins(top=7, right=13, bottom=21, left=2)),
        (90, Margins(top=13, right=21, bottom=2, left=7)),
        (180, Margins(top=21, right=2, bottom=7, left=13)),
        (270, Margins(top=2, right=7, bottom=13, left=21)),
        (-90, Margins(top=2, right=7, bottom=13, left=21)),
        (360, Margins(top=7, right=13, bottom=21, left=2)),
    ],
)
def test_margins_seen_from_a_turned_dashboard(rotation: int, expected: Margins) -> None:
    assert turned(MARGINS, rotation) == expected
    assert turned(expected, -rotation) == MARGINS


def test_the_dashboard_keeps_its_proportions_in_the_middle_of_what_is_seen() -> None:
    fit = fit_between((800, 480), MARGINS)

    assert fit is not None
    assert fit.scale == 452 / 480
    # 785 pixels are seen across, and 753 of them used: 16 stay free at each side.
    assert fit.window == Box(2 + 16, 7, 753, 452)
    assert (fit.across(0), fit.across(800)) == (18, 771)
    assert (fit.down(0), fit.down(480)) == (7, 459)
    # The last pixel of the dashboard is the last one of the window.
    assert (fit.across(799), fit.down(479)) == (770, 458)


def test_nothing_hidden_needs_no_fit() -> None:
    assert fit_between((800, 480), NO_MARGINS) is None


@pytest.mark.parametrize(
    ("value", "field"),
    [
        (None, "margins must be an object"),
        ({"top": 1, "right": 0, "bottom": 0}, "margins.left"),
        ({**MARGINS._asdict(), "top": -1}, "margins.top"),
        ({**MARGINS._asdict(), "right": 1.5}, "margins.right"),
        ({**MARGINS._asdict(), "bottom": "3"}, "margins.bottom"),
        ({**MARGINS._asdict(), "left": True}, "margins.left"),
    ],
)
def test_an_error_names_the_display_and_the_field(value: Any, field: str) -> None:
    with pytest.raises(DashboardValidationError) as raised:
        parse_margins("Hall", value)

    assert str(raised.value).startswith("Hall: ")
    assert field in str(raised.value)


@pytest.mark.parametrize(
    ("margins", "message"),
    [
        (Margins(0, 148, 0, 0), None),
        (Margins(0, 100, 0, 49), "left and right can hide at most 148 pixels"),
        (Margins(32, 0, 32, 0), None),
        (Margins(65, 0, 0, 0), "top and bottom can hide at most 64 pixels"),
    ],
)
def test_half_of_a_display_must_stay(margins: Margins, message: str | None) -> None:
    if message is None:
        check_room("Hall", margins, (296, 128))
        return
    with pytest.raises(DashboardValidationError, match=message):
        check_room("Hall", margins, (296, 128))
