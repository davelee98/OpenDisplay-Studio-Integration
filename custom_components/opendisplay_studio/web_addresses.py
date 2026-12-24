"""
The web addresses a dashboard loads, so an import can name them before it happens.

Studio and the renderer load only what an Image element points to. An Inklet draws
Images too, from an address in its options or sources, so every text in there with a web
address counts. An address that the code of an Inklet puts together itself cannot be
found here.

Nothing is loaded or evaluated: a template is listed as it is written.
"""

from __future__ import annotations

from collections.abc import Collection, Iterator
from dataclasses import dataclass, field
from hashlib import sha256
from typing import Any, Final

from .dashboard_files import DashboardFileError
from .images import is_web_address
from .items import every_item
from .web_servers import (
    ADDRESS_IN_TEXT,
    authorities_in_text,
    has_template,
    image_server,
    servers_in_text,
)

IMAGE_TYPE: Final = "dlimg"
IMAGE_FIELD: Final = "url"
# The most different addresses a file may have. Nobody can judge more of them, and every
# one takes time to read. An Inklet's text counts once for each address in it.
MAX_WEB_ADDRESSES: Final = 100
# How much of the hash of a setting's place names it; it only has to differ from others.
USE_LENGTH: Final = 16


class _LeftOut:
    """Stands for a part of an Inklet's settings that goes away."""


LEFT_OUT: Final = _LeftOut()


def _image_sources(item: dict[str, Any]) -> list[tuple[str, bool]]:
    """
    Return the addresses of an Image, each with whether it is a template.

    The address beside a template is not loaded, but it is as soon as someone removes
    the template, and nobody is asked then.
    """
    primitive = item["primitive"]
    if primitive["type"] != IMAGE_TYPE:
        return []
    sources = []
    template = item.get("expressions", {}).get(IMAGE_FIELD)
    if template is not None:
        sources.append((template, True))
    if is_web_address(primitive[IMAGE_FIELD]):
        sources.append((primitive[IMAGE_FIELD], False))
    return sources


def _inner_place(place: str, key: str) -> str:
    """Return a short name for a setting inside another, whose keys can be very long."""
    return sha256(f"{place}.{key}".encode()).hexdigest()[:USE_LENGTH]


def _texts(value: object, place: str) -> Iterator[tuple[str, str]]:
    """
    Yield every text in the settings of an Inklet, which can have any shape.

    Each comes with its place in them. The entries of a list have the same one, because
    they mean the same and can be moved.
    """
    if isinstance(value, str):
        yield value, place
    elif isinstance(value, dict):
        for key, entry in value.items():
            inner = _inner_place(place, key)
            yield key, inner
            yield from _texts(entry, inner)
    elif isinstance(value, list):
        for entry in value:
            yield from _texts(entry, place)


def _widget_sources(item: dict[str, Any]) -> list[tuple[str, str]]:
    """Return the texts of an Inklet with an address in them, and their places."""
    widget = item["widget"]
    return [
        (text, place)
        for part in ("options", "sources")
        for text, place in _texts(widget[part], _inner_place(widget["type"], part))
        if ADDRESS_IN_TEXT.search(text)
    ]


def address_id(address: str) -> str:
    """Return a short name for an address, which can be very long, to choose it by."""
    return sha256(address.encode()).hexdigest()


def leaving_out(item: dict[str, Any]) -> tuple[str, ...]:
    """Return the ids of the addresses an element is not imported without."""
    if item["kind"] != "primitive":
        return ()
    return tuple(address_id(address) for address, _ in _image_sources(item))


@dataclass(frozen=True, slots=True)
class _Use:
    """One use of an address by an element."""

    address: str
    template: bool
    # The kind of the element: `images` or `widgets`.
    users: str
    # The name of the element.
    name: str
    # What the address is used for.
    purpose: str


@dataclass(slots=True)
class _Uses:
    """Everything that uses one address."""

    # The names of the elements, by their kind and whether the address is a template.
    names: dict[tuple[str, bool], dict[str, None]] = field(default_factory=dict)
    purposes: dict[str, None] = field(default_factory=dict)

    def add(self, use: _Use) -> None:
        self.names.setdefault((use.users, use.template), {})[use.name] = None
        self.purposes[use.purpose] = None


