"""Elements that leave an automatic layout stay where they are and look the same."""

from __future__ import annotations

from copy import deepcopy
from datetime import timedelta
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.util import dt as dt_util
from PIL import ImageChops

from custom_components.opendisplay_studio import history, stored_look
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

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

__all__ = ["draw"]

type Item = dict[str, Any]
# These have no size of their own, so without a rule nothing of them is seen.
SIZED = {"rectangle", "ellipse", "progress_bar", "plot"}
# A picture that is not loaded to find out how it looks.
IMAGE = primitive("item", "dlimg")
IMAGE["primitive"]["url"] = "http://127.0.0.1:9/picture.png"
# What is only drawn where there is room for it.
DETAILS: dict[str, Item] = {
    "progress_bar": {"show_percentage": True, "width": 3},
    "rectangle": {"outline": "red", "width": 2, "corners": "top_left", "radius": 9},
    "plot": {
        "xlegend": {"size": 10},
        "ylegend": {"size": 10},
        "xaxis": {},
        "debug": True,
    },
}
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


@pytest.fixture
def recorded(monkeypatch: pytest.MonkeyPatch) -> None:
    """Give every entity a history, without which a plot is not drawn."""

    async def records(
        _hass: HomeAssistant, entities: list[str], seconds: int
    ) -> dict[str, list[dict[str, str]]]:
        now = dt_util.utcnow()
        states = [
            {"state": value, "last_changed": time.isoformat()}
            for value, time in (("0", now - timedelta(seconds=seconds)), ("1000", now))
        ]
        return dict.fromkeys(entities, states)

    monkeypatch.setattr(history, "async_fetch_records", records)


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


async def test_the_search_for_wrap_widths_ends(call: Call) -> None:
    """No width gives these lines, because each try is answered with others."""

    async def tries(values: list[str]) -> tuple[int, Any]:
        texts = [
            text(value, f"text-{index}", rules={"w": 97, "shrink": 0})
            for index, value in enumerate(values)
        ]
        other = ("other lines",)
        with (
            patch.object(stored_look, "text_lines", return_value=other) as lines,
            patch.object(stored_look, "needs_exact_text", return_value=False),
        ):
            result = await freed(call, [automatic("auto", FLEX, texts)])
        return lines.call_count, result

    count, result = await tries([LONG])
    # Without a width, that of the frame and 40 on each side of it. Some anchors need
    # the exact layout, which may break the lines in another way.
    assert count == 2 * 82
    assert result["container"]["children"][0]["primitive"]["max_width"] == 97

    # Equal texts are measured once.
    assert (await tries([LONG] * 5))[0] == 2 * 82

    # One limit for all texts. After it, two widths are still tried for each.
    values = [f"{LONG} {index}" for index in range(30)]
    count, _ = await tries(values)
    assert count == stored_look.MOST_SEARCHED_WIDTHS + 2 * 2 * len(values)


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


@pytest.mark.parametrize("size", [(0, 30), (1, 30), (2, 2), (5, 40), (9, 12), (40, 9)])
@pytest.mark.parametrize("primitive_type", PRIMITIVES)
async def test_an_element_is_named_exactly_when_it_looks_different(
    call: Call,
    draw: Studio,
    recorded: None,
    primitive_type: str,
    size: tuple[int, int],
) -> None:
    item = primitive("item", primitive_type)
    item["layoutRules"] = {"w": size[0], "h": size[1], "shrink": 0}
    item["primitive"] |= DETAILS.get(primitive_type, {})
    box = automatic("auto", {**FLEX, "align": "start"}, [item], x=20, y=20)

    is_same, changed = await is_unchanged(call, draw, box)

    assert changed == ([] if is_same else ["item"])


async def test_the_settings_of_a_plot_stay_and_it_is_named_without_drawing(
    call: Call,
) -> None:
    """Its history decides how it looks, and that is not loaded for this."""
    small, roomy = (
        primitive(name, "plot", layoutRules={"w": width, "h": 40, "shrink": 0})
        for name, width in (("small", 14), ("roomy", 200))
    )
    for plot in (small, roomy):
        plot["primitive"] |= {"ylegend": {"size": 10}, "debug": True}

    with patch.object(stored_look, "generate_image") as drawn:
        result = await freed(call, [automatic("auto", FLEX, [small, roomy])])

    assert result["changed"] == ["small"]
    drawn.assert_not_called()
    for child in result["container"]["children"]:
        assert child["primitive"]["debug"] is True
        assert child["primitive"]["ylegend"]["size"] == 10


async def test_a_percentage_without_room_does_not_take_the_bar_with_it(
    call: Call, draw: Studio
) -> None:
    bar = primitive("bar", "progress_bar", layoutRules={"w": 5, "h": 40})
    bar["primitive"]["show_percentage"] = True
    box = automatic("auto", {**FLEX, "align": "start"}, [bar])

    assert await is_unchanged(call, draw, box) == (True, [])
    [stored] = (await freed(call, [box]))["container"]["children"]
    assert stored["primitive"]["show_percentage"] is False

    roomy = {**bar, "layoutRules": {"w": 80, "h": 30}}
    result = await freed(call, [automatic("auto", FLEX, [roomy])])
    assert result["container"]["children"][0]["primitive"]["show_percentage"] is True

    driven = {**bar, "expressions": {"show_percentage": "{{ true }}"}}
    result = await freed(call, [automatic("auto", FLEX, [driven])])
    assert result["changed"] == ["bar"]
    assert result["container"]["children"][0]["primitive"]["show_percentage"] is True


