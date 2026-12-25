"""Recorded steps and the line pattern for each position in the legend."""

from collections.abc import Iterator
from dataclasses import dataclass, field
from itertools import pairwise
from math import isfinite
from typing import Any

from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    line,
    number_text,
)
from custom_components.opendisplay_studio.sdk.charts import HOURS, BarWindow
from custom_components.opendisplay_studio.widgets.history_chart.bars import (
    Period,
    Point,
    amounts_by_period,
)

type Run = list[tuple[float, float]]


@dataclass(frozen=True, slots=True)
class Series:
    """One pick, even when the recorder returned nothing for it."""

    index: int
    name: str
    reading: str
    color: str
    unit: str
    missing: bool
    # Whether the history could not be read and there is no older one.
    failed: bool
    runs: list[Run]
    # Whether it is drawn as bars, and what it counted in each period that is known.
    is_meter: bool = False
    amounts: dict[int, float] = field(default_factory=dict)

    @property
    def values(self) -> list[float]:
        """Return all that needs a place on the scale."""
        return [value for run in self.runs for _, value in run] + list(
            self.amounts.values()
        )

    def strokes(self, points: list[Point], width: int) -> Iterator[dict[str, Any]]:
        """Continue the pattern even when a step is shorter than a dash."""
        period = (0, 7, 3, 9)[self.index] * width
        distance = 0
        for start, end in pairwise(points):
            length = abs(end[0] - start[0]) + abs(end[1] - start[1])
            if not length:
                continue
            if not period:
                yield line(start, end, width=width, color=self.color)
            else:
                dash = 1 if self.index == 2 else 4 * width
                yield from self._dashes(start, end, width, (distance, period, dash))
                if self.index == 3:
                    yield from self._dashes(
                        start, end, width, (distance - 6 * width, period, 1)
                    )
            distance += length
        if not distance:
            yield line(points[0], points[0], width=width, color=self.color)

    def _dashes(
        self, start: Point, end: Point, width: int, pattern: tuple[int, int, int]
    ) -> Iterator[dict[str, Any]]:
        """Finish a partial dash, then let the renderer repeat the complete pattern."""
        distance, period, dash = pattern
        dx, dy = end[0] - start[0], end[1] - start[1]
        length = abs(dx) + abs(dy)

        def at(offset: int) -> Point:
            return start[0] + dx * offset // length, start[1] + dy * offset // length

        phase = distance % period
        if 0 < phase <= dash:
            yield line(
                start, at(min(length, dash - phase)), width=width, color=self.color
            )
        first = (-phase) % period
        if first <= length:
            yield {
                **line(at(first), end, width=width, color=self.color),
                "dashed": True,
                "dash_length": dash,
                "space_length": period - dash,
            }


def _runs(data: dict[str, Any], start: float, end: float, *, extend: bool) -> list[Run]:
    """Clip to the visible window, holding a value until the last successful read."""
    result = []
    runs = data.get("runs", [])
    for index, run in enumerate(runs):
        visible: Run = []
        for point in run:
            moment = point["datetime"].timestamp()
            value = point["value"]
            if not isfinite(value):
                if visible:
                    result.append(visible)
                visible = []
                continue
            if moment > end:
                break
            if moment <= start:
                visible = []
            visible.append((moment, value))
        if not visible:
            continue
        if extend and index == len(runs) - 1:
            visible.append((end, visible[-1][1]))
        if visible[-1][0] >= start:
            visible[0] = (max(start, visible[0][0]), visible[0][1])
            result.append(visible)
    return result


def _reading(context: WidgetContext, data: dict[str, Any], runs: list[Run]) -> str:
    """Return what the legend says after the name."""
    is_long = context.options["span"] != HOURS
    if not data.get("available", False) or "runs" not in data:
        return context.t("unavailable")
    if not runs and not is_long:
        return context.t("unavailable")
    if not runs:
        return context.t("no_statistics")
    # The end of a long curve is the value of a whole day, week or month, not of now.
    value = data["state"] if is_long else f"{runs[-1][-1][1]:g}"
    unit = data.get("state_unit", data.get("unit", ""))
    return f"{number_text(value, context.language)} {unit}".strip()


def _meter_reading(
    context: WidgetContext,
    data: dict[str, Any],
    window: BarWindow,
    amounts: dict[int, float],
) -> str:
    """Return what one bar means, such as "kWh per day"."""
    if not amounts:
        return context.t("no_statistics")
    unit = " ".join(data.get("unit", "").split())
    return f"{unit} {context.t(f'per_{window.period}')}".strip()


def series_of(
    context: WidgetContext, look: Look, start: float, window: BarWindow | None
) -> list[Series]:
    """Match each source to its own reading, color and history."""
    periods: list[Period] = window.periods() if window else []
    result = []
    picks = context.sources["entities"]
    old = context.old_data.get("entities", [None] * len(picks))
    for index, (pick, data) in enumerate(
        zip(picks, context.data["entities"], strict=True)
    ):
        unit = data.get("unit", "")
        available = data.get("available", False)
        read = old[index]
        end = context.now.timestamp()
        if read is not None:
            end = min(end, read.timestamp())
        runs = _runs(
            data,
            start,
            end,
            extend=available or read is not None,
        )
        is_meter = window is not None and "amounts" in data
        amounts = amounts_by_period(data["amounts"], periods) if is_meter else {}
        reading = (
            _meter_reading(context, data, window, amounts)
            if window and is_meter
            else _reading(context, data, runs)
        )
        color = look.highlight(pick.get("color") or look.ink, context.display)
        result.append(
            Series(
                index,
                pick.get("label") or data["name"],
                reading,
                color,
                unit,
                data.get("missing", False),
                "runs" not in data,
                runs,
                is_meter,
                amounts,
            )
        )
    return result
