"""Two folders of rendered fixtures are compared by what they show, not by file."""

from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any

import pytest
from PIL import Image, ImageDraw

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.render_comparison.areas import turned_area
from scripts.render_comparison.compare import (
    compare_folders,
    compare_icons,
    main,
    marked_picture,
)
from scripts.render_comparison.render import draw_dashboards
from scripts.render_comparison.result import (
    FIXTURES,
    Area,
    RenderedFixture,
    load_fixture,
    save_fixture,
    save_run,
)
from tests.legacy_dashboards import CLOCK, legacy_dashboards

if TYPE_CHECKING:
    from pathlib import Path

WHITE = (255, 255, 255)
GREY = (200, 200, 200)
BLACK = (0, 0, 0)
NAME = "dashboards/home"
ICON = Area("icon", 10, 10, 20, 20)
TEXT = Area("text", 30, 10, 60, 20)


def picture(*pixels: tuple[int, int], color: tuple[int, int, int] = BLACK) -> Any:
    image = Image.new("RGB", (80, 40), WHITE)
    for pixel in pixels:
        image.putpixel(pixel, color)
    return image


def fixture(image: Image.Image | None = None, **fields: Any) -> RenderedFixture:
    values: dict[str, Any] = {
        "elements": [{"type": "icon", "value": "home", "x": 10, "y": 10, "size": 10}],
        "item_bounds": {"home": {"x": 10, "y": 10, "width": 10, "height": 10}},
        "warnings": [],
        "areas": [ICON, TEXT],
        **fields,
    }
    return RenderedFixture(picture=image or picture(), **values)


def run(folder: Path, fixtures: dict[str, RenderedFixture], **icons: str) -> Path:
    for name, rendered in fixtures.items():
        save_fixture(folder, name, rendered)
    save_run(folder, {"odl-renderer": folder.name}, icons)
    return folder


@pytest.fixture
def compared(tmp_path: Path) -> Any:
    """Compare two fixtures of the same name."""

    def compare(old: RenderedFixture, new: RenderedFixture) -> Any:
        before = run(tmp_path / "old", {NAME: old})
        after = run(tmp_path / "new", {NAME: new})
        return compare_folders(before, after)

    return compare


def test_a_fixture_is_read_as_it_was_written(tmp_path: Path) -> None:
    written = fixture(picture((3, 4)), warnings=["Home: °C"])

    save_fixture(tmp_path, NAME, written)
    read = load_fixture(tmp_path, NAME)

    assert read.elements == written.elements
    assert read.item_bounds == written.item_bounds
    assert read.warnings == written.warnings
    assert read.areas == written.areas
    assert read.picture.tobytes() == written.picture.tobytes()


def test_image_data_is_written_as_its_hash(tmp_path: Path) -> None:
    save_fixture(tmp_path, NAME, fixture(elements=[{"type": "dlimg", "url": b"abc"}]))

    url = load_fixture(tmp_path, NAME).elements[0]["url"]

    assert url.startswith("sha256:ba7816bf")


def test_equal_pictures_have_no_difference(compared: Any) -> None:
    result = compared(fixture(), fixture())

    assert result.fixtures == 1
    assert result.differences == []
    assert result.identical


def test_the_compression_and_metadata_of_a_png_do_not_matter(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture(picture((3, 4)))})
    after = run(tmp_path / "new", {NAME: fixture(picture((3, 4)))})
    path = after / FIXTURES / f"{NAME}.png"
    with Image.open(path) as image:
        image.load()
        image.save(path, compress_level=0, dpi=(300, 300))
    assert path.read_bytes() != (before / FIXTURES / f"{NAME}.png").read_bytes()

    assert compare_folders(before, after).identical


def test_changed_pixels_are_counted_and_located(compared: Any) -> None:
    result = compared(fixture(), fixture(picture((11, 12), (15, 18))))

    difference = result.differences[0]
    assert difference.name == NAME
    assert difference.changed_pixels == 2
    assert difference.share == pytest.approx(2 / (80 * 40))
    assert difference.bounds == (11, 12, 16, 19)
    assert not result.identical


def test_the_smallest_change_of_one_channel_counts(compared: Any) -> None:
    result = compared(fixture(), fixture(picture((11, 12), color=(255, 255, 254))))

    assert result.differences[0].changed_pixels == 1
    assert result.differences[0].largest_change == 1


def test_grey_pixels_are_counted_in_both_pictures(compared: Any) -> None:
    result = compared(
        fixture(picture((11, 12), (13, 12), color=GREY)), fixture(picture((11, 12)))
    )

    assert result.differences[0].grey_pixels == (2, 0)


def test_changed_pixels_are_counted_per_element_type(compared: Any) -> None:
    result = compared(fixture(), fixture(picture((11, 12), (15, 18), (40, 15))))

    assert result.differences[0].pixels_by_type == {"icon": 2, "text": 1}
    assert result.differences[0].unexplained_pixels == 0


def test_a_pixel_away_from_every_element_is_unexplained(compared: Any) -> None:
    result = compared(fixture(), fixture(picture((11, 12), (70, 30))))

    assert result.differences[0].pixels_by_type == {"icon": 1}
    assert result.differences[0].unexplained_pixels == 1


