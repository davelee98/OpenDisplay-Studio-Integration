"""Home Assistant starts the integration: it sets up, serves its panel and fonts."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.setup import async_setup_component

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS, FONT_FOLDER
from custom_components.opendisplay_studio.http_fonts import FONT_URL, ICON_FONT_URL
from custom_components.opendisplay_studio.package_folders import PackageFolders

from .test_install_package import FOLDER, as_bytes, usable, version
from .uploaded_packages import WIDGET_ID, write_package

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Client = Any


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_the_integration_sets_up_with_the_panel_and_the_font_folder(
    hass: HomeAssistant,
) -> None:
    assert await async_setup_component(hass, "http", {})
    assert await async_setup_component(hass, "frontend", {})

    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()

    data = hass.data[DOMAIN]
    assert data.fonts.names()[: len(BUNDLED_FONTS)] == list(BUNDLED_FONTS)
    assert hass.config.path(*FONT_FOLDER) in data.fonts.directories
    assert "opendisplay-studio" in hass.data["frontend_panels"]


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_after_setup_the_panel_gets_every_font_and_the_icon_font(
    hass: HomeAssistant,
    hass_client: Callable[..., Coroutine[Any, Any, Client]],
) -> None:
    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()
    client = await hass_client()

    for name in BUNDLED_FONTS:
        response = await client.get(f"{FONT_URL}/{name}")
        assert response.status == 200, name
        assert len(await response.read()) > 10_000, name
    assert (await client.get(ICON_FONT_URL)).status == 200


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_it_starts_with_the_package_that_was_moved_away(
    hass: HomeAssistant,
) -> None:
    """
    Home Assistant stopped while it replaced a package.

    This is the first setup here. After a client has started the server, it depends on
    the order of the pytest plugins whether more pages can be registered.
    """
    folders = PackageFolders.of(hass)
    place = folders.installed / FOLDER
    write_package(place, usable())
    room = folders.room()
    room.write(FOLDER, as_bytes(usable(version("2.0.0"))))
    room._move(place, "old")

    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()

    loaded = hass.data[DOMAIN].widgets.definition(WIDGET_ID)
    assert loaded["version"] == "1.2.0"
    assert place.is_dir()
    assert not folders.waiting.exists()
