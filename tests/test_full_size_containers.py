"""A container with its full width or height follows the display of its dashboard."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

import pytest

from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    prepare_import,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    async_render_dashboard,
    preview_margin,
)
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_change_display import HERE, SMALL, changed, items_of
from .test_items import container, dashboard, text
from .test_media_rotation import media_picture
from .test_output_matches_preview import (
    picture,
    received_by_the_display,
    same_picture,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Item = dict[str, Any]
    type Frame = tuple[int, int, int, int]

FIXTURE: Final = Path(__file__).parent / "fixtures" / "full_sides.json"
CASES: Final[list[dict[str, Any]]] = json.loads(FIXTURE.read_text(encoding="utf-8"))
ARRANGED: Final[list[dict[str, Any]]] = json.loads(
    FIXTURE.with_name("arranged_anew.json").read_text(encoding="utf-8")
)
BOTH: Final = {"fillsWidth": True, "fillsHeight": True}
WHITE: Final = {"fill": "white", "outline": "black", "width": 1, "radius": 0}
LARGE: Final = {"width": 1201, "height": 825}
TURNED: Final = {"width": 480, "height": 800}
SIDE_KEYS: Final = ("x", "y", "width", "height")


def validated(value: dict[str, Any]) -> dict[str, Any]:
    return validate_dashboard(value, DEFAULT_REGISTRY)


def with_items(items: list[Item], **display: Any) -> dict[str, Any]:
    value = dashboard(items)
    value["display"] |= display
    return validated(value)


def stored_frame(item: Item) -> Frame:
    x, y, width, height = (item[key] for key in SIDE_KEYS)
    return x, y, width, height


def block(item_id: str, **rules: Any) -> Item:
    """Return an element that asks the layout around it for a size."""
    size = {"width": 10, "height": 10}
    return container(item_id, layoutRules=rules, background=WHITE, x=0, y=0, **size)


def full(mode: str, children: list[Item], **rules: Any) -> Item:
    layout = {"display": mode, **rules}
    return container("full", children, layoutRules=layout, background=WHITE, **BOTH)


async def arranged(hass: HomeAssistant, value: dict[str, Any]) -> dict[str, Frame]:
    """Return where the editor's picture has each element."""
    rendered = await async_render_dashboard(hass, value, for_device=False)
    return {
        item_id: stored_frame(bounds)
        for item_id, bounds in rendered.compiled.item_bounds.items()
    }


class TestTheStoredFrame:
    @pytest.mark.parametrize("case", CASES, ids=lambda case: case["case"])
    def test_a_full_side_is_the_working_area(self, case: dict[str, Any]) -> None:
        item = container(**case["before"], **case["fills"])

        value = with_items([item], **case["display"])

        [stored] = value["items"]
        assert {key: stored[key] for key in SIDE_KEYS} == case["after"]
        switches = {key: stored[key] for key in case["fills"]}
        assert switches == case["fills"]
        assert switches.keys() == {key for key in stored if key.startswith("fills")}

    def test_a_dashboard_without_the_switches_stays_as_it_is(self) -> None:
        value = with_items([container(children=[text("in")]), text("beside")])

        assert validated(value) == value
        assert not any(key.startswith("fills") for key in value["items"][0])

    def test_the_numbers_of_a_full_side_may_be_missing(self) -> None:
        item = container(**BOTH)
        for key in SIDE_KEYS:
            del item[key]

        assert stored_frame(with_items([item])["items"][0]) == (0, 0, 800, 480)

    def test_the_numbers_of_the_other_side_may_not(self) -> None:
        item = container(fillsWidth=True)
        del item["height"]

        with pytest.raises(DashboardValidationError, match=r"c\.height"):
            with_items([item])

    def test_several_full_containers_also_hidden_and_locked_ones_follow(self) -> None:
        items = [
            container("a", **BOTH, hidden=True),
            container("b", **BOTH, locked=True),
        ]

        result = changed(with_items(items), **SMALL)

        assert [stored_frame(item) for item in items_of(result)] == [
            (0, 0, 296, 128),
            (0, 0, 296, 128),
        ]
        assert result["moved"] == []


class TestRefusedSwitches:
    @pytest.mark.parametrize("key", ["fillsWidth", "fillsHeight"])
    def test_a_switch_is_true_or_false(self, key: str) -> None:
        with pytest.raises(DashboardValidationError, match=rf"^c\.{key} must be"):
            with_items([container(**{key: "yes"})])

    @pytest.mark.parametrize("key", ["fillsWidth", "fillsHeight"])
    def test_one_in_another_container_is_refused(self, key: str) -> None:
        inner = container("inner", **{key: True})

        with pytest.raises(
            DashboardValidationError,
            match=rf"^inner\.{key} is only for a container that is directly on the "
            "display and is not a group$",
        ):
            with_items([container("outer", [inner])])

    @pytest.mark.parametrize("key", ["fillsWidth", "fillsHeight"])
    def test_one_of_a_group_is_refused(self, key: str) -> None:
        with pytest.raises(DashboardValidationError, match=rf"^c\.{key} is only for"):
            with_items([container(grouped=True, **{key: True})])

    def test_a_switch_that_is_off_is_accepted_anywhere(self) -> None:
        off = {"fillsWidth": False, "fillsHeight": False}

        value = with_items([container("outer", [container("inner", **off)])])

        [outer] = value["items"]
        assert outer["children"][0]["fillsWidth"] is False


