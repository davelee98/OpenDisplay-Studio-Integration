"""Example content for an unconfigured widget in the editor only."""

from __future__ import annotations

import logging
from copy import deepcopy
from dataclasses import replace
from datetime import UTC, datetime
from typing import Any, Final

from custom_components.opendisplay_studio.color_mapping import (
    colors_to_map,
    recolored,
    used_colors,
)
from custom_components.opendisplay_studio.data_providers import missing_source
from custom_components.opendisplay_studio.element_check import checked_elements
from custom_components.opendisplay_studio.odl import WidgetContext
from custom_components.opendisplay_studio.prepared_primitives import with_exact_text
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.sdk.layout_overflow import (
    render_with_overflows,
)
from custom_components.opendisplay_studio.widget_fit import inside
from custom_components.opendisplay_studio.widgets import WidgetPackage, WidgetRegistry
from custom_components.opendisplay_studio.widgets.manifest import fields_with_data
from custom_components.opendisplay_studio.widgets.states import field_data_of

LOGGER = logging.getLogger(__name__)
# The time in a drawing without data. The real one tells the time zone of the home.
EXAMPLE_TIME: Final = datetime(2026, 9, 30, 8, 30, tzinfo=UTC)


def _sources(
    widget_id: str, picks: dict[str, Any], registry: WidgetRegistry, palette: str
) -> dict[str, Any]:
    widget = {"type": widget_id, "sources": picks, "options": {}}
    items = [{"kind": "widget", "widget": widget}]
    colors = used_colors(items, registry, DEFAULT_PRIMITIVES)
    mapping = {
        pair["source"]: pair["suggestion"] for pair in colors_to_map(colors, palette)
    }
    result: dict[str, Any] = recolored(items, mapping, registry, DEFAULT_PRIMITIVES)[0][
        "widget"
    ]["sources"]
    return result


def _example_context(
    package: WidgetPackage, context: WidgetContext, registry: WidgetRegistry
) -> WidgetContext | None:
    """Return the context with the best example of a package, or None without one."""
    state = package.examples.select(context.options)
    if state is None:
        return None
    return replace(
        context,
        sources=_sources(
            package.manifest["id"],
            state["sources"],
            registry,
            context.display.palette,
        ),
        data=deepcopy(state["data"]),
        now=state["now"],
        old_data={},
        field_data=deepcopy(field_data_of(state, package.manifest)),
    )


def _log_broken(package: WidgetPackage, error: BaseException) -> None:
    LOGGER.warning(
        "Cannot draw example for %s: %s", package.folder, type(error).__name__
    )


def simulated_context(
    package: WidgetPackage, context: WidgetContext, registry: WidgetRegistry
) -> WidgetContext:
    """
    Return the context with nothing of the home in it, for the check of a dashboard.

    Without a usable example every source of the context counts as missing.
    """
    try:
        example = _example_context(package, context, registry)
    except Exception as error:  # noqa: BLE001 - optional user files can contain anything
        _log_broken(package, error)
        example = None
    if example is not None:
        return example
    manifest = package.manifest
    field_data = {}
    data = {
        key: [missing_source("")]
        for key in (*manifest["homeData"], *manifest["displayData"])
    }
    for source in manifest["sources"]:
        key = source["key"]
        picks = context.sources.get(key, [])
        if "data" in source:
            data[key] = [missing_source(pick["id"]) for pick in picks]
        if fields := fields_with_data(source):
            field_data[key] = [
                {name: missing_source(pick[name]) for name in fields if pick.get(name)}
                for pick in picks
            ]
    return replace(
        context, data=data, field_data=field_data, old_data={}, now=EXAMPLE_TIME
    )


def example_elements(
    package: WidgetPackage, context: WidgetContext, registry: WidgetRegistry
) -> list[dict[str, Any]]:
    """Fall back to the actual drawing if an optional example fails."""
    try:
        sample = _example_context(package, context, registry)
        if sample is None:
            return []
        rendered, _ = render_with_overflows(package.renderer, sample)
        elements = checked_elements(rendered)
        # Example data must never request live images or recorder history.
        if any(element["type"] in {"dlimg", "plot"} for element in elements):
            return []
        return with_exact_text(
            element for element in elements if inside(context.box, element)
        )
    except BaseException as error:  # noqa: BLE001 - a package may even raise SystemExit
        _log_broken(package, error)
        return []
