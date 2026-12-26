"""The displays of the OpenDisplay integration, as starting points for a dashboard."""

from __future__ import annotations

import asyncio
import json
from hashlib import sha256
from typing import TYPE_CHECKING, Any, Final, NamedTuple, cast

from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import SupportsResponse
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN, LOGGER, SENT_PREFIX
from .palette import PALETTE_BY_COLOR_SCHEME, PALETTE_COLORS
from .validation import ROTATIONS

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator, Mapping

    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import Context, HomeAssistant

    from .delivery_record import Delivery
    from .send_rules import Origin, Power
    from .sent_pictures import SentPictures, Upload

OPENDISPLAY_DOMAIN: Final = "opendisplay"
UPLOAD_ACTION: Final = "upload_image"
# The picture is already turned as the dashboard says, so OpenDisplay adds only the
# display's own rotation. What the dashboard chooses comes on top.
UPLOAD_SETTINGS: Final[dict[str, Any]] = {"rotation": 0}
QUARTER_TURNS: Final = (90, 270)


class Drawing(NamedTuple):
    """The picture to send, the same for all displays."""

    png: bytes
    # Made once, see `png_digest`.
    digest: str
    # What the dashboard adds to `UPLOAD_SETTINGS`: only what is really passed on.
    settings: Mapping[str, str]
    # The dashboard it shows, for whoever asks what waits for a display.
    dashboard_id: str = ""
    dashboard_name: str = ""
    # When it was asked for, see `SentPictures.number_request`.
    request: int = 0
    # Who sends it, as the caller says.
    origin: Origin = "automation"
    # The number that it came in with. One that had to wait has a higher `request`.
    asked: int = 0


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


def _usable_display(
    entry: ConfigEntry, registry: dr.DeviceRegistry
) -> dict[str, Any] | None:
    """
    Describe a display like `display_device`, None also for a damaged configuration.

    That comes from the display and a library that Studio does not choose. Nothing can
    be sent then, as if it was not loaded, and the other displays go on.
    """
    try:
        return display_device(entry, registry)
    except Exception:  # noqa: BLE001
        return None


