"""Hourly weather chart: the temperature as a curve above the rain as bars."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime
from itertools import pairwise
from typing import Any, Final

from custom_components.opendisplay_studio.flatten import translate_elements
from custom_components.opendisplay_studio.sdk import (
    Box,
    Look,
    WidgetContext,
    clamp,
    compose,
    line_height,
    show_old_data,
    text_width,
)
from custom_components.opendisplay_studio.widgets.hourly_weather_chart.chart import (
    MARK,
    Chart,
    Content,
    chart_of,
    row_in,
    temperature_label,
    written_hours,
)
from custom_components.opendisplay_studio.widgets.hourly_weather_chart.forecast import (
    Forecast,
    forecast_of,
    rain_of,
)

# The curve is thicker in a higher chart: one pixel for so many. A line that is almost
# level loses up to a pixel, so with less than three it could look like the scale.
CURVE_SHARE: Final = 35
THINNEST_CURVE: Final = 3
THICKEST_CURVE: Final = 5


def _forecast(context: WidgetContext) -> Forecast | None:
    """Return the next hours of the forecast, None when there are none."""
    entries = context.data["weather"][0]["forecast"]
    return forecast_of(entries, context.now, int(context.options["hours"]))


def _content(context: WidgetContext, data: dict[str, Any]) -> Content | None:
    """Return what the forecast says about the next hours, None when that is nothing."""
    options = context.options
    forecast = _forecast(context)
    if forecast is None:
        return None
    wants_rain = options["rain"] != "none"
    rain = rain_of(
        forecast, options["rain"], data["precipitation_unit"], context.language
    )
    if rain is None and not forecast.temperatures:
        return None
    return Content(forecast, rain, wants_rain)


def _line(
    look: Look, start: tuple[int, int], end: tuple[int, int], **fields: Any
) -> dict[str, Any]:
    """Return a line from one point to another, one pixel wide unless told otherwise."""
    return {
        "type": "line",
        "x_start": start[0],
        "y_start": start[1],
        "x_end": end[0],
        "y_end": end[1],
        "fill": look.ink,
        "width": 1,
        **fields,
    }


def _dotted(look: Look, part: Box, y: int) -> dict[str, Any]:
    """Return a line across a part of the chart, light enough to draw on."""
    dots = {"dashed": True, "dash_length": 1, "space_length": 3}
    return _line(look, (part.x, y), (part.right - 1, y), **dots)


def _scale(look: Look, chart: Chart, part: Box, label: str, y: int) -> dict[str, Any]:
    """Return a label of a scale, to the left of the chart."""
    size = chart.text_size
    return look.text(label, size=size, x=part.x - size // 2, y=y, anchor="rm")


def _temperature_scale(look: Look, chart: Chart, part: Box) -> list[dict[str, Any]]:
    """Return a dotted line with a label at each round temperature."""
    shown = chart.temperatures
    if (part.height - 1) < line_height(chart.text_size) * (len(shown) - 1):
        shown = [shown[0], shown[-1]]
    elements: list[dict[str, Any]] = []
    for value in shown:
        y = chart.y_of(value)
        elements.append(_dotted(look, part, y))
        elements.append(_scale(look, chart, part, temperature_label(value), y))
    return elements


def _curve(look: Look, chart: Chart, part: Box) -> list[dict[str, Any]]:
    """Return the temperature as lines, and as a dot between two missing hours."""
    width = clamp(part.height // CURVE_SHARE, THINNEST_CURVE, THICKEST_CURVE)
    elements: list[dict[str, Any]] = []
    for curve in chart.content.forecast.curves:
        points = [(chart.x_of(moment), chart.y_of(value)) for moment, value in curve]
        elements += [_line(look, *pair, width=width) for pair in pairwise(points)]
        if len(points) == 1:
            x, y = points[0]
            dot = {"type": "circle", "x": x, "y": y, "radius": width}
            elements.append({**dot, "fill": look.ink, "outline": look.ink})
    return elements


def _bar(part: Box, left: int, right: int, share: float, color: str) -> dict[str, Any]:
    """Return the bar of one hour, at least one pixel high and wide."""
    # The next bar starts at `right`; one free pixel shows that they are two.
    last = max(left, right - 2)
    return {
        "type": "rectangle",
        "x_start": left,
        "y_start": min(row_in(part, min(share, 1)), part.bottom - 2),
        "x_end": last,
        "y_end": part.bottom - 1,
        "fill": color,
        "outline": color,
        "width": 1,
    }


def _bars(look: Look, chart: Chart, part: Box, color: str) -> list[dict[str, Any]]:
    """
    Return a bar for every hour with rain, on a line for every hour that is known.

    The line has dots where the forecast does not say whether it rains, so that such an
    hour does not look like a dry one.
    """
    rain, forecast = chart.content.rain, chart.content.forecast
    bottom = part.bottom - 1
    elements = [_dotted(look, part, bottom)]
    if rain is None:
        return elements
    for hour, value in zip(forecast.periods, rain.values, strict=True):
        if value is None:
            continue
        left = chart.x_of(hour.start)
        right = chart.x_of(min(hour.start + forecast.step, forecast.end))
        if value > 0:
            elements.append(_bar(part, left, right, value / rain.top, color))
        elements.append(_line(look, (left, bottom), (right, bottom)))
    return elements


def _rain_words(
    context: WidgetContext, look: Look, chart: Chart, part: Box
) -> list[dict[str, Any]]:
    """Return the scale of the bars, or in words why there are none."""
    rain, size = chart.content.rain, chart.text_size
    if rain is not None and rain.label:
        return [
            _dotted(look, part, part.y),
            _scale(look, chart, part, rain.label, part.y),
        ]
    words = context.t("no_rain_data" if rain is None else "stays_dry")
    if text_width(words, size) > part.width:
        return []
    # The free space above the bars is there for a line that is higher than they are.
    y = part.bottom - 1 - max(part.height, line_height(size)) // 2
    x = part.x + part.width // 2
    return [look.text(words, size=size, x=x, y=y, anchor="mm")]


def _hours(context: WidgetContext, look: Look, chart: Chart) -> list[dict[str, Any]]:
    """Return the hours below the chart, each with a mark at its place."""
    top, size = chart.parts[-1].bottom, chart.text_size
    elements: list[dict[str, Any]] = []
    for x, label in written_hours(context, chart):
        elements.append(_line(look, (x, top), (x, top + MARK - 1)))
        elements.append(look.text(label, size=size, x=x, y=top + MARK + 1, anchor="ma"))
    return elements


def _elements(
    context: WidgetContext, look: Look, chart: Chart
) -> Iterator[dict[str, Any]]:
    """Return the chart; what comes later is drawn over what comes before."""
    has_labels = chart.text_size > 0
    if chart.curve is not None:
        if has_labels:
            yield from _temperature_scale(look, chart, chart.curve)
        yield from _curve(look, chart, chart.curve)
    if chart.bars is not None:
        if has_labels:
            yield from _rain_words(context, look, chart, chart.bars)
        color = look.highlight(context.options["accentColor"], context.display)
        yield from _bars(look, chart, chart.bars, color)
    if has_labels:
        yield from _hours(context, look, chart)


def _missing_message(context: WidgetContext) -> str | None:
    """Return the key of what to say when no weather can be read, None when it can."""
    if not context.sources["weather"]:
        return "choose_weather"
    data = context.data["weather"][0]
    if data["missing"] or data["condition"] == "unavailable":
        return "weather_unavailable"
    return None


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the forecast of the next hours, or say why there is none."""
    look = Look.of(context)
    box = context.box
    message = _missing_message(context)
    if message is not None:
        return compose(context, look.message(box, context.t(message)))
    content = _content(context, context.data["weather"][0])
    if content is None:
        return compose(context, look.message(box, context.t("no_hourly_forecast")))
    padding = clamp(min(box.width, box.height) // 16, 4, 20)
    chart = chart_of(content, Box(0, 0, box.width, box.height).inset(padding))
    frame = compose(context, {"type": "column", **look.frame(), "children": []})
    if chart is None:
        return frame
    drawn = list(_elements(context, look, chart))
    return frame + translate_elements(drawn, box.x, box.y)


def next_change(context: WidgetContext) -> datetime | None:
    """
    Return when the first hour of the chart is over.

    Also when these hours say nothing, but another one comes in then that may.
    """
    if _missing_message(context) is not None:
        return None
    forecast = _forecast(context)
    if forecast is None:
        return None
    if _content(context, context.data["weather"][0]) is None and not forecast.goes_on:
        return None
    return datetime.fromtimestamp(forecast.first_end, UTC)


RENDERER = render
NEXT_CHANGE = next_change
