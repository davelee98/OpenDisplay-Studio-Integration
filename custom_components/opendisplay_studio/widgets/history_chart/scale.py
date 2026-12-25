"""The area of the chart, and the numbers beside it for each unit."""

from dataclasses import dataclass
from math import isfinite
from typing import Any

from custom_components.opendisplay_studio.sdk import (
    Box,
    WidgetContext,
    limit_of,
    number_text,
    text_width,
)
from custom_components.opendisplay_studio.sdk.charts import decimal_scale


@dataclass(frozen=True, slots=True)
class Scale:
    """The numbers beside the chart for one unit."""

    unit: str
    ticks: list[float]

    def label(self, value: float, size: int, room: int, language: str) -> str:
        """Keep the value whole even when a long unit has to go."""
        # Without hundredths in the steps there are none in any label.
        decimals = 1 if all(round(t, 1) == round(t, 2) for t in self.ticks) else 2
        written = f"{value:.{decimals}f}".removesuffix("." + "0" * decimals)
        number = number_text(written, language)
        label = number + " ".join(self.unit.split())
        if text_width(label, size) <= room:
            return label
        if text_width(number, size) <= room:
            return number
        compact = number_text(f"{value:g}", language)
        return compact if text_width(compact, size) <= room else ""


@dataclass(frozen=True, slots=True)
class Chart:
    """The part of the frame shared by both vertical scales."""

    area: Box
    start: float
    end: float
    size: int
    label_width: int
    language: str
    # How wide the lines are.
    stroke: int

    def x(self, moment: float) -> int:
        """Return the column at an instant, independent of local clock changes."""
        return self.area.x + round(
            (self.area.width - 1) * (moment - self.start) / (self.end - self.start)
        )

    def y(self, value: float, scale: Scale) -> int:
        """Return the row for this value on its unit's scale."""
        ticks = scale.ticks
        span = ticks[-1] - ticks[0]
        if isfinite(span):
            share = (value - ticks[0]) / span
        else:
            # Large values of opposite signs can overflow only when subtracted.
            share = (value / 2 - ticks[0] / 2) / (ticks[-1] / 2 - ticks[0] / 2)
        return self.area.bottom - 1 - round((self.area.height - 1) * share)


def _limits(
    values: list[float], options: dict[str, Any], *, has_bars: bool
) -> tuple[float, float]:
    low, high = min(values), max(values)
    lower, upper = limit_of(options, "low"), limit_of(options, "high")
    if lower is not None and isfinite(lower):
        low = min(low, lower)
    if upper is not None and isfinite(upper):
        high = max(high, upper)
    if has_bars:
        # The height of a bar can only be compared when it starts at zero.
        low, high = min(low, 0.0), max(high, 0.0)
        if low == high:
            high = 1.0
    return low, high


def scales_of(
    groups: dict[str, list[float]],
    bar_units: set[str],
    context: WidgetContext,
    steps: int,
) -> dict[str, Scale]:
    """Return a scale for each unit, without ticks when it has no values."""
    limits = {
        unit: _limits(values, context.options, has_bars=unit in bar_units)
        for unit, values in groups.items()
        if values
    }
    if len(bar_units) > 1 and min(low for low, _ in limits.values()) < 0:
        # All bars then hang from, or stand on, the same line.
        for unit, (low, high) in limits.items():
            farthest = max(-low, high)
            limits[unit] = (-farthest, farthest)
    return {
        unit: Scale(
            unit,
            decimal_scale(*limits[unit], steps, 2 if unit in bar_units else 1)
            if unit in limits
            else [],
        )
        for unit in groups
    }
