"""
The folder a run is written to: a PNG and a JSON file per fixture.

A fixture with icons has a second PNG, drawn without them. `icons.json` and `icons.png`
hold the character and the drawing of every icon name. `environment.json` holds the
versions and the fixed inputs. It is written last, so a run that failed halfway has none
and cannot be compared.
"""

from __future__ import annotations

import json
import shutil
from base64 import b64decode
from dataclasses import asdict, dataclass
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from typing import Any

from PIL import Image

from scripts.render_comparison.icon_set import IconSet

ENVIRONMENT_FILE = "environment.json"
ICONS_FILE = "icons.json"
ICON_SHEET_FILE = "icons.png"
FIXTURES = "fixtures"
WITHOUT_ICONS = ".without-icons.png"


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
    # For reading only: what the editor says is not part of what a display shows.
    warnings: list[Any]
    areas: list[Area]
    # The same fixture drawn without its icons; None when it has none.
    without_icons: Image.Image | None = None


def _picture_hash(image: Image.Image) -> str:
    content = f"{image.mode} {image.size}".encode() + image.tobytes()
    return f"picture:{sha256(content).hexdigest()}"


def _as_json(value: Any) -> str:
    """Write what JSON has no form for: images as their hash, the rest as text."""
    if isinstance(value, Image.Image):
        return _picture_hash(value)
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
    if fixture.without_icons is not None:
        fixture.without_icons.save(_path(folder, name, WITHOUT_ICONS))


def _with_picture_hash(element: dict[str, Any]) -> dict[str, Any]:
    """Return an image with its hash, also from a Studio that kept its data address."""
    _, mark, content = str(element.get("url")).partition(";base64,")
    if element.get("type") != "dlimg" or not mark:
        return element
    with Image.open(BytesIO(b64decode(content))) as image:
        return {**element, "url": _picture_hash(image)}


def _load_picture(path: Path) -> Image.Image:
    with Image.open(path) as image:
        return image.convert("RGB")


def load_fixture(folder: Path, name: str) -> RenderedFixture:
    """Read a fixture written by `save_fixture`."""
    output = read_json(_path(folder, name, ".json"))
    without_icons = _path(folder, name, WITHOUT_ICONS)
    return RenderedFixture(
        picture=_load_picture(_path(folder, name, ".png")),
        elements=[_with_picture_hash(element) for element in output["elements"]],
        item_bounds=output["item_bounds"],
        warnings=output["warnings"],
        areas=[Area(**area) for area in output["areas"]],
        without_icons=_load_picture(without_icons) if without_icons.is_file() else None,
    )


def fixture_names(folder: Path) -> list[str]:
    """Return the name of every fixture in the folder of a run."""
    root = folder / FIXTURES
    return sorted(
        path.relative_to(root).with_suffix("").as_posix()
        for path in root.rglob("*.json")
    )


def clear_run(folder: Path) -> None:
    """Delete an earlier run; a file that cannot be deleted is an error."""
    for name in (ENVIRONMENT_FILE, ICONS_FILE, ICON_SHEET_FILE):
        (folder / name).unlink(missing_ok=True)
    if (folder / FIXTURES).exists():
        shutil.rmtree(folder / FIXTURES)


def save_run(folder: Path, environment: dict[str, str], icons: IconSet) -> None:
    """Write what is true of the whole run, after all of its fixtures."""
    write_json(folder / ICONS_FILE, icons.characters)
    icons.sheet.save(folder / ICON_SHEET_FILE)
    write_json(folder / ENVIRONMENT_FILE, environment)


def load_environment(folder: Path) -> dict[str, str]:
    """Return the versions and the fixed inputs of a run."""
    path = folder / ENVIRONMENT_FILE
    if not path.is_file():
        message = f"{folder} holds no finished run"
        raise ValueError(message)
    environment: dict[str, str] = read_json(path)
    return environment


def load_icons(folder: Path) -> IconSet:
    """Return the character and the drawing of every icon name."""
    with Image.open(folder / ICON_SHEET_FILE) as image:
        sheet = image.convert("L")
    return IconSet(read_json(folder / ICONS_FILE), sheet)
