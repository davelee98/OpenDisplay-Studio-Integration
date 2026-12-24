"""
Make the README's pictures of the Basic editor again.

The pictures are screenshots of the panel with widgets as the real renderer draws them.
From the repository root, with a new folder for the pictures of the widgets:

    python -m scripts.basic_pictures draw <folder>/widgets.json
    cd frontend-src
    CAPTURE_DOCS=1 WIDGET_PICTURES=<folder>/widgets.json \
        npx playwright test e2e/documentation-basic.spec.ts -g "basic editor|as many"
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

from PIL import Image

from custom_components.opendisplay_studio.basic_layout import (
    DEFAULT_GAP,
    grid_cells,
    region_frame,
    working_area,
)
from custom_components.opendisplay_studio.widgets import BUILTIN_WIDGET_DIRECTORY
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_registry,
    load_states,
    png_bytes,
    widget_folder,
)

IMAGES = Path("docs/images")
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
        encoded = base64.b64encode(png_bytes(image)).decode()
        pictures[widget_id] = f"data:image/png;base64,{encoded}"
    return pictures


def convert(folder: Path = IMAGES) -> list[Path]:
    """Replace the PNG files of the Basic editor in `folder` with WebP files."""
    written = []
    for png in sorted(folder.glob("basic-*.png")):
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
    draw_command = commands.add_parser("draw", help="write the widget pictures")
    draw_command.add_argument("file", type=Path)
    commands.add_parser("convert", help="turn the screenshots into WebP")
    parsed = parser.parse_args(arguments)
    if parsed.command == "draw":
        content = json.dumps({"pictures": asyncio.run(widget_pictures())})
        parsed.file.write_text(content, encoding="utf-8")
        return
    for path in convert():
        print(path)  # noqa: T201 - a command line tool


if __name__ == "__main__":
    main()
