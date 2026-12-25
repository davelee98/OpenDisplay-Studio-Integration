"""
Draw the pictures of the starter dashboards from the example data of their Inklets.

A picture is what the list of starters shows, so opening that list draws nothing. It is
in English, and in black and white, so that it promises no color. Run

    python -m scripts.starter_pictures

after changing a starter or an Inklet it has. A test fails until the pictures are right.
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from PIL import Image

from custom_components.opendisplay_studio.dashboard_import import (
    Installation,
    prepare_new,
)
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.starters import (
    DEFAULT_LANGUAGE,
    PICTURE_DIRECTORY,
    shipped_starters,
)
from custom_components.opendisplay_studio.widgets import BUILTIN_WIDGET_DIRECTORY
from custom_components.opendisplay_studio.widgets.preview import MAX_PREVIEW_SIZE
from scripts.widget_devkit.scenario import context_for, draw, load_registry, png_bytes

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.starters import Starter
    from custom_components.opendisplay_studio.widgets import WidgetRegistry

PALETTE: Final = "bw"
USUAL_SIZE: Final = (800, 480)
# Those for small displays look empty on a large one.
SIZES: Final = {"door-sign": (296, 160), "bins": (296, 160)}
# Enough for text that was made smaller, and a much smaller file.
GRAY_LEVELS: Final = 16


def placed_items(starter: Starter) -> tuple[tuple[int, int], list[dict[str, Any]]]:
    """Return the size a starter is drawn at and its Inklets with their frames."""
    size = SIZES.get(starter.starter_id, USUAL_SIZE)
    width, height = size
    display = {"width": width, "height": height, "palette": PALETTE, "padding": 0}
    file = starter.offer(display, DEFAULT_LANGUAGE)["file"]
    installation = Installation(
        load_registry(BUILTIN_WIDGET_DIRECTORY), DEFAULT_PRIMITIVES, BUNDLED_FONTS
    )
    items: list[dict[str, Any]] = prepare_new(file, installation)["design"]["items"]
    return size, items


async def draw_in_full(starter: Starter, registry: WidgetRegistry) -> Image.Image:
    """Return a starter with example data, as large as its display."""
    size, items = placed_items(starter)
    picture = Image.new("L", size, "white")
    for item in items:
        widget_type, options = item["widget"]["type"], item["widget"]["options"]
        examples = registry.package(widget_type).examples
        state = {**(examples.select(options) or {}), "options": options}
        frame = item["frame"]
        context = context_for(
            registry, widget_type, state, (frame["width"], frame["height"]), PALETTE
        )
        image, _ = await draw(context, registry.renderer(widget_type))
        picture.paste(image.convert("L"), (frame["x"], frame["y"]))
    return picture


async def draw_starter(starter: Starter, registry: WidgetRegistry) -> Image.Image:
    """Return a starter with example data, small enough for its place in the list."""
    picture = await draw_in_full(starter, registry)
    picture.thumbnail(MAX_PREVIEW_SIZE, Image.Resampling.LANCZOS)
    return picture.quantize(GRAY_LEVELS)


async def write_pictures(folder: Path = PICTURE_DIRECTORY) -> int:
    """Draw every starter into a folder and return how many there are."""
    registry = load_registry(BUILTIN_WIDGET_DIRECTORY)
    starters = shipped_starters(registry)
    for starter in starters:
        picture = await draw_starter(starter, registry)
        path = folder / f"{starter.starter_id}.png"
        path.write_bytes(png_bytes(picture))
    return len(starters)


def main() -> None:
    """Write the pictures."""
    count = asyncio.run(write_pictures())
    print(f"Wrote {count} pictures")  # noqa: T201 - a command line tool


if __name__ == "__main__":
    main()
