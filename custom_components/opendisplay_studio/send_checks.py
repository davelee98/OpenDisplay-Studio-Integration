"""What has to be right before an automation can send a dashboard to a display."""

from __future__ import annotations

from typing import TYPE_CHECKING, Final

from homeassistant.exceptions import HomeAssistantError, ServiceValidationError

from .const import DOMAIN
from .devices import (
    display_name,
    display_size,
    list_display_devices,
    sent_picture_size,
)

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData
    from .dashboards import Dashboard, DashboardStore

# Why a display cannot be kept up to date with a dashboard. That it is out of reach is
# no reason: nobody knows whether the dashboard fits it.
DASHBOARD_PROBLEMS: Final = frozenset(
    {"dashboard_unknown", "dashboard_draft", "dashboard_broken", "display_size"}
)


def refusal(translation_key: str, **placeholders: str) -> ServiceValidationError:
    """Return the error for something that the caller of the action has to change."""
    return ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key=translation_key,
        translation_placeholders=placeholders,
    )


def known_name(hass: HomeAssistant, device_id: str) -> str:
    """Return the name of a display, or raise that there is none."""
    name = display_name(hass, device_id)
    if name is None:
        raise refusal("display_unknown", device_id=device_id)
    return name


def ready_dashboard(store: DashboardStore, dashboard_id: str) -> Dashboard:
    """Return the saved dashboard, or raise why an automation cannot send it."""
    if store.is_broken(dashboard_id):
        raise refusal("dashboard_broken")
    dashboard = store.get(dashboard_id)
    if dashboard is None:
        raise refusal("dashboard_unknown", dashboard_id=dashboard_id)
    if dashboard["status"] != "ready":
        raise refusal("dashboard_draft", dashboard=dashboard["name"])
    return dashboard


def fits(
    device_id: str,
    size: tuple[int, int] | None,
    own_display: str | None,
    picture_size: tuple[int, int] | None,
) -> bool:
    """Return whether a display of this size can show a dashboard."""
    # The editor sends to the dashboard's own display whatever its size is.
    return device_id == own_display or size == picture_size


def last_display_size(hass: HomeAssistant, device_id: str) -> tuple[int, int] | None:
    """
    Return the size of a display, or the last one seen while it is not loaded.

    What may be chosen for a display depends on it, for its list and for the check.
    """
    sizes: dict[str, tuple[int, int]] = hass.data[DOMAIN].display_sizes
    size = display_size(hass, device_id)
    if size is not None:
        sizes[device_id] = size
    return sizes.get(device_id)


def unfit_displays(
    hass: HomeAssistant, dashboard: Dashboard, device_ids: list[str]
) -> dict[str, HomeAssistantError]:
    """Return why the dashboard cannot be sent to some displays, before drawing it."""
    loaded = {device["id"]: device for device in list_display_devices(hass)}
    picture_size = sent_picture_size(dashboard)
    own_display = dashboard["display"]["deviceId"]
    unfit: dict[str, HomeAssistantError] = {}
    for device_id in device_ids:
        device = loaded.get(device_id)
        if device is None:
            name = display_name(hass, device_id)
            unfit[device_id] = (
                refusal("display_unknown", device_id=device_id)
                if name is None
                else refusal("display_unavailable", display=name)
            )
        elif not fits(
            device_id, (device["width"], device["height"]), own_display, picture_size
        ):
            unfit[device_id] = refusal(
                "display_size",
                display=device["name"],
                display_size=f"{device['width']} x {device['height']}",
                dashboard=dashboard["name"],
                picture_size=f"{picture_size[0]} x {picture_size[1]}",
            )
    return unfit


def check_display(hass: HomeAssistant, dashboard: Dashboard, device_id: str) -> None:
    """Raise why the dashboard cannot be sent to one display, if it cannot."""
    for error in unfit_displays(hass, dashboard, [device_id]).values():
        raise error


def check_choice(hass: HomeAssistant, dashboard: Dashboard, device_id: str) -> None:
    """
    Raise why a display cannot be kept up to date with a dashboard.

    One that is not loaded now can get what fits its last size. Its own dashboard fits
    anyway.
    """
    is_fitting = fits(
        device_id,
        last_display_size(hass, device_id),
        dashboard["display"]["deviceId"],
        sent_picture_size(dashboard),
    )
    if is_fitting and display_name(hass, device_id) is not None:
        return
    check_display(hass, dashboard, device_id)


def dashboard_problem(
    hass: HomeAssistant, dashboard_id: str, device_id: str
) -> str | None:
    """Return why a display cannot show a saved dashboard, or None if it can."""
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    try:
        check_choice(hass, ready_dashboard(studio.dashboards, dashboard_id), device_id)
    except ServiceValidationError as err:
        problem = str(err.translation_key)
        return problem if problem in DASHBOARD_PROBLEMS else None
    return None
