"""The `widget.yml` manifest of a widget package (widget API v1)."""

from __future__ import annotations

import math
import re
from collections.abc import Callable, Iterator
from functools import cache
from pathlib import PureWindowsPath
from typing import Any, Final

import voluptuous as vol

from custom_components.opendisplay_studio.data_providers.resolver import (
    OPTION_REFERENCE_PREFIX,
    PICK_REFERENCE_PREFIX,
)
from custom_components.opendisplay_studio.safe_values import UNKNOWN
from custom_components.opendisplay_studio.validation import DashboardValidationError

from .options import (
    SIMPLE_SELECTORS,
    normalize_value,
    option_fields,
    select_choices,
)

# What makes a folder a package.
MANIFEST_FILE: Final = "widget.yml"
WIDGET_API: Final = 1
WIDGET_ID_PATTERN: Final = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
VERSION_PATTERN: Final = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$")
# A dashboard stores the version with each item, so both have the same limit.
MAX_VERSION_LENGTH: Final = 64
KEY_PATTERN: Final = re.compile(r"^[A-Za-z][A-Za-z0-9_]*$")
DEFAULT_CATEGORY: Final = "General"
SHOW_WHEN: Final = "showWhen"
# Returns what can be chosen in an option, or None if it is no select.
type Choices = Callable[[str], frozenset[str] | None]
# A dashboard can set the clock for all its widgets, whatever this option says.
CLOCK_OPTION: Final = "use24h"


def package_folder(widget_id: str) -> str:
    """Return the name of the folder that the package with this id has to be in."""
    return widget_id.replace("-", "_")


class ManifestError(ValueError):
    """A `widget.yml` does not follow the widget API."""

    def __init__(self, message: str, field: str | None = None) -> None:
        """Say what is wrong; `field` is the key, without anything the author chose."""
        super().__init__(message)
        self.field = field


def _selector(value: object) -> dict[str, Any]:
    if not isinstance(value, dict) or len(value) != 1:
        message = "must hold exactly one Home Assistant selector"
        raise vol.Invalid(message)
    return value


def _show_when(value: object) -> dict[str, list[Any]]:
    """Return the option that has to be set, with its values always as a list."""
    if not isinstance(value, dict) or len(value) != 1:
        message = "must name exactly one option and its value"
        raise vol.Invalid(message)
    key, wanted = next(iter(value.items()))
    values = wanted if isinstance(wanted, list) else [wanted]
    if not values:
        message = "must name at least one value"
        raise vol.Invalid(message)
    return {_key(key): values}


def _key(value: object) -> str:
    if not isinstance(value, str) or KEY_PATTERN.fullmatch(value) is None:
        message = "must be a name of letters, digits and underscores"
        raise vol.Invalid(message)
    return value


def _pattern(pattern: re.Pattern[str], message: str) -> Callable[[object], str]:
    def check(value: object) -> str:
        if not isinstance(value, str) or pattern.fullmatch(value) is None:
            raise vol.Invalid(message)
        return value

    return check


def package_version(value: object) -> str:
    """Return a version that a package and a dashboard can have, or raise `Invalid`."""
    if not isinstance(value, str) or VERSION_PATTERN.fullmatch(value) is None:
        message = "must be a semantic version"
        raise vol.Invalid(message)
    if len(value) > MAX_VERSION_LENGTH:
        message = f"must have at most {MAX_VERSION_LENGTH} characters"
        raise vol.Invalid(message)
    return value


def package_path(value: object) -> str:
    """
    Return the path of a file that stays in the folder of its package, or raise.

    An upload is refused without it. The schema below does not ask for it yet, so a
    package that was copied by hand loads as before.
    """
    # Windows also knows drives, and reads everything that is a path elsewhere.
    path = PureWindowsPath(value) if isinstance(value, str) else None
    if path is None or path.anchor or ".." in path.parts or "\\" in str(value):
        message = "must be a path inside the folder of the package, written with /"
        raise vol.Invalid(message)
    return str(value)


def _api(value: object) -> int:
    if value != WIDGET_API:
        message = f"unsupported widget API {value!r}; this version reads {WIDGET_API}"
        raise vol.Invalid(message)
    return WIDGET_API


def _dimension(value: object) -> int:
    """Package sizes are also stored in dashboards, where True is not a pixel."""
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= 4096:
        message = "expected a whole number from 1 to 4096"
        raise vol.Invalid(message)
    return value


SIZE_SCHEMA: Final = vol.Schema(
    {
        vol.Required("width"): _dimension,
        vol.Required("height"): _dimension,
    }
)

FIELD_SCHEMA: Final[dict[Any, Any]] = {
    vol.Required("key"): _key,
    vol.Required("label"): vol.All(str, vol.Length(min=1)),
    vol.Required("selector"): _selector,
}


def check_pick_field(value: object) -> object:
    """Refuse a field of a pick that reads data of several things at once."""
    if isinstance(value, dict) and "data" in value:
        config = next(iter(value["selector"].values()))
        if isinstance(config, dict) and "multiple" in config:
            message = "a field with data cannot pick several"
            raise vol.Invalid(message, path=["selector"])
    return value


