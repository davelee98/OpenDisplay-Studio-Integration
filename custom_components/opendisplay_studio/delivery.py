"""Render a dashboard into the picture a display shows, for preview and for sending."""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from functools import partial
from time import monotonic
from typing import TYPE_CHECKING, Any, Final

from .compiler import CompiledDashboard, async_compile_dashboard
from .const import DOMAIN, LOGGER
from .contained_drawing import ContainedDrawing
from .palette import accent_color_for_palette
from .pivots import async_find_pivots
from .rendering import OdlRenderResult

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

PREVIEW_MARGIN_LIMIT: Final = 256


@dataclass(frozen=True, slots=True)
class RenderedDashboard:
    """A compiled dashboard, its picture and what the pipeline took."""

    compiled: CompiledDashboard
    picture: OdlRenderResult
    pipeline_ms: float
    # Pixels of the picture beyond each edge of the display; 0 for one of its size.
    margin: int = 0
    # Where the renderer turns each rotated primitive about; only the preview needs it.
    item_pivots: dict[str, dict[str, float]] = field(default_factory=dict)


def preview_margin(display: dict[str, Any]) -> int:
    """
    Return how much of what hangs out of the display the editor's picture shows.

    Elements may lie partly outside the display; seeing them makes moving them back
    easy. A margin of two fifths of the shorter side, at most 256 px, keeps the picture
    small enough to render quickly. The picture for a display is drawn with the same
    margin and then cut to the display, see `async_render_dashboard`.
    """
    shorter_side: int = min(display["width"], display["height"])
    return min(PREVIEW_MARGIN_LIMIT, round(shorter_side * 0.4))


async def async_render_dashboard(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    *,
    for_device: bool,
    with_margin: bool = False,
    examples: bool = False,
) -> RenderedDashboard:
    """
    Compile and render a validated dashboard.

    The editor shows the canvas as it is designed. A picture meant for a display,
    from the Media Source or sent to a device, is turned by the dashboard's rotation
    so it has the display's own width and height. With `with_margin` the picture also
    shows a margin around the display, where elements that hang out of it are drawn.
    Only the editor asks for that, so only then the text of the Code view is written.

    Either way the dashboard is drawn once, on the picture with its margin, and the
    margin is cut off afterwards when it is not wanted. The renderer draws an element
    that hangs out of the picture only as far as the picture goes, and a turned text is
    turned after it is drawn, so drawing the display on its own would give another
    picture than the editor shows. Only the editor requests marked examples in place
    of the messages that ask the user to pick a source.
    """
    started = monotonic()
    data = hass.data[DOMAIN]
    registry = data.widgets
    run_job = data.renderer.async_run_job
    compiled = await async_compile_dashboard(
        hass,
        dashboard,
        registry,
        with_code=with_margin,
        examples=examples and not for_device,
        run_job=run_job,
        run_limited=data.renderer.async_run_limited,
    )
    display = dashboard["display"]
    margin = preview_margin(display)
    drawing = ContainedDrawing(dashboard, compiled, registry, margin, run_job)
    accent_color = accent_color_for_palette(display["palette"])
    pivots = (
        await async_find_pivots(
            data.renderer,
            compiled.turned,
            width=display["width"],
            height=display["height"],
            margin=margin,
            accent_color=accent_color,
        )
        if with_margin
        else {}
    )
    picture = await drawing.async_draw(
        partial(
            data.renderer.async_render,
            width=display["width"] + 2 * margin,
            height=display["height"] + 2 * margin,
            history=compiled.history,
            background=display["background"],
            accent_color=accent_color,
            rotation=display["rotation"] if for_device else 0,
            margin=margin,
            show_margin=with_margin,
        )
    )
    compiled = replace(
        compiled,
        warnings=drawing.warnings,
        example_messages=drawing.example_messages,
        source_prompts=drawing.source_prompts,
        next_changes=drawing.next_changes,
    )
    pipeline_ms = round((monotonic() - started) * 1000, 2)
    LOGGER.info(
        "Rendered dashboard=%s canvas=%dx%d rotation=%d queue=%.2f ms data=%.2f ms "
        "compile=%.2f ms render=%.2f ms encode=%.2f ms pipeline=%.2f ms bytes=%d",
        dashboard.get("id", "unsaved"),
        display["width"],
        display["height"],
        display["rotation"] if for_device else 0,
        picture.timings["queue"],
        compiled.data_ms,
        compiled.compile_ms,
        picture.timings["render"],
        picture.timings["encode"],
        pipeline_ms,
        len(picture.png),
    )
    shown_margin = margin if with_margin else 0
    return RenderedDashboard(compiled, picture, pipeline_ms, shown_margin, pivots)
