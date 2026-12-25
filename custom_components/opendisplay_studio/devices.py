"""The displays of the OpenDisplay integration, as starting points for a dashboard."""

from __future__ import annotations

import asyncio
import json
from hashlib import sha256
from typing import TYPE_CHECKING, Any, Final, cast

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import SupportsResponse
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN, SENT_PREFIX
from .palette import PALETTE_BY_COLOR_SCHEME, PALETTE_COLORS

if TYPE_CHECKING:
    from homeassistant.core import Context, HomeAssistant, ServiceResponse

    from .sent_pictures import SentPictures

OPENDISPLAY_DOMAIN: Final = "opendisplay"
UPLOAD_ACTION: Final = "upload_image"
# The picture is already turned as the dashboard says, so OpenDisplay adds only the
# display's own rotation.
UPLOAD_SETTINGS: Final[dict[str, Any]] = {"rotation": 0}
QUARTER_TURNS: Final = (90, 270)


def _palette(color_scheme: Any) -> str:
    """Return the palette of a colour scheme, an enum member or its number."""
    return known_palette(color_scheme) or "bw"


def known_palette(color_scheme: Any) -> str | None:
    """Return the palette of a colour scheme, or None for one Studio does not know."""
    return PALETTE_BY_COLOR_SCHEME.get(str(getattr(color_scheme, "name", None)))


def _size(display: Any) -> tuple[int, int]:
    """
    Return the width and height of the picture that fills the display.

    The OpenDisplay library turns every upload by the rotation in the display's own
    configuration, and shrinks a picture that does not fit after that.
    """
    width, height = int(display.pixel_width), int(display.pixel_height)
    return _turned(width, height, getattr(display, "rotation_enum", None))


def _turned(width: int, height: int, rotation: Any) -> tuple[int, int]:
    """Return the size of a picture after it is turned by `rotation` degrees."""
    return (height, width) if rotation in QUARTER_TURNS else (width, height)


def sent_picture_size(dashboard: dict[str, Any]) -> tuple[int, int]:
    """Return the size of a dashboard's picture as it is sent, turned for a display."""
    display = dashboard["display"]
    return _turned(display["width"], display["height"], display["rotation"])


def display_device(entry: Any, registry: dr.DeviceRegistry) -> dict[str, Any] | None:
    """Describe the display of a loaded entry, or return `None` if it is not loaded."""
    runtime = getattr(entry, "runtime_data", None)
    if runtime is None:
        return None
    display = runtime.device_config.displays[0]
    devices = dr.async_entries_for_config_entry(registry, entry.entry_id)
    device = devices[0] if devices else None
    width, height = _size(display)
    palette = _palette(display.color_scheme_enum)
    return {
        "id": device.id if device else entry.entry_id,
        "name": (device and (device.name_by_user or device.name)) or entry.title,
        "manufacturer": device.manufacturer if device else None,
        "model": device.model if device else None,
        "width": width,
        "height": height,
        "palette": palette,
        "colors": list(PALETTE_COLORS[palette]),
    }


