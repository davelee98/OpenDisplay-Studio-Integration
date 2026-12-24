"""Debug a single renderer invocation at the first preview size."""

from __future__ import annotations

import argparse
import asyncio
from pathlib import Path

import yaml  # type: ignore[import-untyped]

from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_preview,
    load_registry,
    load_states,
    widget_folder,
)


async def debug(root: Path, widget_id: str, state_id: str) -> None:
    """Run the selected state and show its ODL in the debug console."""
    registry = load_registry(root)
    folder = widget_folder(root, widget_id)
    preview = load_preview(folder)
    size = preview.sizes[0]
    context = context_for(
        registry,
        widget_id,
        load_states(folder)[state_id],
        (size.width, size.height),
        preview.palette,
    )
    _, elements = await draw(context, registry.renderer(widget_id))
    print(yaml.safe_dump(elements, allow_unicode=True, sort_keys=False))  # noqa: T201


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("widget")
    parser.add_argument("state")
    arguments = parser.parse_args()
    asyncio.run(debug(arguments.root, arguments.widget, arguments.state))
