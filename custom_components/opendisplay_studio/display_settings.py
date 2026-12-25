"""The settings of each display, which hold for all dashboards on it."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, Final

from .const import DOMAIN
from .devices import (
    configured_rotation,
    display_name,
    sent_picture_size,
)
from .display_entries import DisplayEntries, EntryKind
from .margins import (
    NO_MARGINS,
    Fit,
    Margins,
    check_room,
    fit_between,
    parse_margins,
    turned,
)
from .send_checks import last_display_size
from .validation import ROTATIONS, DashboardValidationError, fail

if TYPE_CHECKING:
    from collections.abc import Mapping

    from homeassistant.core import HomeAssistant


@dataclass(frozen=True, slots=True)
class DisplaySettings:
    """What the user said about a display, whatever dashboard it shows."""

    # At the edges of the picture that the display was sent when they were saved.
    margins: Margins = NO_MARGINS
    # How far OpenDisplay turned that picture for the display then.
    configured_rotation: int = 0

    def margins_at(self, rotation: int) -> Margins:
        """Return the margins of a picture that OpenDisplay turns by `rotation`."""
        return turned(self.margins, rotation - self.configured_rotation)


def parse_settings(display: str, value: object) -> DisplaySettings:
    """Return the settings in a stored entry, or raise what is wrong with it."""
    if not isinstance(value, dict):
        fail(f"{display}: the settings must be an object")
    rotation = value.get("configuredRotation", 0)
    if isinstance(rotation, bool) or rotation not in ROTATIONS:
        fail(f"{display}: configuredRotation must be 0, 90, 180 or 270")
    margins = value.get("margins")
    return DisplaySettings(
        NO_MARGINS if margins is None else parse_margins(display, margins), rotation
    )


SETTINGS: Final = EntryKind(
    name="displays",
    parse=parse_settings,
    damaged_entry=(
        "The settings of a display cannot be used. They are kept unchanged, and "
        "dashboards are drawn there as if its frame hid nothing"
    ),
    damaged_file=(
        "Could not read the settings of the displays. Dashboards are drawn as if no "
        "frame hid anything"
    ),
)
SETTINGS_KEY: Final = f"{DOMAIN}.{SETTINGS.name}"
MARGIN_KEYS: Final = frozenset({"margins", "configuredRotation"})


class DisplaySettingsStore(DisplayEntries[DisplaySettings]):
    """Keeps what the frame of each display hides."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no settings."""
        super().__init__(hass, SETTINGS)

    def margins(self, device_id: str) -> Margins:
        """
        Return what is hidden of a picture that is sent to a display now.

        The margins belong to the glass. So they move to other edges of the picture when
        OpenDisplay was told to turn it in another way since they were saved.
        """
        settings = self.get(device_id)
        if settings is None:
            return NO_MARGINS
        rotation = configured_rotation(self._hass, device_id)
        return settings.margins if rotation is None else settings.margins_at(rotation)

    def margins_error(
        self, device_id: str, size: tuple[int, int] | None = None
    ) -> str | None:
        """
        Return why the margins of a display do not count, None if they do.

        The entry can be damaged, or the panel was replaced by a smaller one since they
        were saved. `size` is that of a picture, by default the last one of the display.
        """
        if error := self.error(device_id):
            return error
        size = size or last_display_size(self._hass, device_id)
        if size is None:
            return None
        name = display_name(self._hass, device_id) or device_id
        try:
            check_room(name, self.margins(device_id), size)
        except DashboardValidationError as err:
            return str(err)
        return None

    def describe(self, device_id: str) -> dict[str, Any]:
        """Return what the panel is told about the margins of a display."""
        error = self.margins_error(device_id)
        return {
            "margins": self.margins(device_id)._asdict(),
            **({"marginsError": error} if error else {}),
        }

    async def async_set_margins(
        self,
        device_id: str,
        name: str,
        margins: object,
        size: tuple[int, int],
        rotation: int,
    ) -> None:
        """
        Store what the frame of a display hides, or raise what is wrong with it.

        `size` is that of a picture that fills the display, and `rotation` how far
        OpenDisplay turns it. The caller reads both at once, because the display can
        unload before this is saved. `name` is for the error.
        """
        parsed = parse_margins(name, margins)
        check_room(name, parsed, size)

        def change(stored: object) -> dict[str, Any] | None:
            known: Mapping[str, Any] = stored if isinstance(stored, dict) else {}
            others = {key: known[key] for key in known if key not in MARGIN_KEYS}
            if parsed == NO_MARGINS:
                return others or None
            return {
                **others,
                "margins": parsed._asdict(),
                "configuredRotation": rotation,
            }

        await self._async_store(device_id, name, change)


def fit_on(
    hass: HomeAssistant, dashboard: dict[str, Any], device_id: str | None
) -> Fit | None:
    """
    Return how a dashboard is made smaller for a display, None if it stays as it is.

    That is so without a display, for one that was removed, and if the margins leave too
    little room. A picture that has not
    the size of the display is shrunk by OpenDisplay, and nobody can tell where it is.
    """
    if device_id is None or display_name(hass, device_id) is None:
        return None
    settings: DisplaySettingsStore = hass.data[DOMAIN].display_settings
    margins = settings.margins(device_id)
    if margins == NO_MARGINS:
        return None
    picture_size = sent_picture_size(dashboard)
    if last_display_size(hass, device_id) not in {None, picture_size}:
        return None
    if settings.margins_error(device_id, picture_size):
        return None
    display = dashboard["display"]
    size = (display["width"], display["height"])
    return fit_between(size, turned(margins, display["rotation"]))