def list_display_devices(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Return every OpenDisplay device that is set up, with its size and colours."""
    registry = dr.async_get(hass)
    described = (
        display_device(entry, registry)
        for entry in hass.config_entries.async_entries(OPENDISPLAY_DOMAIN)
    )
    return sorted(
        (device for device in described if device is not None),
        key=lambda device: str(device["name"]).casefold(),
    )


def display_name(hass: HomeAssistant, device_id: str) -> str | None:
    """
    Return the name of an OpenDisplay display, also of one that is not loaded.

    None means that OpenDisplay has no display with this ID.
    """
    device = dr.async_get(hass).async_get(device_id)
    if device is None:
        return None
    entries = map(hass.config_entries.async_get_entry, device.config_entries)
    if not any(entry and entry.domain == OPENDISPLAY_DOMAIN for entry in entries):
        return None
    return device.name_by_user or device.name or device_id


def loaded_display(hass: HomeAssistant, device_id: str) -> object | None:
    """
    Return what OpenDisplay keeps for a display while its entry is loaded, else None.

    It is another object after the entry was loaded again.
    """
    device = dr.async_get(hass).async_get(device_id)
    for entry_id in device.config_entries if device else ():
        entry = hass.config_entries.async_get_entry(entry_id)
        if (
            entry is not None
            and entry.domain == OPENDISPLAY_DOMAIN
            and entry.state is ConfigEntryState.LOADED
        ):
            return cast("object", getattr(entry, "runtime_data", None))
    return None


def picture_digest(hass: HomeAssistant, device_id: str, png: bytes) -> str:
    """
    Return a digest of a picture and of all that decides how the display shows it.

    That is how it is uploaded, and the display's own size, colours and rotation: after
    its configuration turns it round, the same picture has to be sent again.
    """
    runtime = cast("Any", loaded_display(hass, device_id))
    traits: list[Any] = []
    if runtime is not None:
        display = runtime.device_config.displays[0]
        rotation = getattr(display, "rotation_enum", None)
        traits = [*_size(display), _palette(display.color_scheme_enum), rotation]
    settings = json.dumps([UPLOAD_SETTINGS, traits], sort_keys=True, default=str)
    return sha256(settings.encode() + png).hexdigest()


def image_states(hass: HomeAssistant, device_id: str) -> tuple[str, ...]:
    """
    Return the states of the image entities that OpenDisplay has for a display.

    OpenDisplay from HACS has one. Its state is the time of the last picture, whoever
    sent it. Without such an entity, or when it is disabled, this is empty.
    """
    entries = er.async_entries_for_device(er.async_get(hass), device_id)
    states = (
        hass.states.get(entry.entity_id)
        for entry in entries
        if entry.platform == OPENDISPLAY_DOMAIN and entry.domain == "image"
    )
    return tuple(state.state for state in states if state is not None)


def _is_accepted(answer: ServiceResponse) -> bool:
    """
    Return whether an upload that ended without an error reached the display.

    Home Assistant's own OpenDisplay integration never answers. The one from HACS does,
    and its picture may also be queued or replaced by a newer one. A cancelled upload
    can end without an error too, but it may have stopped halfway.
    """
    task = asyncio.current_task()
    if task is not None and task.cancelling():
        return False
    return answer is None or answer.get("status") == "delivered"


async def async_send_to_device(
    hass: HomeAssistant,
    device_id: str,
    png: bytes,
    *,
    context: Context | None = None,
) -> None:
    """
    Upload a picture to an OpenDisplay device with the integration's own service.

    The service reads its image through the Media Source, so the picture is kept
    in the render cache and named by a `sent-<token>` identifier. This always sends,
    and remembers what the display accepted for whoever wants to skip a repeat.
    """
    token = hass.data[DOMAIN].cache.put(png, sent=True)
    services = hass.services
    can_answer = (
        services.has_service(OPENDISPLAY_DOMAIN, UPLOAD_ACTION)
        and services.supports_response(OPENDISPLAY_DOMAIN, UPLOAD_ACTION)
        is not SupportsResponse.NONE
    )
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures
    upload = sent_pictures.start(device_id, picture_digest(hass, device_id, png))
    accepted_with: tuple[str, ...] | None = None
    try:
        answer = await services.async_call(
            OPENDISPLAY_DOMAIN,
            UPLOAD_ACTION,
            {
                "device_id": device_id,
                "image": {
                    "media_content_id": f"media-source://{DOMAIN}/{SENT_PREFIX}{token}",
                    "media_content_type": "image/png",
                },
                **UPLOAD_SETTINGS,
            },
            blocking=True,
            context=context,
            return_response=can_answer,
        )
        if _is_accepted(answer):
            accepted_with = image_states(hass, device_id)
    finally:
        sent_pictures.finish(upload, accepted_with)
