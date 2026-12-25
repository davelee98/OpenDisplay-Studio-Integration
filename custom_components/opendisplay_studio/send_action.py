"""The action `opendisplay_studio.send_dashboard` for automations and scripts."""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING, Any, Final, Literal, cast

import voluptuous as vol
from homeassistant.core import SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_set_service_schema
from homeassistant.util import dt as dt_util
from homeassistant.util.yaml import load_yaml_dict

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER
from .devices import display_name, list_display_devices, sent_picture_size
from .rendering import OdlRenderError
from .sending import (
    UNCHANGED,
    Replaced,
    async_send_dashboard,
    without_addresses,
)

if TYPE_CHECKING:
    from datetime import datetime

    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse
    from homeassistant.helpers.typing import VolSchemaType

    from .dashboards import Dashboard, DashboardStore
    from .delivery_record import Delivery
    from .sending import Outcome, SentDashboard

SERVICE_SEND_DASHBOARD: Final = "send_dashboard"
SERVICES_FILE: Final = Path(__file__).with_name("services.yaml")
SEND_DASHBOARD_SCHEMA: Final = vol.Schema(
    {
        vol.Required("dashboard_id"): cv.string,
        vol.Optional("device_id"): vol.All(cv.ensure_list, [cv.string]),
        vol.Optional("force", default=False): cv.boolean,
    }
)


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


async def _async_uploads(
    hass: HomeAssistant, dashboard: Dashboard, device_ids: list[str], call: ServiceCall
) -> SentDashboard:
    """Send the dashboard and return its picture and how that ended for each display."""
    try:
        return await async_send_dashboard(
            hass, dashboard, device_ids, call.context, force=call.data["force"]
        )
    except (DashboardCompileError, OdlRenderError) as err:
        LOGGER.error("Could not render %s: %s", dashboard["id"], without_addresses(err))
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="render_failed"
        ) from err


def _result(outcome: Delivery | Literal["unchanged"] | Replaced) -> dict[str, str]:
    """Return what the response says about a display whose upload did not fail."""
    if outcome == UNCHANGED:
        return {"status": outcome}
    if isinstance(outcome, Replaced):
        return {"status": "replaced"}
    if outcome.status == "queued" and outcome.expires_at is not None:
        return {"status": "queued", "expires_at": outcome.expires_at.isoformat()}
    # OpenDisplay accepted the request. Whether the display shows it may not be known.
    is_confirmed = outcome.status == "delivered"
    return {"status": "delivered" if is_confirmed else "unconfirmed"}


def _next_change_text(moment: datetime | None) -> str | None:
    """Return the time in Home Assistant's zone as text, or None when it is unknown."""
    return None if moment is None else dt_util.as_local(moment).isoformat()


def _combined_error(errors: list[HomeAssistantError]) -> HomeAssistantError:
    """Return one error that says what is wrong with each display that failed."""
    return HomeAssistantError(
        translation_domain=DOMAIN,
        translation_key="displays_failed",
        translation_placeholders={"reasons": "\n".join(map(str, errors))},
    )


async def _async_send(call: ServiceCall) -> ServiceResponse:
    """
    Send a Ready dashboard to its own display, or to the displays in the call.

    A display that already shows this picture is skipped, unless the call has `force`.
    Every display is tried. If any of them fails, the action fails after the last one.
    """
    hass = call.hass
    dashboard = _ready_dashboard(_store(hass), call.data["dashboard_id"])
    device_ids = _chosen_displays(call, dashboard)
    outcomes: dict[str, Outcome] = {**_unfit_displays(hass, dashboard, device_ids)}
    fitting = [device_id for device_id in device_ids if device_id not in outcomes]
    next_change_at: str | None = None
    if fitting:
        sent = await _async_uploads(hass, dashboard, fitting, call)
        outcomes |= sent.outcomes
        next_change_at = _next_change_text(sent.rendered.compiled.next_change_at)
    errors: list[HomeAssistantError] = []
    results: dict[str, Any] = {}
    for device_id in device_ids:
        outcome = outcomes[device_id]
        if isinstance(outcome, HomeAssistantError):
            errors.append(outcome)
        else:
            results[device_id] = _result(outcome)
    if errors:
        # Each error names its display.
        raise errors[0] if len(device_ids) == 1 else _combined_error(errors)
    return {"results": results, "next_change_at": next_change_at}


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
            # Home Assistant 2026.10 replaces voluptuous when it starts. Type checkers
            # do not see that, so name the type that this version expects.
            schema=cast("VolSchemaType", SEND_DASHBOARD_SCHEMA),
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
