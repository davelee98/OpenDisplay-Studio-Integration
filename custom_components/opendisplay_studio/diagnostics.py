"""
The problem report of Studio, which Home Assistant offers as a download.

People attach it to public issues. It is built only from `safe_values`, so names, texts,
templates, options, entity ids and addresses never get in, also not through an error.
Every part is made on its own: what fails is named, and the other parts are still there.
"""

from __future__ import annotations

import platform
from collections import Counter
from collections.abc import Callable, Iterable
from functools import partial
from importlib.metadata import PackageNotFoundError, version
from typing import TYPE_CHECKING, Any, Final

from homeassistant.const import __version__ as home_assistant_version
from homeassistant.helpers import device_registry as dr
from PIL import features

from .const import DOMAIN, INTEGRATION_VERSION, LOGGER
from .dashboard_outline import Allowance, DashboardOutliner, Outline
from .dashboards import DashboardStore, validate_dashboard
from .devices import OPENDISPLAY_DOMAIN, display_device, known_palette
from .margins import NO_MARGINS
from .primitives import DEFAULT_PRIMITIVES
from .rules import Rule
from .safe_values import (
    SHIPPED_INKLETS,
    UNKNOWN,
    choice,
    describe_error,
    inklet_version,
    release,
    whole_number,
)
from .send_history import REASONS
from .widgets import LoadError, WidgetRegistry

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

    from . import OpenDisplayStudioData
    from .group_templates import GroupTemplates
    from .kept_pictures import KeptPictures
    from .send_log import SendLog

PACKAGES: Final = ("odl-renderer", "odl-layout", "Pillow")
# The parts of Pillow that decide how wide a text is.
TEXT_LIBRARIES: Final = ("raqm", "fribidi", "harfbuzz", "freetype2")
PRIMITIVE_FIELDS: Final = frozenset(
    field
    for primitive_type in DEFAULT_PRIMITIVES.types
    for field in DEFAULT_PRIMITIVES.field_keys(primitive_type)
)
# The triggers that a report names: the usual ones, and the button of a display. Any
# other is `unknown`, because the user may have chosen its name.
TRIGGER_TYPES: Final = frozenset(
    {
        "calendar",
        "device",
        "event",
        "event.received",
        "homeassistant",
        "mqtt",
        "numeric_state",
        "state",
        "sun",
        "tag",
        "template",
        "time",
        "time_pattern",
        "webhook",
        "zone",
    }
)
# What the report lists at most, so that it stays small enough for an issue. The broken
# dashboards have limits of their own, so that neither kind can push out the other.
MAX_DISPLAYS: Final = 100
MAX_INKLETS: Final = 200
MAX_DASHBOARDS: Final = 100
MAX_ITEMS: Final = 2000


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, _entry: ConfigEntry
) -> dict[str, Any]:
    """Return the problem report. The entry has only a title and ids, which stay out."""
    # Home Assistant offers diagnostics only for an integration that has started.
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    # The registry of devices and the store belong to the event loop. What they return
    # is a copy, so the rest can be worked out beside it.
    displays = _DisplayReport()
    display_part = _contained(partial(displays.build, hass))
    usable = _contained(partial(_usable_dashboards, studio.dashboards))
    broken = _contained(partial(_broken_dashboards, studio.dashboards))
    sends = _contained(partial(_sends, studio.send_log))
    pictures = _contained(partial(_kept_pictures, studio.kept_pictures))
    templates = _contained(partial(_group_templates, studio.group_templates))
    registry = studio.widgets

    def report() -> dict[str, Any]:
        found = _contained(partial(_found_inklets, registry))
        inklets = InkletLabels(found if isinstance(found, list) else [])
        outliner = partial(
            DashboardOutliner, DEFAULT_PRIMITIVES, inklets.label, displays.numbers
        )
        return {
            "versions": _contained(_versions),
            "inklets": _contained(partial(_inklets, registry, inklets)),
            "displays": display_part,
            "sends": sends,
            "keptPictures": pictures,
            "dashboards": _contained(partial(_usable_part, usable, outliner)),
            "brokenDashboards": _contained(
                partial(_broken_part, broken, outliner, registry)
            ),
            "groupTemplates": templates,
        }

    return await hass.async_add_executor_job(report)


def _contained(part: Callable[[], Any]) -> Any:
    """Return a part of the report, or what went wrong while it was made."""
    try:
        return part()
    except Exception as err:  # noqa: BLE001 - the other parts must still be there
        LOGGER.exception("A part of the problem report could not be made")
        return {"error": describe_error(err).as_dict()}


def _limited(entries: list[Any], limit: int, total: int) -> dict[str, Any]:
    """Return a list for the report, and how many entries did not fit in it."""
    left_out = total - min(total, limit)
    return {
        "count": total,
        "list": entries,
        **({"leftOut": left_out} if left_out else {}),
    }


