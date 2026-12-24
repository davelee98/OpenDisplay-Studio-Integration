"""Compare two folders of rendered fixtures and write a report of every difference."""

from __future__ import annotations

import argparse
import shutil
from collections.abc import Iterable, Sized
from dataclasses import asdict, dataclass, replace
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

from scripts.render_comparison.icon_set import (
    IconChanges,
    compare_icons,
    contact_sheet,
)
from scripts.render_comparison.report import (
    NEW_DRAWINGS,
    OTHER_ICONS,
    PICTURES,
    REMOVED_ICONS,
    REPORT_FILE,
    build_report,
    side_by_side,
)
from scripts.render_comparison.result import (
    Area,
    RenderedFixture,
    fixture_names,
    load_environment,
    load_fixture,
    load_icons,
    write_json,
)

SUMMARY_FILE = "comparison.json"
MARK = (255, 0, 0)
# How far the unchanged part of a marked picture is faded towards white.
FADE = 0.75
# What belongs to the libraries under test. Anything else must be the same in both runs.
LIBRARIES = ("odl-renderer", "odl-layout")
UNDER_TEST = (
    *(f"package {name}" for name in LIBRARIES),
    "odl-renderer font ",
)
# No fixture uses every font of Studio, so only a font that comes new is allowed.
STUDIO_FONT = "studio font "
# Approved changes of the renderer's own dependencies, by their name in the report, such
# as "package pillow", with the old and the new version, or None where it is missing.
# The pictures still have to be the same. Each new version needs a review.
APPROVED_INPUTS: dict[str, tuple[str | None, str | None]] = {}


@dataclass(frozen=True, slots=True)
class Difference:
    """How one fixture differs between two runs."""

    name: str
    old_size: tuple[int, int]
    new_size: tuple[int, int]
    changed_pixels: int
    # The part of the picture that changed, from 0 to 1.
    share: float
    # The largest change of one color channel, from 0 to 255.
    largest_change: int
    # Left, top, right and bottom (exclusive) of the changed pixels.
    bounds: tuple[int, int, int, int] | None
    # Pixels that are neither black, white nor a pure color: old and new.
    grey_pixels: tuple[int, int]
    # Changed pixels in the areas of each type; areas that overlap both count a pixel.
    pixels_by_type: dict[str, int]
    # Changed pixels when both versions draw the fixture without its icons.
    changed_without_icons: int
    # What differs besides the picture.
    changed_output: list[str]


@dataclass(frozen=True, slots=True)
class Comparison:
    """Everything that differs between two runs."""

    fixtures: int
    differences: list[Difference]
    only_old: list[str]
    only_new: list[str]
    icons: IconChanges
    # Versions, fonts and fixed inputs that differ, besides what is under test.
    changed_inputs: list[str]
    # The commits of Studio when they are known, and the version of each library under
    # test. Also when it is the same: the one to check may never have been installed.
    versions: list[str]

    @property
    def summary(self) -> list[str]:
        """Everything that keeps the two runs from being the same, in short."""
        found: dict[str, Sized] = {
            f"of {self.fixtures} fixtures differ": self.differences,
            "fixtures are only in the old run": self.only_old,
            "icon names were removed": self.icons.removed,
            "icon names look different": self.icons.redrawn,
            "other inputs differ": self.changed_inputs,
        }
        return [f"{len(items)} {what}" for what, items in found.items() if len(items)]

    @property
    def identical(self) -> bool:
        """
        Whether the new run may stand in for the old one.

        New fixtures and icon names are allowed: they change nothing that exists.
        """
        return not self.summary


def _count(mask: Image.Image) -> int:
    """Return how many pixels of a mask are set."""
    return mask.width * mask.height - mask.histogram()[0]


def _largest_value(change: Image.Image) -> int:
    """Return the largest value of a picture with one channel."""
    return max(value for value, pixels in enumerate(change.histogram()) if pixels)


