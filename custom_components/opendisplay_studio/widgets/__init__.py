"""Discover widget packages and expose their manifests, renderers and providers."""

from __future__ import annotations

import importlib
import json
import sys
import types
from collections.abc import Callable, Sequence
from copy import deepcopy
from dataclasses import dataclass
from datetime import datetime
from functools import cache
from hashlib import sha256
from pathlib import Path
from typing import Any, Final, cast
from uuid import uuid4

import voluptuous as vol
import yaml  # type: ignore[import-untyped]

from custom_components.opendisplay_studio.const import INTEGRATION_VERSION
from custom_components.opendisplay_studio.data_providers import (
    DataProvider,
    built_in_providers,
)
from custom_components.opendisplay_studio.data_providers.last_data import LastData
from custom_components.opendisplay_studio.item_failures import (
    FailureLog,
    error_text,
    message_of,
)
from custom_components.opendisplay_studio.odl import WidgetContext
from custom_components.opendisplay_studio.safe_values import (
    SafeError,
    describe_error,
)
from custom_components.opendisplay_studio.strangers_text import (
    MAX_DESCRIPTION_SHOWN,
    MAX_NAME_SHOWN,
    shown_text,
)

from .manifest import (
    MANIFEST_FILE,
    MANIFEST_KEYS,
    ManifestError,
    fields_with_data,
    package_folder,
    package_version,
    parse_manifest,
)
from .migrations import (
    MIGRATIONS_FILE,
    MIGRATIONS_NAME,
    Migration,
    is_newer,
    read_migrations,
)
from .options import option_defaults
from .origin import BUILT_IN, USER, Origin
from .preview import read_preview
from .states import ExampleStates

BUILTIN_WIDGET_DIRECTORY: Final = Path(__file__).parent
# Words every widget shares (Appearance, Show frame ...); a package may override them.
COMMON_TRANSLATIONS: Final = BUILTIN_WIDGET_DIRECTORY / "translations"
DEFAULT_LANGUAGE: Final = "en"
SDK_ALIAS: Final = "opendisplay_studio"

type WidgetRenderer = Callable[[WidgetContext], list[dict[str, Any]]]
# Tells when the picture of the renderer goes out of date, or None when it is unknown.
type NextChange = Callable[[WidgetContext], datetime | None]


class WidgetPackageError(ValueError):
    """An installed widget package is malformed or missing."""


@dataclass(frozen=True, slots=True)
class WidgetPackage:
    """One loaded widget: its manifest, code and translations."""

    manifest: dict[str, Any]
    renderer: WidgetRenderer
    providers: dict[str, DataProvider]
    translations: dict[str, dict[str, str]]
    origin: Origin
    folder: str
    examples: ExampleStates
    # `preview.png` of the folder as a data URL; None when it has none.
    preview: str | None = None
    # What converts the options and sources of older versions, the oldest first.
    migrations: tuple[Migration, ...] = ()
    next_change: NextChange | None = None
    # Names what this package runs; another name means that its code changed.
    code: str = ""

    @property
    def builtin(self) -> bool:
        """Return whether Studio ships it."""
        return self.origin == BUILT_IN


@dataclass(frozen=True, slots=True)
class LoadError:
    """A package that could not be loaded, and why."""

    # That of the package. For all packages of an integration at once, its domain.
    folder: str
    message: str
    origin: Origin = USER
    # The same without names and paths, for the problem report.
    reason: SafeError | None = None

    @property
    def builtin(self) -> bool:
        """Return whether Studio ships the package."""
        return self.origin == BUILT_IN

    def as_dict(self) -> dict[str, str]:
        """Return the transport representation."""
        return {
            "folder": self.folder,
            "message": self.message,
            **self.origin.as_dict(),
        }


type LoadedPackage = WidgetPackage | LoadError


@dataclass(slots=True)
class LoadProgress:
    """How far the loader is, for whoever waits for it."""

    # The folder of the package that is read now.
    folder: Path | None = None


def _expose_sdk() -> None:
    """Let user packages write `from opendisplay_studio.sdk import ...`."""
    package = importlib.import_module(__package__.rsplit(".", 1)[0])
    sys.modules.setdefault(SDK_ALIAS, package)
    for name in ("sdk", "odl", "data_providers"):
        module = importlib.import_module(f"{package.__name__}.{name}")
        sys.modules.setdefault(f"{SDK_ALIAS}.{name}", module)


