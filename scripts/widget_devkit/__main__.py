"""Command line of the widget devkit: a live preview, pictures and a check."""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path
from typing import Any

import yaml  # type: ignore[import-untyped]
from aiohttp import web

from custom_components.opendisplay_studio import compat
from scripts.widget_devkit.check import check_widget, load_packages
from scripts.widget_devkit.report import lines_of
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    load_preview,
    load_registry,
    load_states,
    png_bytes,
    widget_folder,
    with_options,
)
from scripts.widget_devkit.server import create_app

DEFAULT_ROOT = Path("custom_components/opendisplay_studio/widgets")
DEFAULT_PORT = 8765
# The exit code when no Inklet was found: neither a success nor a problem.
NOTHING_CHECKED = 2
NO_OVERFLOW_REPORT = (
    "The installed odl-layout cannot say whether content fits, so text that is cut off "
    "inside the frame is not found. The README says how to get the development version."
)


def _parse(arguments: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="widget_devkit", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    serve = commands.add_parser("serve", help="live preview in the browser")
    serve.add_argument("--port", type=int, default=DEFAULT_PORT)

    render = commands.add_parser("render", help="write every state at every size")
    render.add_argument("--out", type=Path, required=True)
    render.add_argument("--widget", help="draw only this widget id")
    render.add_argument(
        "--option",
        action="append",
        default=[],
        metavar="KEY=VALUE",
        help="set an option of the widget, e.g. --option showFrame=false",
    )

    check = commands.add_parser(
        "check", help="say what is wrong: errors, lost content, missing translations"
    )
    check.add_argument("--widget", help="check only this widget id")

    for command in (serve, render, check):
        command.add_argument(
            "--root",
            type=Path,
            default=DEFAULT_ROOT,
            help="folder holding the widget packages",
        )
    return parser.parse_args(arguments)


def _option_overrides(arguments: argparse.Namespace) -> dict[str, Any]:
    overrides: dict[str, Any] = {}
    for assignment in arguments.option:
        key, _, value = assignment.partition("=")
        overrides[key] = yaml.safe_load(value)
    return overrides


async def _render_all(arguments: argparse.Namespace) -> int:
    registry = load_registry(arguments.root)
    overrides = _option_overrides(arguments)
    written = 0
    for widget_id in sorted(registry.widget_types):
        if arguments.widget and arguments.widget != widget_id:
            continue
        folder = widget_folder(arguments.root, widget_id)
        preview = load_preview(folder)
        for state_id, state in load_states(folder).items():
            for size in preview.sizes:
                context = context_for(
                    registry,
                    widget_id,
                    with_options(state, overrides),
                    (size.width, size.height),
                    preview.palette,
                )
                image, _ = await draw(context, registry.renderer(widget_id))
                name = f"{state_id}-{size.name.replace(' ', '-')}.png"
                target = arguments.out / widget_id / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(png_bytes(image))
                written += 1
    return written


def _say(*lines: str) -> None:
    """Print, and at once: checking every built-in takes a while."""
    print(*lines, sep="\n", flush=True)  # noqa: T201 - a command line tool


async def _check(arguments: argparse.Namespace) -> int:
    """Say what is wrong and return the exit code: 0 for nothing, 1 for something."""
    packages = load_packages(arguments.root)
    ids, broken = packages.ids, packages.broken
    if arguments.widget:
        # The folder of an Inklet is called like it, with underscores: both are fine.
        folder = packages.folder(arguments.widget)
        ids = [each for each in ids if packages.folder(each) == folder]
        broken = {
            name: finding for name, finding in broken.items() if name == folder.name
        }
    if not ids and not broken:
        wanted = f"the Inklet {arguments.widget}" if arguments.widget else "an Inklet"
        found = f"It has {', '.join(packages.ids)}. " if packages.ids else ""
        _say(
            f"There is no folder of {wanted} in {arguments.root}. "
            f"{found}--root takes the folder that holds the folders of the Inklets."
        )
        return NOTHING_CHECKED
    if not compat.supports_overflow_report():
        _say(NO_OVERFLOW_REPORT)
    for name, finding in broken.items():
        _say(name, f"  {finding.text}.")
    has_problems = bool(broken)
    for widget_id in ids:
        # First the name, to see which Inklet never ends.
        _say(widget_id)
        report = await check_widget(packages, widget_id)
        _say(*lines_of(report))
        has_problems = has_problems or bool(report.problems)
    _say("There are problems." if has_problems else "No problems found.")
    return int(has_problems)


def main(arguments: list[str] | None = None) -> int:
    """Run the command named on the command line and return its exit code."""
    parsed = _parse(arguments)
    if parsed.command == "serve":
        web.run_app(create_app(parsed.root), host="127.0.0.1", port=parsed.port)
        return 0
    if parsed.command == "check":
        return asyncio.run(_check(parsed))
    count = asyncio.run(_render_all(parsed))
    _say(f"Wrote {count} pictures to {parsed.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
