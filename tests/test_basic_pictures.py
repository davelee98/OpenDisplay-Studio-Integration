"""The pictures of the Basic editor in the README can be made again."""

from __future__ import annotations

import base64
import io
from typing import TYPE_CHECKING

from PIL import Image

from scripts.basic_pictures import (
    SAMPLES,
    convert,
    dashboard_pictures,
    guide_picture,
    widget_pictures,
)

if TYPE_CHECKING:
    from pathlib import Path


async def test_each_widget_is_drawn_in_the_size_of_its_region() -> None:
    sizes = {}
    for widget_id, url in (await widget_pictures()).items():
        encoded = url.removeprefix("data:image/png;base64,")
        with Image.open(io.BytesIO(base64.b64decode(encoded))) as image:
            sizes[widget_id] = image.size

    assert sizes["weather"] == sizes["calendar"]
    assert sizes["gauge"] == sizes["thermometer"]
    # Two columns and the gap between them.
    assert abs(sizes["weather"][0] - (2 * sizes["gauge"][0] + 8)) <= 1


async def test_each_dashboard_of_the_list_is_drawn_in_its_size() -> None:
    pictures = await dashboard_pictures()

    assert list(pictures) == list(SAMPLES)
    for name, url in pictures.items():
        encoded = url.removeprefix("data:image/png;base64,")
        with Image.open(io.BytesIO(base64.b64decode(encoded))) as image:
            assert image.size == SAMPLES[name].size


async def test_the_guide_shows_the_first_starter_in_full() -> None:
    [(name, url)] = (await guide_picture()).items()

    assert name == "My day"
    encoded = url.removeprefix("data:image/png;base64,")
    with Image.open(io.BytesIO(base64.b64decode(encoded))) as image:
        assert image.size == (800, 480)


def test_only_the_pictures_of_the_browser_test_become_webp(
    tmp_path: Path,
) -> None:
    for name in ("basic-grid", "gallery", "guide", "rotation"):
        Image.new("RGB", (20, 10), "white").save(tmp_path / f"{name}.png")

    assert convert(tmp_path) == [
        tmp_path / "basic-grid.webp",
        tmp_path / "gallery.webp",
        tmp_path / "guide.webp",
    ]

    names = sorted(path.name for path in tmp_path.iterdir())
    assert names == ["basic-grid.webp", "gallery.webp", "guide.webp", "rotation.png"]