def _package_digest(directory: Path) -> str:
    """Hash every source file, so changed code is imported under a new name."""
    digest = sha256()
    for path in sorted(directory.glob("*.py")):
        digest.update(path.name.encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()[:16]


def _load_module(directory: Path, file_name: str, *, builtin: bool) -> Any:
    path = directory / file_name
    if not path.is_file():
        message = f"Missing widget package file: {file_name}"
        raise WidgetPackageError(message)
    if builtin:
        return importlib.import_module(f"{__package__}.{directory.name}.{path.stem}")
    # The place is a part of the name, so that a package on trial never takes the
    # modules of the installed one, whose code can be the same.
    origin = f"{directory}:{_package_digest(directory)}"
    digest = sha256(origin.encode("utf-8", "surrogateescape")).hexdigest()[:16]
    name = f"opendisplay_studio_widget_{directory.name}_{path.stem}_{digest}"
    # Executed from source, not through the import system: its bytecode cache is
    # keyed on modification time and would keep serving code the user just changed.
    module = types.ModuleType(name)
    module.__file__ = str(path)
    sys.modules[name] = module
    try:
        code = compile(path.read_text(encoding="utf-8"), str(path), "exec")
        exec(code, module.__dict__)  # noqa: S102 - packages are code an administrator installed
    except BaseException:
        sys.modules.pop(name, None)
        raise
    return module


def _read_translations(folder: Path) -> dict[str, dict[str, str]]:
    translations: dict[str, dict[str, str]] = {}
    for path in sorted(folder.glob("*.json")) if folder.is_dir() else []:
        translations[path.stem] = json.loads(path.read_text(encoding="utf-8"))
    return translations


def _load_translations(directory: Path) -> dict[str, dict[str, str]]:
    """Read a package's translations over the ones every widget shares."""
    own = _read_translations(directory / "translations")
    if DEFAULT_LANGUAGE not in own:
        message = f"Missing translations/{DEFAULT_LANGUAGE}.json"
        raise WidgetPackageError(message)
    common = _read_translations(COMMON_TRANSLATIONS)
    return {
        language: {**common.get(language, {}), **own.get(language, {})}
        for language in common.keys() | own.keys()
    }


def _load_provider(
    directory: Path, manifest: dict[str, Any], *, builtin: bool
) -> dict[str, DataProvider]:
    file_name = manifest.get("provider")
    if file_name is None:
        return {}
    provider = getattr(
        _load_module(directory, file_name, builtin=builtin), "PROVIDER", None
    )
    if not isinstance(provider, DataProvider):
        message = f"{file_name} must export PROVIDER, a DataProvider"
        raise WidgetPackageError(message)
    return {f"{manifest['id']}:{provider.name}": provider}


def _load_migrations(
    directory: Path, manifest: dict[str, Any], *, builtin: bool
) -> tuple[Migration, ...]:
    if not (directory / MIGRATIONS_FILE).is_file():
        return ()
    module = _load_module(directory, MIGRATIONS_FILE, builtin=builtin)
    return read_migrations(getattr(module, MIGRATIONS_NAME, None), manifest["version"])


def check_studio_version(raw: object) -> None:
    """
    Raise `ManifestError` if the content of a `widget.yml` needs a newer Studio.

    This comes before every other check, because a package for a newer Studio may also
    have keys that this one does not know. Content without a valid version passes:
    `parse_manifest` says what is wrong with it.
    """
    if not isinstance(raw, dict):
        return
    key = "minStudioVersion"
    try:
        needed = package_version(raw.get(key))
    except vol.Invalid:
        return
    if is_newer(needed, INTEGRATION_VERSION):
        message = (
            f"needs OpenDisplay Studio {needed} or newer; this is {INTEGRATION_VERSION}"
        )
        raise ManifestError(message, key)


def _read_manifest(directory: Path) -> dict[str, Any]:
    raw = yaml.safe_load((directory / MANIFEST_FILE).read_text(encoding="utf-8"))
    check_studio_version(raw)
    manifest = parse_manifest(raw, directory.name)
    if package_folder(manifest["id"]) != directory.name:
        message = f"{directory.name}/widget.yml: id: must match the folder name"
        raise ManifestError(message, "id")
    return manifest


def _load_package(
    directory: Path, manifest: dict[str, Any], origin: Origin
) -> WidgetPackage:
    _expose_sdk()
    builtin = origin == BUILT_IN
    module = _load_module(directory, manifest["renderer"], builtin=builtin)
    renderer = getattr(module, "RENDERER", None)
    if not callable(renderer):
        message = f"{manifest['renderer']} must export RENDERER"
        raise WidgetPackageError(message)
    next_change = getattr(module, "NEXT_CHANGE", None)
    if hasattr(module, "NEXT_CHANGE") and not callable(next_change):
        message = f"{manifest['renderer']}: NEXT_CHANGE must be a function"
        raise WidgetPackageError(message)
    return WidgetPackage(
        manifest=manifest,
        renderer=cast("WidgetRenderer", renderer),
        providers=_load_provider(directory, manifest, builtin=builtin),
        translations=_load_translations(directory),
        origin=origin,
        folder=directory.name,
        examples=ExampleStates(directory, manifest),
        preview=read_preview(directory),
        migrations=_load_migrations(directory, manifest, builtin=builtin),
        next_change=cast("NextChange | None", next_change),
        # Python keeps the modules of a built-in, so a reload does not change its code.
        code=(
            directory.name
            if builtin
            else f"{directory.name}:{_package_digest(directory)}"
        ),
    )


def package_directories(root: Path) -> list[Path]:
    """Return the folders of the packages in a folder, in the order they load."""
    return [
        directory
        for directory in sorted(root.iterdir())
        if directory.is_dir() and (directory / MANIFEST_FILE).is_file()
    ]


def _read_package(
    directory: Path, origin: Origin, files: dict[Path, str]
) -> WidgetPackage:
    """Load a package, and note in `files` what its code is as soon as this is known."""
    manifest = _read_manifest(directory)
    files[directory / MIGRATIONS_FILE] = "migrations"
    for role in ("provider", "renderer"):
        if role in manifest:
            files[directory / manifest[role]] = role
    return _load_package(directory, manifest, origin)


def load_error(
    folder: str,
    error: BaseException,
    origin: Origin,
    files: dict[Path, str] | None = None,
) -> LoadError:
    """Return what to tell of a package that did not load."""
    message = origin.explain(load_message(error))
    reason = describe_error(error, files or {}, MANIFEST_KEYS)
    return LoadError(folder, message, origin, reason)


def load_for_good(directory: Path, origin: Origin) -> LoadedPackage:
    """
    Load a package that is not read again, or return why it does not load.

    It runs the code of the package: call it in an executor.
    """
    files: dict[Path, str] = {}
    try:
        package = _read_package(directory, origin, files)
        # They would be read at the first use, and could be those of a newer version.
        _ = package.examples.candidates
    # See `WidgetRegistry._add`.
    except BaseException as err:  # noqa: BLE001 - one broken package must not stop the rest
        return load_error(directory.name, err, origin, files)
    return package


def _translate(
    translations: dict[str, dict[str, str]], language: str, key: str, fallback: str
) -> str:
    for code in (language, language.split("-", maxsplit=1)[0], DEFAULT_LANGUAGE):
        value = translations.get(code, {}).get(key)
        if value is not None:
            return value
    return fallback


def _label_choices(option: dict[str, Any], label: Callable[[str, str], str]) -> None:
    """Give the choices of a select their translated labels, keeping their values."""
    config = option["selector"].get("select")
    if not isinstance(config, dict):
        return
    config["options"] = [
        {
            "value": str(choice["value"] if isinstance(choice, dict) else choice),
            "label": label(f"options.{option['key']}.{choice}", str(choice)),
        }
        for choice in config.get("options", [])
    ]


def _runtime_strings(
    translations: dict[str, dict[str, str]], language: str
) -> dict[str, str]:
    """Return the texts for pictures in a language; English fills gaps."""
    merged = dict(translations[DEFAULT_LANGUAGE])
    merged.update(translations.get(language.split("-", maxsplit=1)[0], {}))
    merged.update(translations.get(language, {}))
    prefix = "runtime."
    return {
        key.removeprefix(prefix): value
        for key, value in merged.items()
        if key.startswith(prefix)
    }


@cache
def _common_strings() -> dict[str, dict[str, str]]:
    translations = _read_translations(COMMON_TRANSLATIONS)
    return {code: _runtime_strings(translations, code) for code in translations}


def common_strings(language: str) -> dict[str, str]:
    """
    Return the runtime strings that every widget shares, for a picture without one.

    Reads files the first time: call it from an executor job.
    """
    strings = _common_strings()
    base = language.split("-", maxsplit=1)[0]
    return strings.get(language) or strings.get(base) or strings[DEFAULT_LANGUAGE]


def load_message(error: BaseException) -> str:
    """Say why a package did not load, in a text that can be sent to the panel."""
    if not isinstance(error, Exception):
        # Such as an exit code, which alone is no reason.
        return error_text(error)
    return message_of(error) or type(error).__name__


def _taken_by(winner: WidgetPackage, package: WidgetPackage) -> str:
    """Say why a package is not used whose ID another one has."""
    widget_id = package.manifest["id"]
    if package.origin.integration is None:
        return (
            f"id {widget_id} is already installed; "
            "copy a package under a new id to customise it"
        )
    owner = winner.origin.integration or "a package in the folder of the widgets"
    if winner.builtin:
        owner = "an Inklet of OpenDisplay Studio"
    return f"id {widget_id} is already used by {owner}"


class WidgetRegistry:
    """All installed widgets, loaded independently so one bad package harms no other."""

    def __init__(self) -> None:
        # Another one for each catalog, also after a restart. A panel knows by it what
        # it has.
        self.revision = uuid4().hex
        self._packages: dict[str, WidgetPackage] = {}
        self.errors: list[LoadError] = []
        self.failure_log = FailureLog()
        self.last_data = LastData()
        self.providers: dict[str, DataProvider] = built_in_providers()
        # What other integrations bring, also what is not used now.
        self._provided: tuple[WidgetPackage, ...] = ()

    @classmethod
    def from_directories(
        cls,
        builtin_root: Path,
        user_root: Path | None = None,
        progress: LoadProgress | None = None,
        provided: Sequence[LoadedPackage] = (),
    ) -> WidgetRegistry:
        """
        Load the built-in packages, then those an administrator installed.

        After them come those of other integrations, which are loaded already. The first
        package with an ID wins, and can use the providers of those before it.
        """
        registry = cls()
        progress = progress or LoadProgress()
        registry._load_root(builtin_root, progress, BUILT_IN)
        if user_root is not None:
            registry._load_root(user_root, progress, USER)
        registry._add_provided(provided)
        return registry

    @classmethod
    def only(cls, package: WidgetPackage) -> WidgetRegistry:
        """Return a catalog to try one package, whatever providers it needs."""
        catalog = cls()
        catalog.failure_log = FailureLog(is_trial=True)
        catalog._put(package)
        return catalog

    def _load_root(self, root: Path, progress: LoadProgress, origin: Origin) -> None:
        if not root.is_dir():
            return
        for directory in package_directories(root):
            progress.folder = directory
            self._add(directory, origin)

    def _add(self, directory: Path, origin: Origin) -> None:
        files: dict[Path, str] = {}
        try:
            self._place(_read_package(directory, origin, files))
        # A package can raise anything, also `sys.exit()` or the panic of a library
        # written in Rust, which would end the setup of Studio. Nothing here is awaited,
        # so a cancellation of the setup or of a reload cannot arrive here.
        except BaseException as err:  # noqa: BLE001 - one broken package must not stop the rest
            self._report(directory.name, err, files, origin)

    def _add_provided(self, provided: Sequence[LoadedPackage]) -> None:
        for package in provided:
            if isinstance(package, LoadError):
                self.errors.append(package)
                continue
            self._provided += (package,)
            try:
                self._place(package)
            except (ManifestError, WidgetPackageError) as err:
                self._report(package.folder, err, {}, package.origin)

    def _place(self, package: WidgetPackage) -> None:
        """Add a package, or raise if it misses a provider or its ID is taken."""
        self._check_providers(package)
        winner = self._packages.get(package.manifest["id"])
        if winner is not None:
            raise WidgetPackageError(_taken_by(winner, package))
        self._put(package)

    def _put(self, package: WidgetPackage) -> None:
        self._packages[package.manifest["id"]] = package
        self.providers.update(package.providers)

    def with_package(self, directory: Path) -> WidgetRegistry:
        """
        Return the catalog as it would be with the package in `directory`.

        It takes the place of a package with the same ID. This runs its code and raises
        whatever is wrong with it, also a `SystemExit`. Nothing here changes.
        """
        manifest = _read_manifest(directory)
        package = _load_package(directory, manifest, USER)
        return self._rearranged(manifest["id"], package)

    def without(self, widget_id: str) -> WidgetRegistry:
        """Return the catalog as it would be without a package. Nothing here changes."""
        return self._rearranged(widget_id)

    def _rearranged(
        self, widget_id: str, added: WidgetPackage | None = None
    ) -> WidgetRegistry:
        """
        Return a catalog with `added`, or nothing, in place of the package with an ID.

        Like a reload, it leaves out a package that uses a provider of none before it,
        and takes one of an integration whose ID is free now. For `added` this raises
        the error.
        """
        packages = [] if added is None else [added]
        packages += [
            package
            for package in self._packages.values()
            if package.manifest["id"] != widget_id
            and package.origin.integration is None
        ]
        packages.sort(key=lambda package: (not package.builtin, package.folder))
        catalog = WidgetRegistry()
        catalog.failure_log = FailureLog(is_trial=True)
        for package in (*packages, *self._provided):
            try:
                catalog._place(package)
            except ManifestError, WidgetPackageError:
                if package is added:
                    raise
        return catalog

    def has_provided(self, packages: Sequence[LoadedPackage]) -> bool:
        """Return whether other integrations brought these when this was loaded."""
        return self._provided == tuple(
            package for package in packages if isinstance(package, WidgetPackage)
        )

    @property
    def integrations(self) -> dict[str, str]:
        """Return the names of those whose packages are used, by the folder of each."""
        return {
            package.folder: package.origin.integration
            for package in self._packages.values()
            if package.origin.integration is not None
        }

    def missing_in(self, other: WidgetRegistry) -> list[dict[str, str]]:
        """Return the id and name of every Inklet here that `other` does not have."""
        return [
            {"id": widget_id, "name": package.manifest["name"]}
            for widget_id, package in sorted(self._packages.items())
            if widget_id not in other.widget_types
        ]

    def _report(
        self,
        folder: str,
        error: BaseException,
        files: dict[Path, str],
        origin: Origin,
    ) -> None:
        self.errors.append(load_error(folder, error, origin, files))

    def _check_providers(self, package: WidgetPackage) -> None:
        """Reject a package that reads data through a provider nobody offers."""
        offered = self.providers.keys() | package.providers.keys()
        manifest = package.manifest
        sources = {source["data"] for source in manifest["sources"] if "data" in source}
        for source in manifest["sources"]:
            sources.update(fields_with_data(source).values())
        wanted = {
            "sources": sources,
            "homeData": set(manifest["homeData"].values()),
            "displayData": set(manifest["displayData"].values()),
        }
        for field, names in wanted.items():
            missing = sorted(names - offered)
            if missing:
                message = (
                    f"{package.folder}/widget.yml: {field}: "
                    f"unknown data provider {missing[0]}"
                )
                raise ManifestError(message, field)

    @property
    def widget_types(self) -> set[str]:
        """Return the ids of every installed widget."""
        return set(self._packages)

    def package(self, widget_type: str) -> WidgetPackage:
        """Return an installed package; raises `WidgetPackageError` if missing."""
        try:
            return self._packages[widget_type]
        except KeyError as err:
            message = f"Unsupported widget type: {widget_type}"
            raise WidgetPackageError(message) from err

    def definition(self, widget_type: str) -> dict[str, Any]:
        """Return the manifest of an installed widget."""
        return self.package(widget_type).manifest

    def renderer(self, widget_type: str) -> WidgetRenderer:
        """Return the ODL renderer of an installed widget."""
        return self.package(widget_type).renderer

    def strings(self, widget_type: str, language: str) -> dict[str, str]:
        """Return a widget's runtime strings for a language; English fills gaps."""
        return _runtime_strings(self.package(widget_type).translations, language)

    def definitions(self, language: str = DEFAULT_LANGUAGE) -> list[dict[str, Any]]:
        """Return every widget as the panel needs it, with labels in `language`."""
        return [
            self._localized(package, language)
            for _, package in sorted(self._packages.items())
        ]

    def _localized(self, package: WidgetPackage, language: str) -> dict[str, Any]:
        manifest = deepcopy(package.manifest)

        def label(key: str, fallback: str) -> str:
            return _translate(package.translations, language, key, fallback)

        def shown(key: str, limit: int) -> str:
            # Nobody checked whether a translation is a text.
            return shown_text(str(label(key, manifest[key])), limit)

        for source in manifest["sources"]:
            prefix = f"sources.{source['key']}"
            source["label"] = label(prefix, source["label"])
            for extra in source["perSource"]:
                extra["label"] = label(f"{prefix}.{extra['key']}", extra["label"])
        for section in manifest["options"]:
            section["section"] = label(
                f"sections.{section['section']}", section["section"]
            )
            for option in section["fields"]:
                option["label"] = label(f"options.{option['key']}", option["label"])
                _label_choices(option, label)
                option["default"] = option_defaults(
                    {**manifest, "options": [{"fields": [option]}]}
                )[option["key"]]
        return {
            "id": manifest["id"],
            "version": manifest["version"],
            "name": shown("name", MAX_NAME_SHOWN) or manifest["id"],
            "description": shown("description", MAX_DESCRIPTION_SHOWN),
            "icon": manifest["icon"],
            "category": label(
                f"categories.{manifest['category']}", manifest["category"]
            ),
            "author": shown_text(manifest["author"], MAX_NAME_SHOWN),
            "builtin": package.builtin,
            **package.origin.as_dict(),
            "preview": package.preview,
            "layout": manifest["layout"],
            "sources": manifest["sources"],
            "options": manifest["options"],
        }


DEFAULT_REGISTRY: Final = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY)