def list_display_devices(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Return every OpenDisplay device that is set up, with its size and colours."""
    registry = dr.async_get(hass)
    described = (
        _usable_display(entry, registry)
        for entry in hass.config_entries.async_entries(OPENDISPLAY_DOMAIN)
    )
    return sorted(
        (device for device in described if device is not None),
        key=lambda device: str(device["name"]).casefold(),
    )


def _set_up_displays(
    hass: HomeAssistant,
) -> Iterator[tuple[ConfigEntry, dr.DeviceEntry | None]]:
    """
    Go through the displays that OpenDisplay has set up, with their devices.

    One that never was loaded has no device yet. Those that the user ignored or disabled
    are left out.
    """
    registry = dr.async_get(hass)
    for entry in hass.config_entries.async_entries(
        OPENDISPLAY_DOMAIN, include_ignore=False, include_disabled=False
    ):
        yield entry, _entry_device(entry, registry)


def list_unavailable_displays(hass: HomeAssistant) -> list[str]:
    """
    Return the names of the displays that are set up but not loaded by OpenDisplay.

    A display that sleeps while Home Assistant starts is one of them. Those that the
    user ignored or disabled are left out.
    """
    registry = dr.async_get(hass)
    names = (
        _entry_name(entry, device)
        for entry, device in _set_up_displays(hass)
        if _usable_display(entry, registry) is None
    )
    return sorted(names, key=str.casefold)


def list_display_ids(hass: HomeAssistant) -> list[str]:
    """Return the device ID of every display of `list_known_displays`."""
    return [device.id for _, device in _set_up_displays(hass) if device is not None]


def list_never_reached(hass: HomeAssistant) -> list[str]:
    """Return the names of the displays that are set up, but never were loaded."""
    names = (entry.title for entry, device in _set_up_displays(hass) if device is None)
    return sorted(names, key=str.casefold)


def list_known_displays(hass: HomeAssistant) -> list[dict[str, Any]]:
    """
    Describe every display that OpenDisplay has set up, also one that is not loaded.

    One that never was loaded has no device yet, and is left out. `width` and `height`
    are None while a display is not loaded.
    """
    registry = dr.async_get(hass)
    known = []
    for entry, device in _set_up_displays(hass):
        if device is None:
            continue
        loaded = _usable_display(entry, registry)
        known.append(
            {
                "deviceId": device.id,
                "name": _entry_name(entry, device),
                "isLoaded": loaded is not None,
                "width": loaded and loaded["width"],
                "height": loaded and loaded["height"],
            }
        )
    return sorted(known, key=lambda display: str(display["name"]).casefold())


def _entry_ids(device: Any) -> Iterable[str]:
    """
    Return the entries that a device belongs to.

    Since Home Assistant 2026.8 that is one, and from 2026.10 on asking for more is
    deprecated. Only the ID of a device that was split then still stands for several.
    """
    if getattr(device, "is_composite_device", True):
        entry_ids: set[str] = device.config_entries
        return entry_ids
    return (str(device.config_entry_id),)


def _display_entries(hass: HomeAssistant, device_id: str) -> Iterator[ConfigEntry]:
    """Go through the entries of a device that belong to OpenDisplay."""
    device = dr.async_get(hass).async_get(device_id)
    for entry_id in _entry_ids(device) if device else ():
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


def _own_display(hass: HomeAssistant, device_id: str) -> Any:
    """Return the configuration of a display's panel, None if there is none to use."""
    runtime = cast("Any", loaded_display(hass, device_id))
    try:
        panel = runtime.device_config.displays[0]
        # Whoever asks for it needs these two.
        _size(panel)
        _palette(panel.color_scheme_enum)
    except Exception:  # noqa: BLE001 - see `_usable_display`
        return None
    return panel


def display_size(hass: HomeAssistant, device_id: str) -> tuple[int, int] | None:
    """Return the size of the picture that fills a display, None if it is not loaded."""
    display = _own_display(hass, device_id)
    return None if display is None else _size(display)


def configured_rotation(hass: HomeAssistant, device_id: str) -> int | None:
    """Return how far OpenDisplay turns each picture, None if it is not loaded."""
    display = _own_display(hass, device_id)
    if display is None:
        return None
    rotation = getattr(display, "rotation_enum", None)
    # The library does not turn a picture by a value that it does not know.
    return int(rotation) if rotation in ROTATIONS else 0


def power_source(hass: HomeAssistant, device_id: str) -> Power:
    """Return what feeds a display, as far as its configuration tells."""
    try:
        return read_power_source(hass, device_id)
    except Exception:  # noqa: BLE001 - see `_usable_display`
        return "unknown"


def read_power_source(hass: HomeAssistant, device_id: str) -> Power:
    """Return the same, or raise what is wrong with a damaged configuration."""
    runtime = loaded_display(hass, device_id)
    power = getattr(getattr(runtime, "device_config", None), "power", None)
    name = getattr(getattr(power, "power_mode_enum", None), "name", None)
    # A solar panel charges a battery.
    sources: dict[object, Power] = {
        "USB": "external",
        "BATTERY": "battery",
        "SOLAR": "battery",
    }
    return sources.get(name, "unknown")


def png_digest(png: bytes) -> str:
    """Return the digest of a picture, made once for all displays that get it."""
    return sha256(png).hexdigest()


def picture_key(hass: HomeAssistant, device_id: str, drawing: Drawing) -> str:
    """
    Return what tells a picture on a display from another.

    That is its digest, how it is uploaded, and the display's own size, colours and
    rotation: after its configuration turns it round, the same picture has to be sent
    again.
    """
    display = _own_display(hass, device_id)
    traits: list[Any] = []
    if display is not None:
        rotation = getattr(display, "rotation_enum", None)
        traits = [*_size(display), _palette(display.color_scheme_enum), rotation]
    settings = {**UPLOAD_SETTINGS, **drawing.settings}
    return json.dumps([drawing.digest, settings, traits], sort_keys=True, default=str)


def image_states(
    hass: HomeAssistant, device_id: str, *, even_if_pending: bool = False
) -> tuple[str, ...]:
    """
    Return the states of the image entities that OpenDisplay has for a display.

    OpenDisplay from HACS has one. Its state is the time of the last picture, whoever
    sent it. This is empty if no such entity can tell: there is none, it is disabled or
    unavailable, or it knows of no picture yet. While a picture still waits for a
    sleeping display, the entity cannot tell for sure when that one lands. At the moment
    it lands the entity still says so, which is what `even_if_pending` is for.
    """
    entries = er.async_entries_for_device(er.async_get(hass), device_id)
    states = (
        hass.states.get(entry.entity_id)
        for entry in entries
        if entry.platform == OPENDISPLAY_DOMAIN and entry.domain == "image"
    )
    return tuple(
        state.state
        for state in states
        if state is not None
        and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)
        and (even_if_pending or not state.attributes.get("pending"))
    )


