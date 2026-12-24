"""
The web addresses a dashboard loads, so an import can name them before it happens.

Studio and the renderer load only what an Image element points to. An Inklet draws
Images too, from an address in its options or sources, so every text in there with a web
address counts. An address that the code of an Inklet puts together itself cannot be
found here.

Nothing is loaded or evaluated: a template is listed as it is written.
"""

from __future__ import annotations

import re
from collections.abc import Collection, Iterator
from typing import Any, Final

from .images import is_web_address

IMAGE_TYPE: Final = "dlimg"
IMAGE_FIELD: Final = "url"
# An Inklet may do anything with the text of an option, so an address counts wherever it
# is in the text and however it is spelled.
ADDRESS_IN_TEXT: Final = re.compile(r"https?://", re.IGNORECASE)
TEMPLATE_MARKS: Final = ("{{", "{%")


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
        (text, any(mark in text for mark in TEMPLATE_MARKS))
        for text in _texts([widget["options"], widget["sources"]])
        if ADDRESS_IN_TEXT.search(text)
    ]


def web_addresses(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Return each address of validated elements once, in the order of the elements.

    `images` and `widgets` name the elements that use it.
    """
    found: dict[str, dict[str, Any]] = {}

    def note(address: str, *, template: bool, users: str, name: str) -> None:
        entry = found.setdefault(
            address,
            {"address": address, "template": False, "images": [], "widgets": []},
        )
        entry["template"] = entry["template"] or template
        if name not in entry[users]:
            entry[users].append(name)

    def walk(level: list[dict[str, Any]]) -> None:
        for item in level:
            if item["kind"] == "primitive":
                for address, template in _image_sources(item):
                    note(address, template=template, users="images", name=item["name"])
            elif item["kind"] == "widget":
                for address, template in _widget_sources(item):
                    note(address, template=template, users="widgets", name=item["name"])
            walk(item.get("children", []))

    walk(items)
    return list(found.values())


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
