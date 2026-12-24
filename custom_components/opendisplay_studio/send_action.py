"""The action `opendisplay_studio.send_dashboard` for automations and scripts."""

from __future__ import annotations

from pathlib import Path
from traceback import format_exception
from typing import TYPE_CHECKING, Any, Final, cast

import voluptuous as vol
from homeassistant.core import SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_set_service_schema
from homeassistant.util.yaml import load_yaml_dict

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER
from .devices import display_name, list_display_devices, sent_picture_size
from .rendering import OdlRenderError
from .sending import async_send_dashboard, hide_addresses

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    from .dashboards import Dashboard, DashboardStore

SERVICE_SEND_DASHBOARD: Final = "send_dashboard"
SERVICES_FILE: Final = Path(__file__).with_name("services.yaml")
SEND_DASHBOARD_SCHEMA: Final = vol.Schema(
    {
        vol.Required("dashboard_id"): cv.string,
        vol.Optional("device_id"): vol.All(cv.ensure_list, [cv.string]),
    }
)
# OpenDisplay accepted the picture. Whether it arrived is not known.
STATUS_UNCONFIRMED: Final = "unconfirmed"


def _refusal(translation_key: str, **placeholders: str) -> ServiceValidationError:
    """Return the error for something that the caller of the action has to change."""
    return ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key=translation_key,
        translation_placeholders=placeholders,
    )


def _store(hass: HomeAssistant) -> DashboardStore:
    return cast("DashboardStore", hass.data[DOMAIN].dashboards)


def _ready_dashboard(store: DashboardStore, dashboard_id: str) -> Dashboard:
    """Return the saved dashboard, or raise why an automation cannot send it."""
    if store.is_broken(dashboard_id):
        raise _refusal("dashboard_broken")
    dashboard = store.get(dashboard_id)
    if dashboard is None:
        raise _refusal("dashboard_unknown", dashboard_id=dashboard_id)
    if dashboard["status"] != "ready":
        raise _refusal("dashboard_draft", dashboard=dashboard["name"])
    return dashboard


def _chosen_displays(call: ServiceCall, dashboard: Dashboard) -> list[str]:
    """Return the displays named in the call, or the one the dashboard is made for."""
    if "device_id" in call.data:
        chosen = list(dict.fromkeys(call.data["device_id"]))
        if not chosen:
            raise _refusal("no_display_chosen")
        return chosen
    own_display = dashboard["display"]["deviceId"]
    if own_display is None:
        raise _refusal("no_own_display", dashboard=dashboard["name"])
    return [own_display]


def _unfit_displays(
    hass: HomeAssistant, dashboard: Dashboard, device_ids: list[str]
) -> dict[str, HomeAssistantError]:
    """Return why the dashboard cannot be sent to some displays, before drawing it."""
    loaded = {device["id"]: device for device in list_display_devices(hass)}
    width, height = sent_picture_size(dashboard)
    unfit: dict[str, HomeAssistantError] = {}
    for device_id in device_ids:
        device = loaded.get(device_id)
        if device is None:
            name = display_name(hass, device_id)
            unfit[device_id] = (
                _refusal("display_unknown", device_id=device_id)
                if name is None
                else _refusal("display_unavailable", display=name)
            )
        elif (
            # The editor sends to the dashboard's own display whatever its size is.
            device_id != dashboard["display"]["deviceId"]
            and (device["width"], device["height"]) != (width, height)
        ):
            unfit[device_id] = _refusal(
                "display_size",
                display=device["name"],
                display_size=f"{device['width']} x {device['height']}",
                dashboard=dashboard["name"],
                picture_size=f"{width} x {height}",
            )
    return unfit


async def _async_failed_uploads(
    hass: HomeAssistant, dashboard: Dashboard, device_ids: list[str], call: ServiceCall
) -> dict[str, HomeAssistantError]:
    """Send the dashboard and return the error of each display that refused it."""
    try:
        sent = await async_send_dashboard(hass, dashboard, device_ids, call.context)
    except (DashboardCompileError, OdlRenderError) as err:
        LOGGER.error("Could not render %s: %s", dashboard["id"], err)
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="render_failed"
        ) from err
    return {
        device_id: _upload_error(display_name(hass, device_id) or device_id, error)
        for device_id, error in sent.errors.items()
        if error is not None
    }


