"""The displays of the OpenDisplay integration, as starting points for a dashboard."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

from homeassistant.config_entries import ConfigEntryState
from homeassistant.helpers import device_registry as dr

from .const import DOMAIN, SENT_PREFIX
from .palette import PALETTE_BY_COLOR_SCHEME, PALETTE_COLORS

if TYPE_CHECKING:
    from collections.abc import Iterator

    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import Context, HomeAssistant

OPENDISPLAY_DOMAIN: Final = "opendisplay"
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


def _entry_device(
    entry: ConfigEntry, registry: dr.DeviceRegistry
) -> dr.DeviceEntry | None:
    """Return the device of an entry; it has none before it was loaded once."""
    devices = dr.async_entries_for_config_entry(registry, entry.entry_id)
    return devices[0] if devices else None


def _entry_name(entry: ConfigEntry, device: Any) -> str:
    """
    Return the name of an entry's device, or the title of the entry if it has none.

    The registry of Home Assistant 2026.10 has a second type of device with the same
    names. Older versions do not know that type, so it is not named here.
    """
    return str((device and (device.name_by_user or device.name)) or entry.title)


def _loaded_data(entry: ConfigEntry) -> Any:
    """
    Return what OpenDisplay keeps for an entry while it is loaded, else None.

    The data can still be there after a failed setup and during an unload, but Home
    Assistant sends pictures only to a loaded entry.
    """
    if entry.state is not ConfigEntryState.LOADED:
        return None
    return getattr(entry, "runtime_data", None)


def display_device(
    entry: ConfigEntry, registry: dr.DeviceRegistry
) -> dict[str, Any] | None:
    """Describe the display of a loaded entry, or return `None` if it is not loaded."""
    runtime = _loaded_data(entry)
    if runtime is None:
        return None
    display = runtime.device_config.displays[0]
    device = _entry_device(entry, registry)
    width, height = _size(display)
    palette = _palette(display.color_scheme_enum)
    return {
        "id": device.id if device else entry.entry_id,
        "name": _entry_name(entry, device),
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


def list_unavailable_displays(hass: HomeAssistant) -> list[str]:
    """
    Return the names of the displays that are set up but not loaded by OpenDisplay.

    A display that sleeps while Home Assistant starts is one of them. Those that the
    user ignored or disabled are left out.
    """
    registry = dr.async_get(hass)
    entries = hass.config_entries.async_entries(
        OPENDISPLAY_DOMAIN, include_ignore=False, include_disabled=False
    )
    names = (
        _entry_name(entry, _entry_device(entry, registry))
        for entry in entries
        if display_device(entry, registry) is None
    )
    return sorted(names, key=str.casefold)


def _display_entries(hass: HomeAssistant, device_id: str) -> Iterator[ConfigEntry]:
    """Go through the entries of a device that belong to OpenDisplay."""
    device = dr.async_get(hass).async_get(device_id)
    for entry_id in device.config_entries if device else ():
        entry = hass.config_entries.async_get_entry(entry_id)
        if entry is not None and entry.domain == OPENDISPLAY_DOMAIN:
            yield entry


def display_name(hass: HomeAssistant, device_id: str) -> str | None:
    """
    Return the name of an OpenDisplay display, also of one that is not loaded.

    None means that OpenDisplay has no display with this ID.
    """
    entry = next(_display_entries(hass, device_id), None)
    if entry is None:
        return None
    return _entry_name(entry, dr.async_get(hass).async_get(device_id))


def loaded_display(hass: HomeAssistant, device_id: str) -> object | None:
    """
    Return what OpenDisplay keeps for a display while its entry is loaded, else None.

    It is another object after the entry was loaded again.
    """
    loaded = map(_loaded_data, _display_entries(hass, device_id))
    return next((data for data in loaded if data is not None), None)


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
    in the render cache and named by a `sent-<token>` identifier. It is already
    turned as the dashboard says, so the service adds only the display's own rotation.
    """
    token = hass.data[DOMAIN].cache.put(png, sent=True)
    await hass.services.async_call(
        OPENDISPLAY_DOMAIN,
        "upload_image",
        {
            "device_id": device_id,
            "image": {
                "media_content_id": f"media-source://{DOMAIN}/{SENT_PREFIX}{token}",
                "media_content_type": "image/png",
            },
            "rotation": 0,
        },
        blocking=True,
        context=context,
    )
