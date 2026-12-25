"""Columns and rows of a basic layout can have sizes, and a region can be split."""

from __future__ import annotations

import json
import random
from copy import deepcopy
from itertools import combinations
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.basic_layout import (
    MAX_LINES,
    region_frames,
    validate_layout,
)
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.render_warnings import WarningCode
from custom_components.opendisplay_studio.validation import (
    DashboardValidationError,
    LayoutDoesNotFitError,
)

from .test_basic_guards import random_layout
from .test_basic_layout import basic, in_region, region, two_by_two, validated
from .test_change_display import changed, items_of
from .test_dashboard_file_versions import stored_yaml
from .test_dashboard_yaml import refusal
from .test_output_matches_preview import same_picture, shown_in_the_editor
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Layout = dict[str, Any]
    type Frame = dict[str, int]

SCREEN = {"width": 800, "height": 480, "padding": 0}
# What the backend answers for a few layouts, also for `dev-layout.test.ts`. The numbers
# of the grids without sizes and splits are those of Studio before it knew these.
FRAMES = json.loads(
    (Path(__file__).parent / "fixtures" / "basic_frames.json").read_text("utf-8")
)


def split(
    region_id: str, new_id: str, direction: str = "columns", sizes: Any = (1, 1)
) -> dict[str, Any]:
    return {
        "region": region_id,
        "newRegion": new_id,
        "direction": direction,
        "sizes": list(sizes),
    }


def corners(frame: Frame) -> tuple[int, ...]:
    return tuple(frame[key] for key in ("x", "y", "width", "height"))


def frames_of(layout: Layout, **display: int) -> dict[str, tuple[int, ...]]:
    """Return x, y, width and height of each region of a layout that is checked."""
    frames = region_frames(validate_layout(layout), {**SCREEN, **display})
    return {region_id: corners(frame) for region_id, frame in frames.items()}


class TestFrames:
    def test_the_columns_and_rows_share_the_display_by_their_sizes(self) -> None:
        layout = two_by_two(columnSizes=[1, 3], rowSizes=[2, 1])

        # The gaps leave 792 pixels for 4 shares and 472 for 3.
        assert frames_of(layout) == {
            "a": (0, 0, 198, 315),
            "b": (206, 0, 594, 315),
            "c": (0, 323, 198, 157),
            "d": (206, 323, 594, 157),
        }

    def test_a_split_cuts_only_its_region_and_a_part_can_be_cut_again(self) -> None:
        layout = two_by_two(splits=[split("b", "e"), split("e", "f", "rows", (1, 2))])

        assert frames_of(layout) == {
            "a": (0, 0, 396, 236),
            "b": (404, 0, 194, 236),
            "c": (0, 244, 396, 236),
            "d": (404, 244, 396, 236),
            "e": (606, 0, 194, 76),
            "f": (606, 84, 194, 152),
        }

    def test_a_split_takes_the_place_its_region_has_by_then(self) -> None:
        in_order = two_by_two(splits=[split("a", "e"), split("a", "f")])

        frames = frames_of(in_order, width=808)

        # 196 of 400 pixels, and then 94 of those 196.
        assert [frames[name][0] for name in "afe"] == [0, 102, 204]
        assert [frames[name][2] for name in "afe"] == [94, 94, 196]

    def test_the_regions_of_the_splits_come_after_the_others(self) -> None:
        layout = two_by_two(splits=[split("a", "z"), split("z", "0")])

        assert list(frames_of(layout)) == [*"abcd", "z", "0"]

    @pytest.mark.parametrize("case", FRAMES, ids=lambda case: case["name"])
    async def test_the_panel_gets_the_cells_regions_and_dividers(
        self, call: Call, case: dict[str, Any]
    ) -> None:
        response = await call("layout_frames", **case["display"], layout=case["layout"])

        result = response["result"]
        assert [list(corners(cell)) for cell in result["cells"]] == case["cells"]
        regions = [(entry["id"], list(corners(entry))) for entry in result["regions"]]
        assert regions == list(case["regions"].items())
        for divider in result["dividers"]:
            divider["pieces"] = [list(corners(piece)) for piece in divider["pieces"]]
        assert result["dividers"] == case["dividers"]


