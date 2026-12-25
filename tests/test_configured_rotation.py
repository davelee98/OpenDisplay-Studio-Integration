"""
A display whose own configuration has a rotation gets a picture that fills it.

The OpenDisplay library adds that rotation to every upload. The tests run its own image
code on a configuration made here; nothing is sent.
"""

from __future__ import annotations

from io import BytesIO
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any, cast

import pytest
from opendisplay import DisplayConfig, GlobalConfig, Rotation, prepare_image
from PIL import Image, ImageChops
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.devices import (
    async_send_to_device,
    list_display_devices,
)
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_devices import mark_as_loaded
from .test_items import dashboard as dashboard_with
from .test_rotation import black_corner, design, use_services

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, ServiceCall

PANEL = (296, 128)
QUARTER_TURNS = (90, 270)


def panel_config(rotation: int) -> GlobalConfig:
    """Return the configuration of a black and white panel, as the library reads it."""
    width, height = PANEL
    data = bytearray(DisplayConfig.SIZE)
    data[4:6] = width.to_bytes(2, "little")
    data[6:8] = height.to_bytes(2, "little")
    data[14] = rotation
    unused = cast("Any", None)
    return GlobalConfig(
        system=unused,
        manufacturer=unused,
        power=unused,
        displays=[DisplayConfig.from_bytes(bytes(data))],
    )


def add_display(hass: HomeAssistant, config: GlobalConfig) -> None:
    """Set up the OpenDisplay entry of a display with this configuration."""
    entry = MockConfigEntry(domain="opendisplay", title="Hall")
    entry.add_to_hass(hass)
    entry.runtime_data = SimpleNamespace(device_config=config)
    mark_as_loaded(hass, entry)


def dashboard_for(device: dict[str, Any], rotation: int) -> dict[str, Any]:
    """Return a dashboard made for the device, as the New dashboard window makes it."""
    width, height = device["width"], device["height"]
    if rotation in QUARTER_TURNS:
        width, height = height, width
    items = design()["items"]
    value = dashboard_with(items)
    value["display"] |= {
        "width": width,
        "height": height,
        "palette": device["palette"],
        "rotation": rotation,
        "deviceId": device["id"],
    }
    return validate_dashboard(value, DEFAULT_REGISTRY)


def catch_uploads(hass: HomeAssistant, config: GlobalConfig) -> list[Image.Image]:
    """Stand in for the upload action: prepare each picture as the library does."""
    prepared: list[Image.Image] = []

    async def upload(call: ServiceCall) -> None:
        token = call.data["image"]["media_content_id"].rpartition("sent-")[2]
        with Image.open(BytesIO(hass.data[DOMAIN].cache.get(token))) as picture:
            turn = Rotation(call.data["rotation"])
            prepared.append(prepare_image(picture, config, rotate=turn)[2])

    hass.services.async_register("opendisplay", "upload_image", upload)
    return prepared


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
@pytest.mark.parametrize(
    ("stored", "configured"),
    [(0, 0), (1, 90), (2, 180), (3, 270), (90, 90), (180, 180), (7, 0)],
)
async def test_a_dashboard_fills_the_display_and_is_the_right_way_up(
    hass: HomeAssistant, stored: int, configured: int, rotation: int
) -> None:
    use_services(hass)
    config = panel_config(stored)
    add_display(hass, config)
    [device] = list_display_devices(hass)
    dashboard = dashboard_for(device, rotation)
    prepared = catch_uploads(hass, config)
    rendered = await async_render_dashboard(hass, dashboard, for_device=True)

    await async_send_to_device(hass, device["id"], rendered.picture.png)

    [on_panel] = prepared
    assert on_panel.size == PANEL
    # A user sees the panel turned back by its own rotation and by the dashboard's.
    seen = on_panel.convert("RGB").rotate(configured + rotation, expand=True)
    designed = await async_render_dashboard(hass, dashboard, for_device=False)
    with Image.open(BytesIO(designed.picture.png)) as picture:
        assert black_corner(designed.picture.png)[1] == "top-left"
        assert seen.size == picture.size
        assert ImageChops.difference(seen, picture.convert("RGB")).getbbox() is None
