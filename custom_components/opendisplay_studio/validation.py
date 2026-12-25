"""Field validators shared by dashboards and primitive definitions."""

from __future__ import annotations

import math
import re
from datetime import time
from typing import NoReturn

from custom_components.opendisplay_studio.palette import SUPPORTED_COLORS

MAX_TEXT_LENGTH = 4096
MAX_EXPRESSION_LENGTH = 2048
# Home Assistant cannot store or send JSON nested more than 254 levels deep, and one
# such dashboard would keep all the others from being stored.
MAX_NESTING = 200
MAX_ID_LENGTH = 64
# Not `\d`, which takes the digits of every script.
CLOCK_TIME = re.compile(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]")
COLORS = SUPPORTED_COLORS | {"accent", "transparent"}


class DashboardValidationError(ValueError):
    """A dashboard submitted by the frontend is invalid."""

    # What the panel knows this failure by. It is stable, unlike the message.
    code: str = "invalid_dashboard"
    # The field of Studio's own definitions that is wrong, when it is known.
    field: str | None = None
    # Whether the message says already which element is wrong.
    names_element: bool = False


class LayoutDoesNotFitError(DashboardValidationError):
    """
    The layout of a basic dashboard has too little room on the display.

    Its grid puts a widget too far outside, or sizes or splits leave a column, a row or
    a part of a region without a pixel, even where there is no widget.
    """

    code = "layout_does_not_fit"


class ModeIsFixedError(DashboardValidationError):
    """A basic dashboard cannot become an advanced one, and the other way round."""

    code = "mode_is_fixed"


def fail(message: str) -> NoReturn:
    """Reject the dashboard with a message naming the field."""
    raise DashboardValidationError(message)


def check_nesting(value: object, name: str = "a dashboard") -> None:
    """Refuse a value nested too deeply, before anything walks it recursively."""
    level = [value]
    for _ in range(MAX_NESTING):
        children: list[object] = []
        for entry in level:
            if isinstance(entry, dict):
                children.extend(entry.values())
            elif isinstance(entry, list):
                children.extend(entry)
        if not children:
            return
        level = children
    fail(f"{name} can be nested at most {MAX_NESTING} levels")


def reach(extent: int) -> tuple[int, int]:
    """
    Return how far a position may lie from the display along a side of `extent` pixels.

    An element may hang out of the display, as in the designer it is modelled on; ODL
    has no clipping and the renderer draws what lies inside. One side's length beyond
    each edge is far enough to place anything partly in view.
    """
    return -extent, 2 * extent


def size_limit(extent: int) -> int:
    """
    Return the largest size an element may have along a side of `extent` pixels.

    As far as it may reach beyond the display: an imported design made for a bigger
    display keeps its sizes, and the user moves and resizes it afterwards.
    """
    return 2 * extent


def integer(value: object, name: str, minimum: int, maximum: int) -> int:
    """Return `value` when it is an integer (not a bool) inside the range."""
    if isinstance(value, bool) or not isinstance(value, int):
        fail(f"{name} must be an integer")
    if not minimum <= value <= maximum:
        fail(f"{name} must be between {minimum} and {maximum}")
    return value


def box(value: object, width: int, height: int) -> dict[str, int]:
    """Return the frame of a widget when it may lie there on a display of this size."""
    if not isinstance(value, dict):
        fail("frame must be an object")
    return {
        "x": integer(value.get("x"), "frame.x", *reach(width)),
        "y": integer(value.get("y"), "frame.y", *reach(height)),
        "width": integer(value.get("width"), "frame.width", 1, size_limit(width)),
        "height": integer(value.get("height"), "frame.height", 1, size_limit(height)),
    }


def decimal(value: object, name: str, minimum: int, maximum: int) -> float:
    """Return `value` when it is a finite number (not a bool) inside the range."""
    if isinstance(value, bool) or not isinstance(value, int | float):
        fail(f"{name} must be a number")
    if not math.isfinite(value) or not minimum <= value <= maximum:
        fail(f"{name} must be between {minimum} and {maximum}")
    return value


ROTATIONS = (0, 90, 180, 270)
MAX_DEVICE_ID_LENGTH = 64


def rotation(value: object) -> int:
    """Return the clockwise turn, in degrees, a picture gets before it is sent."""
    if isinstance(value, bool) or value not in ROTATIONS:
        fail(f"display.rotation must be one of {', '.join(map(str, ROTATIONS))}")
    return int(value)


def device_id(value: object) -> str | None:
    """Return the id of the device a dashboard is sent to, or `None` for no device."""
    if value is None:
        return None
    return string(value, "display.deviceId", MAX_DEVICE_ID_LENGTH)


def string(value: object, name: str, maximum: int = MAX_TEXT_LENGTH) -> str:
    """Return `value` stripped, when it is a non-empty string of allowed length."""
    if not isinstance(value, str):
        fail(f"{name} must be a string")
    result = value.strip()
    if not result or len(result) > maximum:
        fail(f"{name} must contain 1-{maximum} characters")
    return result


def boolean(value: object, name: str) -> bool:
    """Return `value` when it is a bool."""
    if not isinstance(value, bool):
        fail(f"{name} must be a boolean")
    return value


def clock_time(value: object, name: str) -> time:
    """Return a time of the day, given as `HH:MM`."""
    if not isinstance(value, str) or CLOCK_TIME.fullmatch(value) is None:
        fail(f"{name} must be a time such as 22:00")
    return time.fromisoformat(value)


def color(value: object, name: str, *, allow_none: bool = False) -> str | None:
    """Return a supported colour name; `None` and "transparent" only if allowed."""
    if allow_none and (value is None or value == "transparent"):
        return None
    if not isinstance(value, str) or value not in COLORS - {"transparent"}:
        fail(f"{name} is not a supported palette color")
    return value


def is_expression(value: object) -> bool:
    """Return whether a value is a Home Assistant template (`{{ }}` or `{% %}`)."""
    return isinstance(value, str) and ("{{" in value or "{%" in value)


def expression(value: object, name: str) -> str:
    """Return a template unchanged; only its type and length are checked."""
    if not is_expression(value):
        fail(f"{name} must be a template ({{{{ … }}}} or {{% … %}})")
    assert isinstance(value, str)
    if len(value) > MAX_EXPRESSION_LENGTH:
        fail(f"{name} must be at most {MAX_EXPRESSION_LENGTH} characters")
    return value


def single_expression_body(value: str) -> str | None:
    """Return the inside of a lone `{{ ... }}` template, or None for anything else."""
    text = value.strip()
    if not (text.startswith("{{") and text.endswith("}}")):
        return None
    body = text[2:-2]
    if any(token in body for token in ("{{", "}}", "{%", "%}")):
        return None
    return body.strip()