def _versions() -> dict[str, Any]:
    """Read the versions; the metadata of the packages is on the disk."""
    return {
        "studio": release(INTEGRATION_VERSION),
        "homeAssistant": release(home_assistant_version),
        "python": release(platform.python_version()),
        **{name: _contained(partial(_package_version, name)) for name in PACKAGES},
        "textLibraries": {
            name: _contained(partial(_text_library, name)) for name in TEXT_LIBRARIES
        },
    }


def _package_version(name: str) -> str:
    try:
        return release(version(name))
    except PackageNotFoundError:
        return "not installed"


def _text_library(name: str) -> str:
    found = features.version(name)
    return "not available" if found is None else release(found)


class InkletLabels:
    """
    What the report calls each Inklet: only the ids of those Studio ships are repeated.

    Any other one that was found is a number, and so is one that a dashboard uses but
    that is not there. The same Inklet has the same name everywhere in the report.
    """

    def __init__(self, found: Iterable[str]) -> None:
        """Give a number to each found Inklet that Studio does not ship."""
        others = (name for name in dict.fromkeys(found) if name not in SHIPPED_INKLETS)
        self._labels = {name: f"installed-{n}" for n, name in enumerate(others, 1)}
        self._missing = 0

    def label(self, widget_type: str) -> str:
        """Return the name of an Inklet in the report."""
        if widget_type in SHIPPED_INKLETS:
            return widget_type
        if widget_type not in self._labels:
            self._missing += 1
            self._labels[widget_type] = f"missing-{self._missing}"
        return self._labels[widget_type]


def _inklet_id(error: LoadError) -> str:
    """Return the id that an Inklet should have, which is the name of its folder."""
    return error.folder.replace("_", "-")


def _found_inklets(registry: WidgetRegistry) -> list[str]:
    return [*sorted(registry.widget_types), *map(_inklet_id, registry.errors)]


def _inklets(registry: WidgetRegistry, inklets: InkletLabels) -> dict[str, Any]:
    entries: list[dict[str, Any]] = [
        {
            "inklet": inklets.label(_inklet_id(error)),
            "builtIn": error.builtin and _inklet_id(error) in SHIPPED_INKLETS,
            "loaded": False,
            "error": error.reason.as_dict() if error.reason else UNKNOWN,
        }
        for error in registry.errors
    ]
    for widget_type in sorted(registry.widget_types):
        package = registry.package(widget_type)
        entries.append(
            {
                "inklet": inklets.label(widget_type),
                "builtIn": package.builtin and widget_type in SHIPPED_INKLETS,
                "version": inklet_version(package.manifest["version"]),
                "loaded": True,
            }
        )
    return _limited(entries[:MAX_INKLETS], MAX_INKLETS, len(entries))


class _DisplayReport:
    """The displays of the OpenDisplay integration, numbered for this report."""

    def __init__(self) -> None:
        """Start without displays, which is also what is left when `build` fails."""
        self.numbers: dict[str, int] = {}

    def build(self, hass: HomeAssistant) -> dict[str, Any]:
        """Describe every display and remember the number of its device."""
        registry = dr.async_get(hass)
        entries = hass.config_entries.async_entries(OPENDISPLAY_DOMAIN)
        for number, entry in enumerate(entries, 1):
            self.numbers[entry.entry_id] = number
            for device in dr.async_entries_for_config_entry(registry, entry.entry_id):
                self.numbers[device.id] = number
        described = [
            {
                "display": number,
                **_contained(partial(_display, entry, registry)),
                **_contained(partial(_margins, hass, entry, registry)),
                **_contained(partial(_lists, hass, entry, registry)),
                **_contained(partial(_rules, hass, entry, registry)),
            }
            for number, entry in enumerate(entries[:MAX_DISPLAYS], 1)
        ]
        return _limited(described, MAX_DISPLAYS, len(entries))


def _display(entry: ConfigEntry, registry: dr.DeviceRegistry) -> dict[str, Any]:
    device = display_device(entry, registry)
    if device is None:
        return {"loaded": False}
    scheme = entry.runtime_data.device_config.displays[0].color_scheme_enum
    return {
        "loaded": True,
        "width": whole_number(device["width"]),
        "height": whole_number(device["height"]),
        # Studio draws in black and white for a color scheme that it does not know.
        "palette": known_palette(scheme) or UNKNOWN,
    }