def _each_use(items: list[dict[str, Any]]) -> Iterator[_Use]:
    for item in every_item(items):
        name = item["name"]
        if item["kind"] == "primitive":
            for address, template in _image_sources(item):
                purpose = "imageTemplate" if template else "image"
                yield _Use(address, template, "images", name, purpose)
        elif item["kind"] == "widget":
            for address, place in _widget_sources(item):
                purpose = f"widget:{place}"
                yield _Use(address, has_template(address), "widgets", name, purpose)


def _uses_by_address(items: list[dict[str, Any]]) -> dict[str, _Uses]:
    """Return what uses each address. Too many addresses are refused."""
    found: dict[str, _Uses] = {}
    count = 0
    for use in _each_use(items):
        address = use.address
        if address not in found:
            count += max(1, len(authorities_in_text(address)))
            if count > MAX_WEB_ADDRESSES:
                raise DashboardFileError(
                    "too_many_addresses",
                    f"The file has more than {MAX_WEB_ADDRESSES} web addresses",
                )
        found.setdefault(address, _Uses()).add(use)
    return found


def addresses_by_id(items: list[dict[str, Any]]) -> dict[str, str]:
    """Return the addresses of validated elements by what they are chosen with."""
    return {address_id(address): address for address in _uses_by_address(items)}


def address_uses(items: list[dict[str, Any]]) -> set[tuple[str, str]]:
    """Return each address of validated elements with each purpose it is used for."""
    return {
        (address, purpose)
        for address, uses in _uses_by_address(items).items()
        for purpose in uses.purposes
    }


def web_addresses(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Return each address of validated elements once, in the order of the elements.

    `images` and `widgets` name the elements that use it, `servers` whom it contacts.
    With `serverUnknown` that can be another server as well. `uses` tells what for:
    the same text can load something only as a template or in another setting.
    """
    return [
        _described(address, uses) for address, uses in _uses_by_address(items).items()
    ]


def _described(address: str, uses: _Uses) -> dict[str, Any]:
    names: dict[str, dict[str, None]] = {"images": {}, "widgets": {}}
    servers: dict[str, None] = {}
    unknown = False
    for (users, template), users_names in uses.names.items():
        names[users].update(users_names)
        contacted = (
            image_server(address, template=template)
            if users == "images"
            else servers_in_text(address)
        )
        servers.update(dict.fromkeys(contacted.names))
        unknown = unknown or contacted.unknown
    return {
        "id": address_id(address),
        "address": address,
        "servers": list(servers),
        "serverUnknown": unknown,
        "template": any(template for _, template in uses.names),
        "uses": list(uses.purposes),
        **{users: list(found) for users, found in names.items()},
    }


def _without(value: Any, left_out: Collection[str]) -> Any:
    """Return settings of an Inklet without the entries that are a left-out text."""
    if isinstance(value, str):
        return LEFT_OUT if value in left_out else value
    if isinstance(value, dict):
        kept = {
            key: entry
            for key, old in value.items()
            if key not in left_out
            and (entry := _without(old, left_out)) is not LEFT_OUT
        }
        # A pick of a source is nothing without what it picks.
        return LEFT_OUT if "id" in value and "id" not in kept else kept
    if isinstance(value, list):
        entries = [_without(entry, left_out) for entry in value]
        return [entry for entry in entries if entry is not LEFT_OUT]
    return value


def without_web_addresses(
    items: list[dict[str, Any]], left_out: Collection[str]
) -> list[dict[str, Any]]:
    """Return the elements without some addresses and the Images that use them."""
    kept = []
    for item in items:
        if item["kind"] == "primitive":
            if any(address in left_out for address, _ in _image_sources(item)):
                continue
            kept.append(item)
        elif item["kind"] == "widget":
            widget = {
                **item["widget"],
                "options": _entries_without(item["widget"]["options"], left_out),
                "sources": _entries_without(item["widget"]["sources"], left_out),
            }
            kept.append({**item, "widget": widget})
        else:
            children = without_web_addresses(item["children"], left_out)
            kept.append({**item, "children": children})
    return kept


def _entries_without(
    settings: dict[str, Any], left_out: Collection[str]
) -> dict[str, Any]:
    """Return the settings themselves without the entries; they never go away whole."""
    entries = {key: _without(value, left_out) for key, value in settings.items()}
    return {
        key: value
        for key, value in entries.items()
        if key not in left_out and value is not LEFT_OUT
    }