def with_sizes_and_splits(layout: Layout, rng: random.Random) -> Layout:
    """Move the lines of a layout, and split some of its regions and their parts."""
    layout = deepcopy(layout)
    for key, count in (("columnSizes", "columns"), ("rowSizes", "rows")):
        if rng.random() < 0.7:
            largest = rng.choice([3, 20, 100_000])
            layout[key] = [rng.randint(1, largest) for _ in range(layout[count])]
    ids = [entry["id"] for entry in layout["regions"]]
    splits = []
    for number in range(rng.randint(0, 5)):
        # Often the part made last, so that some splits lie deep inside each other.
        whole = ids[-1] if rng.random() < 0.5 else rng.choice(ids)
        sizes = [rng.randint(1, 9), rng.randint(1, 9)]
        direction = rng.choice(["columns", "rows"])
        splits.append(split(whole, f"part-{number}", direction, sizes))
        ids.append(f"part-{number}")
    return {**layout, "splits": splits} if splits else layout


def check_tiling(layout: Layout, display: dict[str, int]) -> None:
    """
    Check that nothing overlaps, sticks out or is empty and that every gap is the same.

    With the gap added at its right and bottom, each region has to touch the next one.
    So these boxes must fill the area, which is that much larger, without an overlap.
    """
    gap, padding = layout["gap"], display["padding"]
    right, bottom = display["width"] - padding, display["height"] - padding
    boxes = []
    for frame in region_frames(layout, display).values():
        x, y, width, height = corners(frame)
        assert padding <= x < x + width <= right
        assert padding <= y < y + height <= bottom
        boxes.append((x, y, x + width + gap, y + height + gap))
    for one, other in combinations(boxes, 2):
        assert (
            one[2] <= other[0]
            or other[2] <= one[0]
            or one[3] <= other[1]
            or other[3] <= one[1]
        )
    filled = sum((box[2] - box[0]) * (box[3] - box[1]) for box in boxes)
    assert filled == (right + gap - padding) * (bottom + gap - padding)


