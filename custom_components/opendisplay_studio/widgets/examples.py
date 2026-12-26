"""Example content for an unconfigured widget in the editor only."""

from __future__ import annotations

import logging
from copy import deepcopy
from dataclasses import replace
from typing import Any

from custom_components.opendisplay_studio.color_mapping import (
    colors_to_map,
    recolored,
    used_colors,
)
from custom_components.opendisplay_studio.element_check import checked_elements
from custom_components.opendisplay_studio.odl import WidgetContext
from custom_components.opendisplay_studio.prepared_primitives import with_exact_text
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.sdk.layout_overflow import (
    render_with_overflows,
)
from custom_components.opendisplay_studio.widget_fit import inside
from custom_components.opendisplay_studio.widgets import WidgetPackage, WidgetRegistry
from custom_components.opendisplay_studio.widgets.states import field_data_of

LOGGER = logging.getLogger(__name__)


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


def example_elements(
    package: WidgetPackage, context: WidgetContext, registry: WidgetRegistry
) -> list[dict[str, Any]]:
    """Fall back to the actual drawing if an optional example fails."""
    try:
        state = package.examples.select(context.options)
        if state is None:
            return []
        sample = replace(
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
        rendered, _ = render_with_overflows(package.renderer, sample)
        elements = checked_elements(rendered)
        # Example data must never request live images or recorder history.
        if any(element["type"] in {"dlimg", "plot"} for element in elements):
            return []
        return with_exact_text(
            element for element in elements if inside(context.box, element)
        )
    except BaseException as error:  # noqa: BLE001 - a package may even raise SystemExit
        LOGGER.warning(
            "Cannot draw example for %s: %s", package.folder, type(error).__name__
        )
        return []
