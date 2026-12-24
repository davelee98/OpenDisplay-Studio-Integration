"""Draw a dashboard once and send its picture to displays, for editor and action."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from .delivery import RenderedDashboard, async_render_dashboard
from .devices import async_send_to_device

if TYPE_CHECKING:
    from collections.abc import Iterable

    from homeassistant.core import Context, HomeAssistant


@dataclass(frozen=True, slots=True)
class SentDashboard:
    """A picture that was handed to OpenDisplay, and what each display said to it."""

    rendered: RenderedDashboard
    # The error of each display's upload by device ID; None for an accepted picture.
    errors: dict[str, BaseException | None]

    def raise_error_of(self, device_id: str) -> None:
        """Raise the error of one display, if its upload failed."""
        error = self.errors[device_id]
        if error is not None:
            raise error


async def async_send_dashboard(
    hass: HomeAssistant,
    dashboard: dict[str, Any],
    device_ids: Iterable[str],
    context: Context | None = None,
) -> SentDashboard:
    """
    Draw a validated dashboard once and upload that picture to each display in turn.

    One display that fails never stops the others. They wait for each other because a
    Bluetooth adapter has few connections. An error while drawing is raised, and then
    nothing is sent.
    """
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)
    errors = {
        device_id: await _async_upload(hass, device_id, rendered.picture.png, context)
        for device_id in device_ids
    }
    return SentDashboard(rendered, errors)


async def _async_upload(
    hass: HomeAssistant, device_id: str, png: bytes, context: Context | None
) -> BaseException | None:
    """
    Upload the picture in a task of its own and return its error, if any.

    OpenDisplay cancels the task of an upload when a newer one for that display comes,
    and waits for it to end. In a task shared with the other displays, the newer upload
    would have to wait for all of them. `asyncio.wait` is used because the upload action
    swallows a cancellation: awaiting the task itself would lose the stop of an
    automation, and the next displays would still get the picture.
    """
    task = hass.async_create_task(
        async_send_to_device(hass, device_id, png, context=context),
        f"Send an OpenDisplay Studio dashboard to {device_id}",
    )
    await asyncio.wait([task])
    if task.cancelled():
        # A newer picture for the same display took over. That is no failure.
        return None
    return task.exception()