# With `data`, the provider reads what the field holds, as it does for the pick itself.
PICK_FIELD_SCHEMA: Final = vol.Schema(
    {**FIELD_SCHEMA, vol.Optional("data"): vol.All(str, vol.Length(min=1))}
)

SOURCE_SCHEMA: Final = vol.Schema(
    {
        **FIELD_SCHEMA,
        vol.Optional("required", default=False): bool,
        vol.Optional("max", default=10): vol.All(int, vol.Range(min=1, max=100)),
        vol.Optional("data"): vol.All(str, vol.Length(min=1)),
        vol.Optional("perSource", default=list): [
            vol.All(PICK_FIELD_SCHEMA, check_pick_field)
        ],
    }
)

OPTION_SCHEMA: Final = vol.Schema(
    {
        **FIELD_SCHEMA,
        vol.Optional("default"): object,
        # An optional option may be left unset, which a renderer reads as "automatic".
        vol.Optional("optional", default=False): bool,
        # The option that this one depends on, and the values it is shown for.
        vol.Optional(SHOW_WHEN): _show_when,
    }
)

SECTION_SCHEMA: Final = vol.Schema(
    {
        vol.Required("section"): vol.All(str, vol.Length(min=1)),
        vol.Required("fields"): [OPTION_SCHEMA],
    }
)

DATA_SCHEMA: Final[dict[Any, Any]] = {str: {str: object}}

MANIFEST_SCHEMA: Final = vol.Schema(
    {
        vol.Required("api"): _api,
        vol.Required("id"): _pattern(WIDGET_ID_PATTERN, "must be kebab-case"),
        vol.Required("name"): vol.All(str, vol.Length(min=1)),
        vol.Required("version"): package_version,
        # The oldest Studio that can load the package.
        vol.Optional("minStudioVersion"): package_version,
        vol.Required("description"): vol.All(str, vol.Length(min=1)),
        vol.Required("icon"): vol.All(str, vol.Length(min=1)),
        vol.Optional("category", default=DEFAULT_CATEGORY): vol.All(
            str, vol.Length(min=1)
        ),
        vol.Optional("author", default=""): str,
        vol.Required("layout"): vol.Schema(
            {
                vol.Required("defaultSize"): SIZE_SCHEMA,
                vol.Required("minSize"): SIZE_SCHEMA,
            }
        ),
        vol.Optional("sources", default=list): [SOURCE_SCHEMA],
        # Data about the home itself, for which the user picks nothing: name → provider.
        vol.Optional("homeData", default=dict): {_key: vol.All(str, vol.Length(min=1))},
        # The same about the display that the picture is for.
        vol.Optional("displayData", default=dict): {
            _key: vol.All(str, vol.Length(min=1))
        },
        vol.Optional("options", default=list): [SECTION_SCHEMA],
        vol.Optional("data", default=dict): DATA_SCHEMA,
        vol.Optional("renderer", default="renderer.py"): str,
        vol.Optional("provider"): str,
    }
)


def _schema_keys(schema: object) -> Iterator[str]:
    """Yield every key that the schema of a manifest names, at any depth."""
    if isinstance(schema, vol.Schema):
        yield from _schema_keys(schema.schema)
    elif isinstance(schema, dict):
        for key, value in schema.items():
            name = key.schema if isinstance(key, vol.Marker) else key
            if isinstance(name, str):
                yield name
            yield from _schema_keys(value)
    elif isinstance(schema, list):
        for entry in schema:
            yield from _schema_keys(entry)


MANIFEST_KEYS: Final = frozenset(_schema_keys(MANIFEST_SCHEMA))


def _path(error: vol.Invalid) -> str:
    """Return where an error is, for the person who wrote the manifest."""
    parts: list[str] = []
    for step in error.path:
        if isinstance(step, int):
            parts[-1:] = [f"{parts[-1]}[{step}]"] if parts else [f"[{step}]"]
        else:
            parts.append(str(step))
    return ".".join(parts)


def _safe_path(error: vol.Invalid, raw: Any) -> str | None:
    """
    Return where an error is, without the keys that the author chose.

    YAML also has keys that are no text, such as a number, which only the manifest
    tells apart from a position in a list.
    """
    path = ""
    value = raw
    for step in error.path:
        key = step.schema if isinstance(step, vol.Marker) else step
        if isinstance(value, list) and isinstance(key, int):
            path += f"[{key}]"
            value = value[key]
        else:
            known = isinstance(key, str) and key in MANIFEST_KEYS
            path += f".{key if known else UNKNOWN}"
            value = value.get(key) if isinstance(value, dict) else None
    return path.removeprefix(".") or None


def parse_manifest(raw: object, folder: str) -> dict[str, Any]:
    """Validate a parsed `widget.yml`; errors name the file and the field."""
    if not isinstance(raw, dict):
        message = f"{folder}/widget.yml: must contain an object"
        raise ManifestError(message)
    try:
        manifest: dict[str, Any] = MANIFEST_SCHEMA(raw)
    except vol.MultipleInvalid as err:
        first = err.errors[0]
        message = f"{folder}/widget.yml: {_path(first) or 'manifest'}: {first.msg}"
        raise ManifestError(message, _safe_path(first, raw)) from err
    _check_references(manifest, folder)
    _check_conditions(manifest, folder)
    return manifest