async def test_a_percentage_is_checked_in_the_bar_that_is_stored(
    call: Call, draw: Studio
) -> None:
    """The bar is cut where a display ends, which leaves 4 pixels of it."""
    bar = primitive("bar", "progress_bar")
    bar["layoutRules"] = {"w": 80, "h": 40, "shrink": 0}
    bar["primitive"]["show_percentage"] = True
    spacer = inklet("spacer", layoutRules={"w": 1596, "h": 40, "shrink": 0})
    box = automatic("auto", FLEX, [spacer, bar], x=-800, width=1600)
    outer = container("outer", [box], x=-400, width=1600)

    result = await freed(call, [outer])

    stored = result["container"]["children"][1]["primitive"]
    assert (stored["x_start"], stored["x_end"]) == (1596, 1600)
    assert stored["show_percentage"] is False
    assert result["changed"] == ["bar"]


@pytest.mark.parametrize("around", ["shown", "hidden"])
async def test_a_hidden_container_in_another_layout_becomes_absolute(
    call: Call, around: str
) -> None:
    """Nobody knows where its elements would be, so they keep their places."""
    bar = primitive("bar", "progress_bar", layoutRules={"w": 5, "h": 40})
    bar["primitive"]["show_percentage"] = True
    children = [text("Hi", x=3, y=4), bar]
    nested = {**automatic("nested", FLEX, children), "hidden": around == "shown"}
    outer = {**automatic("outer", COLUMN, [nested]), "hidden": around == "hidden"}

    result = await freed(call, [outer], "nested")

    assert result["changed"] == []
    assert [child["primitive"] for child in result["container"]["children"]] == [
        child["primitive"] for child in children
    ]


@pytest.mark.parametrize(
    "hidden", [{"hidden": True}, {"expressions": {"visible": "{{ false }}"}}]
)
async def test_a_hidden_bar_keeps_its_percentage(call: Call, hidden: Item) -> None:
    bar = primitive("bar", "progress_bar") | hidden
    bar["primitive"] |= {
        "show_percentage": True,
        "x_start": 0,
        "x_end": 2,
        "y_start": 0,
        "y_end": 40,
    }

    result = await freed(call, [automatic("auto", FLEX, [bar])])

    assert result["container"]["children"] == [bar]
    assert result["changed"] == []


@pytest.mark.parametrize(
    ("item", "key", "template"),
    [
        (text(LONG, "item", max_width=200), "max_width", "{{ 130 }}"),
        (primitive("item", "circle"), "radius", "{{ 5 }}"),
        (IMAGE, "xsize", "{{ 12 }}"),
    ],
    ids=["max_width", "radius", "xsize"],
)
async def test_the_value_beside_an_expression_stays(
    call: Call, item: Item, key: str, template: str
) -> None:
    item = {**item, "layoutRules": {"w": 90, "h": 60}, "expressions": {key: template}}

    result = await freed(call, [automatic("auto", FLEX, [item])])

    [stored] = result["container"]["children"]
    assert stored["primitive"][key] == item["primitive"][key]
    assert stored["expressions"] == {key: template}
    assert result["changed"] == ["item"]


@pytest.mark.parametrize(
    ("item", "expressions"),
    [
        (text(LONG, max_width=200, anchor="rb"), {"max_width": "{{ 130 }}"}),
        (text(LONG, max_width=200, anchor="rb"), {"max_width": "{{ 20 }}"}),
        (
            primitive("item", "multiline", layoutRules={"shrink": 0}),
            {"anchor": "{{ 'rt' }}", "value": "{{ 'the|Tomorrow|AVATAR|Humidity' }}"},
        ),
    ],
    ids=["wider", "narrower", "anchor"],
)
async def test_the_place_fits_the_value_of_an_expression(
    call: Call, draw: Studio, item: Item, expressions: Item
) -> None:
    item = {"layoutRules": {"w": 90, "h": 200}, **item, "expressions": expressions}
    size = 40 if "anchor" in expressions else 17
    item["primitive"] = item["primitive"] | {"size": size}
    box = automatic("auto", FLEX, [item], x=200, y=100, width=300, height=250)

    result = await freed(call, [box])

    empty = await draw.picture([])
    [before, after] = [
        ImageChops.difference(empty, await draw.picture([shown])).getbbox()
        for shown in (box, without_rules(result["container"]))
    ]
    assert before is not None
    assert after is not None
    assert after[:2] == before[:2]