def test_pictures_of_another_size_are_a_difference(compared: Any) -> None:
    result = compared(fixture(), fixture(Image.new("RGB", (81, 40), WHITE)))

    difference = result.differences[0]
    assert difference.old_size == (80, 40)
    assert difference.new_size == (81, 40)
    assert difference.changed_pixels == 40


@pytest.mark.parametrize(
    ("field", "value", "expected"),
    [
        ("elements", [], "ODL elements"),
        ("item_bounds", {}, "item bounds"),
        ("warnings", ["late"], "warnings"),
    ],
)
def test_other_output_is_compared_even_when_the_pixels_are_equal(
    compared: Any, field: str, value: Any, expected: str
) -> None:
    result = compared(fixture(), fixture(**{field: value}))

    assert result.differences[0].changed_pixels == 0
    assert result.differences[0].changed_output == [expected]


def test_a_fixture_in_one_folder_only_is_reported(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {"a": fixture(), "b": fixture()})
    after = run(tmp_path / "new", {"b": fixture(), "c": fixture()})

    result = compare_folders(before, after)

    assert result.only_old == ["a"]
    assert result.only_new == ["c"]
    assert not result.identical


def test_an_empty_folder_is_refused(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    after = run(tmp_path / "new", {})

    with pytest.raises(ValueError, match="no rendered fixtures"):
        compare_folders(before, after)


def test_icon_names_that_go_or_get_another_character_are_listed() -> None:
    old = {"home": "F02DC", "water": "F0F2E", "gone": "F0001"}
    new = {"home": "F02DC", "water": "F058C", "fresh": "F0002"}

    changes = compare_icons(old, new)

    assert changes.removed == ["gone"]
    assert changes.redrawn == ["water"]
    assert changes.added == 1


def test_the_marked_picture_is_red_where_the_pictures_differ() -> None:
    marked = marked_picture(picture((3, 4)), picture((3, 4), (5, 6)))

    assert marked.getpixel((5, 6)) == (255, 0, 0)
    assert marked.getpixel((3, 4)) not in {(255, 0, 0), BLACK, WHITE}
    assert marked.getpixel((0, 0)) == WHITE


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
def test_an_area_turns_with_the_picture(rotation: int) -> None:
    image = Image.new("L", (80, 40))
    ImageDraw.Draw(image).rectangle((10, 5, 19, 24), fill=255)
    turned = image.rotate(-rotation, expand=True)

    area = turned_area(Area("icon", 10, 5, 20, 25), (80, 40), rotation)

    assert (area.left, area.top, area.right, area.bottom) == turned.getbbox()


def test_the_command_writes_a_report_with_a_picture_of_each_difference(
    tmp_path: Path,
) -> None:
    before = run(tmp_path / "old", {NAME: fixture(), "same": fixture()}, water="F0F2E")
    after = run(
        tmp_path / "new",
        {NAME: fixture(picture((11, 12))), "same": fixture()},
        water="F058C",
    )
    out = tmp_path / "report"

    assert main([str(before), str(after), str(out)]) == 0

    page = (out / "report.html").read_text(encoding="utf-8")
    assert f'src="pictures/{NAME}.png"' in page
    assert "water" in page
    assert "same" not in {path.stem for path in out.rglob("*.png")}
    summary = json.loads((out / "comparison.json").read_text(encoding="utf-8"))
    assert summary["differences"][0]["name"] == NAME
    assert summary["differences"][0]["changed_pixels"] == 1


def test_the_command_can_fail_on_a_difference(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    after = run(tmp_path / "new", {NAME: fixture(picture((11, 12)))})
    out = str(tmp_path / "report")

    assert main([str(before), str(after), out, "--exact"]) == 1
    assert main([str(before), str(before), out, "--exact"]) == 0


def test_the_command_forgets_the_pictures_of_the_report_before(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    after = run(tmp_path / "new", {NAME: fixture(picture((11, 12)))})
    out = tmp_path / "report"
    main([str(before), str(after), str(out)])

    main([str(before), str(before), str(out)])

    assert list(out.rglob("*.png")) == []


def test_every_type_of_element_is_on_a_valid_dashboard_to_compare() -> None:
    dashboards = [
        validate_dashboard(value, DEFAULT_REGISTRY)
        for value in legacy_dashboards().values()
    ]

    drawn = {
        item["primitive"]["type"]
        for dashboard in dashboards
        for item in dashboard["items"]
        if item["kind"] == "primitive"
    }
    assert drawn == {
        definition["type"] for definition in DEFAULT_PRIMITIVES.definitions
    }


async def test_dashboards_are_drawn_the_same_every_time(freezer: Any) -> None:
    freezer.move_to(CLOCK)
    names = ("dashboards/kitchen", "primitives/plot", "icons/sequences")
    dashboards = {name: legacy_dashboards()[name] for name in names}

    first = [drawn async for drawn in draw_dashboards(dashboards)]
    second = [drawn async for drawn in draw_dashboards(dashboards)]

    assert [name for name, _ in first] == list(names)
    for (_, before), (_, after) in zip(first, second, strict=True):
        assert before == after
        assert before.warnings == []
        assert before.picture.convert("L").getextrema()[0] < 128
