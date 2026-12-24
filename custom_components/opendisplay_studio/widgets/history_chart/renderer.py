"""Compare recorded values against up to two independent scales."""

from collections.abc import Iterator
from dataclasses import dataclass
from math import isfinite
from typing import Any

from custom_components.opendisplay_studio.sdk import (
    Box,
    Look,
    WidgetContext,
    clamp,
    compose,
    limit_of,
    line,
    line_height,
    number_text,
    show_old_data,
    text_width,
    truncate,
)
from custom_components.opendisplay_studio.sdk.charts import (
    HOURS,
    Marks,
    date_marks,
    decimal_scale,
    full_hours,
    hour_label,
    span_start,
)
from custom_components.opendisplay_studio.sdk.fitting import ELLIPSIS
from custom_components.opendisplay_studio.widgets.history_chart.series import (
    Series,
    series_of,
)


@dataclass(frozen=True, slots=True)
class Chart:
    """The part of the frame shared by both vertical scales."""

    area: Box
    start: float
    end: float
    size: int
    label_width: int
    language: str

    def x(self, moment: float) -> int:
        """Return the column at an instant, independent of local clock changes."""
        return self.area.x + round(
            (self.area.width - 1) * (moment - self.start) / (self.end - self.start)
        )

    def y(self, value: float, ticks: list[float]) -> int:
        """Return the row for this value on its unit's scale."""
        span = ticks[-1] - ticks[0]
        if isfinite(span):
            share = (value - ticks[0]) / span
        else:
            # Large values of opposite signs can overflow only when subtracted.
            share = (value / 2 - ticks[0] / 2) / (ticks[-1] / 2 - ticks[0] / 2)
        return self.area.bottom - 1 - round((self.area.height - 1) * share)


def _ticks(values: list[float], options: dict[str, Any], steps: int) -> list[float]:
    low, high = min(values), max(values)
    lower, upper = limit_of(options, "low"), limit_of(options, "high")
    if lower is not None and isfinite(lower):
        low = min(low, lower)
    if upper is not None and isfinite(upper):
        high = max(high, upper)
    return decimal_scale(low, high, steps)


def _label(value: float, unit: str, size: int, room: int, language: str) -> str:
    """Keep the value whole even when a long unit has to go."""
    number = number_text(f"{value:.1f}".removesuffix(".0"), language)
    label = number + " ".join(unit.split())
    if text_width(label, size) <= room:
        return label
    if text_width(number, size) <= room:
        return number
    compact = number_text(f"{value:g}", language)
    return compact if text_width(compact, size) <= room else ""


def _legend_label(item: Series, room: int, size: int, *, is_long: bool) -> str:
    """Return the name and what it reads now, or as much of it as there is room for."""
    name = " ".join(item.name.split())
    label = f"{name} {item.reading}"
    if text_width(label, size) <= room:
        return label
    short = truncate(name, room, size)
    if item.runs or not is_long:
        return short
    # The reading says why there is no curve, so the name gives way to it.
    for length in range(len(short) - 1, 0, -1):
        label = f"{name[:length].rstrip()}{ELLIPSIS} {item.reading}"
        if text_width(label, size) <= room:
            return label
    return item.reading if text_width(item.reading, size) <= room else short


