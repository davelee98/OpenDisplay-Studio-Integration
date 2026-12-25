"""A basic dashboard can be copied as an advanced one, which looks exactly the same."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.dashboards import (
    MAX_DASHBOARDS,
    validate_dashboard,
)
from custom_components.opendisplay_studio.versions import storage_key
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_basic_layout import basic, region, two_by_two
from .test_items import dashboard as dashboard_with
from .test_items import text
from .test_output_matches_preview import (
    HEIGHT,
    WIDTH,
    received_by_the_display,
    same_picture,
    shown_in_the_editor,
)
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

UNEVEN = {
    "columns": 5,
    "rows": 3,
    "gap": 7,
    "regions": [
        region("a", 0, 0, 2, 2),
        region("b", 0, 2, 1, 3),
        region("c", 1, 2, 2, 1),
        region("d", 1, 3, 1, 2),
        region("e", 2, 0, 1, 2),
        region("f", 2, 3, 1, 2),
    ],
}
ONE_REGION = {
    "columns": 3,
    "rows": 2,
    "gap": 0,
    "regions": [region("a", 0, 0, 2, 3)],
}
# Regions that are smaller than what their widgets need, with a gap as large as a cell.
CRAMPED = {
    "columns": 12,
    "rows": 6,
    "gap": 20,
    "regions": [
        region("a", 0, 0, 6, 1),
        region("b", 0, 1, 3, 6),
        region("c", 3, 1, 3, 6),
        region("d", 0, 7, 6, 5),
    ],
}
# A line of the grid that was moved, and a region that was split twice.
MOVED_AND_SPLIT = {
    "columns": 2,
    "rows": 2,
    "gap": 7,
    "columnSizes": [2, 3],
    "rowSizes": [5, 4],
    "regions": [region("a", 0, 0, 2, 1), region("b", 0, 1), region("c", 1, 1)],
    "splits": [
        {"region": "a", "newRegion": "d", "direction": "rows", "sizes": [2, 1]},
        {"region": "a", "newRegion": "e", "direction": "columns", "sizes": [1, 1]},
    ],
}
# A cell of a grid with equal lines, which was split and its line moved.
ONE_SPLIT = two_by_two(
    splits=[{"region": "b", "newRegion": "e", "direction": "columns", "sizes": [7, 4]}]
)


def in_region(region_id: str, widget_type: str, **fields: Any) -> dict[str, Any]:
    options = fields.pop("options", None)
    item = widget_item(widget_type, item_id=f"w-{region_id}", options=options)
    return {**item, "name": f"{widget_type}_1", "region": region_id, **fields}


def widgets(*region_ids: str) -> list[dict[str, Any]]:
    """Return a few different widgets; the package of one is not installed."""
    items = {
        "a": in_region("a", "sensor-card", layout={"padding": 6}),
        "b": in_region("b", "not-installed", options={"kept": [1, {"as": "is"}]}),
        "c": in_region("c", "gauge", expressions={"visible": "{{ 1 == 1 }}"}),
        "d": in_region("d", "sensor-card", hidden=True),
        "e": in_region("e", "thermometer", locked=True),
    }
    return [items[region_id] for region_id in region_ids]


def kitchen(
    layout: dict[str, Any], items: list[dict[str, Any]], **display: Any
) -> dict[str, Any]:
    value = basic(items, layout)
    size = {"width": WIDTH, "height": HEIGHT, "palette": "bwry"}
    return {
        **value,
        "name": "Kitchen",
        "status": "ready",
        "language": "de",
        "display": {**value["display"], **size, **display},
    }


async def create(
    call: Call, value: dict[str, Any], *, as_advanced: bool = False
) -> dict[str, Any]:
    response = await call("create_dashboard", dashboard=value, as_advanced=as_advanced)
    assert response["success"], response
    created: dict[str, Any] = response["result"]["dashboard"]
    return created


def duplicate(original: dict[str, Any]) -> dict[str, Any]:
    """Return what the panel sends for a copy of a dashboard."""
    return {**original, "id": "", "name": "Kitchen copy", "status": "draft"}


LAYOUTS = {
    "two by two": (two_by_two(), "abcd", {}),
    "uneven": (UNEVEN, "abcde", {"padding": 13, "background": "yellow"}),
    "one region": (ONE_REGION, "a", {"padding": 5, "palette": "bwr"}),
    "cramped": (CRAMPED, "abcd", {"padding": 3, "palette": "grayscale4"}),
    "moved and split": (MOVED_AND_SPLIT, "abcde", {"padding": 3}),
    "one split": (ONE_SPLIT, "abcde", {"padding": 11, "palette": "bwr"}),
}


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
@pytest.mark.parametrize("name", LAYOUTS)
async def test_the_copy_has_the_same_pixels(
    hass: HomeAssistant, call: Call, name: str, rotation: int
) -> None:
    layout, regions, display = LAYOUTS[name]
    value = kitchen(layout, widgets(*regions), rotation=rotation, **display)
    original = await create(call, value)

    copy = await create(call, duplicate(original), as_advanced=True)

    assert (original["mode"], copy["mode"]) == ("basic", "advanced")
    shown = await shown_in_the_editor(hass, copy)
    assert len(shown.getcolors(WIDTH * HEIGHT) or []) > 1, "nothing is drawn"
    assert same_picture(shown, await shown_in_the_editor(hass, original))
    assert same_picture(
        await received_by_the_display(hass, copy),
        await received_by_the_display(hass, original),
    )


async def test_the_copy_differs_only_in_the_editor_it_is_for(call: Call) -> None:
    value = kitchen(
        UNEVEN,
        widgets(*"abcde"),
        padding=13,
        rotation=270,
        deviceId="d" * 32,
        profileId="custom",
        snapSize=4,
        mediaAsDesigned=True,
    )
    original = await create(call, value)

    copy = await create(call, duplicate(original), as_advanced=True)

    grid = {"layout", "id", "createdAt", "updatedAt"}
    expected = {key: value for key, value in original.items() if key not in grid}
    items = [
        {key: value for key, value in item.items() if key != "region"}
        for item in original["items"]
    ]
    assert {key: value for key, value in copy.items() if key not in grid} == {
        **expected,
        "mode": "advanced",
        "name": "Kitchen copy",
        "status": "draft",
        "items": items,
    }
    assert "layout" not in copy
    assert copy["id"] not in ("", original["id"])


async def test_the_backend_decides_the_frames(call: Call) -> None:
    value = kitchen(two_by_two(), widgets("a", "b"))
    for item in value["items"]:
        item["frame"] = {"x": 3, "y": 3, "width": 10, "height": 10}

    copy = await create(call, value, as_advanced=True)

    assert copy["items"][1]["frame"] == {"x": 184, "y": 0, "width": 176, "height": 88}


async def test_empty_regions_leave_nothing_behind(call: Call) -> None:
    copy = await create(call, kitchen(UNEVEN, widgets("c")), as_advanced=True)
    empty = await create(call, kitchen(UNEVEN, []), as_advanced=True)

    assert [item["id"] for item in copy["items"]] == ["w-c"]
    assert empty["items"] == []


async def test_the_original_stays_and_neither_has_an_earlier_version(
    call: Call, storage: dict[str, Any]
) -> None:
    original = await create(call, kitchen(two_by_two(), widgets("a")))

    copy = await create(call, duplicate(original), as_advanced=True)

    dashboards = (await call("bootstrap"))["result"]["dashboards"]
    assert original in dashboards
    for dashboard in (original, copy):
        assert storage_key(dashboard["id"]) not in storage


async def test_the_copy_is_valid_as_it_is_stored(call: Call) -> None:
    copy = await create(call, kitchen(CRAMPED, widgets(*"abcd")), as_advanced=True)

    assert validate_dashboard(copy, DEFAULT_REGISTRY) == copy


async def test_an_advanced_dashboard_stays_as_it_is(call: Call) -> None:
    value = dashboard_with([text()])

    plain = await create(call, value)
    copy = await create(call, value, as_advanced=True)

    assert copy["items"] == plain["items"]
    assert copy["mode"] == "advanced"


async def test_a_dashboard_that_cannot_be_used_is_not_copied(call: Call) -> None:
    value = kitchen(two_by_two(), widgets("a"))
    value["layout"]["regions"].pop()

    response = await call("create_dashboard", dashboard=value, as_advanced=True)

    assert response["error"]["code"] == "invalid_dashboard"
    assert "cover every cell" in response["error"]["message"]
    assert (await call("bootstrap"))["result"]["dashboards"] == []


async def test_a_copy_counts_as_a_dashboard(call: Call) -> None:
    value = kitchen(two_by_two(), [])
    for _ in range(MAX_DASHBOARDS):
        await create(call, value)

    response = await call("create_dashboard", dashboard=value, as_advanced=True)

    assert response["error"]["message"] == "dashboard limit reached"
