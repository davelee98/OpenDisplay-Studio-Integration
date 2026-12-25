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
from scripts.starter_pictures import draw_starter, write_pictures

if TYPE_CHECKING:
    from pathlib import Path

    from custom_components.opendisplay_studio.starters import Starter

STARTERS = {one.starter_id: one for one in shipped_starters(DEFAULT_REGISTRY)}
# Another build of the font library moves the edge of a letter a little. Of 255.
MOST_DIFFERENCE = 2.0


def difference(first: Image.Image, second: Image.Image) -> float:
    """Return how much two pictures of one size differ, for each pixel."""
    pixels = ImageChops.difference(first.convert("L"), second.convert("L"))
    return ImageStat.Stat(pixels).mean[0]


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
    assert difference(shown, drawn) < MOST_DIFFERENCE, (
        "Run python -m scripts.starter_pictures"
    )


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
