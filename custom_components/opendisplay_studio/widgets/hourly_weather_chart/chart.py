"""Where the parts of the chart go in the frame."""

from __future__ import annotations

from dataclasses import dataclass, replace
from itertools import pairwise
from typing import Final

from custom_components.opendisplay_studio.sdk import (
    Box,
    WidgetContext,
    clamp,
    line_height,
    text_width,
)
from custom_components.opendisplay_studio.sdk.charts import (
    full_hours,
    hour_label,
)
from custom_components.opendisplay_studio.widgets.hourly_weather_chart.forecast import (
    Forecast,
    Rain,
)
from custom_components.opendisplay_studio.widgets.hourly_weather_chart.scale import (
    temperature_scale,
)

MIN_TEXT: Final = 10
MAX_TEXT: Final = 22
# The part of the height that the rain gets, below the temperature.
RAIN_SHARE: Final = 0.35
# How many steps the scale of the temperature has at most, in a low and a high chart.
FEW_STEPS: Final = 3
MANY_STEPS: Final = 4
# An hour is written every so many hours: the first of these at which they are few and
# do not touch.
HOURS_BETWEEN: Final = (1, 2, 3, 4, 6, 12, 24)
MOST_HOURS_WRITTEN: Final = 9
# The length of the marks at the hours that are written.
MARK: Final = 3
# A frame smaller than this has a chart without labels, or no chart at all.
MIN_WIDTH_WITH_LABELS: Final = 60
MIN_LINES_WITH_LABELS: Final = 5
MIN_CHART: Final = 12


@dataclass(frozen=True, slots=True)
class Content:
    """What is shown. `rain` is None when it is not known or not wanted."""

    forecast: Forecast
    rain: Rain | None
    wants_rain: bool


@dataclass(frozen=True, slots=True)
class Chart:
    """The curve above the bars. An hour has the same column in both."""

    content: Content
    curve: Box | None
    bars: Box | None
    # The temperatures of the scale, the lowest first.
    temperatures: list[int]
    # The frame without its padding, and 0 as the size when there are no labels.
    inner: Box
    text_size: int

    @property
    def parts(self) -> list[Box]:
        """Return the parts there are, from top to bottom."""
        return [part for part in (self.curve, self.bars) if part is not None]

    def x_of(self, moment: float) -> int:
        """Return the column of a moment."""
        forecast, part = self.content.forecast, self.parts[0]
        share = (moment - forecast.start) / (forecast.end - forecast.start)
        return round(part.x + share * (part.width - 1))

    def y_of(self, temperature: float) -> int:
        """Return the row of a temperature."""
        lowest, highest = self.temperatures[0], self.temperatures[-1]
        return row_in(self.parts[0], (temperature - lowest) / (highest - lowest))


def row_in(part: Box, share: float) -> int:
    """Return a row of a part of the chart: its lowest at 0, its highest at 1."""
    return round(part.bottom - 1 - share * (part.height - 1))


def _split(content: Content, area: Box, gap: int) -> tuple[Box | None, Box | None]:
    """Return the room for the curve and for the bars; the one that is alone has all."""
    if not content.wants_rain:
        return area, None
    if not content.forecast.temperatures:
        return None, area
    height = round((area.height - gap) * RAIN_SHARE)
    curve = replace(area, height=area.height - gap - height)
    return curve, Box(area.x, area.bottom - height, area.width, height)


def _temperatures(content: Content, curve: Box | None, line: int) -> list[int]:
    if curve is None:
        return []
    known = content.forecast.temperatures
    most = MANY_STEPS if curve.height > MANY_STEPS * line else FEW_STEPS
    return temperature_scale(min(known), max(known), most)


def _with_labels(content: Content, inner: Box) -> Chart | None:
    """Return the chart with its scale on the left and the hours below it."""
    size = clamp(min(inner.height // 13, inner.width // 24), MIN_TEXT, MAX_TEXT)
    line = line_height(size)
    if inner.height < MIN_LINES_WITH_LABELS * line:
        return None
    # Half of the highest label is above the chart.
    top, below = line // 2, MARK + 1 + line
    area = replace(inner, y=inner.y + top, height=inner.height - top - below)
    gap = line + inner.height // 24
    curve, bars = _split(content, area, gap)
    temperatures = _temperatures(content, curve, line)
    labels = [temperature_label(value) for value in temperatures]
    if content.rain is not None and content.rain.label:
        labels.append(content.rain.label)
    left = max((text_width(label, size) for label in labels), default=0) + size // 2
    if inner.width - left < MIN_WIDTH_WITH_LABELS:
        return None
    area = replace(area, x=area.x + left, width=area.width - left)
    curve, bars = _split(content, area, gap)
    return Chart(content, curve, bars, temperatures, inner, size)


def chart_of(content: Content, inner: Box) -> Chart | None:
    """Return the chart for a frame, without labels in a tiny one, None in a smaller."""
    chart = _with_labels(content, inner)
    if chart is not None or min(inner.width, inner.height) < MIN_CHART:
        return chart
    curve, bars = _split(content, inner, MARK)
    temperatures = _temperatures(content, curve, inner.height)
    return Chart(content, curve, bars, temperatures, inner, text_size=0)


def temperature_label(value: int) -> str:
    """Return a temperature of the scale as it is written."""
    return f"{value}°"


def _span(x: int, label: str, size: int) -> tuple[int, int]:
    """Return where a label with its middle at `x` begins and ends."""
    width = text_width(label, size)
    return x - width // 2, x - width // 2 + width


def written_hours(context: WidgetContext, chart: Chart) -> list[tuple[int, str]]:
    """Return the column and the label of each hour that is written below the chart."""
    forecast, inner, size = chart.content.forecast, chart.inner, chart.text_size
    hours = full_hours(forecast.start, forecast.end, context.now.tzinfo)
    for between in HOURS_BETWEEN:
        marks = [
            (chart.x_of(hour.moment), hour_label(context, hour))
            for hour in hours
            if hour.is_written(between)
        ]
        spans = [(*_span(x, label, size), (x, label)) for x, label in marks]
        inside = [
            span for span in spans if span[0] >= inner.x and span[1] <= inner.right
        ]
        is_free = all(
            after[0] - before[1] >= size // 2 for before, after in pairwise(inside)
        )
        if is_free and len(inside) <= MOST_HOURS_WRITTEN:
            return [mark for *_, mark in inside]
    return []
