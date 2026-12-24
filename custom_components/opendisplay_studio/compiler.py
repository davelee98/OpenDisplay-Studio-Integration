"""Compile semantic Studio dashboards into structured ODL elements."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime
from time import monotonic
from typing import TYPE_CHECKING, Any, Final

import yaml  # type: ignore[import-untyped]
from homeassistant.util import dt as dt_util

from .data_providers.resolver import HOME, DataResolver, RequestKey, provider_params
from .expressions import (
    Resolution,
    async_resolve_expressions,
    has_expressions,
)
from .flatten import (
    Placed,
    background_element,
    flatten_items,
    without_turn,
)
from .font_fallback import InstalledFonts, with_installed_fonts
from .fonts import font_directories
from .history import RecordedHistory, async_prefetch_history
from .images import async_load_images
from .odl import Box, DisplayContext, WidgetContext, rectangle, text
from .palette import accent_color_for_palette
from .prepared_primitives import PreparedPrimitive, prepare_primitives
from .raw_yaml import raw_elements
from .render_warnings import RenderWarning, WarningCode, item_warning
from .sdk.layout_overflow import render_with_overflows
from .widget_fit import fit_warnings, inside
from .widgets import WidgetPackage, WidgetPackageError, WidgetRegistry
from .widgets.options import option_defaults

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

RENDER_BUDGET_SECONDS: Final = 0.2
PLACEHOLDER_SIZE: Final = 14


class DashboardCompileError(RuntimeError):
    """A semantic item could not be compiled into ODL."""


@dataclass(frozen=True, slots=True)
class CompiledDashboard:
    """Renderer-ready ODL plus editor metadata."""

    elements: list[dict[str, Any]]
    item_bounds: dict[str, dict[str, int]]
    warnings: list[RenderWarning]
    dependencies: Resolution
    # The text of the Code view, or empty for a picture that is not for the editor.
    yaml: str
    data_ms: float
    compile_ms: float
    history: RecordedHistory | None = None
    # Turned primitives as drawn upright, by item id, to find what they turn about.
    turned: dict[str, dict[str, Any]] = field(default_factory=dict)


@dataclass(slots=True)
class _WidgetJob:
    """One widget instance to render, and where its data will come from."""

    placed: Placed
    package: WidgetPackage
    options: dict[str, Any]
    picks: dict[str, list[dict[str, Any]]]
    requests: dict[str, list[RequestKey]] = field(default_factory=dict)


def _frame_box(frame: dict[str, int]) -> Box:
    return Box(frame["x"], frame["y"], frame["width"], frame["height"])


def _turned_primitives(
    placed_items: list[Placed], primitives: dict[str, PreparedPrimitive]
) -> dict[str, dict[str, Any]]:
    """Return the shown primitives that are turned, as they are drawn upright."""
    shown = {placed.item["id"] for placed in placed_items if not placed.hidden}
    return {
        item_id: without_turn(primitive.element)
        for item_id, primitive in primitives.items()
        if item_id in shown
        and primitive.element is not None
        and primitive.element.get("rotation")
    }


def _draw_primitive(
    primitive: PreparedPrimitive,
    elements: list[dict[str, Any]],
    warnings: list[RenderWarning],
) -> None:
    """Add the element of a shown primitive, unless it cannot be drawn, and its warnings."""
    warnings.extend(primitive.warnings)
    if primitive.element is not None:
        elements.append(primitive.element)


def _exact_texts(primitives: dict[str, PreparedPrimitive]) -> set[str]:
    """Return the ids of the texts drawn with the renderer's exact text layout."""
    return {
        item_id
        for item_id, primitive in primitives.items()
        if primitive.element is not None and primitive.element.get("exact_layout")
    }


