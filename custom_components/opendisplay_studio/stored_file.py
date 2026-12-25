"""Save what a user decided, and be sure that it is on the disk."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from homeassistant.core import CoreState

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.storage import Store


class SaveUnconfirmedError(Exception):
    """A file could not be verified after saving."""


async def async_save_confirmed(
    hass: HomeAssistant, store: Store[dict[str, Any]], data: dict[str, Any], name: str
) -> None:
    """
    Write a file and read it back, or raise `SaveUnconfirmedError`.

    The caller holds its lock meanwhile, and publishes the change only after this.
    """
    # At shutdown Store would return a queued write without touching the disk.
    if hass.state is CoreState.stopping:
        raise SaveUnconfirmedError("Home Assistant is stopping")
    try:
        # Store logs some write failures without raising them.
        await store.async_save(data)
        stored = await store.async_load()
    except Exception as err:
        message = f"could not verify the {name} file"
        raise SaveUnconfirmedError(message) from err
    if stored != data:
        message = f"the {name} file differs from the save"
        raise SaveUnconfirmedError(message)
