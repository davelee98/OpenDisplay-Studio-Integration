"""
Every built-in widget, rendered from its `states.yml` at three sizes.

A state is one scenario: options, the picks per source, and what each pick's
provider would resolve to. The harness draws it through the real `odl-renderer`,
checks that nothing leaves the frame and compares the picture with a golden image.

Run with `UPDATE_GOLDEN=1` to write the golden images again, on Linux and on `studio_v2`
in the environment of `scripts.dev_environment`: the released renderer draws old icons.
Then look at the diff of the PNG files before committing them.
"""

from __future__ import annotations

import os
from copy import deepcopy
from pathlib import Path
from typing import Any

import pytest
from PIL import Image

from custom_components.opendisplay_studio.element_check import checked_elements
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.render_comparison.compare import marked_picture
from scripts.render_comparison.report import side_by_side
from scripts.widget_devkit import scenario
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    draw,
    load_states,
)

HERE = Path(__file__).parent
GOLDEN = HERE / "golden"


def sizes(widget_id: str) -> dict[str, tuple[int, int]]:
    return catalog_sizes(DEFAULT_REGISTRY, widget_id)


def widget_folder(widget_id: str) -> Path:
    return scenario.widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_id)


STATES = {
    widget_id: load_states(widget_folder(widget_id))
    for widget_id in sorted(DEFAULT_REGISTRY.widget_types)
}
CASES = [
    pytest.param(
        widget_id, state_id, size_name, id=f"{widget_id}-{state_id}-{size_name}"
    )
    for widget_id, states in STATES.items()
    for state_id in states
    for size_name in ("min", "default", "large")
]


def anchors_inside(elements: list[dict[str, Any]], size: tuple[int, int]) -> list[str]:
    """Name every element whose anchor lies outside the frame."""
    width, height = size
    outside = []
    for element in elements:
        x = element.get("x", element.get("x_start"))
        y = element.get("y", element.get("y_start"))
        if x is None or y is None:
            continue
        if not (0 <= x <= width and 0 <= y <= height):
            outside.append(f"{element['type']} at {x},{y}")
    return outside


async def draw_state(
    widget_id: str, state_id: str, size: tuple[int, int], palette: str
) -> tuple[Image.Image, list[dict[str, Any]]]:
    state = deepcopy(STATES[widget_id][state_id])
    context = context_for(DEFAULT_REGISTRY, widget_id, state, size, palette)
    return await draw(context, DEFAULT_REGISTRY.renderer(widget_id))


@pytest.mark.parametrize(("widget_id", "state_id", "size_name"), CASES)
async def test_widget_matches_its_golden_image(
    widget_id: str, state_id: str, size_name: str, tmp_path: Path
) -> None:
    size = sizes(widget_id)[size_name]

    image, elements = await draw_state(widget_id, state_id, size, "bw")

    assert anchors_inside(elements, size) == []
    # A dashboard draws a checked copy, which must not differ from what is drawn here.
    assert checked_elements(elements) == elements
    golden = GOLDEN / widget_id / f"{state_id}-{size_name}.png"
    missing_text = (
        state_id == "missing-sources"
        and size_name == "default"
        and not any(element["type"] == "text" for element in elements)
    )
    if os.environ.get("UPDATE_GOLDEN"):
        assert not missing_text
        golden.parent.mkdir(parents=True, exist_ok=True)
        image.save(golden)
    assert golden.is_file(), f"no golden image {golden.name}; run with UPDATE_GOLDEN=1"
    with Image.open(golden) as file:
        expected = file.convert("RGB")
    if image.size == expected.size and image.tobytes() == expected.tobytes():
        # Let pixel mismatches reach the comparison below even when text is missing.
        assert not missing_text
        return
    # Expected, drawn and marked: the workflow keeps this picture of a failed run.
    comparison = tmp_path / f"golden-{widget_id}-{golden.name}"
    marked = marked_picture(expected, image)
    side_by_side([expected, image, marked]).save(comparison)
    pytest.fail(f"{golden.name} differs from what is drawn, see {comparison}")


@pytest.mark.parametrize(("widget_id", "state_id", "size_name"), CASES)
async def test_widget_renders_in_a_six_colour_palette(
    widget_id: str, state_id: str, size_name: str
) -> None:
    size = sizes(widget_id)[size_name]

    image, elements = await draw_state(widget_id, state_id, size, "spectra6")

    assert image.size == size
    assert anchors_inside(elements, size) == []


@pytest.mark.parametrize("widget_id", list(STATES))
def test_every_widget_has_a_state_without_sources(widget_id: str) -> None:
    assert "missing-sources" in STATES[widget_id]