def _on_canvas(picture: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Return `picture` with see-through pixels added to reach `size`."""
    canvas = Image.new("RGBA", size)
    canvas.paste(picture.convert("RGB"), (0, 0))
    return canvas


def _change(old: Image.Image, new: Image.Image) -> Image.Image:
    """Return the largest change of any channel for each pixel."""
    size = (max(old.width, new.width), max(old.height, new.height))
    difference = ImageChops.difference(_on_canvas(old, size), _on_canvas(new, size))
    largest, *others = difference.split()
    for channel in others:
        largest = ImageChops.lighter(largest, channel)
    return largest


def _mask_of(areas: Iterable[Area], size: tuple[int, int]) -> Image.Image:
    mask = Image.new("L", size)
    draw = ImageDraw.Draw(mask)
    for area in areas:
        box = (area.left, area.top, area.right - 1, area.bottom - 1)
        draw.rectangle(box, fill=255)
    return mask


def _grey_pixels(picture: Image.Image) -> int:
    """Count the pixels that are blended between two colors of a display."""
    blended = Image.new("L", picture.size)
    for channel in picture.convert("RGB").split():
        between = channel.point(lambda value: 0 if value in {0, 255} else 255)
        blended = ImageChops.lighter(blended, between)
    return _count(blended)


def marked_picture(old: Image.Image, new: Image.Image) -> Image.Image:
    """Return the new picture, faded, with every changed pixel in red."""
    changed = _change(old, new).point(lambda value: 255 if value else 0)
    marked = Image.new("RGB", changed.size, "white")
    marked.paste(new.convert("RGB"), (0, 0))
    marked = Image.blend(marked, Image.new("RGB", marked.size, "white"), FADE)
    marked.paste(MARK, (0, 0), changed)
    return marked


def _changed_output(old: RenderedFixture, new: RenderedFixture) -> list[str]:
    parts = {
        "ODL elements": (old.elements, new.elements),
        "item bounds": (old.item_bounds, new.item_bounds),
        "warnings": (old.warnings, new.warnings),
    }
    return [name for name, (before, after) in parts.items() if before != after]


def compare_fixture(
    name: str, old: RenderedFixture, new: RenderedFixture
) -> Difference | None:
    """Return how the fixture differs, or None when its output is the same."""
    change = _change(old.picture, new.picture)
    bounds = change.getbbox()
    changed_output = _changed_output(old, new)
    if bounds is None and not changed_output:
        return None
    changed = change.point(lambda value: 255 if value else 0)
    areas = [*old.areas, *new.areas]
    pixels_by_type = {}
    for element_type in sorted({area.type for area in areas}):
        own_areas = [area for area in areas if area.type == element_type]
        inside = ImageChops.multiply(changed, _mask_of(own_areas, change.size))
        if pixels := _count(inside):
            pixels_by_type[element_type] = pixels
    changed_pixels = _count(changed)
    return Difference(
        name=name,
        old_size=old.picture.size,
        new_size=new.picture.size,
        changed_pixels=changed_pixels,
        share=changed_pixels / (change.width * change.height),
        largest_change=_largest_value(change),
        bounds=bounds,
        grey_pixels=(_grey_pixels(old.picture), _grey_pixels(new.picture)),
        pixels_by_type=pixels_by_type,
        changed_without_icons=_count(
            _change(old.without_icons or old.picture, new.without_icons or new.picture)
        ),
        changed_output=changed_output,
    )


def _names(folder: Path) -> set[str]:
    names = set(fixture_names(folder))
    if not names:
        message = f"{folder} holds no rendered fixtures"
        raise ValueError(message)
    return names


def changed_inputs(old: dict[str, str], new: dict[str, str]) -> list[str]:
    """Return what differs between two runs besides the approved differences."""
    return sorted(
        name
        for name in old.keys() | new.keys()
        if old.get(name) != new.get(name)
        and APPROVED_INPUTS.get(name) != (old.get(name), new.get(name))
        and not name.startswith(UNDER_TEST)
        and not (name.startswith(STUDIO_FONT) and name not in old)
    )


def library_versions(old: dict[str, str], new: dict[str, str]) -> list[str]:
    """Return the version of each library under test in both runs."""
    versions = []
    for name in LIBRARIES:
        before = old.get(f"package {name}", "not installed")
        after = new.get(f"package {name}", "not installed")
        versions.append(
            f"{name} {before} in both runs"
            if before == after
            else f"{name} {before} (old) and {after} (new)"
        )
    return versions


def compare_folders(old: Path, new: Path) -> Comparison:
    """Compare every fixture of two runs."""
    old_names = _names(old)
    new_names = _names(new)
    old_inputs = load_environment(old)
    new_inputs = load_environment(new)
    shared = sorted(old_names & new_names)
    found = [
        compare_fixture(name, load_fixture(old, name), load_fixture(new, name))
        for name in shared
    ]
    return Comparison(
        fixtures=len(shared),
        differences=[difference for difference in found if difference is not None],
        only_old=sorted(old_names - new_names),
        only_new=sorted(new_names - old_names),
        icons=compare_icons(load_icons(old), load_icons(new)),
        changed_inputs=changed_inputs(old_inputs, new_inputs),
        versions=library_versions(old_inputs, new_inputs),
    )


def _clear_report(out: Path) -> None:
    """Delete an earlier report; a file that cannot be deleted is an error."""
    for name in (REPORT_FILE, SUMMARY_FILE):
        (out / name).unlink(missing_ok=True)
    if (out / PICTURES).exists():
        shutil.rmtree(out / PICTURES)


def write_contact_sheets(changes: IconChanges, old: Path, new: Path, out: Path) -> None:
    """Draw the icons that went, and those that look different before and after."""
    before = load_icons(old)
    after = load_icons(new)
    for file_name, names, other in (
        (REMOVED_ICONS, changes.removed, None),
        (OTHER_ICONS, changes.other_character, after),
        (NEW_DRAWINGS, changes.other_drawing, after),
    ):
        if names:
            target = out / PICTURES / file_name
            target.parent.mkdir(parents=True, exist_ok=True)
            contact_sheet(names, before, other).save(target)


def write_report(comparison: Comparison, old: Path, new: Path, out: Path) -> None:
    """Write the page, a picture per changed fixture and the numbers as JSON."""
    _clear_report(out)
    write_contact_sheets(comparison.icons, old, new, out)
    for difference in comparison.differences:
        if not difference.changed_pixels:
            continue
        before = load_fixture(old, difference.name).picture
        after = load_fixture(new, difference.name).picture
        target = out / PICTURES / f"{difference.name}.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        side_by_side([before, after, marked_picture(before, after)]).save(target)
    write_json(out / SUMMARY_FILE, asdict(comparison))
    page = build_report(comparison, load_environment(old), load_environment(new))
    (out / REPORT_FILE).write_text(page, encoding="utf-8", newline="\n")


def main(arguments: list[str] | None = None) -> int:
    """Compare the folders named on the command line."""
    parser = argparse.ArgumentParser(prog="render_comparison.compare")
    parser.add_argument("old", type=Path, help="folder of the approved run")
    parser.add_argument("new", type=Path, help="folder of the run to check")
    parser.add_argument("out", type=Path, help="folder to write the report to")
    parser.add_argument(
        "--exact",
        action="store_true",
        help="fail when a fixture, an existing icon or another input differs",
    )
    parser.add_argument("--old-studio", metavar="COMMIT", help="named in the report")
    parser.add_argument("--new-studio", metavar="COMMIT", help="named in the report")
    parsed = parser.parse_args(arguments)
    comparison = compare_folders(parsed.old, parsed.new)
    if parsed.old_studio and parsed.new_studio:
        studio = f"Studio {parsed.old_studio} (old) and {parsed.new_studio} (new)"
        comparison = replace(comparison, versions=[studio, *comparison.versions])
    write_report(comparison, parsed.old, parsed.new, parsed.out)
    print(  # noqa: T201 - a command line tool
        f"{', '.join(comparison.versions)}: "
        f"{', '.join(comparison.summary) or 'the runs are the same'}. "
        f"New fixtures: {', '.join(comparison.only_new) or 'none'}. "
        f"See {parsed.out / REPORT_FILE}"
    )
    return 1 if parsed.exact and not comparison.identical else 0


if __name__ == "__main__":
    raise SystemExit(main())
