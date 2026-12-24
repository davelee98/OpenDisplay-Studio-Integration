"""
Start the installed Home Assistant once and write down what it says about Studio.

It runs in the environment of `missing_wheel.py`, through Home Assistant's own startup,
which installs the requirements in the manifest. The steps after the startup come from
the command line, and the result has the state of Studio after each of them.
"""

from __future__ import annotations

import argparse
import asyncio
import importlib
import json
import logging
import shutil
import sys
import time
from collections.abc import Awaitable, Callable, Sequence
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path
from typing import Any, Final

from homeassistant import bootstrap
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.runner import RuntimeConfig

DOMAIN: Final = "opendisplay_studio"
# The loggers that say what happens to a requirement, and why a setup fails.
LOGGERS: Final = (
    "homeassistant.config_entries",
    "homeassistant.requirements",
    "homeassistant.setup",
    "homeassistant.util.package",
)
DASHBOARD: Final = {
    "schemaVersion": 1,
    "name": "Kitchen",
    "status": "ready",
    "language": "en",
    "display": {
        "width": 296,
        "height": 128,
        "palette": "bw",
        "background": "white",
        "padding": 0,
        "snapSize": 5,
    },
    "items": [
        {
            "id": "greeting",
            "kind": "primitive",
            "primitive": {"type": "text", "value": "Hello", "x": 10, "y": 20},
        }
    ],
}


type Step = Callable[[HomeAssistant], Awaitable[None]]


class Messages(logging.Handler):
    """Keep the messages about requirements and setup, with their time."""

    def __init__(self) -> None:
        """Start without messages."""
        super().__init__(logging.INFO)
        self.started = time.time()
        self.messages: list[dict[str, Any]] = []

    def emit(self, record: logging.LogRecord) -> None:
        """Keep one message."""
        self.messages.append(
            {
                "seconds": round(record.created - self.started, 2),
                "level": record.levelname,
                "logger": record.name,
                "text": record.getMessage(),
            }
        )

    def take(self) -> list[dict[str, Any]]:
        """Return the messages since the last call."""
        taken, self.messages = self.messages, []
        return taken


def _installed(package: str) -> str | None:
    try:
        return version(package)
    except PackageNotFoundError:
        return None


def _native_engine() -> str:
    """Load the compiled part of the layout library and return how that went."""
    # Nothing else may load it yet, so a wheel with a broken one would go unnoticed.
    try:
        importlib.import_module("odl_layout._native")
    except ImportError as err:
        return f"{type(err).__name__}: {err}"
    return "loaded"


async def _picture_size(hass: HomeAssistant) -> int:
    """Draw the first dashboard and return the size of its PNG, or 0 without one."""
    studio = hass.data.get(DOMAIN)
    if studio is None or not (dashboards := studio.dashboards.list()):
        return 0
    delivery = importlib.import_module(f"custom_components.{DOMAIN}.delivery")
    rendered = await delivery.async_render_dashboard(
        hass, dashboards[0], for_device=True
    )
    return len(rendered.picture.png)


def _notifications(hass: HomeAssistant) -> list[str]:
    stored = hass.data.get("persistent_notification", {})
    return [str(notification["message"]) for notification in stored.values()]


async def _state(hass: HomeAssistant, step: str, messages: Messages) -> dict[str, Any]:
    """Return what a user would find after a step."""
    entries = hass.config_entries.async_entries(DOMAIN)
    # Loading the library before Studio does would change what a reload finds.
    works = DOMAIN in hass.data
    native = await hass.async_add_executor_job(_native_engine) if works else None
    return {
        "step": step,
        "home assistant": hass.state.value,
        "recovery mode": hass.config.recovery_mode,
        "studio": [entry.state.value for entry in entries],
        "reason": [entry.reason for entry in entries],
        "picture size": await _picture_size(hass),
        "native engine": native,
        "odl-layout": await hass.async_add_executor_job(_installed, "odl-layout"),
        "notifications": _notifications(hass),
        "messages": messages.take(),
    }


async def add_entry(hass: HomeAssistant) -> None:
    """Add Studio as a user does."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    await hass.config_entries.flow.async_configure(result["flow_id"], {})


async def _add_studio(hass: HomeAssistant) -> None:
    """Add Studio and store a dashboard."""
    await add_entry(hass)
    await hass.data[DOMAIN].dashboards.async_create(DASHBOARD)


async def _reload(hass: HomeAssistant) -> None:
    """Choose "Reload" for Studio."""
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    await hass.config_entries.async_reload(entry.entry_id)


async def _check_configuration(hass: HomeAssistant) -> None:
    """Choose "Check configuration", after which Home Assistant installs again."""
    await hass.services.async_call("homeassistant", "check_config", blocking=True)


def _steps(wheel: Path, index: Path) -> dict[str, Step]:
    async def add_wheel(hass: HomeAssistant) -> None:
        await hass.async_add_executor_job(shutil.copy, wheel, index)

    return {
        "add-studio": _add_studio,
        "add-wheel": add_wheel,
        "check-configuration": _check_configuration,
        "reload": _reload,
    }


async def start(
    config: Path, steps: list[tuple[str, Step]], skip_packages: Sequence[str] = ()
) -> list[dict[str, Any]]:
    """
    Start Home Assistant, take the steps and return the state after each.

    Home Assistant does not install or change the packages in `skip_packages`.
    """
    messages = Messages()
    for name in LOGGERS:
        logger = logging.getLogger(name)
        logger.setLevel(logging.INFO)
        logger.addHandler(messages)
    settings = RuntimeConfig(
        config_dir=str(config), skip_pip_packages=list(skip_packages)
    )
    hass = await bootstrap.async_setup_hass(settings)
    if hass is None:
        raise RuntimeError("Home Assistant does not start")
    try:
        await hass.async_start()
        await hass.async_block_till_done()
        states = [await _state(hass, "start", messages)]
        for name, step in steps:
            await step(hass)
            await hass.async_block_till_done()
            states.append(await _state(hass, name, messages))
    finally:
        await hass.async_stop(force=True)
    return states


def main() -> None:
    """Start Home Assistant with the configuration on the command line."""
    parser = argparse.ArgumentParser(prog="integration.home_assistant_start")
    parser.add_argument("config", type=Path)
    parser.add_argument("result", type=Path, help="JSON file to write")
    parser.add_argument("wheel", type=Path, help="wheel that `add-wheel` adds")
    parser.add_argument("index", type=Path, help="folder that `add-wheel` adds it to")
    parser.add_argument("steps", nargs="*")
    parsed = parser.parse_args()
    known = _steps(parsed.wheel, parsed.index)
    steps = [(name, known[name]) for name in parsed.steps]
    states = asyncio.run(start(parsed.config, steps))
    parsed.result.write_text(json.dumps(states, indent=1) + "\n", encoding="utf-8")
    sys.stdout.write(f"{parsed.result.name} written\n")


if __name__ == "__main__":
    main()
