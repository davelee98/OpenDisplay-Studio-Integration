"""Fixtures shared by the tests that need the integration set up."""

from __future__ import annotations

from math import inf
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.config_entries import ConfigFlow
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.translation import async_load_integrations
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import mock_config_flow

from custom_components.opendisplay_studio import (
    OpenDisplayStudioData,
    compiler,
    sending,
)
from custom_components.opendisplay_studio.armed_rules import ArmedRules
from custom_components.opendisplay_studio.auto_refresh import AutoRefresh
from custom_components.opendisplay_studio.cache import RenderCache
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import DashboardStore
from custom_components.opendisplay_studio.data_providers.last_data import LastData
from custom_components.opendisplay_studio.delivery_times import DeliveryTimes
from custom_components.opendisplay_studio.display_battery import DisplayBatteries
from custom_components.opendisplay_studio.display_contacts import BluetoothContacts
from custom_components.opendisplay_studio.display_settings import (
    DisplaySettingsStore,
)
from custom_components.opendisplay_studio.fonts import (
    BUNDLED_FONTS,
    FONT_FOLDER,
    FontLibrary,
)
from custom_components.opendisplay_studio.group_templates import GroupTemplates
from custom_components.opendisplay_studio.http_fonts import (
    FontFileView,
    IconFontView,
)
from custom_components.opendisplay_studio.pauses import Pauses
from custom_components.opendisplay_studio.pending_sends import (
    PendingSends,
    async_pace_sends,
)
from custom_components.opendisplay_studio.rendering import OdlRenderService
from custom_components.opendisplay_studio.running_rules import RunningRules
from custom_components.opendisplay_studio.schedule_store import ScheduleStore
from custom_components.opendisplay_studio.send_action import (
    async_register_send_action,
)
from custom_components.opendisplay_studio.send_rules import Send
from custom_components.opendisplay_studio.update_problems import UpdateProblems
from custom_components.opendisplay_studio.websocket import async_register_commands
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine, Iterator

    from homeassistant.core import HomeAssistant

    type Client = Any


def remove_installed_fonts(library: FontLibrary) -> None:
    for name in library.names():
        if name not in BUNDLED_FONTS:
            library.remove(name)


@pytest.fixture(autouse=True)
def without_last_data(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep the data that sources returned out of the next test."""
    monkeypatch.setattr(DEFAULT_REGISTRY, "last_data", LastData())


@pytest.fixture(autouse=True)
def without_slow_inklets(monkeypatch: pytest.MonkeyPatch) -> None:
    """
    Never warn that an Inklet is slow, however busy the computer is.

    A test of that warning sets its own budget.
    """
    monkeypatch.setattr(compiler, "RENDER_BUDGET_SECONDS", inf)


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """Keep font installs and removals out of other workers' configurations."""
    return hass_tmp_config_dir


@pytest.fixture
async def studio(hass: HomeAssistant) -> OpenDisplayStudioData:
    """The integration's data with no installed fonts and no dashboards."""
    library = FontLibrary(Path(hass.config.path(*FONT_FOLDER)))
    await hass.async_add_executor_job(remove_installed_fonts, library)
    renderer = OdlRenderService(
        async_get_clientsession(hass), font_dirs=library.directories
    )
    data = OpenDisplayStudioData(
        cache=RenderCache(ttl_seconds=1, max_items=1),
        dashboards=DashboardStore(hass, DEFAULT_REGISTRY),
        group_templates=GroupTemplates(hass, DEFAULT_REGISTRY),
        fonts=library,
        renderer=renderer,
        widgets=DEFAULT_REGISTRY,
        delivery_times=DeliveryTimes(hass),
        pending_sends=PendingSends(hass),
        schedules=ScheduleStore(hass),
        display_settings=DisplaySettingsStore(hass),
        pauses=Pauses(hass),
        running_rules=RunningRules(hass),
        armed_rules=ArmedRules(hass),
        display_batteries=DisplayBatteries(hass),
        bluetooth_contacts=BluetoothContacts(hass),
        auto_refresh=AutoRefresh(hass),
        update_problems=UpdateProblems(hass),
    )
    await data.dashboards.async_load()
    data.display_batteries.start()
    data.bluetooth_contacts.start()
    hass.data[DOMAIN] = data
    await async_pace_sends(hass)
    async_register_commands(hass)
    return data


@pytest.fixture
async def call(
    studio: OpenDisplayStudioData,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
) -> Callable[..., Coroutine[Any, Any, dict[str, Any]]]:
    client = await hass_ws_client()

    async def send(command: str, **fields: Any) -> dict[str, Any]:
        await client.send_json_auto_id(
            {"type": f"opendisplay_studio/{command}", **fields}
        )
        response: dict[str, Any] = await client.receive_json()
        return response

    return send


@pytest.fixture
async def action(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    enable_custom_integrations: None,
) -> None:
    """The action, registered as at the start of Home Assistant."""
    # The messages of errors come from the translations of the loaded integrations.
    for domain in (DOMAIN, "opendisplay"):
        hass.config.components.add(domain)
    await async_load_integrations(hass, {DOMAIN, "opendisplay"})
    await async_register_send_action(hass)


@pytest.fixture
def unpaced(monkeypatch: pytest.MonkeyPatch) -> None:
    """
    Let automations send at any time, as only persons may.

    For tests of what happens below that decision: which picture is compared, waited for
    or replaced. When automations may send is tested in `test_paced_sends.py`.
    """
    monkeypatch.setattr(sending, "decide", lambda *_: Send())


@pytest.fixture
def renders(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """The names of the dashboards that were drawn to be sent."""
    drawn: list[str] = []
    draw = sending.async_render_for_displays

    async def count(hass: HomeAssistant, dashboard: Any, **options: Any) -> Any:
        drawn.append(dashboard["name"])
        return await draw(hass, dashboard, **options)

    monkeypatch.setattr(sending, "async_render_for_displays", count)
    return drawn


class NoFlow(ConfigFlow):
    """Home Assistant loads an entry only if its integration has a flow."""


@pytest.fixture
def loadable(action: None) -> Iterator[None]:
    """Let tests load and unload the entries of displays with a stand-in."""
    with mock_config_flow("opendisplay", NoFlow):
        yield


@pytest.fixture
async def served(
    studio: OpenDisplayStudioData, hass: HomeAssistant
) -> OpenDisplayStudioData:
    """The integration with its pages served, for tests that ask for one."""
    await async_setup_component(hass, "http", {})
    hass.http.register_view(FontFileView(hass))
    hass.http.register_view(IconFontView(hass))
    return studio


@pytest.fixture
def storage(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    studio: OpenDisplayStudioData,
    tmp_path: Path,
) -> dict[str, Any]:
    """The storage of Home Assistant, and an empty folder for widget packages."""
    hass.config.config_dir = str(tmp_path)
    return hass_storage


@pytest.hookimpl(tryfirst=True)
def pytest_runtest_logreport(report: pytest.TestReport) -> None:
    """Escape lone surrogates in captured logs before xdist sends them as UTF-8."""
    report.sections = [
        (title, text.encode("utf-8", "backslashreplace").decode("utf-8"))
        for title, text in report.sections
    ]