def _pick_problem(
    manifest: dict[str, Any], provider: str, reference: str
) -> str | None:
    """Return why a provider cannot get this field of each pick that it reads."""
    for label in ("homeData", "displayData"):
        if provider in manifest[label].values():
            return f"{label} has no picks"
    sources = [
        source for source in manifest["sources"] if source.get("data") == provider
    ]
    if not sources:
        return f"no source reads its picks with {provider}"
    wanted = reference.removeprefix(PICK_REFERENCE_PREFIX)
    for source in sources:
        if wanted not in {field["key"] for field in source["perSource"]}:
            return f"{source['key']} has no field {reference}"
    return None


def _check_references(manifest: dict[str, Any], folder: str) -> None:
    """Reject duplicate keys and references to what does not exist."""
    option_keys = [
        field["key"] for section in manifest["options"] for field in section["fields"]
    ]
    source_keys = [source["key"] for source in manifest["sources"]]
    # All of them name a value of `context.data`, so they share their names.
    home_keys = [*dict.fromkeys(source_keys), *manifest["homeData"]]
    display_keys = [*dict.fromkeys(home_keys), *manifest["displayData"]]
    for label, keys in (
        ("options", option_keys),
        ("sources", source_keys),
        ("homeData", home_keys),
        ("displayData", display_keys),
    ):
        duplicated = {key for key in keys if keys.count(key) > 1}
        if duplicated:
            message = f"{folder}/widget.yml: {label}: duplicate key {min(duplicated)}"
            raise ManifestError(message, label)

    @cache
    def pick_problem(provider: str, reference: str) -> str | None:
        return _pick_problem(manifest, provider, reference)

    for provider, params in manifest["data"].items():
        for name, value in params.items():
            if not isinstance(value, str):
                continue
            problem = None
            if value.startswith(OPTION_REFERENCE_PREFIX):
                if value.removeprefix(OPTION_REFERENCE_PREFIX) not in option_keys:
                    problem = f"unknown option {value}"
            elif value.startswith(PICK_REFERENCE_PREFIX):
                problem = pick_problem(provider, value)
            if problem:
                message = f"{folder}/widget.yml: data.{provider}.{name}: {problem}"
                raise ManifestError(message, "data")


def _value_problem(
    needed: str, field: dict[str, Any], values: list[Any], choices: Choices
) -> str | None:
    """Return why the option `needed` could never have one of the values."""
    if next(iter(field["selector"])) not in SIMPLE_SELECTORS:
        return f"{needed} has no single simple value, so nothing can depend on it"
    try:
        for value in values:
            normalize_value(field["selector"], value, needed, choices(needed))
            if isinstance(value, float) and not math.isfinite(value):
                return f"{needed} can never be {value}"
    except DashboardValidationError as err:
        return str(err)
    return None


def _condition_problem(
    key: str, fields: dict[str, dict[str, Any]], choices: Choices
) -> str | None:
    """Return what is wrong with the option that `key` depends on, if anything is."""
    needed, values = next(iter(fields[key][SHOW_WHEN].items()))
    if needed not in fields:
        return f"unknown option {needed}"
    if needed == key:
        return f"{key} cannot depend on itself"
    if needed == CLOCK_OPTION:
        return (
            f"{CLOCK_OPTION} can be set by the dashboard, so nothing can depend on it"
        )
    if problem := _value_problem(needed, fields[needed], values, choices):
        return problem
    seen = {key}
    step: str | None = needed
    while step is not None and step not in seen:
        seen.add(step)
        step = next(iter(fields.get(step, {}).get(SHOW_WHEN, {})), None)
    if step == key:
        return f"{key} depends on itself through other options"
    return None


def _check_conditions(manifest: dict[str, Any], folder: str) -> None:
    """Reject an option that could never show, or that no one can tell when to show."""
    places = {
        field["key"]: f"options[{section_index}].fields[{index}].{SHOW_WHEN}"
        for section_index, section in enumerate(manifest["options"])
        for index, field in enumerate(section["fields"])
        if SHOW_WHEN in field
    }
    fields = option_fields(manifest)

    # Many options, each with many values, may depend on one select with many choices.
    @cache
    def choices(needed: str) -> frozenset[str] | None:
        return select_choices(fields[needed]["selector"])

    for key, place in places.items():
        if problem := _condition_problem(key, fields, choices):
            message = f"{folder}/widget.yml: {place}: {problem}"
            raise ManifestError(message, place)


def fields_with_data(source: dict[str, Any]) -> dict[str, str]:
    """Return the fields of a pick whose entity is read, with their provider."""
    return {
        field["key"]: field["data"] for field in source["perSource"] if "data" in field
    }


def is_awaiting_source(manifest: dict[str, Any], picks: dict[str, Any]) -> bool:
    """Return whether an Inklet draws a prompt, as a source it needs has no pick."""
    return any(
        source["required"] and not picks.get(source["key"])
        for source in manifest["sources"]
    )
