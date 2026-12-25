"""Elements that leave an automatic layout stay where they are and look the same."""

from __future__ import annotations

from copy import deepcopy
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest

from custom_components.opendisplay_studio import stored_look
from custom_components.opendisplay_studio.dashboards import validate_dashboard

from .test_automatic_layout import (
    COLUMN,
    FLEX,
    GRID,
    MODES,
    Studio,
    automatic,
    draw,
    inklet,
    primitive,
    same,
)
from .test_frame_primitives import PRIMITIVES
from .test_items import container, dashboard

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

__all__ = ["draw"]

type Item = dict[str, Any]
# These have no size of their own, so without a rule nothing of them is seen.
SIZED = {"rectangle", "ellipse", "progress_bar", "plot"}
LONG = "Bring the bins out on Tuesday evening"


def text(value: str, item_id: str = "text", **fields: Any) -> Item:
    item = primitive(item_id, "text")
    rules = fields.pop("rules", None)
    item["primitive"] |= {"value": value, **fields}
    return item | ({"layoutRules": rules} if rules else {})


def without_rules(container_item: Item) -> Item:
    """Return the container as the panel stores it once it is absolute."""
    freed = deepcopy(container_item)
    del freed["layoutRules"]
    for child in freed["children"]:
        rules = child.pop("layoutRules", {})
        if "display" in rules:
            child["layoutRules"] = {
                key: value for key, value in rules.items() if key not in {"w", "h"}
            }
    return freed


async def freed(call: Call, items: list[Item], container_id: str = "auto") -> Any:
    response = await call(
        "free_container", dashboard=dashboard(items), container_id=container_id
    )
    assert response["success"], response
    return response["result"]


async def is_unchanged(call: Call, draw: Studio, item: Item) -> tuple[bool, list[str]]:
    """Whether the picture stays without the layout, and which elements are named."""
    result = await freed(call, [item])
    after = without_rules(result["container"])
    before = await draw.picture([item], palette="bwr")
    is_same = same(before, await draw.picture([after], palette="bwr"))
    return is_same, result["changed"]


@pytest.mark.parametrize("mode", MODES)
@pytest.mark.parametrize("primitive_type", PRIMITIVES)
async def test_every_type_keeps_its_pixels(
    call: Call, draw: Studio, primitive_type: str, mode: str
) -> None:
    item = primitive("item", primitive_type)
    if primitive_type in SIZED:
        item["layoutRules"] = {"w": 63, "h": 41}
    before = {**text("Before", "before"), "layoutRules": {"h": 17}}
    rules = {**MODES[mode], "gap": 7, "padding": [5, 9, 3, 11]}
    box = automatic("auto", rules, [before, item], width=201, height=121)

    assert await is_unchanged(call, draw, box) == (True, [])


@pytest.mark.parametrize("mode", MODES)
async def test_a_container_in_an_offset_one_keeps_everything_in_it(
    call: Call, draw: Studio, mode: str
) -> None:
    group = container("group", [text("In a group", "inside")], width=50, height=31)
    group["grouped"] = True
    nested = automatic(
        "nested", {**COLUMN, "w": 70, "h": 60}, [text("A", "a"), text("B", "b")]
    )
    box = automatic("auto", MODES[mode], [group, nested], x=33, y=-12)
    outer = container("outer", [box], x=71, y=40)

    result = await freed(call, [outer])

    after = {**outer, "children": [without_rules(result["container"])]}
    assert same(await draw.picture([outer]), await draw.picture([after]))
    kept = result["container"]["children"][1]
    assert kept["layoutRules"]["display"] == "flex"


async def test_a_nested_container_takes_the_size_it_has(call: Call) -> None:
    nested = automatic("nested", GRID, [text("A")], x=7, y=7, width=9, height=9)
    box = automatic("auto", {**FLEX, "padding": 10}, [nested, inklet("card")])

    result = await freed(call, [box], "nested")

    # The size of its content, and not the one it had stored.
    assert result["container"]["x"] == 10
    assert result["container"]["width"] > 9


@pytest.mark.parametrize("anchor", [None, "lt", "mt", "rm", "mm", "lb", "rb"])
@pytest.mark.parametrize(
    ("value", "rules", "fields"),
    [
        ("Kitchen window", {}, {}),
        ("jolly first\nline and Äpfel", {}, {}),
        (LONG, {"w": 97}, {}),
        (f"{LONG}\nand the paper", {"w": 97}, {"anchor": "lt"}),
        (LONG, {"w": 97}, {"truncate": True}),
        (LONG, {"w": 150}, {"max_width": 77, "align": "center"}),
        ("Kitchen", {"w": 150, "h": 50}, {"stroke_width": 2, "stroke_fill": "red"}),
        ("[red]AB CD[/red]", {}, {"parse_colors": True}),
    ],
    ids=["auto", "breaks", "wrapped", "both", "cut", "own width", "stroke", "colors"],
)
async def test_a_text_keeps_its_lines_and_pixels(  # noqa: PLR0913, PLR0917
    call: Call,
    draw: Studio,
    value: str,
    rules: Item,
    fields: Item,
    anchor: str | None,
) -> None:
    fields = {"size": 17, "anchor": anchor} | fields
    box = automatic("auto", FLEX, [text(value, rules=rules, **fields)])

    assert await is_unchanged(call, draw, box) == (True, [])