async def test_a_colored_text_keeps_its_edges_although_its_words_move(
    call: Call, draw: Studio
) -> None:
    """By its right edge, the first word is drawn far to the left of the others."""
    value = "[red]km/h[/red] it 21.5 °C temperature"
    colored = text(value, size=22, anchor="rm", parse_colors=True)
    box = automatic("auto", FLEX, [colored], x=200, y=100, width=500, height=100)

    result = await freed(call, [box])

    empty = await draw.picture([])
    before, after = [
        ImageChops.difference(empty, await draw.picture([shown])).getbbox()
        for shown in (box, without_rules(result["container"]))
    ]
    assert before is not None
    assert after is not None
    assert after[:2] == before[:2]


async def test_a_container_that_looks_different_is_named(call: Call) -> None:
    look = {"fill": "white", "outline": "black", "width": 4, "radius": 0}
    thin = container("thin", [], background=look)
    thin["layoutRules"] = {"w": 5, "h": 20}
    plain = container("plain", [], background=look)
    plain["layoutRules"] = {"w": 20, "h": 20}
    gone = container("gone", [], background=look)
    gone["layoutRules"] = {"w": 0, "h": 20}
    box = automatic("auto", {**FLEX, "align": "start"}, [thin, plain, gone])

    # The outline of the first one covered all of it, and the last one had no pixel.
    assert (await freed(call, [box]))["changed"] == ["thin", "gone"]


async def test_an_expression_that_gives_the_same_look_is_not_named(call: Call) -> None:
    circle = primitive("item", "circle", layoutRules={"w": 41, "h": 41})
    circle["expressions"] = {"radius": "{{ 20 }}"}

    result = await freed(call, [automatic("auto", FLEX, [circle])])

    assert result["changed"] == []


@pytest.mark.parametrize("grandchild", [False, True])
async def test_a_nested_container_that_shares_its_room_otherwise_is_named(
    call: Call, *, grandchild: bool
) -> None:
    """Two halves of 95 pixels are 47 and 48, or 48 and 47, by where they start."""
    halves = [inklet(key, layoutRules={"grow": 1, "w": 0}) for key in ("a", "b")]
    rules = {**FLEX, "w": 95, "h": 30, "shrink": 0}
    nested = automatic("nested", rules, halves)
    if grandchild:
        nested = automatic("outer", rules, [nested])
    line = inklet("line", layoutRules={"w": 10.5, "h": 9, "shrink": 0})
    box = automatic("auto", FLEX, [line, nested])

    result = await freed(call, [box])

    assert result["changed"] == [nested["id"]]
    kept = result["container"]["children"][1]
    assert kept["layoutRules"] == nested["layoutRules"]
    assert kept["children"] == nested["children"]


@pytest.mark.parametrize(
    ("around", "rules"),
    [
        ({"display": "grid", "columns": 3, "gap": 4}, {"span": 2, "h": 20}),
        ({**FLEX, "align": "start"}, {"align_self": "end", "w": 90, "h": 20}),
    ],
    ids=["grid", "row"],
)
async def test_the_place_of_the_container_in_its_own_parent_stays(
    call: Call, around: Item, rules: Item
) -> None:
    box = automatic("auto", {**FLEX, **rules}, [inklet("in", layoutRules={"w": 9})])
    others = [inklet(key, layoutRules={"w": 40, "h": 50}) for key in ("a", "b")]
    outer = automatic("outer", around, [box, *others], width=300, height=200)

    assert (await freed(call, [outer]))["changed"] == []


async def test_what_is_the_same_is_neither_named_nor_drawn(call: Call) -> None:
    lines = text("One\nTwo", "lines", anchor="lt")
    shapes = [primitive(name, name) for name in PRIMITIVES]
    group = container("group", [text("One\nTwo", "nested", anchor="rb")], x=9)
    other = automatic("other", COLUMN, [text("One\nTwo", "arranged", anchor="lt")])
    box = automatic("auto", FLEX, [inklet("card")])

    with patch.object(stored_look, "generate_image") as drawn:
        result = await freed(call, [box, lines, *shapes, group, other])

    assert result["changed"] == []
    drawn.assert_not_called()


async def test_an_element_without_room_leaves_the_offset_of_its_container(
    call: Call,
) -> None:
    """Its place on the display is the one it has stored already."""
    circle = primitive("circle", "circle", layoutRules={"w": 0})
    circle["primitive"] |= {"x": 60, "y": 60, "radius": 20}
    box = automatic("auto", {**FLEX, "align": "start"}, [circle], x=40, y=40)

    result = await freed(call, [box])

    [stored] = result["container"]["children"]
    assert (stored["primitive"]["x"], stored["primitive"]["y"]) == (20, 20)
    # Nothing of it was seen before.
    assert result["changed"] == ["circle"]


async def test_what_is_optional_in_a_dashboard_may_be_missing(call: Call) -> None:
    empty = automatic("auto", FLEX, [])
    del empty["children"]

    result = await freed(call, [empty])

    assert result["changed"] == []
    assert result["container"]["children"] == []
    without_items = dashboard([])
    del without_items["items"]
    response = await call(
        "free_container", dashboard=without_items, container_id="auto"
    )
    assert response["error"]["code"] == "not_found"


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
