"""An Inklet becomes a group of the elements it draws now, or stays with a reason."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio import converted_widget
from custom_components.opendisplay_studio.data_providers.device_entities import (
    DeviceEntitiesProvider,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import is_awaiting_source

from .test_automatic_layout import (
    COLUMN,
    FLEX,
    GRID,
    MASONRY,
    Studio,
    automatic,
    draw,
    primitive,
    same,
)
from .test_display_margins import hide
from .test_items import container, dashboard
from .test_send_dashboard import add_display
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

__all__ = ["draw"]

type Item = dict[str, Any]

FRAME = {"x": 105, "y": 60, "width": 240, "height": 150}
# Draws the elements that its option names.
SAMPLE = """
import json

from opendisplay_studio.sdk import rectangle, text


def render(context):
    box = context.box
    kind = context.options["kind"]
    if kind == "fails":
        raise RuntimeError("no luck")
    if kind == "wrong":
        return [{"type": "rectangle", "x_start": box.x}]
    if kind == "nothing":
        return []
    if kind.startswith("many"):
        return [rectangle(box) for _ in range(int(kind[4:]))]
    if kind.startswith("{"):
        element = json.loads(kind)
        if "x_start" not in element:
            element |= {"x": box.x + 5, "y": box.y + 5}
        return [rectangle(box), element]
    return [
        rectangle(box, outline="accent", width=3, radius=9),
        text("Now", x=box.x + 9, y=box.y + 9),
        # Its anchor is outside, so it is not drawn.
        text("Hidden", x=box.right + 9, y=box.y + 9),
    ]


RENDERER = render
"""
SAMPLE_OPTIONS = """
options:
  - section: test
    fields:
      - key: kind
        label: Kind
        default: card
        selector: { text: {} }
