"""
Check what the renderer of an Inklet returned before Studio works with it.

Only what Studio itself relies on is checked. Whether an element can be drawn is up to
the ODL renderer, see `contained_drawing.py`.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

import yaml  # type: ignore[import-untyped]
from homeassistant.util import dt as dt_util

from .debug_grid import DEBUG_GRID, grid_elements
from .flatten import X_KEYS, Y_KEYS
from .history import DEFAULT_DURATION


class InvalidElementsError(ValueError):
    """An Inklet returned something that is not a list of ODL elements."""


def check_elements(rendered: list[Any]) -> None:
    """Raise `InvalidElementsError` or another error unless Studio can use the list."""
    for position, element in enumerate(rendered, start=1):
        if not isinstance(element, dict):
            message = f"entry {position} is not an ODL element but {_kind(element)}"
            raise InvalidElementsError(message)
        if not isinstance(element.get("type"), str):
            message = f"entry {position} has no type"
            raise InvalidElementsError(message)
        _check_positions(element)
        for key, value in element.items():
            _check_plain(key, element["type"], key)
            _check_plain(value, element["type"], key)
        _check_sources(element)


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


def _check_plain(value: object, element_type: str, key: object) -> None:
    """Refuse values that the Code view cannot write as YAML, such as an enum."""
    if type(value) not in yaml.SafeDumper.yaml_representers:
        message = f"{element_type}: {key} has a value of the type {_kind(value)}"
        raise InvalidElementsError(message)
    if isinstance(value, dict):
        for inner_key, inner in value.items():
            _check_plain(inner_key, element_type, key)
            _check_plain(inner, element_type, key)
    elif isinstance(value, list | tuple):
        for inner in value:
            _check_plain(inner, element_type, key)


def _check_sources(element: dict[str, Any]) -> None:
    """Check what Studio reads of an element before the ODL renderer sees it."""
    if element["type"] == "dlimg" and "url" not in element:
        raise InvalidElementsError("dlimg: url is missing")
    if element["type"] == "plot":
        entities = [series["entity"] for series in element["data"]]
        if not all(isinstance(entity, str) for entity in entities):
            raise InvalidElementsError("plot: entity must be a text")
        # The start of the history must be a date.
        _ = dt_util.utcnow() - timedelta(
            seconds=element.get("duration", DEFAULT_DURATION)
        )
    if element["type"] == DEBUG_GRID:
        grid_elements(element, 1, 1)
