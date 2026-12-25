"""
Make the README's pictures of the Basic editor, the list and the guide again.

The pictures are screenshots of the panel with widgets as the real renderer draws them.
From the repository root, with a new folder for the pictures of the widgets:

    python -m scripts.basic_pictures draw <folder>/widgets.json
    cd frontend-src
    CAPTURE_DOCS=1 WIDGET_PICTURES=<folder>/widgets.json \
        npx playwright test e2e/documentation-basic.spec.ts
    cd ..
    python -m scripts.basic_pictures convert

`convert` turns the PNG files the browser wrote into the WebP files the README shows.
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import json
from pathlib import Path
from typing import NamedTuple

from PIL import Image, ImageOps

from custom_components.opendisplay_studio.basic_layout import (
    DEFAULT_GAP,
    grid_cells,
    region_frame,
    working_area,
)
from custom_components.opendisplay_studio.starters import shipped_starters
from custom_components.opendisplay_studio.widgets import BUILTIN_WIDGET_DIRECTORY
from scripts.starter_pictures import draw_in_full
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_registry,
    load_states,
    png_bytes,
    widget_folder,
)

IMAGES = Path("docs/images")
# Those that the browser test takes, besides the ones of the Basic editor.
OTHER_PICTURES = (
    "display-margins",
    "display-trial",
    "gallery",
    "guide",
    "new-dashboard",
)
DISPLAY = (800, 480)
PALETTE = "spectra6"
COLUMNS = 3
ROWS = 2
# The state each widget is drawn in, and how many columns its region takes. The browser
# test puts the widgets into the same regions.
WIDGETS = {
    "weather": ("daily", 2),
    "calendar": ("upcoming", 2),
    "thermometer": ("outdoor", 1),
    "gauge": ("normal", 1),
}


class Part(NamedTuple):
    """A widget on a dashboard of the list: the state it is in and where it is."""

    widget: str
    state: str
    left: int
    top: int
    width: int
    height: int


class Sample(NamedTuple):
    """What a dashboard of the list shows. The browser test knows the rest of it."""

    size: tuple[int, int]
    palette: str
    parts: tuple[Part, ...]
    background: str = "white"


SAMPLES = {
    "Kitchen display": Sample(
        (800, 480),
        "bwr",
        (
            Part("calendar", "upcoming", 0, 0, 500, 480),
            Part("thermometer", "outdoor", 510, 0, 290, 235),
            Part("gauge", "normal", 510, 245, 290, 235),
        ),
    ),
    "Living room": Sample(
        (800, 480),
        "spectra6",
        (
            Part("weather", "daily", 0, 0, 800, 230),
            Part("waste-collection", "due-soon", 0, 240, 400, 240),
            Part("todo-list", "two-lists", 410, 240, 390, 240),
        ),
    ),
    "Night clock": Sample(
        (800, 480), "bwr", (Part("clock", "only-time", 20, 20, 760, 440),), "black"
    ),
    "Photo frame": Sample(
        (800, 480), "grayscale16", (Part("sun-and-moon", "both", 0, 0, 800, 480),)
    ),
    "Door sign": Sample(
        (296, 128), "bw", (Part("room-status", "busy", 0, 0, 296, 128),)
    ),
    "Hallway panel": Sample(
        (480, 800),
        "bwr",
        (
            Part("clock", "time-and-date", 0, 0, 480, 220),
            Part("calendar", "upcoming", 0, 230, 480, 570),
        ),
    ),
    "Desk plate": Sample(
        (800, 480),
        "bw",
        (Part("hourly-weather-chart", "chance-of-rain", 0, 0, 800, 480),),
    ),
    # Not in the list: a basic dashboard that is tried on a smaller display.
    "Tried": Sample(
        (400, 300),
        "bwry",
        (
            Part("calendar", "upcoming", 8, 8, 234, 284),
            Part("thermometer", "outdoor", 250, 8, 142, 138),
            Part("gauge", "normal", 250, 154, 142, 138),
        ),
    ),
}


def _region_size(column_span: int) -> tuple[int, int]:
    """Return the size of a region of one row, as the backend lays it out."""
    cells = grid_cells(working_area(*DISPLAY, 0), COLUMNS, ROWS, DEFAULT_GAP)
    region = {"row": 0, "column": 0, "rowSpan": 1, "columnSpan": column_span}
    frame = region_frame(cells, COLUMNS, region)
    return frame["width"], frame["height"]


async def widget_pictures() -> dict[str, str]:
    """Draw every widget of the pictures: widget id to data URL."""
    registry = load_registry(BUILTIN_WIDGET_DIRECTORY)
    pictures = {}
    for widget_id, (state, column_span) in WIDGETS.items():
        states = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_id))
        size = _region_size(column_span)
        context = context_for(registry, widget_id, states[state], size, PALETTE)
        image, _ = await draw(context, registry.renderer(widget_id))
        pictures[widget_id] = _data_url(image)
    return pictures


def _data_url(image: Image.Image) -> str:
    return f"data:image/png;base64,{base64.b64encode(png_bytes(image)).decode()}"


async def dashboard_pictures() -> dict[str, str]:
    """Put the widgets of each dashboard of the list together: name to data URL."""
    registry = load_registry(BUILTIN_WIDGET_DIRECTORY)
    pictures = {}
    for name, sample in SAMPLES.items():
        picture = Image.new("RGB", sample.size, "white")
        for part in sample.parts:
            states = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, part.widget))
            size = (part.width, part.height)
            state = states[part.state]
            context = context_for(registry, part.widget, state, size, sample.palette)
            image, _ = await draw(context, registry.renderer(part.widget))
            picture.paste(image, (part.left, part.top))
        if sample.background == "black":
            picture = ImageOps.invert(picture)
        pictures[name] = _data_url(picture)
    return pictures


async def guide_picture() -> dict[str, str]:
    """Draw the starter that the guide shows before it is sent: name to data URL."""
    registry = load_registry(BUILTIN_WIDGET_DIRECTORY)
    starter = shipped_starters(registry)[0]
    return {"My day": _data_url(await draw_in_full(starter, registry))}


async def _all_pictures() -> dict[str, dict[str, str]]:
    return {
        "pictures": await widget_pictures(),
        "dashboards": {**await dashboard_pictures(), **await guide_picture()},
    }


def convert(folder: Path = IMAGES) -> list[Path]:
    """Replace the PNG files that the browser wrote to `folder` with WebP files."""
    written = []
    others = [folder / f"{name}.png" for name in OTHER_PICTURES]
    taken = [*folder.glob("basic-*.png"), *filter(Path.is_file, others)]
    for png in sorted(taken):
        target = png.with_suffix(".webp")
        with Image.open(png) as image:
            image.convert("RGB").save(target, format="WEBP", quality=90, method=6)
        png.unlink()
        written.append(target)
    return written


def main(arguments: list[str] | None = None) -> None:
    """Run one of the two steps."""
    parser = argparse.ArgumentParser(prog="basic_pictures", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    draw_command = commands.add_parser(
        "draw", help="write the pictures the panel shows"
    )
    draw_command.add_argument("file", type=Path)
    commands.add_parser("convert", help="turn the screenshots into WebP")
    parsed = parser.parse_args(arguments)
    if parsed.command == "draw":
        content = json.dumps(asyncio.run(_all_pictures()))
        parsed.file.write_text(content, encoding="utf-8")
        return
    for path in convert():
        print(path)  # noqa: T201 - a command line tool


if __name__ == "__main__":
    main()
