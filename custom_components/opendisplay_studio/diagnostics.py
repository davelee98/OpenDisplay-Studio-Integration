"""
The problem report of Studio, which Home Assistant offers as a download.

People attach it to public issues. It is built only from `safe_values`, so names, texts,
templates, options, entity ids and addresses never get in, also not through an error.
Every part is made on its own: what fails is named, and the other parts are still there.
"""

from __future__ import annotations

import platform
from collections.abc import Callable
from functools import partial
from importlib.metadata import PackageNotFoundError, version
from typing import TYPE_CHECKING, Any, Final

from homeassistant.const import __version__ as home_assistant_version
from homeassistant.helpers import device_registry as dr
from PIL import features

from .compat import supports_exact_text
from .const import DOMAIN, INTEGRATION_VERSION, LOGGER
from .dashboard_outline import Allowance, DashboardOutliner, Outline
from .dashboards import DashboardStore, validate_dashboard
from .devices import OPENDISPLAY_DOMAIN, display_device
from .palette import PALETTE_COLORS
from .primitives import DEFAULT_PRIMITIVES
from .safe_values import UNKNOWN, choice, describe_error, release, whole_number
from .widgets import WidgetRegistry

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

PACKAGES: Final = ("odl-renderer", "odl-layout", "Pillow")
# The parts of Pillow that decide how wide a text is.
TEXT_LIBRARIES: Final = ("raqm", "fribidi", "harfbuzz", "freetype2")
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
    studio = hass.data.get(DOMAIN)
    # The registry of devices and the store belong to the event loop. What they return
    # is a copy, so the rest can be worked out beside it.
    displays = _DisplayReport()
    display_part = _contained(partial(displays.build, hass))
    store: DashboardStore | None = getattr(studio, "dashboards", None)
    usable = _contained(partial(_usable_dashboards, store))
    broken = _contained(partial(_broken_dashboards, store))
    registry: WidgetRegistry | None = getattr(studio, "widgets", None)

    def report() -> dict[str, Any]:
        inklets = _contained(partial(InkletLabels, registry))
        if not isinstance(inklets, InkletLabels):
            inklets = InkletLabels(None)
        outliner = partial(
            DashboardOutliner, DEFAULT_PRIMITIVES, inklets.label, displays.numbers
        )
        return {
            "versions": _contained(_versions),
            "inklets": _contained(partial(_inklets, registry, inklets)),
            "displays": display_part,
            "dashboards": _contained(partial(_usable_part, usable, outliner)),
            "brokenDashboards": _contained(
                partial(_broken_part, broken, outliner, registry)
            ),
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
        "exactText": _contained(supports_exact_text),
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
    What the report calls each Inklet: only the ids of those of Studio are repeated.

    An installed one is a number, and so is one that a dashboard uses but that is not
    installed. The same Inklet has the same name everywhere in the report.
    """

    def __init__(self, registry: WidgetRegistry | None) -> None:
        """Name the Inklets in the registry; without one, all of them are missing."""
        self._labels: dict[str, str] = {}
        self._missing = 0
        if registry is None:
            return
        # A built-in one keeps its id, also when an installed one uses the same.
        installed = []
        for widget_type in sorted(registry.widget_types):
            if registry.package(widget_type).builtin:
                self._labels[widget_type] = widget_type
            else:
                installed.append(widget_type)
        for error in registry.errors:
            widget_type = error.folder.replace("_", "-")
            if error.builtin:
                self._labels[widget_type] = widget_type
            else:
                installed.append(widget_type)
        new = (name for name in dict.fromkeys(installed) if name not in self._labels)
        self._labels |= {name: f"installed-{n}" for n, name in enumerate(new, 1)}

    def label(self, widget_type: str) -> str:
        """Return the name of an Inklet in the report."""
        if widget_type not in self._labels:
            self._missing += 1
            self._labels[widget_type] = f"missing-{self._missing}"
        return self._labels[widget_type]


def _inklets(registry: WidgetRegistry | None, inklets: InkletLabels) -> dict[str, Any]:
    if registry is None:
        return {"state": "not loaded"}
    entries: list[dict[str, Any]] = []
    for widget_type in sorted(registry.widget_types):
        package = registry.package(widget_type)
        entries.append(
            {
                "inklet": inklets.label(widget_type),
                "builtIn": package.builtin,
                "version": release(package.manifest["version"]),
                "loaded": True,
            }
        )
    entries.extend(
        {
            "inklet": inklets.label(error.folder.replace("_", "-")),
            "builtIn": error.builtin,
            "loaded": False,
            "error": error.reason.as_dict() if error.reason else UNKNOWN,
        }
        for error in registry.errors
    )
    # The failed ones are what a report is about, so they are not the ones to go.
    entries.sort(key=lambda entry: entry["loaded"])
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
            {"display": number, **_contained(partial(_display, entry, registry))}
            for number, entry in enumerate(entries[:MAX_DISPLAYS], 1)
        ]
        return _limited(described, MAX_DISPLAYS, len(entries))


def _display(entry: ConfigEntry, registry: dr.DeviceRegistry) -> dict[str, Any]:
    device = display_device(entry, registry)
    if device is None:
        return {"loaded": False}
    return {
        "loaded": True,
        "width": whole_number(device["width"]),
        "height": whole_number(device["height"]),
        "palette": choice(device["palette"], PALETTE_COLORS),
    }


def _usable_dashboards(store: DashboardStore | None) -> list[dict[str, Any]] | None:
    return None if store is None else store.list()


def _broken_dashboards(store: DashboardStore | None) -> dict[str, Any] | None:
    """Return copies of the first broken records, and how many there are."""
    if store is None:
        return None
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
    if dashboards is None:
        return {"state": "not loaded"}
    if not isinstance(dashboards, list):
        return dashboards  # the error met while reading them
    outline = outliner(Allowance(MAX_ITEMS)).outline
    listed = [
        _contained(partial(outline, dashboard))
        for dashboard in dashboards[:MAX_DASHBOARDS]
    ]
    return _limited(listed, MAX_DASHBOARDS, len(dashboards))


def _broken_part(
    broken: Any, outliner: _Outliner, registry: WidgetRegistry | None
) -> Any:
    if broken is None:
        return {"state": "not loaded"}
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


def _broken_reason(record: object, registry: WidgetRegistry | None) -> Outline | str:
    """
    Check a broken dashboard again to learn which check it fails.

    The reason that the store keeps is a message with the names of items and values.
    """
    if registry is None:
        return "the Inklets are not loaded"
    try:
        validate_dashboard(record, registry)
    except Exception as err:  # noqa: BLE001 - whatever is wrong with it is the answer
        return describe_error(err).as_dict()
    return "its id is missing or belongs to another dashboard"