@pytest.mark.parametrize("anchor", ["lt", "lm", "lb"])
async def test_a_multiline_keeps_its_pixels(
    call: Call, draw: Studio, anchor: str
) -> None:
    lines = primitive("lines", "multiline", layoutRules={"w": 150, "h": 100})
    lines["primitive"] |= {"value": "Hgp|aeo|Äb", "anchor": anchor}
    box = automatic("auto", FLEX, [lines])

    assert await is_unchanged(call, draw, box) == (True, [])


async def test_only_a_text_that_is_wrapped_gets_a_wrap_width(call: Call) -> None:
    texts = [
        text("Kitchen window", "auto-size"),
        text("Two\nlines", "breaks"),
        text("Kitchen", "own", max_width=150),
        text(LONG, "wrapped", rules={"w": 97, "shrink": 0}),
    ]
    box = automatic("auto", COLUMN, texts)

    result = await freed(call, [box])

    children = result["container"]["children"]
    widths = [child["primitive"].get("max_width") for child in children]
    assert widths[:3] == [None, None, 150]
    assert widths[3] is not None
    assert [child["primitive"]["value"] for child in children] == [
        child["primitive"]["value"] for child in texts
    ]


@pytest.mark.parametrize("rules", [{"w": 90}, {"shrink": 0}], ids=["wrapped", "line"])
async def test_a_text_that_cannot_look_the_same_is_named_and_still_placed(
    call: Call, draw: Studio, rules: Item
) -> None:
    value = f"[red]Bring[/red] {LONG}"
    colored = text(value, "colored", parse_colors=True, rules=rules)
    box = automatic("auto", FLEX, [colored, text("Plain")])

    is_same, changed = await is_unchanged(call, draw, box)

    assert (is_same, changed) == (False, ["colored"])
    result = await freed(call, [box])
    placed = result["container"]["children"][0]["primitive"]
    assert placed["value"] == value
    assert ("max_width" in placed) == ("w" in rules)
    assert abs(placed["y"]) < 10


async def test_the_search_for_a_wrap_width_ends(call: Call) -> None:
    """No width gives these lines, because each try is answered with others."""
    box = automatic("auto", FLEX, [text(LONG, rules={"w": 97})])
    other = ("other lines",)

    with (
        patch.object(stored_look, "text_lines", return_value=other) as lines,
        patch.object(stored_look, "needs_exact_text", return_value=False),
    ):
        result = await freed(call, [box])

    assert result["changed"] == ["text"]
    # Three anchors with the own width, that of the frame and 80 around it.
    assert lines.call_count <= 3 * 82
    assert result["container"]["children"][0]["primitive"]["max_width"] == 97


async def test_an_inklet_takes_its_frame_and_a_hidden_element_keeps_its_place(
    call: Call,
) -> None:
    hidden = {**text("Hidden", "hidden", x=3, y=4), "hidden": True}
    card = inklet("card", layoutRules={"w": 80, "h": 40})
    box = automatic("auto", {**FLEX, "padding": 6}, [hidden, card])

    result = await freed(call, [box])

    kept, placed = result["container"]["children"]
    assert kept == hidden
    assert placed["frame"] == {"x": 6, "y": 6, "width": 80, "height": 40}
    assert {**placed, "frame": card["frame"]} == card


async def test_an_element_without_room_goes_to_its_frame_in_its_own_size(
    call: Call,
) -> None:
    line = primitive("line", "line", layoutRules={"w": 0})
    circle = primitive("circle", "circle", layoutRules={"w": 0})
    box = automatic("auto", {**FLEX, "padding": 20}, [circle, line])

    result = await freed(call, [box])

    round_one, straight = (
        child["primitive"] for child in result["container"]["children"]
    )
    assert (round_one["x"], round_one["y"], round_one["radius"]) == (40, 40, 20)
    assert (straight["x_end"], straight["y_start"]) == (20, 20)
    assert straight["x_start"] - straight["x_end"] == 40


@pytest.mark.parametrize("size", [1, 2])
@pytest.mark.parametrize("primitive_type", PRIMITIVES)
async def test_what_is_stored_is_valid_also_for_the_smallest_frames(
    call: Call, studio: OpenDisplayStudioData, primitive_type: str, size: int
) -> None:
    item = primitive("item", primitive_type, layoutRules={"w": size, "h": size})
    result = await freed(call, [automatic("auto", FLEX, [item])])

    validate_dashboard(dashboard([without_rules(result["container"])]), studio.widgets)


async def test_a_container_that_is_not_there_is_refused(call: Call) -> None:
    items = [automatic("auto", FLEX, [text("Hi")])]

    response = await call(
        "free_container", dashboard=dashboard(items), container_id="text"
    )

    assert response["error"]["code"] == "not_found"


async def test_templates_stay_and_their_value_decides_the_place(call: Call) -> None:
    template = "{{ 'Kitchen ' * 3 }}"
    label = text("K", rules={"w": 80}) | {"expressions": {"value": template}}

    result = await freed(call, [automatic("auto", FLEX, [label])])

    [placed] = result["container"]["children"]
    assert placed["expressions"] == {"value": template}
    assert placed["primitive"]["max_width"] >= 80
