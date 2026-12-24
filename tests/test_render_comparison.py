"""Two folders of rendered fixtures are compared by what they show, not by file."""

from __future__ import annotations

import json
import platform
from base64 import b64encode
from io import BytesIO
from typing import TYPE_CHECKING, Any

import pytest
from PIL import Image, ImageDraw

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.icons import ICON_FONT_FILE
from custom_components.opendisplay_studio.palette import PALETTE_COLORS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.render_comparison import compare
from scripts.render_comparison.areas import turned_area
from scripts.render_comparison.compare import (
    compare_folders,
    main,
    marked_picture,
)
from scripts.render_comparison.environment import describe_environment
from scripts.render_comparison.icon_set import IconSet, compare_icons, draw_icon_set
from scripts.render_comparison.render import draw_dashboards, draw_widgets
from scripts.render_comparison.result import (
    ENVIRONMENT_FILE,
    FIXTURES,
    Area,
    RenderedFixture,
    clear_run,
    load_fixture,
    load_icons,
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


def icon_set(**characters: str) -> IconSet:
    return draw_icon_set(characters or {"home": "F02DC"}, ICON_FONT_FILE)


def run(
    folder: Path,
    fixtures: dict[str, RenderedFixture],
    icons: IconSet | None = None,
    **inputs: str,
) -> Path:
    for name, rendered in fixtures.items():
        save_fixture(folder, name, rendered)
    environment = {"package odl-renderer": folder.name, "machine": "x86_64", **inputs}
    save_run(folder, environment, icons or icon_set())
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
    written = fixture(
        picture((3, 4)), warnings=[{"code": "source_failed", "message": "°C"}]
    )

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


def test_a_decoded_image_equals_the_data_address_an_older_studio_wrote(
    compared: Any,
) -> None:
    def image_element(source: Any) -> RenderedFixture:
        return fixture(elements=[{"type": "dlimg", "url": source}])

    output = BytesIO()
    picture((1, 2)).save(output, format="BMP")
    address = f"data:image/bmp;base64,{b64encode(output.getvalue()).decode()}"

    same = compared(image_element(address), image_element(picture((1, 2))))
    other = compared(image_element(address), image_element(picture((2, 2))))

    assert same.differences == []
    assert list(other.differences[0].changed_output) == ["ODL elements"]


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


def test_a_change_in_the_icons_only_is_told_from_any_other(compared: Any) -> None:
    before = fixture(without_icons=picture())
    icons_changed = fixture(picture((11, 12)), without_icons=picture())
    all_changed = fixture(picture((11, 12), (15, 18)), without_icons=picture((15, 18)))

    assert compared(before, icons_changed).differences[0].changed_without_icons == 0
    assert compared(before, all_changed).differences[0].changed_without_icons == 1


def test_every_change_of_a_fixture_without_icons_is_outside_icons(
    compared: Any,
) -> None:
    result = compared(fixture(), fixture(picture((40, 15))))

    assert result.differences[0].changed_without_icons == 1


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
    ],
)
def test_other_output_is_compared_even_when_the_pixels_are_equal(
    compared: Any, field: str, value: Any, expected: str
) -> None:
    result = compared(fixture(), fixture(**{field: value}))

    assert result.differences[0].changed_pixels == 0
    assert result.differences[0].changed_output == [expected]


def test_what_the_editor_says_is_not_compared(compared: Any) -> None:
    result = compared(fixture(), fixture(warnings=[{"code": "elements_dropped"}]))

    assert result.identical


def test_a_fixture_in_one_folder_only_is_reported(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {"a": fixture(), "b": fixture()})
    after = run(tmp_path / "new", {"b": fixture(), "c": fixture()})

    result = compare_folders(before, after)

    assert result.only_old == ["a"]
    assert result.only_new == ["c"]
    assert result.summary == ["1 fixtures are only in the old run"]
    assert not result.identical