def _legend(
    context: WidgetContext, series: list[Series], inner: Box, size: int, width: int
) -> Iterator[dict[str, Any]]:
    look = Look.of(context)
    is_long = context.options["span"] != HOURS
    columns = len(series)
    if len(series) > 2 and inner.height >= 11 * size:
        columns = 2
    cell = inner.width // columns
    sample = 9 * width
    room = cell - sample - size
    if room < size:
        return
    for index, item in enumerate(series):
        x = inner.x + index % columns * cell
        y = inner.y + size + index // columns * (line_height(size) + 4)
        yield from item.strokes([(x, y), (x + sample, y)], width)
        label = _legend_label(item, room, size, is_long=is_long)
        yield look.text(label, size=size, x=x + sample + size // 2, y=y, anchor="lm")


def _hour_marks(chart: Chart, context: WidgetContext) -> Iterator[Marks]:
    """Return the hours to write, from the closest marks to the widest."""
    quarters = context.options["hours"] <= 3
    ticks = [
        (
            tick.local.toordinal() * 1440 + tick.local.hour * 60 + tick.local.minute,
            tick.moment,
            hour_label(context, tick),
        )
        for tick in full_hours(
            chart.start, chart.end, context.now.tzinfo, quarters=quarters
        )
    ]
    for minutes in (15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 4320):
        yield [
            (moment, label) for minute, moment, label in ticks if minute % minutes == 0
        ]


def _times(
    chart: Chart, context: WidgetContext, look: Look
) -> Iterator[dict[str, Any]]:
    """Write the closest marks that fit below the chart."""
    span = context.options["span"]
    choices = (
        _hour_marks(chart, context)
        if span == HOURS
        else date_marks(
            span, chart.start, chart.end, context.now.tzinfo, context.language
        )
    )
    size = chart.size
    for marks in choices:
        labels: list[dict[str, Any]] = []
        right = context.box.x
        for moment, label in marks:
            x = chart.x(moment)
            half = (text_width(label, size) + 1) // 2
            if x - half < context.box.x + 3 or x + half > context.box.right - 3:
                continue
            if labels and x - half < right + size // 2:
                break
            labels.append(
                look.text(
                    label,
                    size=size,
                    x=x,
                    y=chart.area.bottom + line_height(size) + 1,
                    anchor="mm",
                )
            )
            right = x + half
        else:
            if 2 <= len(labels) <= 9:
                yield from labels
                return


def _draw(
    chart: Chart,
    scales: dict[str, list[float]],
    series: list[Series],
    look: Look,
    width: int,
) -> Iterator[dict[str, Any]]:
    area, size = chart.area, chart.size
    draw_grid = True
    for side, (unit, ticks) in enumerate(scales.items()):
        if not ticks:
            continue
        x = area.right + size // 2 if side else area.x - size // 2
        shown = (
            ticks
            if area.height > line_height(size) * (len(ticks) - 1)
            else [ticks[0], ticks[-1]]
        )
        for value in shown:
            y = chart.y(value, ticks)
            if draw_grid:
                yield {
                    **line((area.x, y), (area.right - 1, y), color=look.ink),
                    "dashed": True,
                    "dash_length": 1,
                    "space_length": 4,
                }
            label = _label(value, unit, size, chart.label_width, chart.language)
            if label:
                yield look.text(
                    label, size=size, x=x, y=y, anchor="lm" if side else "rm"
                )
        draw_grid = False
    for item in series:
        if item.unit not in scales:
            continue
        for run in item.runs:
            points: list[tuple[int, int]] = []
            for moment, value in run:
                x, y = chart.x(moment), chart.y(value, scales[item.unit])
                if points:
                    points.append((x, points[-1][1]))
                points.append((x, y))
            yield from item.strokes(points, width)


def _reason(span: str, series: list[Series]) -> str:
    """Return the text that says why there is no curve at all."""
    if span == HOURS:
        return "no_history"
    if any(item.failed for item in series):
        return "unavailable"
    return "no_long_term_statistics"


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw a legend and a step chart or a message when there is no history."""
    look = Look.of(context)
    box = context.box
    frame_node = {"type": "column", **look.frame(), "children": []}
    # Even an empty-state message needs a line and four pixels of padding per side.
    if box.height < line_height(10) + 8 or box.width < text_width("...", 10) + 8:
        return compose(context, frame_node)
    if not context.sources["entities"]:
        return compose(context, look.message(box, context.t("choose_entities")))
    end = context.now.timestamp()
    span = context.options["span"]
    start = (
        end - int(context.options["hours"]) * 3600
        if span == HOURS
        else span_start(span, context.now).timestamp()
    )
    series = series_of(context, look, start)
    groups: dict[str, list[float]] = {}
    for item in series:
        # Without long-term statistics there is never a curve that needs a scale.
        has_scale = item.runs or (span == HOURS and not item.missing)
        if has_scale and (item.unit in groups or len(groups) < 2):
            groups.setdefault(item.unit, []).extend(
                value for run in item.runs for _, value in run
            )
    if not any(item.runs for item in series):
        return compose(context, look.message(box, context.t(_reason(span, series))))
    frame = compose(context, frame_node)
    inner = box.inset(clamp(min(box.width, box.height) // 18, 4, 18))
    size = clamp(min(inner.height // 12, inner.width // 24), 10, 22)
    width = clamp(inner.height // 55, 2, 5)
    legend = []
    if context.options["showLegend"]:
        legend = list(_legend(context, series, inner, size, width))
    top = (
        max((e["y"] for e in legend if e["type"] == "text"), default=inner.y - size)
        + 2 * size
    )
    if not any(groups.values()):
        # Only legend entries have data. Explain why their curves are absent.
        label = truncate(context.t("first_two_units"), inner.width, size)
        if (
            inner.bottom - top >= line_height(size)
            and text_width(label, size) <= inner.width
        ):
            message = look.text(
                label,
                size=size,
                x=inner.x + inner.width // 2,
                y=(top + inner.bottom) // 2,
                anchor="mm",
            )
            frame.extend([*legend, message])
        return frame
    label_height = line_height(size)
    height = inner.bottom - top - 2 * label_height
    if height <= label_height:
        # With a warning strip, use the spare space below the time labels
        # to keep the highest and lowest value labels apart.
        height += label_height // 3
    steps = clamp((height - 1) // (label_height + 3), 2, 6)
    scales = {
        unit: _ticks(values, context.options, steps) if values else []
        for unit, values in groups.items()
    }
    label_width = (inner.width - 7 * size) // len(scales)
    margins = [
        max(
            (
                text_width(
                    _label(value, unit, size, label_width, context.language), size
                )
                for value in ticks
            ),
            default=0,
        )
        + size // 2
        for unit, ticks in scales.items()
    ]
    area = Box(inner.x + margins[0], top, inner.width - sum(margins), height)
    if area.width < 12 or area.height <= label_height:
        return frame
    chart = Chart(area, start, end, size, label_width, context.language)
    return [
        *frame,
        *legend,
        *_times(chart, context, look),
        *_draw(chart, scales, series, look, width),
    ]


RENDERER = render
