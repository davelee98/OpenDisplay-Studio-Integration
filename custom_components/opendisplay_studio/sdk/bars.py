"""Bars that are filled as far as a value is along a scale."""

from __future__ import annotations

from collections.abc import Sequence
from math import isfinite
from typing import Any, Final

from .fitting import line_width
from .look import Look
from .ranges import Span, with_length
from .readings import number_of

FULL: Final = 100
# How thick a bar in a line of text is, as a share of the size of the text.
BAR_HEIGHT_SHARE: Final = 0.6
# A narrower list has no room for bars beside its names and values.
MIN_WIDTH_WITH_BARS: Final = 120


def _share(value: float, scale: tuple[float, float]) -> int:
    """Return how far a value is along a scale, in whole percent as a bar stores it."""
    low, high = with_length(*scale)
    reach = min(1.0, max(0.0, (value - low) / (high - low)))
    return round(FULL * reach)


def bar_share(state: str, scale: tuple[float, float]) -> int | None:
    """
    Return how full the bar of a state is in percent, None when it is not a number.

    A value outside the scale leaves the bar empty or fills it.
    """
    number = number_of(state)
    if number is None or not isfinite(number):
        return None
    return _share(number, scale)


def bar(look: Look, progress: int, *, color: str, **fields: Any) -> dict[str, Any]:
    """Return a bar that is filled to `progress` percent in one color, for `compose`."""
    return {
        "type": "progress_bar",
        "progress": progress,
        "fill": color,
        # Without a frame nobody knows the color behind the bar.
        "background": look.paper if look.framed else None,
        "outline": look.ink,
        **fields,
    }


def colored_bar(
    look: Look,
    value: float,
    scale: tuple[float, float],
    spans: Sequence[Span],
    *,
    direction: str = "right",
    **fields: Any,
) -> dict[str, Any]:
    """
    Return a bar up to `value` in the color of each range it passes, for `compose`.

    What lies before the first range is in ink. `fields` are those of the whole bar,
    such as its size.
    """
    progress = _share(value, scale)
    parts = [(progress, look.ink)]
    for span in spans:
        first = _share(span.first, scale)
        if first >= progress:
            break
        parts[-1] = (first, parts[-1][1])
        parts.append((progress, span.color))
    drawn = [part for part in parts if part[0] > 0] or parts[:1]
    # The whole length first, and each shorter part over it.
    bars = [
        bar(look, end, color=color, direction=direction)
        for end, color in reversed(drawn)
    ]
    for shorter in bars[1:]:
        shorter["background"] = None
    return {"type": "stack", **fields, "children": bars}


def bar_text_width(value: str, size: int) -> int:
    """
    Return the width in which a text beside a bar is whole and on one line.

    A unit such as µg/m³ in IBM Plex Mono needs a pixel more than `line_width` has.
    """
    return line_width(value, size) + 1