def test_another_library_or_input_keeps_two_runs_from_being_the_same(
    tmp_path: Path,
) -> None:
    before = run(tmp_path / "old", {NAME: fixture()}, **{"package pillow": "1"})
    after = run(tmp_path / "new", {NAME: fixture()}, **{"package pillow": "2"})

    result = compare_folders(before, after)

    # The name of the folder is the version of the renderer, which may differ.
    assert result.changed_inputs == ["package pillow"]
    assert not result.identical


@pytest.mark.parametrize(
    ("new_version", "expected"),
    [
        ("0.6.0", "odl-renderer 0.5.19 (old) and 0.6.0 (new)"),
        ("0.5.19", "odl-renderer 0.5.19 in both runs"),
    ],
)
def test_the_versions_under_test_are_shown_even_when_nothing_differs(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], new_version: str, expected: str
) -> None:
    folders = [
        run(tmp_path / name, {NAME: fixture()}, **{"package odl-renderer": version})
        for name, version in (("old", "0.5.19"), ("new", new_version))
    ]
    out = tmp_path / "report"

    assert main([*map(str, folders), str(out), "--exact"]) == 0

    page = (out / "report.html").read_text(encoding="utf-8")
    for text in (capsys.readouterr().out, page):
        assert expected in text
        assert "odl-layout not installed in both runs" in text


def test_the_kernel_is_not_an_input(monkeypatch: pytest.MonkeyPatch) -> None:
    before = describe_environment({})
    release = "0.0.0-another-kernel"
    monkeypatch.setattr(platform, "release", lambda: release)
    monkeypatch.setattr(platform, "platform", lambda: f"Linux-{release}")

    assert describe_environment({}) == before