def _upload_error(display: str, error: BaseException) -> HomeAssistantError:
    """
    Return the error of an upload as one that Home Assistant can show.

    Only a translated error is meant for the user. The text of others goes to the log.
    """
    if isinstance(error, HomeAssistantError) and error.translation_key:
        return error
    LOGGER.error(
        "Unexpected error while sending to %s:\n%s",
        display,
        hide_addresses("".join(format_exception(error))),
    )
    return HomeAssistantError(
        translation_domain=DOMAIN, translation_key="upload_failed"
    )


def _combined_error(reasons: list[str]) -> HomeAssistantError:
    """Return one error that says what is wrong with each display that failed."""
    return HomeAssistantError(
        translation_domain=DOMAIN,
        translation_key="displays_failed",
        translation_placeholders={"reasons": "\n".join(reasons)},
    )


async def _async_send(call: ServiceCall) -> ServiceResponse:
    """
    Send a Ready dashboard to its own display, or to the displays in the call.

    Every display is tried. If any of them fails, the action fails after the last one.
    """
    hass = call.hass
    dashboard = _ready_dashboard(_store(hass), call.data["dashboard_id"])
    device_ids = _chosen_displays(call, dashboard)
    unfit = _unfit_displays(hass, dashboard, device_ids)
    fitting = [device_id for device_id in device_ids if device_id not in unfit]
    failed: dict[str, HomeAssistantError] = {}
    if fitting:
        failed = await _async_failed_uploads(hass, dashboard, fitting, call)
    if len(device_ids) == 1 and (unfit or failed):
        raise (unfit | failed)[device_ids[0]]
    if unfit or failed:
        # Studio names the display in its own checks. The error of an upload does not.
        reasons = {device_id: str(error) for device_id, error in unfit.items()} | {
            device_id: f"{display_name(hass, device_id) or device_id}: {error}"
            for device_id, error in failed.items()
        }
        raise _combined_error([reasons[key] for key in device_ids if key in reasons])
    results: dict[str, Any] = {
        device_id: {"status": STATUS_UNCONFIRMED} for device_id in device_ids
    }
    return {"results": results}


def _offer_dashboards(
    description: dict[str, Any], ready: list[tuple[str, str]]
) -> dict[str, Any]:
    """Return the description of the action with a list of these dashboards."""
    options = [{"value": dashboard_id, "label": name} for dashboard_id, name in ready]
    fields = description["fields"]
    picker = {
        **fields["dashboard_id"],
        # With `custom_value` the closed field would show the ID instead of the name.
        "selector": {"select": {"options": options, "mode": "dropdown"}},
    }
    return {**description, "fields": {**fields, "dashboard_id": picker}}


async def async_register_send_action(hass: HomeAssistant) -> None:
    """Offer the action, and keep its list of Ready dashboards up to date."""
    descriptions = await hass.async_add_executor_job(load_yaml_dict, str(SERVICES_FILE))
    description = descriptions[SERVICE_SEND_DASHBOARD]
    store = _store(hass)
    offered: list[tuple[str, str]] | None = None

    @callback
    def update() -> None:
        nonlocal offered
        ready = [
            (dashboard["id"], dashboard["name"])
            for dashboard in store.list(ready_only=True)
        ]
        if ready == offered:
            return
        offered = ready
        # Only a new registration makes open pages fetch the description again.
        hass.services.async_register(
            DOMAIN,
            SERVICE_SEND_DASHBOARD,
            _async_send,
            schema=SEND_DASHBOARD_SCHEMA,
            supports_response=SupportsResponse.OPTIONAL,
        )
        async_set_service_schema(
            hass,
            DOMAIN,
            SERVICE_SEND_DASHBOARD,
            _offer_dashboards(description, ready),
        )

    store.notify_on_change(update)
    update()
