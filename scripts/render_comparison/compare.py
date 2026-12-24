"""Compare two folders of rendered fixtures and write a report of every difference."""

from __future__ import annotations

import argparse
import shutil
from collections.abc import Iterable
from dataclasses import asdict, dataclass
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

from scripts.render_comparison.report import (
    PICTURES,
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
    # Changed pixels outside the area of every element.
    unexplained_pixels: int
    # What differs besides the picture.
    changed_output: list[str]


@dataclass(frozen=True, slots=True)
class IconChanges:
    """How the icon names of two runs differ."""

    removed: list[str]
    redrawn: list[str]
    added: int


@dataclass(frozen=True, slots=True)
class Comparison:
    """Everything that differs between two runs."""

    fixtures: int
    differences: list[Difference]
    only_old: list[str]
    only_new: list[str]
    icons: IconChanges

    @property
    def identical(self) -> bool:
        """Whether every fixture is in both runs and gives the same output."""
        return not (self.differences or self.only_old or self.only_new)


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
    explained = ImageChops.multiply(changed, _mask_of(areas, change.size))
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
        unexplained_pixels=changed_pixels - _count(explained),
        changed_output=changed_output,
    )


def compare_icons(old: dict[str, str], new: dict[str, str]) -> IconChanges:
    """Return the icon names that went, and those that now draw another character."""
    return IconChanges(
        removed=sorted(old.keys() - new.keys()),
        redrawn=sorted(
            name for name in old.keys() & new.keys() if old[name] != new[name]
        ),
        added=len(new.keys() - old.keys()),
    )


def _names(folder: Path) -> set[str]:
    names = set(fixture_names(folder))
    if not names:
        message = f"{folder} holds no rendered fixtures"
        raise ValueError(message)
    return names


def compare_folders(old: Path, new: Path) -> Comparison:
    """Compare every fixture of two runs."""
    old_names = _names(old)
    new_names = _names(new)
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
    )


def write_report(comparison: Comparison, old: Path, new: Path, out: Path) -> None:
    """Write the page, a picture per changed fixture and the numbers as JSON."""
    shutil.rmtree(out / PICTURES, ignore_errors=True)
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
        "--exact", action="store_true", help="fail when any fixture differs"
    )
    parsed = parser.parse_args(arguments)
    comparison = compare_folders(parsed.old, parsed.new)
    write_report(comparison, parsed.old, parsed.new, parsed.out)
    print(  # noqa: T201 - a command line tool
        f"{len(comparison.differences)} of {comparison.fixtures} fixtures differ, "
        f"see {parsed.out / REPORT_FILE}"
    )
    return 1 if parsed.exact and not comparison.identical else 0


if __name__ == "__main__":
    raise SystemExit(main())
