"""
Check and copy what the renderer of an Inklet returned before Studio works with it.

Only what Studio itself relies on is checked. Whether an element can be drawn is up to
the ODL renderer, see `contained_drawing.py`.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Any, Final

from homeassistant.util import dt as dt_util

from .debug_grid import DEBUG_GRID, grid_elements
from .flatten import X_KEYS, Y_KEYS
from .history import DEFAULT_DURATION

PLAIN_TYPES: Final = frozenset({str, int, float, bool, bytes, type(None)})
# Far more than a picture needs; without limits a small value could fill the memory.
MAX_VALUES: Final = 200_000
MAX_DEPTH: Final = 20
MAX_NUMBER: Final = 2**63 - 1


class InvalidElementsError(ValueError):
    """An Inklet returned something that is not a list of ODL elements."""


def checked_elements(rendered: list[Any]) -> list[dict[str, Any]]:
    """
    Return the elements as plain data of their own, or raise an error.

    Nothing an Inklet still holds can change the copy, and every value in it can be
    written as YAML for the Code view.
    """
    copier = _PlainCopier()
    elements = [
        _checked_element(position, element, copier)
        for position, element in enumerate(rendered, start=1)
    ]
    for element in elements:
        _check_positions(element)
        _check_sources(element)
    return elements


def _checked_element(
    position: int, element: object, copier: _PlainCopier
) -> dict[str, Any]:
    if not isinstance(element, dict):
        message = f"entry {position} is not an ODL element but {_kind(element)}"
        raise InvalidElementsError(message)
    element_type = element.get("type")
    if type(element_type) is not str:
        message = f"entry {position} has no type"
        raise InvalidElementsError(message)
    return {
        copier.copy(key, element_type): copier.copy(value, f"{element_type}: {key}")
        for key, value in element.items()
    }


class _PlainCopier:
    """Copy values, up to a limit for all of them together."""

    def __init__(self) -> None:
        self._count = 0

    def copy(self, value: Any, place: str, depth: int = 0) -> Any:
        """Return `value` with nothing in it but plain values, or raise an error."""
        self._count += 1
        if self._count > MAX_VALUES:
            message = f"{place} has too many values"
            raise InvalidElementsError(message)
        if depth > MAX_DEPTH:
            message = f"{place} is nested too deeply"
            raise InvalidElementsError(message)
        kind = type(value)
        if kind is dict:
            return {
                self.copy(key, place, depth + 1): self.copy(inner, place, depth + 1)
                for key, inner in value.items()
            }
        if kind in (list, tuple):
            return kind(self.copy(inner, place, depth + 1) for inner in value)
        if kind is int and abs(value) > MAX_NUMBER:
            message = f"{place} is too large a number"
            raise InvalidElementsError(message)
        if kind in (date, datetime, time):
            return str(value)
        if kind not in PLAIN_TYPES:
            message = f"{place} has a value of the type {_kind(value)}"
            raise InvalidElementsError(message)
        return value


def _kind(value: object) -> str:
    return type(value).__name__


def _is_number(value: object) -> bool:
    return isinstance(value, int | float)


def _check_positions(element: dict[str, Any]) -> None:
    for key in (*X_KEYS, *Y_KEYS):
        if key in element and not _is_number(element[key]):
            message = f"{element['type']}: {key} must be a number, not {element[key]!r}"
            raise InvalidElementsError(message)
    for point in element.get("points", ()):
        x, y = point
        if not _is_number(x) or not _is_number(y):
            message = f"{element['type']}: points must be pairs of numbers"
            raise InvalidElementsError(message)


def _check_sources(element: dict[str, Any]) -> None:
    """Check what Studio reads of an element before the ODL renderer sees it."""
    if element["type"] == "dlimg" and "url" not in element:
        raise InvalidElementsError("dlimg: url is missing")
    if element["type"] == "plot":
        entities = [series["entity"] for series in element["data"]]
        if not entities:
            raise InvalidElementsError("plot: data is empty")
        if not all(isinstance(entity, str) for entity in entities):
            raise InvalidElementsError("plot: entity must be a text")
        # The start of the history must be a date.
        _ = dt_util.utcnow() - timedelta(
            seconds=element.get("duration", DEFAULT_DURATION)
        )
    if element["type"] == DEBUG_GRID:
        grid_elements(element, 1, 1)
