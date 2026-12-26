"""Home Assistant WebSocket API for the Studio panel."""

from __future__ import annotations

from typing import Any, Final, cast

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from .basic_layout import LAYOUT_LIMITS
from .compiler import CompiledDashboard
from .const import DOMAIN, INTEGRATION_VERSION, RENDER_HTTP_PATH, SCHEMA_VERSION
from .dashboard_files import DashboardFileError, export_file, export_group_file
from .dashboard_import import Choices, prepare_group, prepare_import, prepare_new
from .dashboards import (
    MODES,
    Dashboard,
    DashboardConflictError,
    DashboardStore,
    DashboardValidationError,
    validate_dashboard,
)
from .delivery import PictureTraits, RenderedDashboard, async_render_dashboard
from .devices import is_damaged, list_display_devices, list_unavailable_displays
from .display_change import Installation, change_display
from .entity_choices import MAX_ENTITIES
from .entity_places import entity_configs
from .home_entities import HomeEntities, checked_config
from .icons import ICON_CODEPOINTS, SORTED_ICON_NAMES
from .palette import PALETTE_COLORS
from .primitives import DEFAULT_PRIMITIVES
from .rendering import OdlRenderService
from .sdk.locale import dashboard_languages
from .send_checks import known_name, refusal
from .send_history import Cause
from .sending import log_refused
from .source_slots import MAX_SLOTS
from .stored_file import SaveUnconfirmedError
from .upload_settings import async_offered_choices
from .versions import VersionNotFoundError, VersionNotKeptError, VersionsUnreadableError
from .web_addresses import MAX_WEB_ADDRESSES
from .websocket_automatic import async_register_automatic_commands
from .websocket_basic import async_register_basic_commands
from .websocket_delivery import (
    async_register_delivery_commands,
    async_send_for_person,
    describe_outcome,
    source_prompts,
)
from .websocket_displays import async_register_display_commands
from .websocket_failures import report_failed_drawing
from .websocket_fonts import async_describe_fonts, async_register_font_commands
from .websocket_health import async_register_health_commands
from .websocket_orientation import async_register_orientation_commands
from .websocket_packages import async_register_package_commands
from .websocket_rules import async_register_rule_commands
from .websocket_sends import async_register_send_commands
from .websocket_starters import async_register_starter_commands
from .websocket_thumbnails import async_register_thumbnail_commands
from .websocket_widgets import async_register_widget_commands
from .widget_reload import async_reload_widgets
from .widgets import WidgetRegistry

ERROR_CODES: Final[dict[type[Exception], str]] = {
    KeyError: "not_found",
    DashboardConflictError: "dashboard_changed",
    SaveUnconfirmedError: "save_unconfirmed",
    VersionNotFoundError: "version_not_found",
    VersionNotKeptError: "version_not_kept",
    VersionsUnreadableError: "versions_unreadable",
}
# Why an earlier version of a dashboard cannot be had.
VERSION_ERRORS: Final = (
    KeyError,
    DashboardValidationError,
    VersionNotFoundError,
    VersionsUnreadableError,
)


def _store(hass: HomeAssistant) -> DashboardStore:
    return cast("DashboardStore", hass.data[DOMAIN].dashboards)


def _library(hass: HomeAssistant) -> dict[str, Any]:
    """Return the dashboards that can be used, and what is wrong with the others."""
    store = _store(hass)
    return {"dashboards": store.list(), "brokenDashboards": store.broken()}


def _widgets(hass: HomeAssistant) -> WidgetRegistry:
    return cast("WidgetRegistry", hass.data[DOMAIN].widgets)


def _renderer(hass: HomeAssistant) -> OdlRenderService:
    return cast("OdlRenderService", hass.data[DOMAIN].renderer)


# The display a design is put on. Validation checks the rest of its settings.
DISPLAY: Final = vol.Schema(
    {
        vol.Required("width"): int,
        vol.Required("height"): int,
        vol.Required("palette"): vol.In(list(PALETTE_COLORS)),
    },
    extra=vol.ALLOW_EXTRA,
)
# Which color of the palette each color that it lacks becomes.
COLOR_MAP: Final = {str: str}