def test_a_run_that_did_not_finish_is_refused(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    after = run(tmp_path / "new", {NAME: fixture()})
    (after / ENVIRONMENT_FILE).unlink()

    with pytest.raises(ValueError, match="no finished run"):
        compare_folders(before, after)


def test_nothing_of_an_earlier_run_is_left(tmp_path: Path) -> None:
    folder = run(tmp_path / "old", {NAME: fixture()})

    clear_run(folder)

    assert [path for path in folder.rglob("*") if path.is_file()] == []


def test_an_earlier_run_that_cannot_be_deleted_is_an_error(tmp_path: Path) -> None:
    (tmp_path / FIXTURES).write_text("a file where a folder is expected")

    with pytest.raises(OSError, match=FIXTURES):
        clear_run(tmp_path)


def test_an_empty_folder_is_refused(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    after = run(tmp_path / "new", {})

    with pytest.raises(ValueError, match="no rendered fixtures"):
        compare_folders(before, after)


def test_icon_names_that_go_or_stand_for_another_icon_are_listed() -> None:
    old = icon_set(home="F02DC", water="F0F2E", gone="F0001")
    new = icon_set(home="F02DC", water="F058C", fresh="F0002")

    changes = compare_icons(old, new)

    assert changes.removed == ["gone"]
    assert changes.other_character == ["water"]
    assert changes.other_drawing == []
    assert changes.added == 1


def test_an_icon_the_font_draws_in_another_way_is_listed() -> None:
    old = icon_set(home="F02DC", water="F058C")
    new = icon_set(home="F02DC", water="F058C")
    # The character of water comes last, so its drawing is the second on the sheet.
    new.sheet.putpixel((120, 40), 128)

    changes = compare_icons(old, new)

    assert changes.other_character == []
    assert changes.other_drawing == ["water"]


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
    before = run(
        tmp_path / "old",
        {NAME: fixture(), "same": fixture()},
        icon_set(water="F0F2E", gone="F0001"),
    )
    after = run(
        tmp_path / "new",
        {NAME: fixture(picture((11, 12))), "same": fixture()},
        icon_set(water="F058C"),
    )
    out = tmp_path / "report"

    assert main([str(before), str(after), str(out)]) == 0

    page = (out / "report.html").read_text(encoding="utf-8")
    assert f'src="pictures/{NAME}.png"' in page
    assert "water" in page
    for sheet in ("icon-names-removed.png", "icon-names-with-another-icon.png"):
        assert (out / "pictures" / sheet).is_file()
        assert f'src="pictures/{sheet}"' in page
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


def test_an_exact_comparison_fails_on_everything_that_may_change_a_dashboard(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fixtures = {NAME: fixture()}
    before = run(tmp_path / "old", fixtures, icon_set(home="F02DC", water="F0F2E"))
    changed = {
        "1 icon names were removed": run(
            tmp_path / "removed", fixtures, icon_set(home="F02DC")
        ),
        "1 icon names look different": run(
            tmp_path / "redrawn", fixtures, icon_set(home="F02DC", water="F058C")
        ),
        "1 other inputs differ": run(
            tmp_path / "input", fixtures, load_icons(before), machine="arm64"
        ),
    }

    for summary, after in changed.items():
        out = tmp_path / "report"
        assert main([str(before), str(after), str(out), "--exact"]) == 1
        assert summary in capsys.readouterr().out
        assert summary in (out / "report.html").read_text(encoding="utf-8")


def test_only_the_approved_versions_of_a_dependency_are_allowed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    fixtures = {NAME: fixture()}
    before = run(tmp_path / "old", fixtures, **{"package pillow": "12.3.0"})
    approved = run(tmp_path / "new", fixtures, **{"package pillow": "13.0.0"})
    later = run(tmp_path / "later", fixtures, **{"package pillow": "13.1.0"})

    assert compare_folders(before, approved).changed_inputs == ["package pillow"]
    monkeypatch.setattr(
        compare, "APPROVED_INPUTS", {"package pillow": ("12.3.0", "13.0.0")}
    )
    assert compare_folders(before, approved).identical
    assert compare_folders(before, later).changed_inputs == ["package pillow"]


def test_a_new_fixture_is_listed_and_a_missing_one_refused(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fewer = str(run(tmp_path / "old", {NAME: fixture()}))
    more = str(run(tmp_path / "new", {NAME: fixture(), "added": fixture()}))
    out = str(tmp_path / "report")

    assert main([fewer, more, out, "--exact"]) == 0
    assert "New fixtures: added" in capsys.readouterr().out
    assert main([more, fewer, out, "--exact"]) == 1
    assert "1 fixtures are only in the old run" in capsys.readouterr().out


def test_a_studio_font_may_be_added_but_not_changed_or_removed(tmp_path: Path) -> None:
    fixtures = {NAME: fixture()}
    font = "studio font Carlito-Bold.ttf"
    without = run(tmp_path / "without", fixtures)
    before = run(tmp_path / "old", fixtures, **{font: "a"})
    changed = run(tmp_path / "changed", fixtures, **{font: "b"})

    assert compare_folders(without, before).identical
    assert compare_folders(before, changed).changed_inputs == [font]
    assert compare_folders(before, without).changed_inputs == [font]


def test_the_report_names_the_studio_commits(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    out = tmp_path / "report"
    commits = ["--old-studio", "approved", "--new-studio", "candidate"]

    main([str(before), str(before), str(out), *commits])

    expected = "Studio approved (old) and candidate (new)"
    assert expected in (out / "report.html").read_text(encoding="utf-8")
    assert expected in (out / "comparison.json").read_text(encoding="utf-8")


async def test_a_widget_that_cannot_be_loaded_stops_the_drawing(tmp_path: Path) -> None:
    broken = tmp_path / "broken"
    broken.mkdir()
    (broken / "widget.yml").write_text("id: broken\n", encoding="utf-8")

    with pytest.raises(ValueError, match="cannot be loaded"):
        _ = [name async for name, _ in draw_widgets(tmp_path)]


def test_the_command_forgets_the_pictures_of_the_report_before(tmp_path: Path) -> None:
    before = run(tmp_path / "old", {NAME: fixture()})
    after = run(tmp_path / "new", {NAME: fixture(picture((11, 12)))})
    out = tmp_path / "report"
    main([str(before), str(after), str(out)])

    main([str(before), str(before), str(out)])

    assert list(out.rglob("*.png")) == []


@pytest.fixture(scope="module")
def primitives() -> list[dict[str, Any]]:
    """Every primitive of the dashboards to compare, as the renderer gets it."""
    dashboards = [
        validate_dashboard(value, DEFAULT_REGISTRY)
        for value in legacy_dashboards().values()
    ]
    return [
        item["primitive"]
        for dashboard in dashboards
        for item in dashboard["items"]
        if item["kind"] == "primitive"
    ]


def missing_values(
    fields: list[dict[str, Any]], owners: list[dict[str, Any]], where: str
) -> list[str]:
    """Name every field that has only its default, and every choice never made."""
    missing = []
    for field in fields:
        name = f"{where}.{field['key']}"
        values = [
            owner[field["key"]]
            for owner in owners
            if owner[field["key"]] not in (None, field.get("default"))
        ]
        if not values:
            missing.append(name)
        if field["shape"] == "enum":
            unused = set(field["options"]) - set(values) - {field.get("default")}
            missing += [f"{name}={choice}" for choice in sorted(unused)]
        if field["shape"] == "object":
            missing += missing_values(field["nested"], values, name)
        if field["shape"] == "objects":
            series = [entry for value in values for entry in value]
            missing += missing_values(field["nested"], series, name)
    return missing


@pytest.mark.parametrize(
    "definition",
    DEFAULT_PRIMITIVES.definitions,
    ids=lambda definition: definition["type"],
)
def test_every_field_has_another_value_than_its_default_somewhere(
    definition: dict[str, Any], primitives: list[dict[str, Any]]
) -> None:
    owners = [each for each in primitives if each["type"] == definition["type"]]

    assert missing_values(definition["fields"], owners, definition["type"]) == []


def test_the_dashboards_use_every_palette_rotation_and_a_colored_background() -> None:
    displays = [value["display"] for value in legacy_dashboards().values()]

    assert {display["palette"] for display in displays} == set(PALETTE_COLORS)
    assert {display.get("rotation", 0) for display in displays} == {0, 90, 180, 270}
    assert {display["background"] for display in displays} > {"white", "black"}


async def test_every_picture_shows_something(freezer: Any) -> None:
    freezer.move_to(CLOCK)

    async for name, drawn in draw_dashboards(legacy_dashboards()):
        darkest, lightest = drawn.picture.convert("L").getextrema()
        assert darkest < lightest, f"{name} is one plain color"
        codes = {warning["code"] for warning in drawn.warnings}
        assert not codes & {"recorder_not_running", "history_empty"}, name


async def test_fixtures_are_drawn_the_same_every_time(freezer: Any) -> None:
    freezer.move_to(CLOCK)
    names = ("dashboards/kitchen", "fields/plots", "fields/text", "icons/sequences")
    dashboards = {name: legacy_dashboards()[name] for name in names}

    async def drawn() -> dict[str, RenderedFixture]:
        found = {name: result async for name, result in draw_dashboards(dashboards)}
        widgets = draw_widgets(BUILTIN_WIDGET_DIRECTORY, ["agenda", "sensor-card"])
        return found | {name: result async for name, result in widgets}

    first = await drawn()
    second = await drawn()

    assert set(names) < set(first)
    assert "widgets/sensor-card/missing-sources-min-bw" in first
    assert first == second


async def test_a_fixture_with_icons_is_drawn_without_them_as_well() -> None:
    dashboards = {
        name: legacy_dashboards()[name] for name in ("primitives/icon", "fields/text")
    }

    drawn = {name: result async for name, result in draw_dashboards(dashboards)}

    without_icons = drawn["primitives/icon"].without_icons
    assert without_icons is not None
    assert without_icons.convert("L").getextrema() == (255, 255)
    assert drawn["fields/text"].without_icons is None