"""


@pytest.fixture(autouse=True)
def sample(studio: OpenDisplayStudioData, tmp_path: Path) -> None:
    manifest = HELLO_MANIFEST.format(widget_id="sample") + SAMPLE_OPTIONS
    package(tmp_path, "sample", manifest, SAMPLE)
    studio.widgets = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert studio.widgets.errors == []


def inklet(kind: str = "card", **fields: Any) -> Item:
    item = widget_item("sample", options={"kind": kind}, frame=FRAME)
    return {**item, "name": "Living room", **fields}


async def convert(call: Call, items: list[Item], **fields: Any) -> dict[str, Any]:
    value = dashboard(items)
    value["display"] |= fields.pop("display", {})
    return await call("convert_widget", dashboard=value, item_id="w", **fields)


async def converted(call: Call, items: list[Item], **fields: Any) -> Item:
    response = await convert(call, items, **fields)
    assert response["success"], response
    return response["result"]["container"]


async def refused(call: Call, items: list[Item], **fields: Any) -> dict[str, Any]:
    response = await convert(call, items, **fields)
    assert not response["success"], response
    return response["error"]


def replaced(items: list[Item], group: Item) -> list[Item]:
    """Return the items with the group in the place of the Inklet, as the panel does."""
    return [
        group
        if item["id"] == group["id"]
        else {**item, "children": replaced(item["children"], group)}
        if "children" in item
        else item
        for item in items
    ]


async def assert_same(
    call: Call, draw: Studio, items: list[Item], **display: Any
) -> Item:
    """Convert the Inklet, compare both pictures of the whole dashboard."""
    group = await converted(call, items, display=display)
    before = await draw.picture(items, **display)
    after = await draw.picture(replaced(items, group), **display)
    assert not same(before, await draw.picture([], **display))
    assert same(before, after)
    return group


async def test_the_group_takes_the_place_of_the_inklet(call: Call) -> None:
    item = inklet(locked=True, expressions={"visible": "{{ 1 == 1 }}"})

    group = await converted(call, [item])

    children = group.pop("children")
    assert group == {
        "id": "w",
        "name": "Living room",
        "kind": "container",
        "grouped": True,
        "background": None,
        "locked": True,
        "hidden": False,
        "expressions": {"visible": "{{ 1 == 1 }}"},
        **FRAME,
    }
    frame, text = children
    assert (frame["name"], text["name"]) == ("Rectangle 1", "Now")
    assert frame["primitive"]["outline"] == "red"
    corners = [frame["primitive"][key] for key in ("x_start", "y_start", "x_end")]
    assert corners == [0, 0, 239]
    assert (text["primitive"]["x"], text["primitive"]["y"]) == (9, 9)
    ids = {group["id"], frame["id"], text["id"]}
    assert len(ids) == 3


async def test_elements_are_named_in_the_language_of_the_user(call: Call) -> None:
    german = await converted(call, [inklet()], language="de")

    assert german["children"][0]["name"] == "Rechteck 1"


@pytest.mark.parametrize("palette", ["bw", "bwr", "bwy", "spectra6"])
@pytest.mark.parametrize("rotation", [0, 90])
async def test_every_display_shows_the_same(
    call: Call, draw: Studio, palette: str, rotation: int
) -> None:
    await assert_same(call, draw, [inklet()], palette=palette, rotation=rotation)


async def test_the_padding_of_the_inklet_stays(call: Call, draw: Studio) -> None:
    group = await assert_same(call, draw, [inklet(layout={"padding": 12})])

    assert group["width"] == FRAME["width"]
    assert group["children"][0]["primitive"]["x_start"] == 12


@pytest.mark.parametrize("place", [(-90, -40), (700, 420)])
async def test_an_inklet_that_hangs_out_of_the_display(
    call: Call, draw: Studio, place: tuple[int, int]
) -> None:
    frame = {**FRAME, "x": place[0], "y": place[1]}

    await assert_same(call, draw, [inklet(frame=frame)])


async def test_a_frame_that_hides_pixels_does_not_change_the_elements(
    call: Call, draw: Studio, hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall = add_display(hass, "Hall")
    without = await converted(call, [inklet()], display={"deviceId": hall})
    before = await draw.picture([inklet()], deviceId=hall)
    await hide(studio, hall)

    group = await converted(call, [inklet()], display={"deviceId": hall})

    # The picture for this display got smaller, but not the dashboard.
    assert not same(before, await draw.picture([inklet()], deviceId=hall))
    assert group["children"][0]["primitive"] == without["children"][0]["primitive"]
    assert group["children"][1]["primitive"] == without["children"][1]["primitive"]


async def test_an_inklet_in_containers_with_a_place_of_their_own(
    call: Call, draw: Studio
) -> None:
    group = container("group", [inklet()], x=11, y=7, grouped=True)
    outer = container("outer", [group], x=30, y=20)

    result = await assert_same(call, draw, [outer])

    assert (result["x"], result["y"]) == (FRAME["x"], FRAME["y"])


BLOCK = {"kind": "primitive", "layoutRules": {"w": 30, "h": 20}}
NEIGHBOR = {**primitive("b", "rectangle"), **BLOCK}
GROWING = {**primitive("g", "ellipse"), "layoutRules": {"grow": 1, "h": 40}}


@pytest.mark.parametrize(
    ("rules", "own", "neighbor"),
    [
        (FLEX, {}, NEIGHBOR),
        ({**FLEX, "gap": 7, "padding": 5}, {"w": "50%", "h": 90}, NEIGHBOR),
        # Both take a share of the room, and the size of a group would count in it.
        (FLEX, {"grow": 1}, GROWING),
        ({**FLEX, "align": "stretch"}, {"shrink": 3}, GROWING),
        (COLUMN, {"grow": 2, "align_self": "end"}, NEIGHBOR),
        ({**GRID, "gap": 4}, {}, NEIGHBOR),
        ({**GRID, "columns": ["2fr", "1fr"]}, {"span": 2}, NEIGHBOR),
        (MASONRY, {}, NEIGHBOR),
        (MASONRY, {"aspect_ratio": 2}, NEIGHBOR),
    ],
)
async def test_an_inklet_that_a_container_arranges_keeps_its_place(
    call: Call, draw: Studio, rules: Item, own: Item, neighbor: Item
) -> None:
    item = inklet(layoutRules=own)
    box = automatic("auto", rules, [item, neighbor], width=350, height=260)
    before = await draw.frames([box])

    group = await assert_same(call, draw, [box])

    frames = await draw.frames(replaced([box], group))
    assert {key: frames[key] for key in before} == before
    assert group["layoutRules"].keys() >= own.keys()


SENSOR_CARD = widget_item(
    "sensor-card", sources={"entities": [{"id": "sensor.bath"}]}, frame=FRAME
)


async def test_real_data_becomes_fixed_values(
    call: Call, draw: Studio, hass: HomeAssistant
) -> None:
    attributes = {"unit_of_measurement": "°C", "friendly_name": "Bath"}
    hass.states.async_set("sensor.bath", "21.4", attributes)

    group = await assert_same(call, draw, [SENSOR_CARD])
    hass.states.async_set("sensor.bath", "35.0", attributes)

    assert any("21.4" in child["name"] for child in group["children"])
    before = await draw.picture([group])
    hass.states.async_remove("sensor.bath")
    assert same(before, await draw.picture([group]))


async def test_a_picture_stays_a_picture(call: Call) -> None:
    kind = '{"type": "dlimg", "url": "camera.door", "xsize": 40, "ysize": 30}'

    group = await converted(call, [inklet(kind)])

    picture = group["children"][1]
    assert picture["name"] == "Image 1"
    assert picture["primitive"]["url"] == "camera.door"
    assert picture["primitive"]["xsize"] == 40


async def test_a_source_that_is_unavailable_is_converted_as_it_is_drawn(
    call: Call, draw: Studio, hass: HomeAssistant
) -> None:
    hass.states.async_set("sensor.bath", "unavailable", {"friendly_name": "Bath"})

    await assert_same(call, draw, [SENSOR_CARD])


@pytest.mark.parametrize(
    "widget_id", ["sensor-card", "sensor-list", "gauge", "thermometer"]
)
@pytest.mark.parametrize(
    ("attribute", "shown"),
    [
        ("current_temperature", "20.5"),
        ("hvac_action", ""),
        ("access_token", ""),
        ("stream", ""),
        ("gone", ""),
    ],
)
async def test_an_attribute_becomes_fixed_values(  # noqa: PLR0913
    call: Call,
    draw: Studio,
    hass: HomeAssistant,
    *,
    widget_id: str,
    attribute: str,
    shown: str,
) -> None:
    attributes = {
        "current_temperature": 20.5,
        "hvac_action": "heating",
        "access_token": "s3cret",
        "stream": "/api/hls/s3cret/master_playlist.m3u8",
    }
    hass.states.async_set("climate.hall", "heat", attributes)
    picks = {"entities": [{"id": "climate.hall", "attribute": attribute}]}

    group = await assert_same(
        call, draw, [widget_item(widget_id, sources=picks, frame=FRAME)]
    )

    assert shown in str(group["children"])
    assert "s3cret" not in str(group)


# -- refusals ---------------------------------------------------------------


NEEDS_SOURCES = sorted(
    widget_id
    for widget_id in DEFAULT_REGISTRY.widget_types
    if is_awaiting_source(DEFAULT_REGISTRY.definition(widget_id), {})
)


@pytest.mark.parametrize("widget_id", NEEDS_SOURCES)
async def test_example_data_is_never_converted(call: Call, widget_id: str) -> None:
    error = await refused(call, [widget_item(widget_id, frame=FRAME)])

    assert error["code"] == "sources_missing"
    assert error["translation_placeholders"].keys() == {"name"}


async def test_a_card_with_only_its_second_line_is_not_converted(call: Call) -> None:
    picks = {"entities": [], "secondary": [{"id": "sensor.b"}]}

    error = await refused(call, [widget_item("sensor-card", sources=picks)])

    assert error["code"] == "sources_missing"


def picks_of(widget_id: str) -> dict[str, list[Item]]:
    """Return a choice for each source that Home Assistant does not know."""
    return {
        source["key"]: [{"id": f"sensor.gone_{source['key']}"}]
        for source in DEFAULT_REGISTRY.definition(widget_id)["sources"]
    }


@pytest.mark.parametrize(
    "widget_id",
    [widget_id for widget_id in NEEDS_SOURCES if picks_of(widget_id)],
)
async def test_a_source_that_is_gone_is_named(call: Call, widget_id: str) -> None:
    picks = picks_of(widget_id)
    error = await refused(
        call, [{**widget_item(widget_id, frame=FRAME, sources=picks), "name": "Bath"}]
    )

    assert error["code"] == "sources_missing"
    names = ", ".join(pick["id"] for [pick] in picks.values())
    assert error["translation_placeholders"] == {"name": "Bath", "sources": names}


async def test_only_what_is_gone_is_named(call: Call, hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.bath", "21.4")
    picks = {"entities": [{"id": "sensor.bath"}, {"id": "sensor.gone"}]}
    item = widget_item("sensor-list", sources=picks, frame=FRAME)

    error = await refused(call, [item])

    assert error["translation_placeholders"]["sources"] == "sensor.gone"


async def test_an_entity_in_a_field_that_is_gone_is_named(
    call: Call, hass: HomeAssistant
) -> None:
    hass.states.async_set("sensor.bath", "21.4")
    hass.states.async_set("sensor.bath_humidity", "unavailable")
    row = {"id": "sensor.bath", "value2": "sensor.bath_humidity"}
    gone = {**row, "value3": "sensor.gone"}

    await converted(call, [widget_item("table", sources={"rows": [row]}, frame=FRAME)])
    error = await refused(
        call, [widget_item("table", sources={"rows": [gone]}, frame=FRAME)]
    )

    assert error["code"] == "sources_missing"
    assert error["translation_placeholders"]["sources"] == "sensor.gone"


async def test_a_source_that_cannot_be_read_now_is_not_gone(
    call: Call, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fail(*_args: object, **_fields: object) -> None:
        raise ValueError("no luck")

    monkeypatch.setattr(DeviceEntitiesProvider, "async_fetch", fail)
    picks = {"device": [{"id": "printer"}]}

    await converted(call, [widget_item("device-card", sources=picks, frame=FRAME)])


async def test_a_template_that_a_group_cannot_have(call: Call) -> None:
    template = "{% if 1 == 1 %}{{ true }}{% endif %}"
    # It would fail, so the template is looked at before anything is drawn.
    error = await refused(call, [inklet("fails", expressions={"visible": template})])

    assert error["code"] == "cannot_be_stored"
    assert error["translation_placeholders"] == {
        "name": "Living room",
        "reason": "template",
        "field": "visible",
    }
    assert error["message"].count("Living room") == 1


async def test_a_conversion_that_takes_too_long_ends(
    call: Call, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(converted_widget, "MOST_SECONDS", 0)

    error = await refused(call, [inklet()])

    assert error["code"] == "too_slow"
    details = {"name": "Living room", "seconds": 0}
    assert error["translation_placeholders"] == details


@pytest.mark.parametrize(
    "item",
    [
        inklet("nothing"),
        inklet(hidden=True),
        inklet(expressions={"visible": "{{ 1 == 2 }}"}),
        widget_item("not-installed"),
    ],
)
async def test_an_inklet_that_draws_nothing(call: Call, item: Item) -> None:
    error = await refused(call, [item])

    assert error["code"] == "nothing_to_convert"


@pytest.mark.parametrize(
    ("kind", "message"), [("fails", "RuntimeError: no luck"), ("wrong", "Element 1")]
)
async def test_an_inklet_that_cannot_be_drawn(
    call: Call, kind: str, message: str
) -> None:
    error = await refused(call, [inklet(kind)])

    assert error["code"] == "preview_failed"
    assert message in error["message"]


async def test_as_many_elements_as_a_dashboard_can_have(call: Call) -> None:
    others = [primitive(f"p{number}", "circle") for number in range(5)]

    group = await converted(call, [*others, inklet("many250")])
    error = await refused(call, [*others, inklet("many251")])

    assert len(group["children"]) == 250
    assert error["code"] == "too_many_elements"
    details = {"name": "Living room", "count": 251, "room": 250}
    assert error["translation_placeholders"] == details
    assert error["message"] == (
        "Living room: it has 251 elements, but there is room for 250"
    )


async def test_an_element_that_is_too_large_is_named(call: Call) -> None:
    error = await refused(
        call, [inklet('{"type": "text", "value": "12:30", "size": 300}')]
    )

    assert error["code"] == error["translation_key"] == "cannot_be_stored"
    assert error["translation_placeholders"] == {
        "name": "Living room",
        "reason": "out_of_range",
        "element": "text",
        "field": "size",
        "value": 300,
        "minimum": 6,
        "maximum": 256,
    }


@pytest.mark.parametrize(
    ("kind", "details"),
    [
        ('{"type": "diagram", "height": 50}', {"reason": "unknown_type"}),
        (
            '{"type": "plot", "x_start": 110, "data": [{"entity": "sensor.bath"}]}',
            {"reason": "live_data", "element": "plot"},
        ),
        (
            '{"type": "circle", "radius": 9, "pattern": "dots"}',
            {"reason": "looks_different", "field": "pattern"},
        ),
        (
            '{"type": "dlimg", "url": "camera.door", "xsize": 9, "ysize": 9, "fit": 1}',
            {"reason": "looks_different", "field": "fit"},
        ),
    ],
)
async def test_what_studio_does_not_have_is_named(
    call: Call, kind: str, details: dict[str, str]
) -> None:
    error = await refused(call, [inklet(kind)])

    assert error["code"] == "cannot_be_stored"
    assert details.items() <= error["translation_placeholders"].items()


async def test_a_field_without_an_effect_does_not_matter(
    call: Call, draw: Studio
) -> None:
    kind = '{"type": "text", "value": "Hello", "valign_self": "center"}'

    await assert_same(call, draw, [inklet(kind)])


async def test_containers_cannot_be_nested_deeper(call: Call) -> None:
    nested = inklet()
    for number in range(7):
        nested = container(f"c{number}", [nested])
    await converted(call, [nested])

    error = await refused(call, [container("c7", [nested])])

    assert error["code"] == "cannot_be_stored"
    details = {"name": "Living room", "reason": "too_deep", "maximum": 8}
    assert error["translation_placeholders"] == details


async def test_what_cannot_be_converted_at_all(call: Call) -> None:
    broken = await call("convert_widget", dashboard={}, item_id="w")
    missing = await call("convert_widget", dashboard=dashboard([]), item_id="w")
    basic = dashboard([{**inklet(), "region": "a"}]) | {
        "mode": "basic",
        "layout": {"columns": 1, "rows": 1, "regions": []},
    }
    in_basic = await call("convert_widget", dashboard=basic, item_id="w")

    assert broken["error"]["code"] == "invalid_dashboard"
    assert missing["error"]["code"] == "not_found"
    assert in_basic["error"]["code"] == "invalid_dashboard"


async def test_only_administrators_can_convert(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    hass_ws_client: Any,
    hass_admin_user: Any,
) -> None:
    hass_admin_user.groups = []
    client = await hass_ws_client()
    await client.send_json_auto_id(
        {
            "type": "opendisplay_studio/convert_widget",
            "dashboard": dashboard([inklet()]),
            "item_id": "w",
        }
    )

    response = await client.receive_json()

    assert response["error"]["code"] == "unauthorized"
