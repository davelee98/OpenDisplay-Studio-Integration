"""
Convert what a dashboard stores for a widget to the form of a newer version.

A package can have a `migrations.py` with `MIGRATIONS`, a dictionary from a version to
the function that brings `options` and `sources` into the form of that version.
"""

from __future__ import annotations

from collections.abc import Callable
from copy import deepcopy
from dataclasses import dataclass
from typing import Any, Final

import voluptuous as vol
from homeassistant.helpers.json import json_bytes
from homeassistant.util.json import json_loads

from custom_components.opendisplay_studio.item_failures import error_text

from .manifest import VERSION_PATTERN, package_version

MIGRATIONS_FILE: Final = "migrations.py"
MIGRATIONS_NAME: Final = "MIGRATIONS"

# The `options` and `sources` of one widget, as a dashboard stores them.
type WidgetConfig = dict[str, Any]


class MigrationsError(ValueError):
    """The `migrations.py` of a package does not follow the widget API."""


class MigrationFailedError(Exception):
    """A migration raised an error or returned something that is no config."""


@dataclass(frozen=True, slots=True)
class Migration:
    """The function that converts older configs to the form of `version`."""

    version: str
    convert: Callable[[WidgetConfig], object]


def version_order(version: str) -> tuple[Any, ...]:
    """
    Return a key that sorts versions the way semantic versioning does.

    A text that is no version comes before every version.
    """
    if VERSION_PATTERN.fullmatch(version) is None:
        return ()
    release, _, suffix = version.partition("-")
    numbers = tuple(int(number) for number in release.split("."))
    # A number comes before a word, and a version with a suffix before the one without.
    identifiers = tuple(
        (0, int(part), "") if part.isdecimal() else (1, 0, part)
        for part in suffix.split(".")
        if suffix
    )
    return numbers, not suffix, identifiers


def is_newer(version: str, other: str) -> bool:
    """Return whether `version` comes after `other`."""
    return version_order(version) > version_order(other)


def read_migrations(exported: object, installed: str) -> tuple[Migration, ...]:
    """Check the `MIGRATIONS` of a package and return them, the oldest first."""
    if not isinstance(exported, dict):
        message = (
            f"{MIGRATIONS_FILE} must export {MIGRATIONS_NAME}, "
            "a dictionary from a version to a function"
        )
        raise MigrationsError(message)
    for version, convert in exported.items():
        _check_migration(version, convert, installed)
    return tuple(
        Migration(version, exported[version])
        for version in sorted(exported, key=version_order)
    )


def _check_migration(version: object, convert: object, installed: str) -> None:
    where = f"{MIGRATIONS_FILE}: {MIGRATIONS_NAME}"
    try:
        version = package_version(version)
    except vol.Invalid as err:
        message = f"{where}: {version!r} {err}"
        raise MigrationsError(message) from err
    if not callable(convert):
        message = f"{where}: {version} must be a function"
        raise MigrationsError(message)
    if is_newer(version, installed):
        message = f"{where}: {version} is newer than the package, which is {installed}"
        raise MigrationsError(message)


def migrations_since(
    migrations: tuple[Migration, ...], stored: str
) -> tuple[Migration, ...]:
    """Return the migrations that a config of the version `stored` still needs."""
    return tuple(
        migration for migration in migrations if is_newer(migration.version, stored)
    )


def migrated(migrations: tuple[Migration, ...], config: WidgetConfig) -> WidgetConfig:
    """
    Return `config` in the form of the last migration.

    A migration may edit what it gets, so it only ever gets a copy: `config` can be the
    stored record of a dashboard. Raises `MigrationFailedError` with the error of the
    package as its cause.
    """
    result = deepcopy(config)
    for migration in migrations:
        try:
            result = _plain_config(migration.convert(result))
        # A migration can raise anything, also the panic of a library written in Rust.
        # It is not awaited, so no cancellation of Home Assistant can arrive here.
        except BaseException as err:
            message = f"the migration to {migration.version} failed: {error_text(err)}"
            raise MigrationFailedError(message) from err
    return result


def _plain_config(value: object) -> WidgetConfig:
    """
    Return a copy of what a migration returned, if Home Assistant can store and send it.

    One value that it cannot send would keep the panel from getting any dashboard. The
    copy shares nothing with the package, which could change its own objects later.
    """
    if (
        not isinstance(value, dict)
        or value.keys() != {"options", "sources"}
        or not all(isinstance(part, dict) for part in value.values())
    ):
        message = "it must return config, with options and sources"
        raise ValueError(message)
    plain = json_loads(json_bytes(value))
    # Some values are written as another one, such as a number that is none as null.
    if not isinstance(plain, dict) or plain != value:
        message = "it returned a value that a dashboard cannot store"
        raise ValueError(message)
    return plain
