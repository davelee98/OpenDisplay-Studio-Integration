"""The groups that the user saved as templates, in a file of their own."""

from __future__ import annotations

import asyncio
from copy import deepcopy
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any, Final
from uuid import uuid4

from homeassistant.helpers.json import json_bytes
from homeassistant.helpers.storage import Store

from .const import DOMAIN, LOGGER
from .dashboard_import import Choices, read_group, reviewed_group_file
from .dashboard_usage import holds
from .dashboards import MAX_NAME_LENGTH
from .display_change import Installation
from .listeners import Listeners
from .primitives import DEFAULT_PRIMITIVES
from .stored_file import async_save_confirmed
from .validation import DashboardValidationError, string

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import CALLBACK_TYPE, HomeAssistant

    from .widgets import WidgetRegistry

# What a list shows of a template: id, name, width and height, or why it is broken.
type TemplateEntry = dict[str, Any]

TEMPLATES_KEY: Final = f"{DOMAIN}.group_templates"
TEMPLATES_VERSION: Final = 1
MAX_TEMPLATES: Final = 100
MAX_TEMPLATE_BYTES: Final = 500_000


class TemplateError(Exception):
    """A template cannot be saved or changed."""

    def __init__(self, code: str, message: str) -> None:
        """Keep the stable `code` the panel shows a message for."""
        super().__init__(message)
        self.code = code


def _checked_name(name: object) -> str:
    try:
        return string(name, "name", MAX_NAME_LENGTH)
    except DashboardValidationError as err:
        raise TemplateError("invalid_name", str(err)) from err


@dataclass(slots=True)
class _Record:
    """
    One template as the storage holds it, and what came of checking it.

    `stored` is written back exactly as it was read, also when it cannot be used.
    """

    stored: Any
    # The size of the group; None while the template is broken.
    size: tuple[int, int] | None = None
    error: str = ""

    def text(self, key: str) -> str:
        """Return a text of the stored record, or "" when it has none under `key`."""
        value = self.stored.get(key) if isinstance(self.stored, dict) else None
        return value if isinstance(value, str) else ""

    def entry(self, template_id: str) -> TemplateEntry:
        """Return what a list shows of the template."""
        entry = {"id": template_id, "name": self.text("name").strip()}
        if self.size is None:
            return {**entry, "error": self.error}
        width, height = self.size
        return {**entry, "width": width, "height": height}

    def check(self, template_id: str, installation: Installation) -> None:
        """Validate the stored group; one that fails is broken until it passes again."""
        self.size = None
        try:
            if self.text("id") != template_id:
                self.error = "id is missing or belongs to another template"
                return
            string(self.stored.get("name"), "name", MAX_NAME_LENGTH)
            _, design = read_group(self.stored.get("file"), installation)
        except (AttributeError, KeyError, TypeError, ValueError) as err:
            self.error = str(err)
            return
        [group] = design["items"]
        self.size = (group["width"], group["height"])
        self.error = ""