# The answers every import can give to the report of a file.
FILE_CHOICES: Final = {
    vol.Optional("leaveOut", default=list): vol.All(
        [str], vol.Length(max=MAX_WEB_ADDRESSES)
    ),
    vol.Optional("entities", default=dict): vol.All(
        {str: str}, vol.Length(max=MAX_ENTITIES)
    ),
    vol.Optional("slots", default=dict): vol.All(
        {str: vol.All([str], vol.Length(max=MAX_ENTITIES))}, vol.Length(max=MAX_SLOTS)
    ),
}
# The same with the colors, for what comes into the open dashboard.
CHOICES_FOR_OPEN: Final = {
    vol.Optional("colorMap", default=dict): COLOR_MAP,
    **FILE_CHOICES,
}


def _choices(raw: dict[str, Any]) -> Choices:
    return Choices(
        color_map=raw.get("colorMap", {}),
        leave_out=frozenset(raw["leaveOut"]),
        entities=raw["entities"],
        slots=raw["slots"],
    )


async def _async_installation(hass: HomeAssistant) -> Installation:
    widgets = _widgets(hass)

    def read_files() -> set[str]:
        for config in entity_configs(widgets):
            checked_config(config)
        names: set[str] = hass.data[DOMAIN].fonts.names()
        return names

    fonts = await hass.async_add_executor_job(read_files)
    return Installation(widgets, DEFAULT_PRIMITIVES, fonts, HomeEntities(hass))


