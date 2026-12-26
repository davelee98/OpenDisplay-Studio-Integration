"""The columns and rows that the editor snaps to; no picture ever has them."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    prepare_import,
    prepare_new,
)
from custom_components.opendisplay_studio.display_change import change_display
from custom_components.opendisplay_studio.validation import DashboardValidationError

from .test_change_display import HERE, SMALL, validated
from .test_items import dashboard, text
from .test_media_rotation import design, media_picture
from .test_output_matches_preview import dashboard as picture_of
from .test_output_matches_preview import (
    received_by_the_display,
    rectangle_item,
    same_picture,
    shown_in_the_editor,
    text_item,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

GRID = {"columns": 12, "rows": 8, "margin": 8, "gap": 4}


def with_grid(grid: Any = GRID, **display: Any) -> dict[str, Any]:
    """Return a dashboard with columns, not validated yet."""
    value = dashboard([rectangle_item(), text("t")])
    value["display"] |= {"columnGrid": grid, **display}
    return value


def test_the_grid_is_stored_as_it_is() -> None:
    assert validated(with_grid())["display"]["columnGrid"] == GRID


def test_a_dashboard_without_a_grid_does_not_get_one() -> None:
    assert "columnGrid" not in validated(dashboard([text("t")]))["display"]


@pytest.mark.parametrize(
    ("key", "allowed", "refused"),
    [
        ("columns", (1, 48), (0, 49, 2.5, True, "3", None)),
        ("rows", (1, 48), (0, 49)),
        ("margin", (0, 1024), (-1, 1025)),
        ("gap", (0, 256), (-1, 257)),
    ],
)
def test_each_number_has_its_limits(
    key: str, allowed: tuple[int, ...], refused: tuple[Any, ...]
) -> None:
    for number in allowed:
        stored = validated(with_grid({**GRID, key: number}))
        assert stored["display"]["columnGrid"][key] == number
    for number in refused:
        with pytest.raises(DashboardValidationError, match=rf"columnGrid\.{key}"):
            validated(with_grid({**GRID, key: number}))


@pytest.mark.parametrize("grid", [None, [], 12, "12 x 8", {}, {"columns": 12}])
def test_a_grid_that_is_not_complete_is_refused(grid: object) -> None:
    with pytest.raises(DashboardValidationError, match=r"display\.columnGrid"):
        validated(with_grid(grid))


def test_a_grid_without_room_never_breaks_a_dashboard() -> None:
    """The display can become smaller than the grid; the editor then says so."""
    assert validated(with_grid({**GRID, "margin": 1000}, **SMALL))


def test_a_file_carries_the_grid() -> None:
    file = export_file(validated(with_grid()))
    assert file["dashboard"]["display"]["columnGrid"] == GRID

    created = prepare_new(file, HERE)["design"]
    applied = prepare_new(file, HERE, open_mode="advanced")["design"]

    assert created["display"]["columnGrid"] == GRID
    assert applied["display"]["columnGrid"] == GRID


def test_a_setting_the_grid_does_not_have_is_refused_in_the_yaml() -> None:
    file = export_file(validated(with_grid()))
    file["dashboard"]["display"]["columnGrid"]["gutter"] = 3

    with pytest.raises(DashboardValidationError, match=r"display\.columnGrid\.gutter"):
        prepare_new(file, HERE, open_mode="advanced")


def test_an_import_into_a_dashboard_keeps_the_grid_of_that_dashboard() -> None:
    file = export_file(validated(with_grid()))
    display = validated(dashboard([]))["display"]

    content = prepare_import(file, "advanced", display, Choices(), HERE)["content"]

    assert "display" not in content


def test_the_grid_moves_nothing_when_the_display_changes() -> None:
    def content(value: dict[str, Any]) -> object:
        display = {**value["display"], **SMALL}
        return change_display(value, display, {}, HERE)

    plain = dashboard([rectangle_item(), text("t")])
    assert content(with_grid()) == content(plain)


@pytest.mark.usefixtures("studio")
async def test_the_picture_and_its_odl_are_the_same(
    hass: HomeAssistant, call: Call
) -> None:
    plain = picture_of([rectangle_item(), text_item()])
    gridded = {**plain, "display": {**plain["display"], "columnGrid": GRID}}

    codes = [
        (await call("compose_preview", dashboard=value))["result"]["yaml"]
        for value in (plain, gridded)
    ]
    assert codes[0] == codes[1]
    for draw in (shown_in_the_editor, received_by_the_display):
        assert same_picture(await draw(hass, gridded), await draw(hass, plain))


async def test_the_media_source_does_not_show_it(hass: HomeAssistant) -> None:
    pictures = [
        await media_picture(hass, value)
        for value in (design(), design(columnGrid=GRID))
    ]
    assert pictures[0] == pictures[1]
