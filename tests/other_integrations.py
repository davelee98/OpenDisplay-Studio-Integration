"""Integrations of somebody else, as real folders that Home Assistant loads."""

from __future__ import annotations

import importlib
import json
import sys
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from homeassistant.loader import DATA_CUSTOM_COMPONENTS
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

import custom_components
from custom_components.opendisplay_studio.const import DOMAIN

from .uploaded_packages import write_package

if TYPE_CHECKING:
    from collections.abc import Mapping

    import pytest
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Files = Mapping[str, str | bytes]

HOOK_FILE: Final = "opendisplay_studio.py"
HOOK: Final = """\
from pathlib import Path


def async_get_widget_folder(hass):
    return Path(__file__).parent / "inklets"
"""
SETUP: Final = """\
async def async_setup(hass, config):
    return True


async def async_setup_entry(hass, entry):
    if entry.data.get("fails"):
        raise RuntimeError("no connection")
    return True


async def async_unload_entry(hass, entry):
    return True
"""
FLOW: Final = """\
from homeassistant.config_entries import ConfigFlow


class Flow(ConfigFlow, domain={domain!r}):
    pass
"""


class OtherIntegrations:
    """Puts integrations beside Studio, and sets them up as Home Assistant does."""

    def __init__(
        self, hass: HomeAssistant, root: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        self.hass = hass
        self.root = root / "custom_components"
        self.root.mkdir(exist_ok=True)
        places = [*custom_components.__path__, str(self.root)]
        monkeypatch.setattr(custom_components, "__path__", places)

    def add(
        self,
        domain: str,
        inklets: Mapping[str, Files],
        hook: str | None = HOOK,
        name: str = "Acme Solar",
    ) -> Path:
        """Write an integration, and return the folder with its Inklets."""
        manifest = {
            "domain": domain,
            "name": name,
            "version": "1.0.0",
            "config_flow": True,
            "documentation": "https://example.com",
            "requirements": [],
        }
        files: dict[str, str | bytes] = {
            "manifest.json": json.dumps(manifest),
            "__init__.py": SETUP,
            "config_flow.py": FLOW.format(domain=domain),
        }
        if hook is not None:
            files[HOOK_FILE] = hook
        write_package(self.root / domain, files)
        folder = self.root / domain / "inklets"
        for package, content in inklets.items():
            write_package(folder / package, content)
        importlib.invalidate_caches()
        # Home Assistant looks into the folder only once.
        self.hass.data.pop(DATA_CUSTOM_COMPONENTS, None)
        return folder

    async def set_up(self, domain: str, **data: Any) -> MockConfigEntry:
        """Add an entry, as a user does, and wait for all that follows."""
        entry = MockConfigEntry(domain=domain, data=data)
        entry.add_to_hass(self.hass)
        await self.hass.config_entries.async_setup(entry.entry_id)
        await self.hass.async_block_till_done()
        return entry

    async def set_up_yaml(self, domain: str) -> None:
        """Set up an integration without an entry."""
        assert await async_setup_component(self.hass, domain, {})
        await self.hass.async_block_till_done()

    async def set_up_studio(self) -> OpenDisplayStudioData:
        """Set up Studio as Home Assistant does at its start."""
        assert await async_setup_component(self.hass, DOMAIN, {})
        await self.hass.async_block_till_done()
        data: OpenDisplayStudioData = self.hass.data[DOMAIN]
        return data

    def forget(self) -> None:
        """Let another test have an integration with the same domain."""
        for name, module in tuple(sys.modules.items()):
            if str(self.root) not in str(getattr(module, "__file__", None)):
                continue
            del sys.modules[name]
            parent, _, child = name.rpartition(".")
            if parent == custom_components.__name__:
                delattr(custom_components, child)
