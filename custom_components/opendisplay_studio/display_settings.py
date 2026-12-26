"""The settings of each display, which hold for all dashboards on it."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, Final, Literal

from .const import DOMAIN
from .devices import (
    configured_rotation,
    display_name,
    sent_picture_size,
)
from .display_entries import DisplayEntries, EntryKind
from .listeners import Listeners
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
    from collections.abc import Callable, Collection

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

# What the user changed. The log of the sends has the same words.
type SettingsChange = Literal["margins", "battery_mark"]


@dataclass(frozen=True, slots=True)
class DisplaySettings:
    """What the user said about a display, whatever dashboard it shows."""

    # At the edges of the picture that the display was sent when they were saved.
    margins: Margins = NO_MARGINS
    # How far OpenDisplay turned that picture for the display then.
    configured_rotation: int = 0
    # Whether pictures get a mark while the battery of the display is low.
    has_battery_mark: bool = True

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
    has_battery_mark = value.get(BATTERY_MARK_KEY, True)
    if not isinstance(has_battery_mark, bool):
        fail(f"{display}: {BATTERY_MARK_KEY} must be true or false")
    margins = value.get("margins")
    return DisplaySettings(
        NO_MARGINS if margins is None else parse_margins(display, margins),
        rotation,
        has_battery_mark,
    )


SETTINGS: Final = EntryKind(
    name="displays",
    parse=parse_settings,
    damaged_entry=(
        "The settings of a display cannot be used. They are kept unchanged, and "
        "dashboards are drawn there as if its frame hid nothing and the mark of a low "
        "battery was on"
    ),
    damaged_file=(
        "Could not read the settings of the displays. Dashboards are drawn as if no "
        "frame hid anything and the mark of a low battery was on everywhere"
    ),
)
SETTINGS_KEY: Final = f"{DOMAIN}.{SETTINGS.name}"
MARGIN_KEYS: Final = frozenset({"margins", "configuredRotation"})
# Only stored while the user does not want the mark.
BATTERY_MARK_KEY: Final = "lowBatteryMark"
MARK_KEYS: Final = frozenset({BATTERY_MARK_KEY})


class DisplaySettingsStore(DisplayEntries[DisplaySettings]):
    """Keeps what the frame of each display hides, and whether it shows a mark."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Know no settings."""
        super().__init__(hass, SETTINGS)
        self._change_listeners = Listeners[str, SettingsChange](
            "Could not tell what changed in the settings of a display"
        )

    def async_listen_to_changes(
        self, listener: Callable[[str, SettingsChange], None]
    ) -> CALLBACK_TYPE:
        """Call `listener` with the display and with what the user changed for it."""
        return self._change_listeners.add(listener)

    def has_battery_mark(self, device_id: str) -> bool:
        """Return whether a display shows the mark while its battery is low."""
        settings = self.get(device_id)
        return settings is None or settings.has_battery_mark

    def margins(self, device_id: str) -> Margins:
        """
        Return what is hidden of a picture that is sent to a display now.

        The margins belong to the glass. So they move to other edges of the picture when
        OpenDisplay was told to turn it in another way since they were saved.
        """
        return self._margins_now(device_id, self.get(device_id) or DisplaySettings())

    def _margins_now(self, device_id: str, settings: DisplaySettings) -> Margins:
        rotation = configured_rotation(self._hass, device_id)
        return settings.margins if rotation is None else settings.margins_at(rotation)

    def shown(self, device_id: str) -> DisplaySettings:
        """
        Return what the panel shows of the settings of a display.

        Of a damaged entry that is what can be used by itself, although no picture uses
        it before the user saves. So nobody loses it who saves what the panel shows.
        """
        if self.error(device_id) is None:
            return self.get(device_id) or DisplaySettings()
        usable = [self._usable(device_id, keys) for keys in (MARGIN_KEYS, MARK_KEYS)]
        return parse_settings(device_id, {**usable[0], **usable[1]})

    def _usable(self, device_id: str, keys: Collection[str]) -> dict[str, Any]:
        """Return what `keys` say in a damaged entry, if that can be used by itself."""
        damaged = self._data["displays"].get(device_id)
        if not isinstance(damaged, dict):
            return {}
        part = {key: value for key, value in damaged.items() if key in keys}
        try:
            parse_settings(device_id, part)
        except DashboardValidationError:
            return {}
        return part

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
            "margins": self._margins_now(device_id, self.shown(device_id))._asdict(),
            **({"marginsError": error} if error else {}),
        }

    def _others(
        self, device_id: str, stored: object, keys: Collection[str]
    ) -> dict[str, Any]:
        """
        Return what stays in an entry when the user changes what `keys` say.

        That is also what a newer Studio put there. Of a damaged entry, for which
        `stored` is None, what Studio knows stays, if that can be used by itself.
        """
        if isinstance(stored, dict):
            return {key: value for key, value in stored.items() if key not in keys}
        return self._usable(device_id, (MARGIN_KEYS | MARK_KEYS).difference(keys))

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
            others = self._others(device_id, stored, MARGIN_KEYS)
            if parsed == NO_MARGINS:
                return others or None
            return {
                **others,
                "margins": parsed._asdict(),
                "configuredRotation": rotation,
            }

        await self._async_store(device_id, name, change)
        self._change_listeners.tell(device_id, "margins")

    async def async_set_battery_mark(
        self, device_id: str, name: str, *, is_shown: bool
    ) -> None:
        """Store whether a display shows the mark. `name` is for the error."""
        before = DisplaySettings()

        def change(stored: object) -> dict[str, Any] | None:
            nonlocal before
            # Another change may have been saved while this one waited.
            before = self.get(device_id) or before
            others = self._others(device_id, stored, MARK_KEYS)
            if is_shown:
                return others or None
            return {**others, BATTERY_MARK_KEY: False}

        await self._async_store(device_id, name, change)
        after = self.get(device_id) or DisplaySettings()
        if after.margins != before.margins:
            # Those of a damaged entry count again.
            self._change_listeners.tell(device_id, "margins")
        elif after.has_battery_mark != before.has_battery_mark:
            self._change_listeners.tell(device_id, "battery_mark")


def fit_on(
    hass: HomeAssistant, dashboard: dict[str, Any], device_id: str | None
) -> Fit | None:
    """
    Return how a dashboard is made smaller for a display, None if it stays as it is.

    That is so without a display, for one that was removed, and if the margins leave too
    little room. A picture that has not the size of the display is shrunk by
    OpenDisplay, and nobody can tell where it is.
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


def needs_battery_mark(hass: HomeAssistant, device_id: str | None) -> bool:
    """Return whether a picture for a display gets the mark of a low battery now."""
    if device_id is None:
        return False
    studio = hass.data[DOMAIN]
    battery = studio.display_batteries.get(device_id)
    return (
        battery is not None
        and battery.is_low
        and studio.display_settings.has_battery_mark(device_id)
    )
