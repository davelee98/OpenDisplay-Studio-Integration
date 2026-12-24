"""Draw every fixture with the installed libraries into a folder."""

from __future__ import annotations

import argparse
import asyncio
import logging
from collections.abc import AsyncIterator, Iterable
from datetime import UTC
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from typing import Any
from unittest.mock import patch

from freezegun import freeze_time
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from PIL import Image

from custom_components.opendisplay_studio.compiler import CompiledDashboard
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.fonts import FONT_FOLDER, FontLibrary
from custom_components.opendisplay_studio.icons import ICON_CODEPOINTS, ICON_FONT_FILE
from custom_components.opendisplay_studio.measure import use_font_directories
from custom_components.opendisplay_studio.odl import WidgetContext
from custom_components.opendisplay_studio.rendering import (
    OdlRenderResult,
    OdlRenderService,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)
from scripts.render_comparison.areas import element_areas
from scripts.render_comparison.environment import describe_environment
from scripts.render_comparison.icon_set import draw_icon_set
from scripts.render_comparison.result import (
    RenderedFixture,
    clear_run,
    save_fixture,
    save_run,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    draw,
    load_registry,
    load_states,
    showcase_contexts,
    widget_folder,
)
from tests.legacy_dashboards import CLOCK, history, legacy_dashboards
from tests.test_v2_pipeline import kitchen_temperature

EXAMPLE_WIDGET_DIRECTORY = Path("examples/widgets")
CATALOG_PALETTES = ("bw", "spectra6")
ICON_TYPES = frozenset({"icon", "icon_sequence"})
READ_HISTORY = "custom_components.opendisplay_studio.history.async_fetch_records"

type NamedFixture = tuple[str, RenderedFixture]


def _widget_contexts(
    registry: WidgetRegistry, root: Path, widget_id: str
) -> Iterable[tuple[str, WidgetContext]]:
    """Give every state at the sizes of the golden images, then the documentation."""
    states = load_states(widget_folder(root, widget_id))
    for state_id, state in states.items():
        for size_name, size in catalog_sizes(registry, widget_id).items():
            for palette in CATALOG_PALETTES:
                context = context_for(registry, widget_id, state, size, palette)
                yield f"{state_id}-{size_name}-{palette}", context
    showcases = showcase_contexts(registry, root, widget_id)
    for number, context in enumerate(showcases, start=1):
        yield f"documentation-{number}", context


def _has_icons(elements: list[dict[str, Any]]) -> bool:
    return any(element["type"] in ICON_TYPES for element in elements)


def _without_icons(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [element for element in elements if element["type"] not in ICON_TYPES]


class RendererWithoutIcons(OdlRenderService):
    """The renderer of the dashboards, which leaves the icons out."""

    async def async_render(self, **arguments: Any) -> OdlRenderResult:
        """Render everything but the icons."""
        arguments["elements"] = _without_icons(arguments["elements"])
        return await super().async_render(**arguments)


async def _draw_widget(context: WidgetContext, renderer: Any) -> RenderedFixture:
    picture, elements = await draw(context, renderer)
    without_icons = None
    if _has_icons(elements):
        without_icons, _ = await draw(
            context, lambda same_context: _without_icons(renderer(same_context))
        )
    return RenderedFixture(
        picture=picture,
        elements=elements,
        item_bounds={},
        warnings=[],
        areas=element_areas(elements, (context.box.width, context.box.height)),
        without_icons=without_icons,
    )


async def draw_widgets(
    root: Path, widget_ids: Iterable[str] | None = None
) -> AsyncIterator[NamedFixture]:
    """Draw the widgets under `root`, all of them unless some are named."""
    registry = load_registry(root)
    if registry.errors:
        # The registry leaves these out, and nobody would miss their fixtures.
        message = f"Widgets cannot be loaded: {registry.errors}"
        raise ValueError(message)
    for widget_id in sorted(widget_ids or registry.widget_types):
        renderer = registry.renderer(widget_id)
        for name, context in _widget_contexts(registry, root, widget_id):
            yield f"widgets/{widget_id}/{name}", await _draw_widget(context, renderer)


async def _dashboard_picture(
    hass: HomeAssistant, dashboard: dict[str, Any]
) -> tuple[Image.Image, CompiledDashboard]:
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)
    with Image.open(BytesIO(rendered.picture.png)) as image:
        return image.convert("RGB"), rendered.compiled