def _plan_widgets(
    placed_items: list[Placed],
    registry: WidgetRegistry,
    resolver: DataResolver,
    installed: InstalledFonts,
    warnings: list[RenderWarning],
) -> dict[str, _WidgetJob]:
    """Register the data every visible, installed widget needs."""
    jobs: dict[str, _WidgetJob] = {}
    for placed in placed_items:
        item = placed.item
        if item["kind"] != "widget" or placed.hidden:
            continue
        widget = item["widget"]
        try:
            package = registry.package(widget["type"])
        except WidgetPackageError:
            warnings.append(
                item_warning(
                    item, WarningCode.WIDGET_NOT_INSTALLED, widget=widget["type"]
                )
            )
            continue
        manifest = package.manifest
        options = {**option_defaults(manifest), **widget.get("options", {})}
        if "font" in options:
            options["font"] = installed.resolve(options["font"], item, warnings)
        job = _WidgetJob(placed, package, options, widget.get("sources", {}))
        for source in manifest["sources"]:
            provider_name = source.get("data")
            if provider_name is None:
                continue
            params = provider_params(manifest, provider_name, options)
            job.requests[source["key"]] = [
                resolver.request(provider_name, pick["id"], params)
                for pick in job.picks.get(source["key"], [])
            ]
        for key, provider_name in manifest["homeData"].items():
            params = provider_params(manifest, provider_name, options)
            job.requests[key] = [resolver.request(provider_name, HOME, params)]
        jobs[item["id"]] = job
    return jobs


def _missing_widget_elements(box: Box, widget_type: str) -> list[dict[str, Any]]:
    """Draw a hatched frame naming a widget that is not installed."""
    elements = [rectangle(box, fill="white", outline="black", width=1)]
    step = 12
    for offset in range(step, box.width + box.height, step):
        start = (box.x + min(offset, box.width - 1), box.y + max(0, offset - box.width))
        end = (box.x + max(0, offset - box.height), box.y + min(offset, box.height - 1))
        elements.append(
            {
                "type": "line",
                "x_start": start[0],
                "y_start": start[1],
                "x_end": end[0],
                "y_end": end[1],
                "fill": "black",
                "width": 1,
            }
        )
    elements.append(
        text(
            widget_type,
            x=box.x + box.width // 2,
            y=box.y + box.height // 2,
            size=PLACEHOLDER_SIZE,
            anchor="mm",
        )
    )
    return elements


def _render_widget(
    job: _WidgetJob,
    resolver: DataResolver,
    context_parts: tuple[Box, DisplayContext, str, datetime],
    registry: WidgetRegistry,
    warnings: list[RenderWarning],
) -> list[dict[str, Any]]:
    box, display, language, now = context_parts
    item = job.placed.item
    context = WidgetContext(
        instance_id=item["id"],
        box=box,
        display=display,
        language=language,
        options=job.options,
        sources=job.picks,
        data={
            key: [resolver.value(request) for request in requests]
            for key, requests in job.requests.items()
        },
        now=now,
        strings=registry.strings(item["widget"]["type"], language),
    )
    started = monotonic()
    rendered, overflows = render_with_overflows(job.package.renderer, context)
    if monotonic() - started > RENDER_BUDGET_SECONDS:
        budget_ms = round(RENDER_BUDGET_SECONDS * 1000)
        warnings.append(item_warning(item, WarningCode.WIDGET_SLOW, budget=budget_ms))
    minimum = job.package.manifest["layout"]["minSize"]
    warnings.extend(fit_warnings(item, minimum, box, rendered, overflows))
    return [element for element in rendered if inside(box, element)]


def _code(
    dashboard: dict[str, Any],
    widget_elements: dict[str, list[dict[str, Any]]],
    primitives: dict[str, PreparedPrimitive],
) -> str:
    """Return the text of the Code view."""
    elements = raw_elements(
        flatten_items(dashboard["items"]), widget_elements, _exact_texts(primitives)
    )
    text_of_elements: str = yaml.safe_dump(
        elements, sort_keys=False, allow_unicode=True
    )
    return text_of_elements