async def async_send_to_device(
    hass: HomeAssistant,
    device_id: str,
    png: bytes,
    *,
    settings: Mapping[str, str] | None = None,
    context: Context | None = None,
) -> Delivery:
    """
    Upload a picture to an OpenDisplay device, and raise the error if that fails.

    What this returns knows what became of the picture, also later.

    `settings` is data for the action that its caller knows to be offered. Without it
    the defaults of OpenDisplay apply.
    """
    upload = await async_upload(
        hass,
        device_id,
        Drawing(png, png_digest(png), settings or {}),
        context=context,
    )
    if upload.error is not None:
        raise upload.error
    return upload.delivery


async def async_upload(
    hass: HomeAssistant,
    device_id: str,
    drawing: Drawing,
    *,
    context: Context | None,
) -> Upload:
    """
    Upload a picture with the integration's own service and return how that ended.

    The service reads its image through the Media Source, so the picture is kept
    in the render cache and named by a `sent-<token>` identifier. This always sends,
    and remembers what the display accepted for whoever wants to skip a repeat. It
    never raises, not even when it is cancelled.
    """
    token = hass.data[DOMAIN].cache.put(drawing.png, sent=True)
    address = f"media-source://{DOMAIN}/{SENT_PREFIX}{token}"
    services = hass.services
    can_answer = (
        services.has_service(OPENDISPLAY_DOMAIN, UPLOAD_ACTION)
        and services.supports_response(OPENDISPLAY_DOMAIN, UPLOAD_ACTION)
        is not SupportsResponse.NONE
    )
    loaded = loaded_display(hass, device_id)
    sent_pictures: SentPictures = hass.data[DOMAIN].sent_pictures
    picture = picture_key(hass, device_id, drawing)
    upload = sent_pictures.start(device_id, picture, address, drawing, loaded)
    data = {
        "device_id": device_id,
        "image": {"media_content_id": address, "media_content_type": "image/png"},
        **UPLOAD_SETTINGS,
        **drawing.settings,
    }
    states: tuple[str, ...] = ()
    is_certain = False
    try:
        has_arrived = await _async_call_upload(
            hass, upload, data, context, can_answer=can_answer
        )
        # An unload waits for this task, so the display cannot be loaded again before.
        upload.is_unloaded = loaded_display(hass, device_id) is not loaded
        states = image_states(hass, device_id)
        # Home Assistant's own OpenDisplay integration never answers. The one from HACS
        # does, and a picture that it queued before can land on this one later. Only its
        # image entity tells.
        is_certain = has_arrived and bool(states or not can_answer)
    except Exception:  # noqa: BLE001
        # The upload itself has ended. Its picture is just not remembered.
        LOGGER.exception("Could not note how an upload ended")
    finally:
        # Other sends may wait for this.
        sent_pictures.finish(upload, states, has_arrived=is_certain)
    return upload


async def _async_call_upload(
    hass: HomeAssistant,
    upload: Upload,
    data: dict[str, Any],
    context: Context | None,
    *,
    can_answer: bool,
) -> bool:
    """Call OpenDisplay, note an error or a stop, and return if the picture arrived."""
    has_arrived = False
    try:
        answer = await hass.services.async_call(
            OPENDISPLAY_DOMAIN,
            UPLOAD_ACTION,
            data,
            blocking=True,
            context=context,
            return_response=can_answer,
        )
        upload.answer = answer
        has_arrived = answer is None or answer.get("status") == "delivered"
    except (Exception, asyncio.CancelledError) as error:  # noqa: BLE001
        upload.error = error
    # OpenDisplay may swallow a cancellation. The upload has stopped halfway then.
    task = asyncio.current_task()
    upload.is_cancelled = task is not None and task.cancelling() > 0
    return has_arrived and not upload.is_cancelled
