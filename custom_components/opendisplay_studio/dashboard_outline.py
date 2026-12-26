"""
The structure of a dashboard for a problem report, without anything the user wrote.

An outline is built from a list of what is known to be safe, and not by removing what is
private: a field that is added to the document later is left out until it is added here.
It also reads dashboards that do not validate, so every value may be anything.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from functools import partial
from typing import Any, Final

from homeassistant.generated.languages import LANGUAGES

from .basic_layout import CUTS, MAX_LINES, MAX_SPLITS, SIZES
from .bindings import BINDINGS
from .column_grid import COLUMN_GRID, GRID_LIMITS
from .const import OPTIONAL_DISPLAY_CHOICES
from .dashboards import MODES, TIME_FORMATS
from .display_fill import FULL_SIDES
from .fonts import BUNDLED_FONTS
from .items import CONTAINER_KIND, ITEM_EXPRESSIONS, MAX_DEPTH
from .layout_rules import LAYOUT_PROPERTIES, LAYOUT_RULES, accepts_layout_value
from .palette import PALETTE_COLORS
from .primitives import PrimitiveRegistry
from .safe_values import UNKNOWN, choice, inklet_version, switch, whole_number

KINDS: Final = ("primitive", "widget", CONTAINER_KIND)
STATUSES: Final = ("draft", "ready")
FRAME: Final = ("x", "y", "width", "height")
REGION: Final = ("row", "column", "rowSpan", "columnSpan")
OWN_PROFILE: Final = "custom"
MAX_REGIONS: Final = MAX_LINES * MAX_LINES
# A longer list in a layout rule is described by its length.
MAX_RULE_ENTRIES: Final = 12
# A number with a unit in a layout rule, such as "33.3%" or "1.5fr".
SHARE: Final = re.compile(r"([0-9.]+)(%|fr)")

DASHBOARD_KEYS: Final = frozenset(
    {
        *("id", "schemaVersion", "name", "mode", "layout", "status", "language"),
        *("timeFormat", "display", "items", "createdAt", "updatedAt"),
    }
)
DISPLAY_KEYS: Final = frozenset(
    {
        *("profileId", "width", "height", "palette", "background", "padding"),
        *("snapSize", "rotation", "deviceId", "mediaAsDesigned", COLUMN_GRID),
        *OPTIONAL_DISPLAY_CHOICES,
    }
)
ITEM_KEYS: Final = frozenset(
    {
        *("id", "name", "kind", "locked", "hidden", LAYOUT_RULES),
        *("expressions", BINDINGS, "primitive", "widget", "frame", "layout", "region"),
        *(*FRAME, *FULL_SIDES, "grouped", "background", "savedBackground", "children"),
    }
)

type Outline = dict[str, Any]


@dataclass(slots=True)
class Allowance:
    """How many more items the report may list, which keeps its size within bounds."""

    left: int

    def take(self) -> bool:
        """Use up one item; False when there is none left."""
        self.left -= 1
        return self.left >= 0


def _object(value: object) -> dict[str, Any]:
    """Return an object of a document that may be damaged, or an empty one."""
    return value if isinstance(value, dict) else {}


def _entries(value: object) -> list[Any]:
    return value if isinstance(value, list) else []


def _present[T](
    value: Mapping[str, Any], keys: tuple[str, ...], read: Callable[[object], T]
) -> dict[str, T]:
    """Read the keys that a document has; a key it lacks is left out."""
    return {key: read(value[key]) for key in keys if key in value}


def _numbers(value: Mapping[str, Any], keys: tuple[str, ...]) -> Outline:
    return _present(value, keys, whole_number)


def _switches(value: Mapping[str, Any], keys: tuple[str, ...]) -> Outline:
    return _present(value, keys, switch)


def _column_grid(value: object) -> Outline:
    grid = _object(value)
    return {
        **_numbers(grid, tuple(GRID_LIMITS)),
        **_unknown_keys(grid, frozenset(GRID_LIMITS)),
    }


def _unknown_keys(value: Mapping[str, Any], known: frozenset[str]) -> Outline:
    """Count the keys that Studio does not know, such as those of a newer version."""
    count = len(value.keys() - known)
    return {"unknownKeys": count} if count else {}


def count_items(items: object) -> int:
    """Count the items at any depth, also in a tree too deep to be described."""
    count = 0
    waiting = [items]
    while waiting:
        entries = _entries(waiting.pop())
        count += len(entries)
        waiting.extend(_object(entry).get("children") for entry in entries)
    return count


@dataclass(frozen=True, slots=True)
class DashboardOutliner:
    """Describes dashboards with the names a report gives to Inklets and displays."""

    primitives: PrimitiveRegistry
    # Returns what the report calls the Inklet with this id.
    inklet_label: Callable[[str], str]
    # The number that the report gives each display, by the id of its device.
    display_numbers: Mapping[str, int]
    allowance: Allowance

    def outline(self, dashboard: object) -> Outline:
        """Describe one stored dashboard, whether it is valid or not."""
        if not isinstance(dashboard, dict):
            return {"structure": UNKNOWN}
        items = dashboard.get("items")
        layout = _object(dashboard.get("layout"))
        region_ids = _region_ids(layout)
        result: Outline = {
            **_numbers(dashboard, ("schemaVersion",)),
            **_present(dashboard, ("mode",), lambda value: choice(value, MODES)),
            **_present(dashboard, ("status",), lambda value: choice(value, STATUSES)),
            **_present(
                dashboard, ("language",), lambda value: choice(value, LANGUAGES)
            ),
            **_present(
                dashboard, ("timeFormat",), lambda value: choice(value, TIME_FORMATS)
            ),
            "display": self._display(_object(dashboard.get("display"))),
        }
        if "layout" in dashboard:
            result["layout"] = self._layout(layout, region_ids)
        return {
            **result,
            "itemCount": count_items(items),
            "items": self._items(items, region_ids, depth=1),
            **_unknown_keys(dashboard, DASHBOARD_KEYS),
        }

    def _layout(self, layout: Mapping[str, Any], region_ids: list[Any]) -> Outline:
        """Describe the grid; a split tells which region it cuts by its number."""
        regions = _entries(layout.get("regions"))[:MAX_REGIONS]
        described: Outline = {
            **_numbers(layout, ("columns", "rows", "gap")),
            **_present(layout, tuple(SIZES.values()), _line_sizes),
            "regions": [
                _numbers(_object(region), REGION)
                for region in regions
                if self.allowance.take()
            ],
        }
        if "splits" in layout:
            described["splits"] = [
                {
                    "region": _region_number(split.get("region"), region_ids),
                    **_present(
                        split, ("direction",), lambda value: choice(value, CUTS)
                    ),
                    **_present(split, ("sizes",), _line_sizes),
                }
                for split in map(_object, _entries(layout["splits"])[:MAX_SPLITS])
                if self.allowance.take()
            ]
        return described

    def _display(self, display: Mapping[str, Any]) -> Outline:
        device = display.get("deviceId")
        profile = display.get("profileId")
        result: Outline = {
            **_numbers(display, ("width", "height", "rotation", "padding", "snapSize")),
            **_present(
                display, ("palette",), lambda value: choice(value, PALETTE_COLORS)
            ),
            **_switches(display, ("mediaAsDesigned",)),
            **_present(display, (COLUMN_GRID,), _column_grid),
            **{
                key: choice(display[key], choices)
                for key, choices in OPTIONAL_DISPLAY_CHOICES.items()
                if key in display
            },
            **_unknown_keys(display, DISPLAY_KEYS),
        }
        if profile is not None:
            # The panel owns the list of profiles, so their ids cannot be checked here.
            result["profile"] = OWN_PROFILE if profile == OWN_PROFILE else "predefined"
        if device is not None:
            number = self.display_numbers.get(device) if type(device) is str else None
            result["sentTo"] = number or UNKNOWN
        return result

    def _items(
        self, items: object, region_ids: list[Any], *, depth: int
    ) -> list[Outline]:
        return [
            self._item(_object(item), region_ids, depth)
            for item in _entries(items)
            if self.allowance.take()
        ]

    def _item(self, item: dict[str, Any], region_ids: list[Any], depth: int) -> Outline:
        kind = choice(item.get("kind"), KINDS)
        result: Outline = {"kind": kind}
        fields: frozenset[str] = frozenset()
        bindable: frozenset[str] = frozenset()
        if kind == "primitive":
            primitive = _object(item.get("primitive"))
            primitive_type = choice(primitive.get("type"), self.primitives.types)
            fields = self.primitives.field_keys(primitive_type)
            bindable = self.primitives.keys_with_entity_value(primitive_type)
            result["type"] = primitive_type
            result |= self._primitive(primitive_type, primitive)
            result |= _unknown_keys(primitive, fields | {"type"})
        elif kind == "widget":
            result |= self._widget(item)
            if "region" in item:
                result["region"] = _region_number(item["region"], region_ids)
        elif kind == CONTAINER_KIND:
            result |= _numbers(item, FRAME) | _switches(item, (*FULL_SIDES, "grouped"))
            result["hasBackground"] = item.get("background") is not None
        # Off is the usual state and says nothing.
        flags = _switches(item, ("hidden", "locked"))
        result |= {key: value for key, value in flags.items() if value is not False}
        result |= _driven_fields(
            item.get("expressions"),
            fields | ITEM_EXPRESSIONS,
            "templates",
            "unknownTemplates",
        )
        result |= _driven_fields(
            item.get(BINDINGS), bindable, "bindings", "unknownBindings"
        )
        if LAYOUT_RULES in item:
            result[LAYOUT_RULES] = _layout_rules(_object(item[LAYOUT_RULES]))
        if unknown := _unknown_keys(item, ITEM_KEYS):
            result["unknownItemKeys"] = unknown["unknownKeys"]
        if "children" in item:
            result["children"] = (
                self._items(item["children"], region_ids, depth=depth + 1)
                if depth <= MAX_DEPTH
                else {"tooDeep": count_items(item["children"])}
            )
        return result

    def _primitive(self, primitive_type: str, primitive: Mapping[str, Any]) -> Outline:
        """Describe where a primitive is, and the fields that are a choice."""
        if primitive_type == UNKNOWN:
            return {}
        described: Outline = {}
        for field in self.primitives.definition(primitive_type)["fields"]:
            value = primitive.get(field["key"])
            if value is not None and (read := _field_reader(field)) is not None:
                described[field["key"]] = read(value)
        return described

    def _widget(self, item: Mapping[str, Any]) -> Outline:
        widget = _object(item.get("widget"))
        inklet = widget.get("type")
        picks = _object(widget.get("sources")).values()
        return {
            "inklet": self.inklet_label(inklet) if isinstance(inklet, str) else UNKNOWN,
            **_present(widget, ("version",), inklet_version),
            **_numbers(_object(item.get("frame")), FRAME),
            **_numbers(_object(item.get("layout")), ("padding",)),
            "sourceCount": sum(len(_entries(pick)) for pick in picks),
        }


def _font(value: object) -> str:
    return "bundled" if value in BUNDLED_FONTS else "other"


def _field_reader(field: Mapping[str, Any]) -> Callable[[Any], Any] | None:
    """Return how to describe a field of a primitive, or None to leave it out."""
    if field["shape"] == "enum":
        return partial(choice, choices=field["options"])
    if field["shape"] == "number" and field["section"] == "layout":
        return whole_number
    return FIELD_READERS.get(field["shape"])


def _length(value: object) -> Outline:
    return {"count": len(_entries(value))}


def _extent(value: object) -> Outline:
    """Return the number of points and the box around them."""
    points = _entries(value)
    result = _length(points)
    for axis, key in enumerate(("x", "y")):
        numbers = [
            number
            for point in points
            if len(_entries(point)) == 2
            and isinstance(number := whole_number(point[axis]), int)
        ]
        if numbers:
            result[key] = [min(numbers), max(numbers)]
    return result


# The shapes that hold nothing the user wrote, or that can be described without it.
FIELD_READERS: Final[dict[str, Callable[[Any], Any]]] = {
    "coordinate": whole_number,
    "boolean": switch,
    "font": _font,
    "points": _extent,
    "objects": _length,
}


def _line_sizes(value: object) -> list[int | str]:
    """Return the sizes of columns, rows or the parts of a split."""
    return [whole_number(size) for size in _entries(value)[:MAX_LINES]]


def _region_ids(layout: Mapping[str, Any]) -> list[Any]:
    """Return the ids of the regions in the order of their letters in the panel."""
    regions = _entries(layout.get("regions"))[:MAX_REGIONS]
    splits = _entries(layout.get("splits"))[:MAX_SPLITS]
    return [
        *(_object(region).get("id") for region in regions),
        *(_object(split).get("newRegion") for split in splits),
    ]


def _region_number(region: object, region_ids: list[Any]) -> int | str:
    """Return the place of a region among those of the layout, from 1."""
    return region_ids.index(region) + 1 if region in region_ids else UNKNOWN


def _driven_fields(
    value: object, fields: frozenset[str], names_key: str, unknown_key: str
) -> Outline:
    """Name the fields that a map has something for, and count those it cannot have."""
    entries = _object(value)
    names = sorted(entries.keys() & fields)
    unknown = len(entries) - len(names)
    return {
        **({names_key: names} if names else {}),
        **({unknown_key: unknown} if unknown else {}),
    }


def _layout_rules(rules: Mapping[str, Any]) -> Outline:
    known = {key: rules[key] for key in LAYOUT_PROPERTIES if key in rules}
    return {
        **{key: _layout_rule(key, value) for key, value in known.items()},
        **_unknown_keys(rules, frozenset(LAYOUT_PROPERTIES)),
    }


def _layout_rule(key: str, value: object) -> Any:
    """Return a value that the layout schema accepts; of a long list only its length."""
    if isinstance(value, list) and len(value) > MAX_RULE_ENTRIES:
        return _length(value)
    if not accepts_layout_value(key, value):
        return UNKNOWN
    return (
        [_rounded(entry) for entry in value]
        if isinstance(value, list)
        else _rounded(value)
    )


def _rounded(value: Any) -> Any:
    """Round a number, also one with a unit: the schema has no limit for its digits."""
    if isinstance(value, float):
        return round(value, 2)
    if isinstance(value, str) and (match := SHARE.fullmatch(value)):
        return f"{round(float(match[1]), 2):g}{match[2]}"
    return value