class TestAnotherDisplay:
    def test_only_what_is_really_moved_is_named(self) -> None:
        inside = {**text("inside", x=700), "name": "Inside"}
        items = [
            container("bar", fillsWidth=True, x=0, y=0, height=40, name="Bar"),
            container("full", [inside], name="Full", **BOTH),
        ]

        result = changed(with_items(items), **SMALL)

        assert result["moved"] == ["Inside"]
        assert [stored_frame(item) for item in items_of(result)] == [
            (0, 0, 296, 40),
            (0, 0, 296, 128),
        ]

    def test_the_side_that_is_not_full_is_named(self) -> None:
        bar = container("bar", fillsWidth=True, y=470, height=10, name="Bar")

        assert changed(with_items([bar]), **SMALL)["moved"] == ["Bar"]

    def test_an_import_fills_the_display_and_is_not_called_adjusted(self) -> None:
        value = with_items([container("full", [text("in")], **BOTH)])
        display = {**value["display"], **SMALL, "padding": 4}

        result = prepare_import(
            export_file(value), "advanced", display, Choices(), HERE
        )

        [item] = result["content"]["items"]
        assert stored_frame(item) == (4, 4, 288, 120)
        assert result["adjusted"] is False

    def test_an_import_says_that_something_else_was_adjusted(self) -> None:
        value = with_items([container("full", [text("in", x=700)], **BOTH)])
        display = {**value["display"], **SMALL}

        result = prepare_import(
            export_file(value), "advanced", display, Choices(), HERE
        )

        assert result["adjusted"] is True


ROW_CHILDREN = [block("half", w="50%", h="100%"), block("rest", grow=1, h="100%")]
COLUMN_CHILDREN = [block("half", h="50%", w="100%"), block("rest", grow=1, w="100%")]
CELLS = [block("half", h=40), block("rest", h=40)]
LAYOUTS: Final = {
    "row": full("flex", ROW_CHILDREN),
    "column": full("flex", COLUMN_CHILDREN, direction="column"),
    "grid": full("grid", CELLS, columns=2),
    "masonry": full("masonry", CELLS, columns=2),
    "absolute": container("full", [text("in")], background=WHITE, **BOTH),
}
DISPLAYS: Final = {
    "smaller": SMALL,
    "larger and odd": LARGE,
    "turned": TURNED,
    "with a padding": {**SMALL, "padding": 9},
}


@pytest.mark.parametrize("display", DISPLAYS.values(), ids=list(DISPLAYS))
@pytest.mark.parametrize("item", LAYOUTS.values(), ids=list(LAYOUTS))
async def test_what_is_in_it_follows_and_every_picture_is_the_same(
    hass: HomeAssistant, call: Call, item: Item, display: dict[str, int]
) -> None:
    old = with_items([deepcopy(item)])
    new_display = {**old["display"], **display}
    padding = new_display["padding"]

    answer = await call("change_display", dashboard=old, display=new_display)
    content = answer["result"]["content"]
    value = validated({**old, "id": "hall", "display": new_display, **content})

    width, height = display["width"] - 2 * padding, display["height"] - 2 * padding
    drawn = await arranged(hass, value)
    assert drawn["full"] == (padding, padding, width, height)
    if "half" in drawn:
        side, whole = (3, height) if drawn["half"][2] == width else (2, width)
        parts = drawn["half"][side], drawn["rest"][side]
        assert sum(parts) == whole
        assert abs(parts[0] - parts[1]) <= 1
    rendered = await async_render_dashboard(
        hass, value, for_device=False, with_margin=True
    )
    margin = preview_margin(value["display"])
    canvas = display["width"], display["height"]
    editor = picture(rendered.picture.png).crop(
        (margin, margin, margin + canvas[0], margin + canvas[1])
    )
    assert same_picture(editor, await received_by_the_display(hass, value))
    media = picture(await media_picture(hass, {**value, "status": "ready"}))
    assert same_picture(editor, media)


@pytest.mark.usefixtures("studio")
@pytest.mark.parametrize("case", ARRANGED, ids=lambda case: case["case"])
async def test_what_is_arranged_anew_is_where_the_panel_is_told(
    hass: HomeAssistant, call: Call, case: dict[str, Any]
) -> None:
    # `display-review.test.ts` names what is lost from the same places.
    cells = [
        block(f"cell-{number}", **case["children"])
        for number in range(1, case["count"] + 1)
    ]
    whole = {**full("flex", cells), "layoutRules": case["rules"]}
    old = with_items([whole], width=400, height=300)
    new_display = {**old["display"], "width": 296, "height": 128}

    answer = await call("change_display", dashboard=old, display=new_display)
    content = answer["result"]["content"]
    new = validated({**old, "display": new_display, **content})

    for value, places in ((old, case["before"]), (new, case["after"])):
        frames = await arranged(hass, {**value, "id": "hall"})
        assert {key: list(frame) for key, frame in frames.items()} == places


@pytest.mark.usefixtures("studio")
class TestYaml:
    async def test_both_switches_are_kept_and_the_display_wins(
        self, call: Call
    ) -> None:
        value = with_items([container(fillsWidth=True, fillsHeight=False)])
        file = export_file(value)
        file["dashboard"]["items"][0]["width"] = 400

        read = await call("read_dashboard_file", file=file, mode="advanced")

        [item] = read["result"]["design"]["items"]
        assert (item["fillsWidth"], item["fillsHeight"]) == (True, False)
        assert item["width"] == 800
        assert item == value["items"][0]

    async def test_a_misspelled_switch_is_refused(self, call: Call) -> None:
        file = export_file(with_items([container()]))
        file["dashboard"]["items"][0]["fillsWitdh"] = True

        read = await call("read_dashboard_file", file=file, mode="advanced")

        assert "fillsWitdh is not a setting" in read["error"]["message"]
