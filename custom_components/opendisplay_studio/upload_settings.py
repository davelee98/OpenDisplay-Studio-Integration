"""
How a dashboard wants its picture to be uploaded, in the words of OpenDisplay's action.

This is the only place that turns the settings of a dashboard into data of the action.
The installed OpenDisplay may offer less than a dashboard can say: the one that ships
with Home Assistant has fewer values than the one from HACS.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Final

from homeassistant.helpers.service import async_get_all_descriptions

from .const import DITHER_MODES, LOGGER, REFRESH_MODES
from .devices import OPENDISPLAY_DOMAIN, UPLOAD_ACTION

if TYPE_CHECKING:
    from collections.abc import Iterator, Mapping

    from homeassistant.core import HomeAssistant

# The field of the action for each display setting of a dashboard.
ACTION_FIELDS: Final = {"ditherMode": "dither_mode", "refreshMode": "refresh_mode"}
# All that a dashboard can say, for an action that does not tell what it offers.
EVERYTHING: Final = {"dither_mode": DITHER_MODES, "refresh_mode": REFRESH_MODES}


def upload_settings(dashboard: dict[str, Any]) -> dict[str, str]:
    """Return the data of the action for what is set, and nothing for the rest."""
    display = dashboard["display"]
    return {
        field: display[setting]
        for setting, field in ACTION_FIELDS.items()
        if setting in display
    }


async def async_offered_settings(hass: HomeAssistant) -> dict[str, tuple[str, ...]]:
    """
    Return the values that the installed action offers for each of its fields.

    They come from the description that Home Assistant shows in its automation editor.
    An action without one counts as offering everything, and so does a field that cannot
    be read.
    """
    try:
        descriptions = await async_get_all_descriptions(hass)
    except Exception as error:  # noqa: BLE001
        # Home Assistant reads those of all integrations at once. Any one can be broken.
        LOGGER.warning(
            "Could not read what OpenDisplay offers, so it gets every setting: %r",
            error,
        )
        return dict(EVERYTHING)
    action = descriptions.get(OPENDISPLAY_DOMAIN, {}).get(UPLOAD_ACTION, {})
    described = dict(_every_field(action.get("fields")))
    if not described:
        return dict(EVERYTHING)
    return {
        field: _options(described[field], everything) if field in described else ()
        for field, everything in EVERYTHING.items()
    }


async def async_offered_choices(hass: HomeAssistant) -> dict[str, tuple[str, ...]]:
    """Return the values that the installed action offers for each setting."""
    offered = await async_offered_settings(hass)
    return {setting: offered[field] for setting, field in ACTION_FIELDS.items()}


async def async_accepted_settings(
    hass: HomeAssistant, dashboard: dict[str, Any]
) -> dict[str, str]:
    """Return the settings of a dashboard that the installed action can take."""
    return await async_only_offered(hass, upload_settings(dashboard))


async def async_only_offered(
    hass: HomeAssistant, chosen: Mapping[str, str]
) -> dict[str, str]:
    """
    Return the data of the action without what the installed one does not offer.

    OpenDisplay refuses the whole upload for a value that it does not know. Without the
    value its own default applies, and an imported dashboard can still be sent.
    """
    if not chosen:
        return {}
    offered = await async_offered_settings(hass)
    accepted = {}
    for field, value in chosen.items():
        if value in offered[field]:
            accepted[field] = value
        else:
            LOGGER.debug("OpenDisplay does not offer %s for %s", value, field)
    return accepted


def _every_field(fields: object) -> Iterator[tuple[str, object]]:
    """Go through the fields of an action, also those in a collapsed section."""
    if not isinstance(fields, dict):
        return
    for name, field in fields.items():
        yield name, field
        if isinstance(field, dict):
            yield from _every_field(field.get("fields"))


def _options(field: object, everything: tuple[str, ...]) -> tuple[str, ...]:
    """Return the values of a drop-down, or everything if they cannot be read."""
    selector = field.get("selector") if isinstance(field, dict) else None
    select = selector.get("select") if isinstance(selector, dict) else None
    options = select.get("options") if isinstance(select, dict) else None
    if not isinstance(options, list):
        return everything
    values = [
        option.get("value") if isinstance(option, dict) else option
        for option in options
    ]
    words = tuple(value for value in values if isinstance(value, str))
    return words if len(words) == len(values) else everything