async def _draw_dashboard(
    hass: HomeAssistant, dashboard: dict[str, Any]
) -> RenderedFixture:
    picture, compiled = await _dashboard_picture(hass, dashboard)
    without_icons = None
    if _has_icons(compiled.elements):
        services = hass.data[DOMAIN]
        with patch.object(services, "renderer", services.renderer_without_icons):
            without_icons, _ = await _dashboard_picture(hass, dashboard)
    display = dashboard["display"]
    return RenderedFixture(
        picture=picture,
        elements=compiled.elements,
        item_bounds=compiled.item_bounds,
        warnings=[warning.as_dict() for warning in compiled.warnings],
        areas=element_areas(
            compiled.elements,
            (display["width"], display["height"]),
            display["rotation"],
        ),
        without_icons=without_icons,
    )


def _home_assistant(config_folder: str, registry: WidgetRegistry) -> HomeAssistant:
    """Return a Home Assistant with what a dashboard needs, but not started."""
    hass = HomeAssistant(config_folder)
    fonts = FontLibrary(Path(hass.config.path(*FONT_FOLDER))).directories
    use_font_directories(fonts)
    hass.data[DOMAIN] = SimpleNamespace(
        widgets=registry,
        # No fixture has a web address, so the renderer needs no session.
        renderer=OdlRenderService(None, font_dirs=fonts),  # type: ignore[arg-type]
        renderer_without_icons=RendererWithoutIcons(
            None,  # type: ignore[arg-type]
            font_dirs=fonts,
        ),
    )
    kitchen_temperature(hass)
    return hass


async def draw_dashboards(
    dashboards: dict[str, dict[str, Any]],
) -> AsyncIterator[NamedFixture]:
    """Draw each dashboard as the display receives it."""
    registry = load_registry(BUILTIN_WIDGET_DIRECTORY)
    with TemporaryDirectory() as config_folder:
        hass = _home_assistant(config_folder, registry)
        try:
            with patch(READ_HISTORY, return_value=history()):
                for name, value in dashboards.items():
                    dashboard = validate_dashboard(value, registry)
                    yield name, await _draw_dashboard(hass, dashboard)
        finally:
            await hass.async_stop(force=True)


async def render_fixtures(out: Path) -> int:
    """Draw every fixture into `out` at a fixed time and return how many there are."""
    clear_run(out)
    dt_util.set_default_time_zone(UTC)
    count = 0
    with freeze_time(CLOCK, real_asyncio=True):
        for fixtures in (
            draw_dashboards(legacy_dashboards()),
            draw_widgets(BUILTIN_WIDGET_DIRECTORY),
            draw_widgets(EXAMPLE_WIDGET_DIRECTORY),
        ):
            async for name, fixture in fixtures:
                save_fixture(out, name, fixture)
                count += 1
    save_run(
        out,
        describe_environment({"clock": CLOCK.isoformat(), "time zone": "UTC"}),
        draw_icon_set(
            {name: f"{code:X}" for name, code in ICON_CODEPOINTS.items()},
            ICON_FONT_FILE,
        ),
    )
    return count


def main(arguments: list[str] | None = None) -> None:
    """Draw the fixtures into the folder named on the command line."""
    parser = argparse.ArgumentParser(prog="render_comparison.render")
    parser.add_argument("out", type=Path, help="folder to write the pictures to")
    parsed = parser.parse_args(arguments)
    logging.basicConfig(level=logging.WARNING)
    count = asyncio.run(render_fixtures(parsed.out))
    print(f"Drew {count} fixtures into {parsed.out}")  # noqa: T201 - a command line tool


if __name__ == "__main__":
    main()
