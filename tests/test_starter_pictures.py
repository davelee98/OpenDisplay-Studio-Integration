"""The pictures of the starters show them as they are now."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING

import pytest
from PIL import Image, ImageChops, ImageStat

from custom_components.opendisplay_studio.starters import (
    PICTURE_DIRECTORY,
    shipped_starters,
)
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.preview import MAX_PREVIEW_SIZE
from scripts.starter_pictures import draw_starter, placed_items, write_pictures

if TYPE_CHECKING:
    from pathlib import Path

    from custom_components.opendisplay_studio.starters import Starter

STARTERS = {one.starter_id: one for one in shipped_starters(DEFAULT_REGISTRY)}
# Another build of the font library moves the edge of a letter a little. Of 255.
MOST_DIFFERENCE = 2.0
# In the area of one Inklet, where each letter counts for more.
MOST_IN_AN_AREA = 5.0

type Area = tuple[int, int, int, int]


def difference(first: Image.Image, second: Image.Image) -> float:
    """Return how much two pictures of one size differ, for each pixel."""
    pixels = ImageChops.difference(first.convert("L"), second.convert("L"))
    return ImageStat.Stat(pixels).mean[0]


def areas(starter: Starter, picture: Image.Image) -> dict[str, Area]:
    """Return where each Inklet of a starter is in its picture."""
    size, items = placed_items(starter)
    scale = picture.width / size[0]
    found = {}
    for item in items:
        frame = item["frame"]
        left, top = frame["x"], frame["y"]
        right, bottom = left + frame["width"], top + frame["height"]
        found[item["id"]] = (
            round(left * scale),
            round(top * scale),
            round(right * scale),
            round(bottom * scale),
        )
    return found


def changed_areas(
    starter: Starter, first: Image.Image, second: Image.Image
) -> list[str]:
    """Return the Inklets that look different in two pictures of a starter."""
    return [
        item_id
        for item_id, area in areas(starter, first).items()
        if difference(first.crop(area), second.crop(area)) > MOST_IN_AN_AREA
    ]


def test_there_is_a_picture_for_every_starter_and_no_other() -> None:
    assert {path.stem for path in PICTURE_DIRECTORY.iterdir()} == STARTERS.keys()


@pytest.mark.parametrize("starter", STARTERS.values(), ids=STARTERS)
async def test_the_picture_is_that_of_the_starter(starter: Starter) -> None:
    drawn = await draw_starter(starter, DEFAULT_REGISTRY)
    with Image.open(PICTURE_DIRECTORY / f"{starter.starter_id}.png") as image:
        shown = image.convert("L")

    assert shown.size == drawn.size
    assert shown.width <= MAX_PREVIEW_SIZE[0]
    assert shown.height <= MAX_PREVIEW_SIZE[1]
    advice = "Run python -m scripts.starter_pictures"
    assert difference(shown, drawn) < MOST_DIFFERENCE, advice
    assert changed_areas(starter, shown, drawn) == [], advice


@pytest.mark.parametrize("starter", STARTERS.values(), ids=STARTERS)
async def test_an_inklet_that_is_missing_is_noticed(starter: Starter) -> None:
    drawn = (await draw_starter(starter, DEFAULT_REGISTRY)).convert("L")

    for item_id, area in areas(starter, drawn).items():
        without = drawn.copy()
        without.paste(255, area)
        assert changed_areas(starter, drawn, without) == [item_id]


async def test_a_starter_that_shows_something_else_is_noticed() -> None:
    pictures = {
        starter_id: await draw_starter(starter, DEFAULT_REGISTRY)
        for starter_id, starter in STARTERS.items()
    }

    for starter_id, other_id in (("home", "house-check"), ("door-sign", "bins")):
        assert (
            difference(pictures[starter_id], pictures[other_id]) > 2 * MOST_DIFFERENCE
        )


def test_the_command_writes_every_picture(tmp_path: Path) -> None:
    assert asyncio.run(write_pictures(tmp_path)) == len(STARTERS)
    assert {path.stem for path in tmp_path.iterdir()} == STARTERS.keys()