async def async_compile_dashboard(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    registry: WidgetRegistry,
    *,
    with_code: bool = True,
) -> CompiledDashboard:
    """
    Resolve declared data once, then compile every item in z-order.

    Without `with_code` the text of the Code view is left out. Writing it can take a
    quarter of the time of a picture, and only the editor shows it.
    """
    started = monotonic()
    warnings: list[RenderWarning] = []
    display_value = dashboard["display"]
    resolution = Resolution(items=dashboard["items"])
    if has_expressions(dashboard["items"]):
        resolution = await async_resolve_expressions(
            hass,
            dashboard["items"],
            display_value["width"],
            display_value["height"],
        )
    warnings.extend(resolution.warnings)
    installed = await InstalledFonts.for_items(hass, resolution.items)
    placed_items = with_installed_fonts(
        flatten_items(resolution.items), installed, warnings
    )
    resolver = DataResolver(registry.providers)
    jobs = _plan_widgets(placed_items, registry, resolver, installed, warnings)
    await resolver.async_resolve(hass, dashboard["language"])
    warnings.extend(resolver.warnings)
    resolution.entities |= resolver.source_ids
    data_done = monotonic()
    display = DisplayContext(
        width=display_value["width"],
        height=display_value["height"],
        palette=display_value["palette"],
        background=display_value["background"],
        accent_color=accent_color_for_palette(display_value["palette"]),
        # Only widgets lay text out by font name; most dashboards never need the folder.
        font_dirs=tuple(font_directories(hass)) if jobs else (),
    )
    primitives = await asyncio.to_thread(
        prepare_primitives, placed_items, (display.width, display.height)
    )
    elements: list[dict[str, Any]] = []
    widget_elements: dict[str, list[dict[str, Any]]] = {}
    item_bounds: dict[str, dict[str, int]] = {}
    now = dt_util.now()
    for placed in placed_items:
        item = placed.item
        try:
            if item["kind"] == "container":
                item_bounds[item["id"]] = Box(
                    placed.x + item["x"],
                    placed.y + item["y"],
                    item["width"],
                    item["height"],
                ).as_dict()
                if item["background"] is not None and not placed.hidden:
                    elements.append(background_element(item, placed.x, placed.y))
                continue
            if item["kind"] == "primitive":
                item_bounds[item["id"]] = primitives[item["id"]].box.as_dict()
                if not placed.hidden:
                    _draw_primitive(primitives[item["id"]], elements, warnings)
                continue
            frame = _frame_box(item["frame"]).moved(placed.x, placed.y)
            item_bounds[item["id"]] = frame.as_dict()
            if placed.hidden:
                continue
            if item["id"] not in jobs:
                elements.extend(_missing_widget_elements(frame, item["widget"]["type"]))
                continue
            content_box = frame.inset(item.get("layout", {}).get("padding", 0))
            # Laying a widget out reads font files, so it runs off the event loop.
            rendered = await asyncio.to_thread(
                _render_widget,
                jobs[item["id"]],
                resolver,
                (content_box, display, dashboard["language"], now),
                registry,
                warnings,
            )
            widget_elements[item["id"]] = rendered
            elements.extend(rendered)
        except (KeyError, TypeError, ValueError) as err:
            raise DashboardCompileError(f"Item {item['id']}: {err}") from err
    elements = await async_load_images(hass, elements, warnings)
    elements, history = await async_prefetch_history(hass, elements, warnings)
    compiled_done = monotonic()
    return CompiledDashboard(
        elements=elements,
        item_bounds=item_bounds,
        warnings=warnings,
        dependencies=resolution,
        yaml=_code(dashboard, widget_elements, primitives) if with_code else "",
        data_ms=round((data_done - started) * 1000, 2),
        compile_ms=round((compiled_done - data_done) * 1000, 2),
        history=history,
        turned=_turned_primitives(placed_items, primitives),
    )