def _error(
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    err: Exception,
) -> None:
    code = ERROR_CODES.get(type(err), "invalid_dashboard")
    if isinstance(err, DashboardFileError | DashboardValidationError):
        code = err.code
    connection.send_error(msg["id"], code, str(err))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/bootstrap",
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_bootstrap(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return authoritative dashboards, widgets, and primitive metadata."""
    connection.send_result(
        msg["id"],
        {
            "version": INTEGRATION_VERSION,
            "dashboardLanguages": await hass.async_add_executor_job(
                dashboard_languages
            ),
            **_library(hass),
            "widgets": _widgets(hass).definitions(msg["language"]),
            "widgetErrors": [error.as_dict() for error in _widgets(hass).errors],
            "primitives": DEFAULT_PRIMITIVES.localized(msg["language"]),
            "fonts": await async_describe_fonts(hass),
            "layoutLimits": LAYOUT_LIMITS,
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/create_dashboard",
        vol.Required("dashboard"): dict,
        # Store a basic dashboard as an advanced one that looks the same.
        vol.Optional("as_advanced", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_create_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    try:
        dashboard = await _store(hass).async_create(
            msg["dashboard"], advanced=msg["as_advanced"]
        )
    except (DashboardValidationError, SaveUnconfirmedError) as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], {"dashboard": dashboard})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/update_dashboard",
        vol.Required("dashboard_id"): str,
        vol.Required("dashboard"): dict,
        # The user replaces a version of somebody else, which must not get lost.
        vol.Optional("overwrite", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_update_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    try:
        saved = await _store(hass).async_update(
            msg["dashboard_id"], msg["dashboard"], must_keep_version=msg["overwrite"]
        )
    except (
        KeyError,
        DashboardConflictError,
        DashboardValidationError,
        SaveUnconfirmedError,
        VersionNotKeptError,
    ) as err:
        _error(connection, msg, err)
        return
    connection.send_result(
        msg["id"],
        {"dashboard": saved.dashboard, "versionLost": saved.version_lost},
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/get_dashboard",
        vol.Required("dashboard_id"): str,
    }
)
@websocket_api.require_admin
def websocket_get_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the stored version of one dashboard, or why it cannot be used."""
    dashboard_id = msg["dashboard_id"]
    store = _store(hass)
    dashboard = store.get(dashboard_id)
    broken = store.broken_entry(dashboard_id)
    if dashboard is not None:
        connection.send_result(msg["id"], {"dashboard": dashboard})
    elif broken is not None:
        connection.send_result(msg["id"], {"brokenDashboard": broken})
    else:
        _error(connection, msg, KeyError(dashboard_id))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/delete_dashboard",
        vol.Required("dashboard_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_delete_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    try:
        await _store(hass).async_delete(msg["dashboard_id"])
    except (KeyError, SaveUnconfirmedError) as err:
        _error(connection, msg, err)
        return
    hass.data[DOMAIN].thumbnails.forget(msg["dashboard_id"])
    connection.send_result(msg["id"], {})


def _valid_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> Dashboard | None:
    """Return the dashboard of a message; None once the user was told what is wrong."""
    try:
        return validate_dashboard(msg["dashboard"], _widgets(hass))
    except DashboardValidationError as err:
        _error(connection, msg, err)
    return None


async def _async_draw(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    dashboard: Dashboard,
    *,
    editor: bool = False,
) -> RenderedDashboard | None:
    """Draw a valid dashboard as designed; None once the user was told why it failed."""
    try:
        return await async_render_dashboard(
            hass,
            dashboard,
            for_device=False,
            with_margin=editor,
            examples=editor,
        )
    except Exception as err:  # noqa: BLE001
        report_failed_drawing(connection, msg, err)
    return None


def _picture_url(hass: HomeAssistant, rendered: RenderedDashboard) -> str:
    """Offer a picture for a short time, and return where."""
    token = hass.data[DOMAIN].cache.put(rendered.picture.png)
    return RENDER_HTTP_PATH.replace("{token}", token)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/list_versions",
        vol.Required("dashboard_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_list_versions(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the earlier versions of a dashboard, newest first, without content."""
    try:
        versions = await _store(hass).async_versions(msg["dashboard_id"])
    except (KeyError, VersionsUnreadableError) as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], {"versions": versions})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/preview_version",
        vol.Required("dashboard_id"): str,
        vol.Required("version"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_preview_version(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Draw an earlier version as designed, with the data of today."""
    try:
        dashboard = await _store(hass).async_version(
            msg["dashboard_id"], msg["version"]
        )
    except VERSION_ERRORS as err:
        _error(connection, msg, err)
        return
    rendered = await _async_draw(hass, connection, msg, dashboard)
    if rendered is not None:
        connection.send_result(msg["id"], {"imageUrl": _picture_url(hass, rendered)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/restore_version",
        vol.Required("dashboard_id"): str,
        vol.Required("version"): str,
        # The version that the user knows as the current one, as for any other save.
        vol.Required("updated_at"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_restore_version(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Save an earlier version of a dashboard as its newest one."""
    try:
        dashboard = await _store(hass).async_restore(
            msg["dashboard_id"], msg["version"], msg["updated_at"]
        )
    except (
        *VERSION_ERRORS,
        DashboardConflictError,
        SaveUnconfirmedError,
        VersionNotKeptError,
    ) as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], {"dashboard": dashboard})


def _describe_traits(traits: PictureTraits) -> dict[str, Any]:
    """
    Return what the display changed about the picture.

    That is where the dashboard is in it, if a frame hides some of it, and whether it
    has the mark of a low battery.
    """
    fit = traits.fit
    told = {"fit": fit.as_dict(), "hidden": fit.hidden._asdict()} if fit else {}
    return {**told, "batteryMark": True} if traits.has_battery_mark else told


def _followed_entities(
    hass: HomeAssistant, dashboard: Dashboard, compiled: CompiledDashboard
) -> list[str]:
    """
    Return the entities whose changes make the editor draw again.

    The battery of the display is one of them, unless its mark is turned off. Only the
    editor follows it. A display gets the mark with its next picture.
    """
    studio = hass.data[DOMAIN]
    followed = set(compiled.dependencies.entities)
    device_id = dashboard["display"].get("deviceId")
    if device_id is not None and studio.display_settings.has_battery_mark(device_id):
        sensor = studio.display_batteries.sensor(device_id)
        followed |= {sensor} if sensor else set()
    return sorted(followed)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/compose_preview",
        vol.Required("dashboard"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_compose_preview(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Compile and render the canvas, as designed, for the editor."""
    dashboard = _valid_dashboard(hass, connection, msg)
    if dashboard is None:
        return
    rendered = await _async_draw(hass, connection, msg, dashboard, editor=True)
    if rendered is None:
        return
    compiled = rendered.compiled
    picture = rendered.picture
    connection.send_result(
        msg["id"],
        {
            "imageUrl": _picture_url(hass, rendered),
            "margin": rendered.margin,
            **_describe_traits(rendered.traits),
            "yaml": compiled.yaml,
            "itemBounds": compiled.item_bounds,
            "exampleItems": list(compiled.example_messages),
            "itemPivots": rendered.item_pivots,
            "warnings": [warning.as_dict() for warning in compiled.warnings],
            "dependencies": {
                "entities": _followed_entities(hass, dashboard, compiled),
                "domains": sorted(compiled.dependencies.domains),
                "allStates": compiled.dependencies.all_states,
                "usesTime": compiled.dependencies.uses_time,
            },
            "timings": {
                "queue": picture.timings["queue"],
                "data": compiled.data_ms,
                "compile": compiled.compile_ms,
                "render": picture.timings["render"],
                "encode": picture.timings["encode"],
                "pipeline": rendered.pipeline_ms,
            },
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/preview_sending",
        vol.Required("dashboard"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_preview_sending(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Draw what a display would get now, upright and without example data."""
    dashboard = _valid_dashboard(hass, connection, msg)
    if dashboard is None:
        return
    rendered = await _async_draw(hass, connection, msg, dashboard)
    if rendered is None:
        return
    connection.send_result(
        msg["id"],
        {
            "imageUrl": _picture_url(hass, rendered),
            "sourcePrompts": source_prompts(rendered),
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/send_to_device",
        vol.Required("dashboard"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_send_to_device(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Render the dashboard as the device shows it and upload it to the device."""
    dashboard = _valid_dashboard(hass, connection, msg)
    if dashboard is None:
        return
    device_id = dashboard["display"]["deviceId"]
    if device_id is None:
        connection.send_error(
            msg["id"], "no_device", "The dashboard is not made for a device"
        )
        return
    if is_damaged(hass, device_id):
        name = known_name(hass, device_id)
        error = refusal("display_unavailable", display=name)
        log_refused(hass, device_id, error, dashboard, Cause("person"))
        connection.send_error(msg["id"], "send_failed", str(error))
        return
    sent = await async_send_for_person(hass, connection, msg, dashboard, [device_id])
    if sent is None:
        return
    try:
        outcome = describe_outcome(sent, device_id)
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "send_failed", str(err))
        return
    # A display that got a newer picture does not ask for the sources of this one.
    rendered = None if outcome["isReplaced"] else sent.rendered
    connection.send_result(
        msg["id"], {"sourcePrompts": source_prompts(rendered), **outcome}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/reload_widgets",
        vol.Optional("language", default="en"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_reload_widgets(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Load the widget packages again; return the catalog and the dashboards."""
    registry = await async_reload_widgets(hass)
    connection.send_result(
        msg["id"],
        {
            "widgets": registry.definitions(msg["language"]),
            "widgetErrors": [error.as_dict() for error in registry.errors],
            **_library(hass),
        },
    )


def _devices_with_margins(hass: HomeAssistant) -> list[dict[str, Any]]:
    settings = hass.data[DOMAIN].display_settings
    return [
        {**device, **settings.describe(device["id"])}
        for device in list_display_devices(hass)
    ]


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/list_devices"}
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_list_devices(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the devices a dashboard can be sized for, and how it can be sent."""
    connection.send_result(
        msg["id"],
        {
            "devices": _devices_with_margins(hass),
            "unavailable": list_unavailable_displays(hass),
            "uploadSettings": await async_offered_choices(hass),
        },
    )


@websocket_api.websocket_command(
    {vol.Required("type"): "opendisplay_studio/list_icons"}
)
@websocket_api.require_admin
def websocket_list_icons(
    _hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return every icon the renderer can draw and its character, for the picker."""
    connection.send_result(
        msg["id"], {"icons": SORTED_ICON_NAMES, "glyphs": ICON_CODEPOINTS}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/export_dashboard",
        vol.Required("dashboard"): dict,
    }
)
@websocket_api.require_admin
def websocket_export_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the file for the dashboard as the panel has it, saved or not."""
    dashboard = _valid_dashboard(hass, connection, msg)
    if dashboard is None:
        return
    connection.send_result(msg["id"], {"file": export_file(dashboard)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/export_broken_dashboard",
        vol.Required("dashboard_id"): str,
    }
)
@websocket_api.require_admin
def websocket_export_broken_dashboard(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the record of a broken dashboard exactly as it is stored."""
    try:
        record = _store(hass).broken_record(msg["dashboard_id"])
    except KeyError as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], {"record": record})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/prepare_import",
        vol.Required("file"): object,
        vol.Required("mode"): vol.In(sorted(MODES)),
        vol.Required("display"): DISPLAY,
        vol.Optional("choices", default=dict): CHOICES_FOR_OPEN,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_prepare_import(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Check a dashboard file against the open dashboard and bring its colors over."""
    installation = await _async_installation(hass)
    try:
        result = prepare_import(
            msg["file"],
            msg["mode"],
            msg["display"],
            _choices(msg["choices"]),
            installation,
        )
    except (DashboardFileError, DashboardValidationError) as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/export_group",
        vol.Required("group"): dict,
        vol.Required("display"): DISPLAY,
    }
)
@websocket_api.require_admin
def websocket_export_group(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the file for a group, with its place on the display of its dashboard."""
    alone = {
        "schemaVersion": SCHEMA_VERSION,
        "name": "Group",
        "display": msg["display"],
        "items": [msg["group"]],
    }
    try:
        file = export_group_file(validate_dashboard(alone, _widgets(hass)))
    except DashboardValidationError as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], {"file": file})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/prepare_group",
        vol.Required("file"): object,
        vol.Required("display"): DISPLAY,
        vol.Optional("choices", default=dict): CHOICES_FOR_OPEN,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_prepare_group(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the group of a file, ready to be put in the open dashboard."""
    installation = await _async_installation(hass)
    try:
        result = prepare_group(
            msg["file"], msg["display"], _choices(msg["choices"]), installation
        )
    except (DashboardFileError, DashboardValidationError) as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/change_display",
        vol.Required("dashboard"): dict,
        vol.Required("display"): DISPLAY,
        vol.Optional("colorMap", default=dict): COLOR_MAP,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_change_display(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """
    Return the elements of the open dashboard for another display.

    Only the result is validated: a layout that no longer fits the display it has may
    be the reason to choose a larger one.
    """
    installation = await _async_installation(hass)
    try:
        result = change_display(
            msg["dashboard"], msg["display"], msg["colorMap"], installation
        )
    except DashboardValidationError as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "opendisplay_studio/read_dashboard_file",
        vol.Required("file"): object,
        # The editor of the open dashboard, when the file is its own edited YAML.
        vol.Optional("mode"): vol.In(sorted(MODES)),
        vol.Optional("choices", default=dict): FILE_CHOICES,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def websocket_read_dashboard_file(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return the whole design of a file, new or of the open one; nothing is saved."""
    installation = await _async_installation(hass)
    try:
        result = prepare_new(
            msg["file"],
            installation,
            _choices(msg["choices"]),
            open_mode=msg.get("mode"),
        )
    except (DashboardFileError, DashboardValidationError) as err:
        _error(connection, msg, err)
        return
    connection.send_result(msg["id"], result)


def async_register_commands(hass: HomeAssistant) -> None:
    async_register_font_commands(hass)
    async_register_automatic_commands(hass)
    async_register_basic_commands(hass)
    async_register_delivery_commands(hass)
    async_register_display_commands(hass)
    async_register_health_commands(hass)
    async_register_starter_commands(hass)
    async_register_orientation_commands(hass)
    async_register_package_commands(hass)
    async_register_rule_commands(hass)
    async_register_send_commands(hass)
    async_register_thumbnail_commands(hass)
    async_register_widget_commands(hass)
    websocket_api.async_register_command(hass, websocket_export_dashboard)
    websocket_api.async_register_command(hass, websocket_export_broken_dashboard)
    websocket_api.async_register_command(hass, websocket_prepare_import)
    websocket_api.async_register_command(hass, websocket_export_group)
    websocket_api.async_register_command(hass, websocket_prepare_group)
    websocket_api.async_register_command(hass, websocket_change_display)
    websocket_api.async_register_command(hass, websocket_read_dashboard_file)
    websocket_api.async_register_command(hass, websocket_list_icons)
    websocket_api.async_register_command(hass, websocket_list_devices)
    websocket_api.async_register_command(hass, websocket_preview_sending)
    websocket_api.async_register_command(hass, websocket_send_to_device)
    websocket_api.async_register_command(hass, websocket_bootstrap)
    websocket_api.async_register_command(hass, websocket_reload_widgets)
    websocket_api.async_register_command(hass, websocket_create_dashboard)
    websocket_api.async_register_command(hass, websocket_update_dashboard)
    websocket_api.async_register_command(hass, websocket_get_dashboard)
    websocket_api.async_register_command(hass, websocket_list_versions)
    websocket_api.async_register_command(hass, websocket_preview_version)
    websocket_api.async_register_command(hass, websocket_restore_version)
    websocket_api.async_register_command(hass, websocket_delete_dashboard)
    websocket_api.async_register_command(hass, websocket_compose_preview)
