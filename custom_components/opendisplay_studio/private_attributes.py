"""Which attributes of entities Studio never shows by themselves, because of secrets."""

from __future__ import annotations

from typing import Final

# They hold a secret that opens a picture, and they change by themselves.
HIDDEN_ATTRIBUTES: Final = frozenset(
    {"access_token", "entity_picture", "entity_picture_local"}
)
# Signs of an address. Many hold a secret in their path or their query, under any name:
# the stream that a speaker plays, or the video of a doorbell. Nobody can tell which, so
# harmless ones count too. A dashboard is exported, and anybody can see a picture.
_ADDRESS_SIGNS: Final = ("://", "/api/", "authsig=", "token=")


def is_address(text: str) -> bool:
    """Return whether a text is, or contains, an address that may hold a secret."""
    lowered = text.lower()
    return any(sign in lowered for sign in _ADDRESS_SIGNS)


def without_addresses(value: object) -> object:
    """Return a value of an attribute with None for each address in it."""
    if isinstance(value, str):
        return None if is_address(value) else value
    if isinstance(value, dict):
        return {key: without_addresses(entry) for key, entry in value.items()}
    if isinstance(value, list | tuple):
        return [without_addresses(entry) for entry in value]
    return value