def check_random_layouts(count: int, seed: int) -> tuple[int, int]:
    """Return how many random layouts were accepted, and how many refused."""
    rng = random.Random(seed)  # noqa: S311
    accepted = refused = 0
    for _ in range(count):
        layout = with_sizes_and_splits(random_layout(rng), rng)
        if not layout.keys() & {"columnSizes", "rowSizes", "splits"}:
            continue
        assert validate_layout(layout) == layout
        width, height = rng.randint(64, 1200), rng.randint(64, 1200)
        padding = rng.choice([0, rng.randint(0, min(width, height) // 4)])
        display = {"width": width, "height": height, "padding": padding}
        try:
            check_tiling(layout, display)
        except LayoutDoesNotFitError:
            refused += 1
        else:
            accepted += 1
    return accepted, refused


class TestRandomLayouts:
    def test_an_accepted_layout_fills_the_display_with_equal_gaps(self) -> None:
        accepted, refused = check_random_layouts(3000, seed=1615)

        assert accepted > 500
        assert refused > 500

    def test_equal_sizes_are_the_same_as_none(self) -> None:
        rng = random.Random(1616)  # noqa: S311
        compared = 0
        for _ in range(500):
            layout = random_layout(rng)
            size = rng.choice([1, 7, 27_720, 100_000])
            equal = {
                **layout,
                "columnSizes": [size] * layout["columns"],
                "rowSizes": [size] * layout["rows"],
            }
            display = {
                "width": rng.randint(64, 4096),
                "height": rng.randint(64, 4096),
                "padding": rng.randint(0, 31),
            }
            try:
                frames = region_frames(equal, display)
            except LayoutDoesNotFitError:
                continue
            compared += 1
            assert frames == region_frames(layout, display)
        assert compared > 400


@pytest.mark.usefixtures("studio")
async def test_equal_sizes_and_no_splits_give_the_same_picture(
    hass: HomeAssistant,
) -> None:
    items = [in_region("a"), in_region("d")]
    plain = validated(basic(items))
    equal = two_by_two(columnSizes=[5, 5], rowSizes=[1, 1], splits=[])

    written = validated(basic(items, equal))

    assert written["layout"] == equal
    assert same_picture(
        await shown_in_the_editor(hass, written), await shown_in_the_editor(hass, plain)
    )


@pytest.mark.usefixtures("studio")
async def test_a_widget_in_a_half_that_is_too_small_has_the_usual_warning(
    hass: HomeAssistant,
) -> None:
    calendar = widget_item("calendar", item_id="calendar")
    item = {**calendar, "region": "a"}
    layout = two_by_two(splits=[split("a", "e")])

    async def codes(value: dict[str, Any]) -> list[WarningCode]:
        rendered = await async_render_dashboard(hass, value, for_device=False)
        return [warning.code for warning in rendered.compiled.warnings]

    whole = await codes(validated(basic([item])))
    half = await codes(validated(basic([item], layout)))

    assert WarningCode.BELOW_MINIMUM_SIZE not in whole
    assert WarningCode.BELOW_MINIMUM_SIZE in half


class TestValidation:
    def test_a_layout_is_kept_as_it_was_written(self) -> None:
        layout = two_by_two(
            columnSizes=[2, 2], rowSizes=[100_000, 1], splits=[split("a", "e")]
        )

        assert validate_layout(layout) == layout
        assert validate_layout(two_by_two()).keys() == two_by_two().keys()

    @pytest.mark.parametrize(
        ("changes", "message"),
        [
            ({"columnSizes": None}, "layout.columnSizes must be a list with 2"),
            ({"columnSizes": [1]}, "layout.columnSizes must be a list with 2"),
            ({"rowSizes": [1, 2, 3]}, "layout.rowSizes must be a list with 2"),
            ({"rowSizes": [1, 0]}, "layout.rowSizes[1] must be between 1 and 100000"),
            ({"columnSizes": [100_001, 1]}, "layout.columnSizes[0] must be between"),
            ({"columnSizes": [1.5, 1]}, "layout.columnSizes[0] must be an integer"),
            ({"columnSizes": [True, 1]}, "layout.columnSizes[0] must be an integer"),
            ({"splits": None}, "layout.splits must be a list"),
            ({"splits": ["a"]}, "layout.splits[0] must be an object"),
        ],
    )
    def test_wrong_sizes_and_splits_are_named(
        self, changes: dict[str, Any], message: str
    ) -> None:
        with pytest.raises(DashboardValidationError) as raised:
            validate_layout(two_by_two(**changes))

        assert str(raised.value).startswith(message)

    @pytest.mark.parametrize(
        ("change", "message"),
        [
            ({"region": "nowhere"}, "region must be a region of the layout"),
            # The part that this very split makes.
            ({"region": "f"}, "region must be a region of the layout"),
            ({"region": None}, "region must be a string"),
            ({"newRegion": "b"}, "newRegion must be an id that no other region has"),
            ({"newRegion": "e"}, "newRegion must be an id that no other region has"),
            ({"newRegion": " "}, "newRegion must contain"),
            ({"direction": "across"}, "direction must be columns or rows"),
            ({"direction": ["rows"]}, "direction must be columns or rows"),
            ({"sizes": None}, "sizes must be a list with 2"),
            ({"sizes": [1, 1, 1]}, "sizes must be a list with 2"),
            ({"sizes": [1, -1]}, "sizes[1] must be between 1 and 100000"),
        ],
    )
    def test_a_wrong_split_is_named_by_its_place(
        self, change: dict[str, Any], message: str
    ) -> None:
        wrong = {**split("a", "f"), **change}

        with pytest.raises(DashboardValidationError) as raised:
            validate_layout(two_by_two(splits=[split("a", "e"), wrong]))

        assert str(raised.value).startswith(f"layout.splits[1].{message}")

    def test_there_are_at_most_as_many_splits_as_cells(self) -> None:
        most = MAX_LINES * MAX_LINES
        splits = [split("a", f"part-{number}") for number in range(most + 1)]

        assert validate_layout(two_by_two(splits=splits[:most]))
        with pytest.raises(DashboardValidationError, match="at most 144"):
            validate_layout(two_by_two(splits=splits))


class TestRoom:
    @pytest.mark.parametrize(
        ("changes", "reason"),
        [
            ({"columnSizes": [1, 2000]}, "layout.columnSizes leaves no room"),
            ({"rowSizes": [1000, 1]}, "layout.rowSizes leaves no room"),
            (
                {"splits": [split("a", "e"), split("d", "f", "rows", (1, 1000))]},
                "layout.splits[1] leaves no room",
            ),
        ],
    )
    def test_a_part_without_a_pixel_is_refused_also_when_it_is_empty(
        self, changes: dict[str, Any], reason: str
    ) -> None:
        with pytest.raises(LayoutDoesNotFitError) as raised:
            validated(basic([], two_by_two(**changes)))

        assert f"({reason}" in str(raised.value)
        assert "fewer columns, rows or splits" in str(raised.value)

    def test_the_smallest_parts_have_a_pixel_on_each_side_of_the_gap(self) -> None:
        layout = {
            "columns": 1,
            "rows": 1,
            "gap": 62,
            "regions": [region("a", 0, 0)],
            "splits": [split("a", "b")],
        }
        display = {"width": 64, "height": 64}

        assert frames_of(layout, **display)["b"] == (63, 0, 1, 64)
        with pytest.raises(LayoutDoesNotFitError):
            frames_of({**layout, "gap": 63}, **display)

    def test_only_sizes_and_splits_make_a_grid_that_is_too_large_invalid(self) -> None:
        """An old grid may reach over the padding, and stays as it is."""
        regions = [region(f"part-{row}", row, 0, 4) for row in (0, 4, 8)]
        layout = {"columns": 1, "rows": 12, "gap": 8, "regions": regions}
        display = {"width": 250, "height": 122, "padding": 12}

        assert frames_of(layout, **display)["part-8"] == (12, 84, 226, 28)
        assert frames_of({**layout, "splits": []}, **display)
        for changes in ({"columnSizes": [1]}, {"splits": [split("part-0", "new")]}):
            with pytest.raises(LayoutDoesNotFitError, match=r"layout\.rows leaves"):
                frames_of({**layout, **changes}, **display)

    @pytest.mark.parametrize(
        ("changes", "code"),
        [
            ({"splits": [split("a", "e", sizes=(1, 1000))]}, "layout_does_not_fit"),
            ({"splits": [split("a", "a")]}, "invalid_layout"),
        ],
    )
    async def test_the_panel_is_told_why_there_are_no_frames(
        self, call: Call, changes: dict[str, Any], code: str
    ) -> None:
        response = await call("layout_frames", **SCREEN, layout=two_by_two(**changes))

        assert response["error"]["code"] == code
        assert "layout.splits[0]" in response["error"]["message"]


MOVED_AND_SPLIT = two_by_two(
    columnSizes=[1, 3],
    splits=[split("b", "e", "rows", (2, 1)), split("e", "f")],
)


class TestAnotherDisplay:
    def test_the_shares_stay_and_the_pixels_follow(self) -> None:
        value = validated(basic([in_region("a"), in_region("f")], MOVED_AND_SPLIT))

        result = changed(value, width=480, height=800, rotation=90)

        assert result["content"].keys() == {"items"}
        expected = region_frames(
            MOVED_AND_SPLIT, {**SCREEN, "width": 480, "height": 800}
        )
        assert [item["frame"] for item in items_of(result)] == [
            expected["a"],
            expected["f"],
        ]

    def test_a_display_without_room_for_a_part_is_refused(self) -> None:
        value = validated(
            basic([], two_by_two(splits=[split("a", "e", sizes=(1, 99))]))
        )

        with pytest.raises(LayoutDoesNotFitError, match="splits"):
            changed(value, width=100)


@pytest.mark.usefixtures("studio")
class TestStoring:
    async def test_it_opens_as_it_was_saved_and_comes_back_as_a_version(
        self, call: Call
    ) -> None:
        value = basic([in_region("a"), in_region("f")], MOVED_AND_SPLIT)
        saved = (await call("create_dashboard", dashboard=value))["result"]["dashboard"]
        assert saved["layout"] == MOVED_AND_SPLIT
        assert (await call("bootstrap"))["result"]["dashboards"] == [saved]
        plain = {**saved, "layout": two_by_two(), "items": [in_region("a")]}
        update = {"dashboard_id": saved["id"], "dashboard": plain}
        changed_to = (await call("update_dashboard", **update))["result"]["dashboard"]
        assert "splits" not in changed_to["layout"]

        response = await call(
            "restore_version",
            dashboard_id=saved["id"],
            version=saved["updatedAt"],
            updated_at=changed_to["updatedAt"],
        )

        restored = response["result"]["dashboard"]
        assert restored == {**saved, "updatedAt": restored["updatedAt"]}

    async def test_the_yaml_of_the_open_dashboard_keeps_what_was_written(
        self, call: Call
    ) -> None:
        file = stored_yaml("version-2-basic")
        layout = file["dashboard"]["layout"]
        layout |= {"columnSizes": [4, 4, 4], "splits": [split("tall", "new")]}

        response = await call("read_dashboard_file", file=file, mode="basic")

        assert response["result"]["design"]["layout"] == layout

    async def test_a_setting_of_a_split_that_does_not_exist_is_named(
        self, call: Call
    ) -> None:
        file = stored_yaml("version-2-basic")
        layout = file["dashboard"]["layout"]
        layout["splits"] = [split("tall", "new") | {"size": 1}]

        refused = await refusal(call, file, "basic")

        assert refused.startswith("layout.splits[0].size is not a setting")