class GroupTemplates:
    """
    Keeps the group templates, one write at a time.

    Each has the file that the export of its group gives, so both are read and checked
    alike. A template that cannot be used is kept as it is until the user deletes it. A
    storage file that cannot be read is never written over.
    """

    def __init__(self, hass: HomeAssistant, registry: WidgetRegistry) -> None:
        """Know no template."""
        self._hass = hass
        self._registry = registry
        self._store: Store[dict[str, Any]] = Store(
            hass, TEMPLATES_VERSION, TEMPLATES_KEY, atomic_writes=True
        )
        # What the storage holds; whatever is there besides the templates is kept.
        self._data: dict[str, Any] = {}
        self._records: dict[str, _Record] = {}
        self._is_readable = True
        self._lock = asyncio.Lock()
        self._listeners = Listeners[()]("Could not tell of changed group templates")

    def async_listen(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` after each change, and return what stops this."""
        return self._listeners.add(listener)

    @property
    def is_readable(self) -> bool:
        """Whether the file could be read. If not, no template can be saved."""
        return self._is_readable

    async def async_load(self) -> None:
        """Read what was stored."""
        try:
            data = await self._store.async_load()
        except Exception as err:  # noqa: BLE001 - whatever is wrong with the file
            self._give_up(str(err))
            return
        if data is None:
            return
        if not isinstance(data, dict) or not isinstance(data.get("templates"), list):
            self._give_up("it has no templates")
            return
        self._data = data
        for value in data["templates"]:
            record = _Record(value)
            template_id = record.text("id")
            if not template_id or template_id in self._records:
                # Nothing else can name this record.
                template_id = str(uuid4())
            self._records[template_id] = record
        self.revalidate(self._registry)

    def _give_up(self, reason: str) -> None:
        self._is_readable = False
        LOGGER.error(
            "Could not read the group templates. They are kept as they are: %s", reason
        )

    def revalidate(self, registry: WidgetRegistry) -> None:
        """Check every stored template against `registry`, used from now on."""
        self._registry = registry
        installation = self._installation(registry)
        for template_id, record in self._records.items():
            record.check(template_id, installation)
            if record.size is None:
                LOGGER.warning(
                    "Group template %s cannot be used and is kept unchanged: %s",
                    template_id,
                    record.error,
                )
        self._listeners.tell()

    def unusable_with(self, registry: WidgetRegistry) -> list[dict[str, str]]:
        """
        Return the id and name of what can be used now, but not with `registry`.

        Nothing changes. This can run beside the event loop, because a record is
        replaced and not edited.
        """
        installation = self._installation(registry)
        unusable: list[dict[str, str]] = []
        for template_id, record in tuple(self._records.items()):
            # Not a copy, for the same reasons as with the dashboards.
            checked = _Record(record.stored)
            checked.check(template_id, installation)
            if record.size is not None and checked.size is None:
                name = record.text("name").strip()
                unusable.append({"id": template_id, "name": name})
        return sorted(unusable, key=lambda entry: entry["name"].casefold())

    def with_value(
        self, is_it: Callable[[object], bool], *, usable_only: bool = False
    ) -> list[dict[str, str]]:
        """Return the id and name of every template with such a value anywhere in it."""
        found = [
            {"id": template_id, "name": record.text("name").strip()}
            for template_id, record in self._records.items()
            if (record.size is not None or not usable_only)
            and holds(record.stored, is_it)
        ]
        return sorted(found, key=lambda entry: entry["name"].casefold())

    def _installation(self, registry: WidgetRegistry) -> Installation:
        """Return what a check needs. A missing font is told when one is inserted."""
        return Installation(registry, DEFAULT_PRIMITIVES, ())

    def list(self) -> list[TemplateEntry]:
        """Return what identifies each template, by name, the broken ones too."""
        entries = [record.entry(key) for key, record in self._records.items()]
        return sorted(entries, key=lambda entry: entry["name"].casefold())

    def file(self, template_id: str) -> dict[str, Any] | None:
        """
        Return the file of a template with its name, or raise `KeyError`.

        Without one that can be used, return None.
        """
        record = self._records[template_id]
        if record.size is None:
            return None
        file: dict[str, Any] = deepcopy(record.stored["file"])
        file["group"]["name"] = record.text("name").strip()
        return {**file, "exportedAt": datetime.now(UTC).isoformat()}

    def stored(self, template_id: str) -> Any:
        """Return a template exactly as it is stored, or raise `KeyError`."""
        return deepcopy(self._records[template_id].stored)

    async def async_save(
        self, name: str, file: object, choices: Choices, installation: Installation
    ) -> TemplateEntry:
        """
        Store the group of a file, with what the user chose in its review.

        It stays on the display it was made for, so the colors chosen for the open
        dashboard do not matter.
        """
        async with self._lock:
            self._check_readable()
            if len(self._records) >= MAX_TEMPLATES:
                message = f"there can be at most {MAX_TEMPLATES} templates"
                raise TemplateError("too_many_templates", message)
            name = self._free_name(name)
            reviewed = reviewed_group_file(file, choices, installation)
            if len(json_bytes(reviewed)) > MAX_TEMPLATE_BYTES:
                message = f"a template can have at most {MAX_TEMPLATE_BYTES} bytes"
                raise TemplateError("template_too_large", message)
            now = datetime.now(UTC).isoformat()
            template_id = str(uuid4())
            return await self._async_put(
                template_id,
                {
                    "id": template_id,
                    "name": name,
                    "createdAt": now,
                    "updatedAt": now,
                    "file": reviewed,
                },
            )

    async def async_rename(self, template_id: str, name: str) -> TemplateEntry:
        """Give a template that can be used another name."""
        async with self._lock:
            record = self._records[template_id]
            if record.size is None:
                message = "a template that cannot be used is kept as it is"
                raise TemplateError("template_broken", message)
            name = self._free_name(name, template_id)
            now = datetime.now(UTC).isoformat()
            return await self._async_put(
                template_id, {**record.stored, "name": name, "updatedAt": now}
            )

    async def async_delete(self, template_id: str) -> None:
        """Remove a template. What was inserted from it stays in its dashboards."""
        async with self._lock:
            records = self._records.copy()
            del records[template_id]
            await self._async_save(records)

    def _check_readable(self) -> None:
        if not self._is_readable:
            message = "the file with the group templates could not be read"
            raise TemplateError("templates_unreadable", message)

    def _free_name(self, name: str, own_id: str = "") -> str:
        """Return a checked name, or refuse one that another template has."""
        checked = _checked_name(name)
        taken = {
            record.text("name").strip().casefold()
            for template_id, record in self._records.items()
            if template_id != own_id
        }
        if checked.casefold() in taken:
            raise TemplateError("name_exists", f"there is a template named {checked}")
        return checked

    async def _async_put(
        self, template_id: str, stored: dict[str, Any]
    ) -> TemplateEntry:
        record = _Record(stored)
        record.check(template_id, self._installation(self._registry))
        await self._async_save({**self._records, template_id: record})
        return record.entry(template_id)

    async def _async_save(self, records: dict[str, _Record]) -> None:
        """Publish changes only after reading them back under the same write lock."""
        data = {
            **self._data,
            "templates": [record.stored for record in records.values()],
        }
        await async_save_confirmed(self._hass, self._store, data, "group templates")
        self._data = data
        self._records = records
        self._listeners.tell()
