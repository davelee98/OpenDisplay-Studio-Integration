"""Every grid style a plot offers is drawn, on both axes and from an old dashboard."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from odl_renderer import generate_image  # type: ignore[import-untyped]

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.const import STORAGE_KEY, STORAGE_VERSION
from custom_components.opendisplay_studio.dashboard_files import FILE_FORMAT
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    Installation,
    prepare_import,
)
from custom_components.opendisplay_studio.dashboards import (
    DashboardStore,
    validate_dashboard,
)
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from tests.test_history import FETCH, record
from tests.test_items import dashboard as dashboard_with

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from PIL import Image

AXES = ("yaxis", "xaxis")
LEFT, TOP, RIGHT, BOTTOM = 20, 20, 300, 200
BLACK = (0, 0, 0)


def plot_dashboard(axis: str, **settings: Any) -> dict[str, Any]:
    """Return a dashboard with a plot whose grid is the only thing in black."""
    dashboard = dashboard_with(
        [
            {
                "id": "plot",
                "kind": "primitive",
                "primitive": {
                    "type": "plot",
                    "x_start": LEFT,
                    "y_start": TOP,
                    "x_end": RIGHT,
                    "y_end": BOTTOM,
                    "data": [{"entity": "sensor.temperature", "color": "red"}],
                    axis: {"color": "red", "grid_color": "black", **settings},
                },
            }
        ]
    )
    dashboard["display"]["palette"] = "bwr"
    return dashboard


async def draw(
    hass: HomeAssistant, dashboard: dict[str, Any]
) -> tuple[Image.Image, str]:
    """Return the picture of a validated dashboard and its Code view."""
    history = {"sensor.temperature": [record(50, "18"), record(5, "23")]}
    with patch(FETCH, return_value=history):
        compiled = await async_compile_dashboard(hass, dashboard, DEFAULT_REGISTRY)
    assert compiled.warnings == []
    image = await generate_image(
        dashboard["display"]["width"],
        dashboard["display"]["height"],
        compiled.elements,
        background="white",
        accent_color="red",
        data_provider=compiled.history,
    )
    return image.convert("RGB"), compiled.yaml


def fullest_grid_line(image: Image.Image, axis: str) -> float:
    """Return how much of the plot its most complete grid line covers, from 0 to 1."""
    rows, columns = range(TOP, BOTTOM), range(LEFT, RIGHT)
    if axis == "yaxis":
        lines = [[(x, y) for x in columns] for y in rows]
    else:
        lines = [[(x, y) for y in rows] for x in columns]
    return max(
        sum(image.getpixel(point) == BLACK for point in line) / len(line)
        for line in lines
    )


def grid_styles(axis: str) -> dict[str, str]:
    """Return the styles the inspector offers for an axis, by their label."""
    nested = DEFAULT_PRIMITIVES.field("plot", axis)["nested"]
    field = next(child for child in nested if child["key"] == "grid_style")
    labels = field.get("optionLabels", {})
    return {
        labels.get(option, option).capitalize(): option for option in field["options"]
    }


@pytest.mark.parametrize("axis", AXES)
async def test_the_solid_style_draws_an_unbroken_grid(
    hass: HomeAssistant, axis: str
) -> None:
    style = grid_styles(axis)["Solid"]
    dashboard = validate_dashboard(
        plot_dashboard(axis, grid_style=style), DEFAULT_REGISTRY
    )

    image, code = await draw(hass, dashboard)

    assert fullest_grid_line(image, axis) > 0.95
    assert "grid_style: lines" in code


@pytest.mark.parametrize("axis", AXES)
async def test_every_offered_style_draws_a_picture_of_its_own(
    hass: HomeAssistant, axis: str
) -> None:
    settings = [{"grid": False}]
    settings += [{"grid_style": style} for style in grid_styles(axis).values()]
    coverage = set()
    for setting in settings:
        dashboard = validate_dashboard(
            plot_dashboard(axis, **setting), DEFAULT_REGISTRY
        )
        image, _ = await draw(hass, dashboard)
        coverage.add(fullest_grid_line(image, axis))

    assert len(coverage) == len(settings)


@pytest.mark.parametrize("axis", AXES)
async def test_a_stored_solid_grid_is_kept_and_drawn(
    hass: HomeAssistant, hass_storage: dict[str, Any], axis: str
) -> None:
    stored = {**plot_dashboard(axis, grid_style="solid"), "id": "old"}
    hass_storage[STORAGE_KEY] = {
        "version": STORAGE_VERSION,
        "key": STORAGE_KEY,
        "data": {"dashboards": [stored]},
    }
    store = DashboardStore(hass, DEFAULT_REGISTRY)
    await store.async_load()
    dashboard = store.get("old")
    assert dashboard is not None

    image, code = await draw(hass, dashboard)

    assert fullest_grid_line(image, axis) > 0.95
    assert "grid_style: lines" in code


@pytest.mark.parametrize("axis", AXES)
async def test_an_imported_solid_grid_is_drawn(hass: HomeAssistant, axis: str) -> None:
    old = plot_dashboard(axis, grid_style="solid")
    file = {"format": FILE_FORMAT, "version": 1, "dashboard": old}
    installation = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
    plan = prepare_import(file, "advanced", old["display"], Choices(), installation)
    dashboard = validate_dashboard(
        {**old, "items": plan["content"]["items"]}, DEFAULT_REGISTRY
    )

    image, _ = await draw(hass, dashboard)

    assert fullest_grid_line(image, axis) > 0.95
