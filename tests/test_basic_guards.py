"""A basic layout has to fit its display, and a dashboard keeps its mode."""

from __future__ import annotations

import random
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.basic_layout import DEFAULT_GAP, MAX_GAP
from custom_components.opendisplay_studio.const import STORAGE_KEY, STORAGE_VERSION
from custom_components.opendisplay_studio.dashboards import (
    DashboardStore,
    DashboardValidationError,
    validate_dashboard,
)
from custom_components.opendisplay_studio.validation import LayoutDoesNotFitError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_basic_layout import basic, in_region, region, two_by_two, validated
from .test_items import dashboard

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

DOES_NOT_FIT = "layout_does_not_fit"
MODE_IS_FIXED = "mode_is_fixed"


def cells(columns: int, rows: int, gap: int = DEFAULT_GAP) -> dict[str, Any]:
    """A layout with a region for each cell."""
    return {
        "columns": columns,
        "rows": rows,
        "gap": gap,
        "regions": [
            region(f"r{row}-{column}", row, column)
            for row in range(rows)
            for column in range(columns)
        ],
    }


def on_display(value: dict[str, Any], **display: Any) -> dict[str, Any]:
    return {**value, "display": {**value["display"], **display}}


def too_big() -> dict[str, Any]:
    """The 11 gaps alone need 704 of the 200 pixels."""
    layout = cells(12, 1, 64)
    return on_display(basic([in_region("r0-11")], layout), width=200, height=200)


def stored_as(value: dict[str, Any], dashboard_id: str = "old") -> dict[str, Any]:
    return {**value, "id": dashboard_id, "createdAt": "then", "updatedAt": "then"}


type Load = Callable[..., Coroutine[Any, Any, DashboardStore]]


@pytest.fixture
def load(
    hass: HomeAssistant, storage: dict[str, Any], studio: OpenDisplayStudioData
) -> Load:
    """Start with the given records in the storage, as after a restart."""

    async def start(*records: Any) -> DashboardStore:
        storage[STORAGE_KEY] = {
            "version": STORAGE_VERSION,
            "key": STORAGE_KEY,
            "data": {"dashboards": list(records)},
        }
        studio.dashboards = DashboardStore(hass, DEFAULT_REGISTRY)
        await studio.dashboards.async_load()
        return studio.dashboards

    return start


@pytest.mark.parametrize("line", ["columns", "rows"])
@pytest.mark.parametrize("padding", [0, 40])
def test_a_layout_needs_a_pixel_for_each_line_besides_the_gaps(
    line: str, padding: int
) -> None:
    layout = cells(12, 1, 10) if line == "columns" else cells(1, 12, 10)
    side = "width" if line == "columns" else "height"
    needed = 12 + 11 * 10 + 2 * padding
    value = on_display(basic([], layout), width=800, height=800, padding=padding)

    fitting = on_display(value, **{side: needed})
    assert validated(fitting)["layout"] == layout
    with pytest.raises(LayoutDoesNotFitError, match=f"{line}.*gap.*padding"):
        validated(on_display(value, **{side: needed - 1}))


def test_empty_regions_count_too() -> None:
    value = too_big()
    value["items"] = []

    with pytest.raises(LayoutDoesNotFitError):
        validated(value)


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
def test_the_rotation_does_not_matter_because_the_canvas_is_turned_already(
    rotation: int,
) -> None:
    wide = on_display(
        basic([], cells(12, 1, 20)), width=400, height=64, rotation=rotation
    )

    assert validated(wide)["display"]["rotation"] == rotation
    with pytest.raises(LayoutDoesNotFitError):
        validated(on_display(wide, width=64, height=400))


def random_layout(rng: random.Random) -> dict[str, Any]:
    """A grid of any size, cut into random rectangles."""
    columns, rows = rng.randint(1, 12), rng.randint(1, 12)
    free = {(row, column) for row in range(rows) for column in range(columns)}
    regions: list[dict[str, Any]] = []
    while free:
        row, column = min(free)
        width = rng.randint(1, 4)
        while any((row, column + offset) not in free for offset in range(width)):
            width -= 1
        height = rng.randint(1, 4)
        height = min(height, rows - row)
        taken = {
            (row + down, column + right)
            for down in range(height)
            for right in range(width)
        }
        free -= taken
        regions.append(region(f"g{len(regions)}", row, column, height, width))
    gap = rng.choice([0, 1, DEFAULT_GAP, rng.randint(0, MAX_GAP), MAX_GAP])
    return {"columns": columns, "rows": rows, "gap": gap, "regions": regions}


