"""
The folder a run is written to: a PNG and a JSON file per fixture.

`environment.json` beside them holds the versions and the fixed inputs of the run,
and `icons.json` the character the renderer draws for every icon name.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from hashlib import sha256
from pathlib import Path
from typing import Any

from PIL import Image

ENVIRONMENT_FILE = "environment.json"
ICONS_FILE = "icons.json"
FIXTURES = "fixtures"


@dataclass(frozen=True, slots=True)
class Area:
    """The pixels an element of `type` may touch; right and bottom are exclusive."""

    type: str
    left: int
    top: int
    right: int
    bottom: int


@dataclass(frozen=True, slots=True)
class RenderedFixture:
    """What the pipeline gives for one fixture."""

    picture: Image.Image
    elements: list[dict[str, Any]]
    item_bounds: dict[str, dict[str, int]]
    warnings: list[str]
    areas: list[Area]


def _as_json(value: Any) -> str:
    """Write what JSON has no form for: image data as its hash, the rest as text."""
    if isinstance(value, bytes):
        return f"sha256:{sha256(value).hexdigest()}"
    return str(value)


def write_json(path: Path, value: Any) -> None:
    """Write `value` in the same layout and line endings on every platform."""
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, indent=1, ensure_ascii=False, default=_as_json)
    path.write_text(text + "\n", encoding="utf-8", newline="\n")


def read_json(path: Path) -> Any:
    """Read a file written by `write_json`."""
    return json.loads(path.read_text(encoding="utf-8"))


def _path(folder: Path, name: str, suffix: str) -> Path:
    return folder / FIXTURES / f"{name}{suffix}"


def save_fixture(folder: Path, name: str, fixture: RenderedFixture) -> None:
    """Write a fixture; `name` may hold folders, as in `dashboards/home`."""
    write_json(
        _path(folder, name, ".json"),
        {
            "elements": fixture.elements,
            "item_bounds": fixture.item_bounds,
            "warnings": fixture.warnings,
            "areas": [asdict(area) for area in fixture.areas],
        },
    )
    fixture.picture.save(_path(folder, name, ".png"))


def load_fixture(folder: Path, name: str) -> RenderedFixture:
    """Read a fixture written by `save_fixture`."""
    output = read_json(_path(folder, name, ".json"))
    with Image.open(_path(folder, name, ".png")) as image:
        picture = image.convert("RGB")
    return RenderedFixture(
        picture=picture,
        elements=output["elements"],
        item_bounds=output["item_bounds"],
        warnings=output["warnings"],
        areas=[Area(**area) for area in output["areas"]],
    )


def fixture_names(folder: Path) -> list[str]:
    """Return the name of every fixture in the folder of a run."""
    root = folder / FIXTURES
    return sorted(
        path.relative_to(root).with_suffix("").as_posix()
        for path in root.rglob("*.json")
    )


def save_run(folder: Path, environment: dict[str, Any], icons: dict[str, str]) -> None:
    """Write what is true of the whole run."""
    write_json(folder / ENVIRONMENT_FILE, environment)
    write_json(folder / ICONS_FILE, icons)


def load_environment(folder: Path) -> dict[str, Any]:
    """Return the versions and the fixed inputs of a run."""
    environment: dict[str, Any] = read_json(folder / ENVIRONMENT_FILE)
    return environment


def load_icons(folder: Path) -> dict[str, str]:
    """Return the character of every icon name, as hexadecimal text."""
    icons: dict[str, str] = read_json(folder / ICONS_FILE)
    return icons
