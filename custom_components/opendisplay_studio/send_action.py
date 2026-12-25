"""The action `opendisplay_studio.send_dashboard` for automations and scripts."""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING, Any, Final, Literal, cast

import voluptuous as vol
from homeassistant.core import SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_set_service_schema
from homeassistant.util import dt as dt_util
from homeassistant.util.yaml import load_yaml_dict

from .compiler import DashboardCompileError
from .const import DOMAIN, LOGGER
from .rendering import OdlRenderError
from .send_checks import ready_dashboard, refusal, unfit_displays
from .send_rules import Paused
from .sending import (
    UNCHANGED,
    Postponed,
    Replaced,
    SendRequest,
    async_send_dashboard,
    log_refused,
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


def _store(hass: HomeAssistant) -> DashboardStore:
    return cast("DashboardStore", hass.data[DOMAIN].dashboards)


def _chosen_displays(call: ServiceCall, dashboard: Dashboard) -> list[str]:
    """Return the displays named in the call, or the one the dashboard is made for."""
    if "device_id" in call.data:
        chosen = list(dict.fromkeys(call.data["device_id"]))
        if not chosen:
            raise refusal("no_display_chosen")
        return chosen
    own_display = dashboard["display"]["deviceId"]
    if own_display is None:
        raise refusal("no_own_display", dashboard=dashboard["name"])
    return [own_display]


async def async_send_or_raise(
    hass: HomeAssistant,
    dashboard: Dashboard,
    device_ids: list[str],
    request: SendRequest,
) -> SentDashboard:
    """
    Send the dashboard and return its picture and how that ended for each display.

    If it cannot be drawn, this raises an error for the user.
    """
    try:
        return await async_send_dashboard(hass, dashboard, device_ids, request)
    except (DashboardCompileError, OdlRenderError) as err:
        LOGGER.error("Could not render %s: %s", dashboard["id"], without_addresses(err))
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="render_failed"
        ) from err


def _local_text(moment: datetime) -> str:
    """Return the time in Home Assistant's zone as text."""
    return dt_util.as_local(moment).isoformat()


def _result(
    outcome: Delivery | Literal["unchanged"] | Replaced | Postponed | Paused,
) -> dict[str, str]:
    """Return what the response says about a display whose upload did not fail."""
    if outcome == UNCHANGED:
        return {"status": outcome}
    if isinstance(outcome, Replaced):
        return {"status": "replaced"}
    if isinstance(outcome, Paused):
        end = outcome.until
        return {"status": "paused", **({"resumes_at": _local_text(end)} if end else {})}
    if isinstance(outcome, Postponed):
        return {"status": "waiting", "send_at": _local_text(outcome.send_at)}
    if outcome.status == "queued" and outcome.expires_at is not None:
        return {"status": "queued", "expires_at": outcome.expires_at.isoformat()}
    # OpenDisplay accepted the request. Whether the display shows it may not be known.
    is_confirmed = outcome.status == "delivered"
    return {"status": "delivered" if is_confirmed else "unconfirmed"}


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
    One that was updated a short time ago gets the dashboard later, also with `force`.
    One that is paused does not get it at all.
    Every display is tried. If any of them fails, the action fails after the last one.
    """
    hass = call.hass
    dashboard = ready_dashboard(_store(hass), call.data["dashboard_id"])
    device_ids = _chosen_displays(call, dashboard)
    unfit = unfit_displays(hass, dashboard, device_ids)
    for device_id, error in unfit.items():
        log_refused(hass, device_id, error, dashboard)
    outcomes: dict[str, Outcome] = {**unfit}
    fitting = [device_id for device_id in device_ids if device_id not in outcomes]
    next_change_at: str | None = None
    if fitting:
        request = SendRequest(
            origin="automation",
            force=call.data["force"],
            context=call.context,
            asked=hass.data[DOMAIN].sent_pictures.number_request(),
        )
        sent = await async_send_or_raise(hass, dashboard, fitting, request)
        outcomes |= sent.outcomes
        # Nothing is drawn while every display has to wait.
        change = sent.rendered and sent.rendered.compiled.next_change_at
        next_change_at = _local_text(change) if change else None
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