def test_whatever_is_accepted_fills_its_display_and_is_valid_after_a_reload() -> None:
    rng = random.Random(16)  # noqa: S311
    accepted = refused = 0
    for _ in range(600):
        layout = random_layout(rng)
        width, height = rng.randint(64, 900), rng.randint(64, 900)
        padding = rng.randint(0, (min(width, height) - 1) // 2)
        items = [in_region(entry["id"]) for entry in layout["regions"]]
        value = on_display(
            basic(items, layout), width=width, height=height, padding=padding
        )
        try:
            result = validated(value)
        except LayoutDoesNotFitError:
            refused += 1
            continue
        accepted += 1
        assert validate_dashboard(result, DEFAULT_REGISTRY, stored=True) == result
        assert validated(result) == result
        frames = [item["frame"] for item in result["items"]]
        assert min(frame["x"] for frame in frames) == padding
        assert min(frame["y"] for frame in frames) == padding
        assert max(f["x"] + f["width"] for f in frames) == width - padding
        assert max(f["y"] + f["height"] for f in frames) == height - padding
    assert accepted > 100
    assert refused > 100


def test_the_frames_of_a_bigger_display_do_not_keep_it_from_becoming_smaller() -> None:
    big = validated(on_display(basic([in_region("a")]), width=2000, height=1200))

    small = validated(on_display(big, width=296, height=160))

    assert small["items"][0]["frame"] == {"x": 0, "y": 0, "width": 144, "height": 76}


async def test_a_new_dashboard_that_does_not_fit_is_not_stored(
    call: Any, studio: OpenDisplayStudioData
) -> None:
    response = await call("create_dashboard", dashboard=too_big())

    assert response["error"]["code"] == DOES_NOT_FIT
    assert "200 px" in response["error"]["message"]
    assert studio.dashboards.list() == []
    assert studio.dashboards.broken() == []


@pytest.mark.parametrize(
    "change",
    [
        lambda value: {**value, "layout": two_by_two(gap=64)},
        lambda value: on_display(value, padding=30),
        lambda value: on_display(value, width=64, height=800),
    ],
    ids=["gap", "padding", "size"],
)
async def test_a_change_that_no_longer_fits_keeps_the_stored_dashboard(
    call: Any, studio: OpenDisplayStudioData, change: Any
) -> None:
    value = on_display(basic([in_region("a")]), width=65, height=65)
    # The two columns and the gap need every pixel.
    value["layout"]["gap"] = 63
    created = (await call("create_dashboard", dashboard=value))["result"]["dashboard"]

    response = await call(
        "update_dashboard", dashboard_id=created["id"], dashboard=change(created)
    )

    assert response["error"]["code"] == DOES_NOT_FIT
    assert studio.dashboards.get(created["id"]) == created


@pytest.mark.parametrize("command", ["compose_preview", "export_dashboard"])
async def test_the_editor_is_told_before_it_saves(call: Any, command: str) -> None:
    response = await call(command, dashboard=too_big())

    assert response["error"]["code"] == DOES_NOT_FIT


def as_file(value: dict[str, Any]) -> dict[str, Any]:
    design = {key: value[key] for key in ("name", "mode", "layout", "display", "items")}
    return {"format": "opendisplay-studio-dashboard", "version": 2, "dashboard": design}


async def test_a_file_that_does_not_fit_its_own_display_is_refused(call: Any) -> None:
    response = await call("read_dashboard_file", file=as_file(too_big()))

    assert response["error"]["code"] == DOES_NOT_FIT


async def test_a_file_is_refused_when_it_does_not_fit_the_open_dashboard(
    call: Any,
) -> None:
    fitting = on_display(
        basic([in_region("r0-11")], cells(12, 1, 64)), width=1600, height=480
    )
    small = on_display(fitting, width=200, height=200)["display"]

    into_same = await call(
        "prepare_import",
        file=as_file(fitting),
        mode="basic",
        display=fitting["display"],
    )
    into_small = await call(
        "prepare_import", file=as_file(fitting), mode="basic", display=small
    )

    assert into_same["success"], into_same
    assert into_small["error"]["code"] == DOES_NOT_FIT


async def test_a_stored_one_that_does_not_fit_is_kept_as_broken(
    load: Load, call: Any
) -> None:
    frame = {"x": 715, "y": 0, "width": 1, "height": 200}
    record = stored_as({**too_big(), "items": [in_region("r0-11", frame=frame)]})
    dashboards = await load(record)

    assert [entry["id"] for entry in dashboards.broken()] == ["old"]
    assert dashboards.broken_record("old") == record

    refused = await call("update_dashboard", dashboard_id="old", dashboard=record)
    assert refused["error"]["code"] == DOES_NOT_FIT
    repaired = {**record, "layout": {**record["layout"], "gap": 4}}
    saved = await call("update_dashboard", dashboard_id="old", dashboard=repaired)
    assert saved["success"], saved
    assert dashboards.broken() == []


async def test_a_stored_one_that_reaches_over_the_edge_goes_on_working(
    load: Load,
) -> None:
    """Its frames are in the range, so it could be used until now."""
    frame = {"x": 231, "y": 0, "width": 1, "height": 200}
    value = basic([in_region("r0-11", frame=frame)], cells(12, 1, 20))
    record = stored_as(on_display(value, width=200, height=200))
    dashboards = await load(record)

    assert dashboards.broken() == []
    stored = dashboards.get("old")
    assert stored is not None
    assert stored["items"][0]["frame"] == frame


ADVANCED = dashboard([])
BASIC = basic([in_region("a")])


@pytest.mark.parametrize(
    ("before", "after"),
    [(ADVANCED, BASIC), (BASIC, ADVANCED)],
    ids=["advanced to basic", "basic to advanced"],
)
async def test_a_dashboard_keeps_its_mode(
    call: Any, studio: OpenDisplayStudioData, before: Any, after: Any
) -> None:
    created = await call("create_dashboard", dashboard=before)
    stored = created["result"]["dashboard"]
    changed = {**after, "updatedAt": stored["updatedAt"]}

    response = await call(
        "update_dashboard", dashboard_id=stored["id"], dashboard=changed
    )

    assert response["error"]["code"] == MODE_IS_FIXED
    assert studio.dashboards.get(stored["id"]) == stored


async def test_a_mode_that_is_left_out_means_advanced(call: Any) -> None:
    created = await call("create_dashboard", dashboard=BASIC)
    stored = created["result"]["dashboard"]
    changed = {**ADVANCED, "updatedAt": stored["updatedAt"]}
    changed.pop("mode", None)

    response = await call(
        "update_dashboard", dashboard_id=stored["id"], dashboard=changed
    )

    assert response["error"]["code"] == MODE_IS_FIXED


@pytest.mark.parametrize(
    ("record", "after", "code"),
    [
        ({**ADVANCED, "name": ""}, BASIC, MODE_IS_FIXED),
        ({**ADVANCED, "name": "", "mode": "advanced"}, BASIC, MODE_IS_FIXED),
        ({**BASIC, "name": ""}, ADVANCED, MODE_IS_FIXED),
        ({**BASIC, "name": ""}, BASIC, None),
        # Nothing tells what this one was.
        ({**ADVANCED, "mode": ["basic"]}, BASIC, None),
    ],
    ids=["no mode", "advanced", "basic", "same mode", "damaged mode"],
)
async def test_a_broken_dashboard_keeps_its_mode_too(
    load: Load,
    call: Any,
    record: dict[str, Any],
    after: dict[str, Any],
    code: str | None,
) -> None:
    record = stored_as(record)
    dashboards = await load(deepcopy(record))
    assert dashboards.is_broken("old")

    response = await call(
        "update_dashboard",
        dashboard_id="old",
        dashboard={**after, "updatedAt": "then"},
    )

    assert response.get("error", {}).get("code") == code
    if code is not None:
        assert dashboards.broken_record("old") == record


async def test_the_newer_version_is_told_before_the_mode(call: Any) -> None:
    created = await call("create_dashboard", dashboard=ADVANCED)
    stored = created["result"]["dashboard"]

    response = await call(
        "update_dashboard",
        dashboard_id=stored["id"],
        dashboard={**BASIC, "updatedAt": "earlier"},
    )

    assert response["error"]["code"] == "dashboard_changed"


def test_a_layout_that_does_not_fit_is_a_validation_error() -> None:
    assert issubclass(LayoutDoesNotFitError, DashboardValidationError)