def _margins(
    hass: HomeAssistant, entry: ConfigEntry, registry: dr.DeviceRegistry
) -> dict[str, Any]:
    """Return what the frame of a display hides, which makes its pictures smaller."""
    device = display_device(entry, registry)
    if device is None:
        return {}
    settings = hass.data[DOMAIN].display_settings
    if settings.error(device["id"]):
        return {"margins": UNKNOWN}
    margins = settings.margins(device["id"])
    if margins == NO_MARGINS:
        return {}
    hidden = margins._asdict().items()
    return {"margins": {edge: whole_number(pixels) for edge, pixels in hidden}}


def _lists(
    hass: HomeAssistant, entry: ConfigEntry, registry: dr.DeviceRegistry
) -> dict[str, Any]:
    """Count the dashboards that take turns on a display, without any detail."""
    schedules = hass.data[DOMAIN].schedules
    count = sum(
        len(schedule.entries)
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id)
        if (schedule := schedules.get(device.id)) is not None
    )
    return {"listEntries": count} if count else {}


def _rules(
    hass: HomeAssistant, entry: ConfigEntry, registry: dr.DeviceRegistry
) -> dict[str, Any]:
    """Count the rules of a display and what starts them, without any detail."""
    schedules = hass.data[DOMAIN].schedules
    rules = [
        rule
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id)
        if (schedule := schedules.get(device.id)) is not None
        for rule in schedule.rules
    ]
    if not rules:
        return {}
    usable = [rule for rule in rules if isinstance(rule, Rule)]
    types = Counter(
        choice(trigger.get("trigger", trigger.get("platform")), TRIGGER_TYPES)
        for rule in usable
        for trigger in rule.triggers
    )
    return {
        "rules": {
            "count": len(rules),
            "damaged": len(rules) - len(usable),
            "triggers": dict(types),
        }
    }


def _sends(log: SendLog) -> list[dict[str, Any]]:
    """Count how the last sends to all displays ended, and why."""
    counts: Counter[tuple[str, str | None]] = Counter()
    for device_id in log.displays():
        for send in log.sends(device_id):
            reason = send.reason and choice(send.reason, REASONS)
            counts[send.result, reason] += send.count
    return [
        {"result": result, "reason": reason, "count": count}
        for (result, reason), count in counts.most_common()
    ]


def _kept_pictures(pictures: KeptPictures) -> dict[str, int]:
    """Tell how much memory the pictures of the last sends take, and nothing else."""
    count, size = pictures.usage()
    return {"count": count, "bytes": size}


def _group_templates(templates: GroupTemplates) -> dict[str, Any]:
    """Count the groups that the user saved, and tell nothing of what is in them."""
    entries = templates.list()
    return {
        "count": len(entries),
        "broken": sum("error" in entry for entry in entries),
        "readable": templates.is_readable,
    }


def _usable_dashboards(store: DashboardStore) -> list[dict[str, Any]]:
    return store.list()


def _broken_dashboards(store: DashboardStore) -> dict[str, Any]:
    """Return copies of the first broken records, and how many there are."""
    ids = [record["id"] for record in store.broken()]
    records = [
        _contained(partial(_broken_record, store, record_id))
        for record_id in ids[:MAX_DASHBOARDS]
    ]
    return {"records": records, "count": len(ids)}


def _broken_record(store: DashboardStore, record_id: str) -> dict[str, Any]:
    return {"stored": store.broken_record(record_id)}


type _Outliner = Callable[[Allowance], DashboardOutliner]


def _usable_part(dashboards: Any, outliner: _Outliner) -> Any:
    if not isinstance(dashboards, list):
        return dashboards  # the error met while reading them
    outline = outliner(Allowance(MAX_ITEMS)).outline
    listed = [
        _contained(partial(outline, dashboard))
        for dashboard in dashboards[:MAX_DASHBOARDS]
    ]
    return _limited(listed, MAX_DASHBOARDS, len(dashboards))


def _broken_part(broken: Any, outliner: _Outliner, registry: WidgetRegistry) -> Any:
    if "records" not in broken:
        return broken  # the error met while reading them
    outline = outliner(Allowance(MAX_ITEMS)).outline
    listed = [
        {
            "reason": _contained(partial(_broken_reason, record["stored"], registry)),
            **_contained(partial(outline, record["stored"])),
        }
        if "stored" in record
        else record
        for record in broken["records"]
    ]
    return _limited(listed, MAX_DASHBOARDS, broken["count"])


def _broken_reason(record: object, registry: WidgetRegistry) -> Outline | str:
    """
    Check a broken dashboard again to learn which check it fails.

    The reason that the store keeps is a message with the names of items and values.
    """
    try:
        validate_dashboard(record, registry)
    except Exception as err:  # noqa: BLE001 - whatever is wrong with it is the answer
        return describe_error(err, known_fields=PRIMITIVE_FIELDS).as_dict()
    return "its id is missing or belongs to another dashboard"
