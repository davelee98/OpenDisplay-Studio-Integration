"""Keep the earlier versions of each dashboard, apart from the dashboards themselves."""

from __future__ import annotations

import re
from hashlib import sha256
from typing import TYPE_CHECKING, Any, Final

from homeassistant.helpers.json import json_bytes
from homeassistant.helpers.storage import Store

from .const import DOMAIN, LOGGER

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

# A dashboard as the storage held it, never changed afterwards.
type StoredVersion = dict[str, Any]
# The versions of one dashboard, newest first.
type StoredVersions = list[StoredVersion]

STORAGE_VERSION: Final = 1
MAX_VERSIONS: Final = 10
# Fewer versions of a very large dashboard are kept, but always the last one.
MAX_BYTES: Final = 5_000_000
NOT_KEPT: Final = "The replaced version of dashboard %s is not kept"
# What may stand in the name of a file. The ids that Studio makes always do.
SAFE_ID: Final = re.compile(r"[A-Za-z0-9_-]{1,64}")


class VersionNotFoundError(Exception):
    """The dashboard has no such version, or no longer."""


class VersionsUnreadableError(Exception):
    """The versions of a dashboard are stored but cannot be read."""


class VersionNotKeptError(Exception):
    """The version that would be replaced cannot be stored, so nothing was saved."""


def storage_key(dashboard_id: str) -> str:
    """Return the name of the file with the versions of a dashboard."""
    name = dashboard_id
    if SAFE_ID.fullmatch(dashboard_id) is None:
        name = sha256(dashboard_id.encode()).hexdigest()
    return f"{DOMAIN}.versions.{name}"


def _that_fit(versions: StoredVersions) -> StoredVersions:
    """Return the first versions, as many as are kept."""
    fitting: StoredVersions = []
    size = 0
    for version in versions[:MAX_VERSIONS]:
        size += len(json_bytes(version))
        if fitting and size > MAX_BYTES:
            break
        fitting.append(version)
    return fitting


class VersionStore:
    """
    The versions of every dashboard, newest first, in one file for each dashboard.

    So a save reads and writes only the versions of its own dashboard, and a damaged
    file costs only those. Nothing is read when Home Assistant starts, and nothing is
    kept in memory.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        """Start without reading anything."""
        self._hass = hass
        # A store that waits for its last write at shutdown has to be the same one.
        self._stores: dict[str, Store[dict[str, Any]]] = {}

    def _store(self, dashboard_id: str) -> Store[dict[str, Any]]:
        if dashboard_id not in self._stores:
            self._stores[dashboard_id] = Store(
                self._hass,
                STORAGE_VERSION,
                storage_key(dashboard_id),
                atomic_writes=True,
                # Nobody changes a version, so another thread can turn it into text.
                serialize_in_event_loop=False,
            )
        return self._stores[dashboard_id]

    async def async_load(self, dashboard_id: str) -> StoredVersions:
        """Return the versions, or raise `VersionsUnreadableError`."""
        try:
            data = await self._store(dashboard_id).async_load()
        except Exception as err:
            message = f"the earlier versions cannot be read: {err}"
            raise VersionsUnreadableError(message) from err
        versions = data.get("versions") if isinstance(data, dict) else None
        if not isinstance(versions, list):
            return []
        return [version for version in versions if isinstance(version, dict)]

    async def async_limit(self, versions: StoredVersions) -> StoredVersions:
        """Apply both limits even if a previous save stopped before pruning."""
        return await self._hass.async_add_executor_job(_that_fit, versions)

    async def _async_write_verified(
        self, dashboard_id: str, versions: StoredVersions
    ) -> bool:
        # Store logs failed writes. At shutdown it returns the pending data.
        await self._store(dashboard_id).async_save({"versions": versions})
        return await self.async_load(dashboard_id) == versions

    async def async_clear_staged(self, dashboard_id: str, updated_at: str) -> bool:
        """Remove only an interrupted save's copy before its timestamp changes."""
        try:
            versions = await self.async_load(dashboard_id)
            if not versions or versions[0].get("updatedAt", "") != updated_at:
                return True
            return await self._async_write_verified(dashboard_id, versions[1:])
        except Exception:  # noqa: BLE001
            LOGGER.exception(
                "Could not clear a staged version of dashboard %s", dashboard_id
            )
            return False

    async def async_keep(self, dashboard_id: str, version: object) -> StoredVersions:
        """Stage one replacement with the history, or return [] on failure."""
        if not isinstance(version, dict):
            return []
        try:
            versions = await self.async_load(dashboard_id)
            if versions and versions[0] == version:
                # The dashboard write failed or was interrupted. Reuse its staged copy.
                return versions
            # The oldest entry may itself be the target of a restore. Keep it until
            # the dashboard write is confirmed, even when the new entry is oversized.
            staged = [version, *await self.async_limit(versions)]
            if await self._async_write_verified(dashboard_id, staged):
                return staged
            LOGGER.error(NOT_KEPT, dashboard_id)
        except Exception:  # noqa: BLE001
            LOGGER.exception(NOT_KEPT, dashboard_id)
        return []

    async def async_prune(self, dashboard_id: str, staged: StoredVersions) -> None:
        """Trim only after confirmation. Cleanup cannot undo a successful save."""
        try:
            kept = await self.async_limit(staged)
            if len(kept) < len(staged):
                await self._store(dashboard_id).async_save({"versions": kept})
        except Exception:  # noqa: BLE001
            LOGGER.exception(
                "Could not trim earlier versions of dashboard %s", dashboard_id
            )

    async def async_remove(self, dashboard_id: str) -> None:
        """Delete all versions of a dashboard; a failure is logged and never raised."""
        try:
            await self._store(dashboard_id).async_remove()
        except Exception:  # noqa: BLE001
            LOGGER.exception(
                "The earlier versions of dashboard %s are not deleted", dashboard_id
            )
        self._stores.pop(dashboard_id, None)
