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


def _texts(value: object) -> Iterator[str]:
    """Yield every text in the settings of an Inklet, which can have any shape."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for key, entry in value.items():
            yield key
            yield from _texts(entry)
    elif isinstance(value, list):
        for entry in value:
            yield from _texts(entry)


def _widget_sources(item: dict[str, Any]) -> list[tuple[str, bool]]:
    widget = item["widget"]
    return [
        (text, has_template(text))
        for text in _texts([widget["options"], widget["sources"]])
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


def _users(items: list[dict[str, Any]]) -> Iterator[tuple[str, bool, str, str]]:
    """Yield each use of an address: whether it is a template, by what kind and name."""
    for item in every_item(items):
        if item["kind"] == "primitive":
            for address, template in _image_sources(item):
                yield address, template, "images", item["name"]
        elif item["kind"] == "widget":
            for address, template in _widget_sources(item):
                yield address, template, "widgets", item["name"]


def _uses_by_address(
    items: list[dict[str, Any]],
) -> dict[str, dict[tuple[str, bool], dict[str, None]]]:
    """
    Return the names of the elements that use each address, by kind and template.

    Too many addresses are refused.
    """
    found: dict[str, dict[tuple[str, bool], dict[str, None]]] = {}
    count = 0
    for address, template, users, name in _users(items):
        if address not in found:
            count += max(1, len(authorities_in_text(address)))
            if count > MAX_WEB_ADDRESSES:
                raise DashboardFileError(
                    "too_many_addresses",
                    f"The file has more than {MAX_WEB_ADDRESSES} web addresses",
                )
        found.setdefault(address, {}).setdefault((users, template), {})[name] = None
    return found


def addresses_by_id(items: list[dict[str, Any]]) -> dict[str, str]:
    """Return the addresses of validated elements by what they are chosen with."""
    return {address_id(address): address for address in _uses_by_address(items)}


def web_addresses(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Return each address of validated elements once, in the order of the elements.

    `images` and `widgets` name the elements that use it, `servers` whom it contacts.
    With `serverUnknown` that can be another server as well.
    """
    return [
        _described(address, uses) for address, uses in _uses_by_address(items).items()
    ]


def _described(
    address: str, uses: dict[tuple[str, bool], dict[str, None]]
) -> dict[str, Any]:
    names: dict[str, dict[str, None]] = {"images": {}, "widgets": {}}
    servers: dict[str, None] = {}
    unknown = False
    for (users, template), users_names in uses.items():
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
        "template": any(template for _, template in uses),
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
