"""Draw one dashboard again and again in a Home Assistant that has just started."""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import resource
from pathlib import Path
from typing import Any, Final
from unittest.mock import patch

from homeassistant.core import HomeAssistant

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from scripts.integration.home_assistant_start import DOMAIN, add_entry, start
from scripts.performance.dashboards import (
    add_local_data,
    dashboards_to_measure,
    recorded_history,
    write_photo,
)

STUDIO: Final = "custom_components.opendisplay_studio"
READERS_OF_HISTORY: Final = (
    f"{STUDIO}.history.async_fetch_records",
    f"{STUDIO}.data_providers.entity_history.async_fetch_records",
)


def _resident_mebibytes() -> float:
    """Return the memory that the process uses now."""
    pages = int(Path("/proc/self/statm").read_text(encoding="ascii").split()[1])
    return round(pages * resource.getpagesize() / 2**20, 1)


def _peak_mebibytes() -> float:
    """Return the most memory that the process has used. The system keeps count."""
    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**10, 1)


async def _draw(hass: HomeAssistant, dashboard: dict[str, Any]) -> dict[str, float]:
    """Draw the picture for the display and return the milliseconds of each part."""
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)
    if rendered.compiled.warnings:
        # An element that is left out would make the dashboard look fast.
        message = f"The dashboard has warnings: {rendered.compiled.warnings}"
        raise ValueError(message)
    timings = rendered.picture.timings
    parts = {
        "data": rendered.compiled.data_ms,
        "compile": rendered.compiled.compile_ms,
        "queue": timings["queue"],
        "draw": timings["render"],
        "encode": timings["encode"],
    }
    total = rendered.pipeline_ms
    # Studio times nothing else. Most of it is writing the YAML of the Code view.
    return {**parts, "other": round(total - sum(parts.values()), 2), "total": total}


async def measure(config: Path, name: str, warm: int) -> dict[str, Any]:
    """Start Home Assistant and return the times and the memory of one dashboard."""
    await asyncio.to_thread(write_photo, config)
    result: dict[str, Any] = {"load before": os.getloadavg()[0]}

    async def draw_all(hass: HomeAssistant) -> None:
        add_local_data(hass)
        await add_entry(hass)
        registry = hass.data[DOMAIN].widgets
        dashboard = validate_dashboard(dashboards_to_measure()[name], registry)
        result["memory before"] = _resident_mebibytes()
        result["cold"] = await _draw(hass, dashboard)
        result["warm"] = [await _draw(hass, dashboard) for _ in range(warm)]
        result["peak memory"] = _peak_mebibytes()
        rendered = await async_render_dashboard(hass, dashboard, for_device=True)
        result["picture"] = rendered.picture.png

    async def fetch(
        _: HomeAssistant, entities: list[str], __: int
    ) -> dict[str, list[dict[str, str]]]:
        return recorded_history(entities)

    # The environment has the libraries to measure, which are not the pinned ones.
    libraries = ["odl-layout", "odl-renderer"]
    with patch(READERS_OF_HISTORY[0], fetch), patch(READERS_OF_HISTORY[1], fetch):
        await start(config, [("draw", draw_all)], skip_packages=libraries)
    return {**result, "load after": os.getloadavg()[0]}


def main() -> None:
    """Measure the dashboard on the command line and write the result as JSON."""
    parser = argparse.ArgumentParser(prog="performance.measure")
    parser.add_argument("config", type=Path, help="folder with a configuration")
    parser.add_argument("name", help="name of the dashboard")
    parser.add_argument("out", type=Path, help="JSON file to write, beside a PNG")
    parser.add_argument("--warm", type=int, required=True)
    parsed = parser.parse_args()
    result = asyncio.run(measure(parsed.config, parsed.name, parsed.warm))
    parsed.out.with_suffix(".png").write_bytes(result.pop("picture"))
    parsed.out.write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
