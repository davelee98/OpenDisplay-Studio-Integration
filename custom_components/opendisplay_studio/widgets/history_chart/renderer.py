"""Compare recorded values and amounts against up to two independent scales."""

from collections.abc import Iterator
from dataclasses import dataclass, replace
from datetime import datetime
from typing import Any

from custom_components.opendisplay_studio.sdk import (
    Box,
    Look,
    WidgetContext,
    clamp,
    compose,
    line,
    line_height,
    show_old_data,
    text_width,
    truncate,
    weekday_name,
)
from custom_components.opendisplay_studio.sdk.charts import (
    HOURS,
    SECONDS_PER_HOUR,
    BarWindow,
    Marks,
    bar_window,
    date_marks,
    full_hours,
    hour_label,
    span_start,
)
from custom_components.opendisplay_studio.sdk.fitting import ELLIPSIS
from custom_components.opendisplay_studio.widgets.history_chart.bars import (
    NARROWEST_OUTLINE,
    BarColumns,
    Period,
    Point,
    bar_box,
    edges_over_bars,
    fill_bar,
)
from custom_components.opendisplay_studio.widgets.history_chart.scale import (
    Chart,
    Scale,
    scales_of,
)
from custom_components.opendisplay_studio.widgets.history_chart.series import (
    Series,
    series_of,
)

# With fewer letters before the ellipsis, a name says next to nothing.
SHORTEST_NAME = 3


def _short_meter_label(name: str, per_period: str, room: int, size: int) -> str:
    """
    Leave out the unit, and then the end of the name.

    Return nothing when fewer than `SHORTEST_NAME` letters of the name would be left.
    """
    label = f"{name} {per_period}"
    if text_width(label, size) <= room:
        return label
    for length in range(len(name) - 1, SHORTEST_NAME - 1, -1):
        label = f"{name[:length].rstrip()}{ELLIPSIS} {per_period}"
        if text_width(label, size) <= room:
            return label
    return ""


def _legend_label(item: Series, room: int, size: int, *, is_long: bool) -> str:
    """Return the name and what it reads now, or as much of it as there is room for."""
    name = " ".join(item.name.split())
    label = f"{name} {item.reading}"
    if text_width(label, size) <= room:
        return label
    short = truncate(name, room, size)
    if item.per_period:
        return _short_meter_label(name, item.per_period, room, size) or short
    if not item.is_meter and (item.runs or not is_long):
        return short
    # The reading says why there is no curve, so the name gives way to it.
    for length in range(len(short) - 1, 0, -1):
        label = f"{name[:length].rstrip()}{ELLIPSIS} {item.reading}"
        if text_width(label, size) <= room:
            return label
    return item.reading if text_width(item.reading, size) <= room else short


def _legend_labels(
    series: list[Series], room: int, size: int, *, is_long: bool
) -> list[str]:
    """Return the label of each entry. Meters with equal ones show only their names."""
    labels = [_legend_label(item, room, size, is_long=is_long) for item in series]
    names = [truncate(" ".join(item.name.split()), room, size) for item in series]
    alike: dict[str, set[str]] = {}
    for item, label, name in zip(series, labels, names, strict=True):
        if item.per_period:
            alike.setdefault(label, set()).add(name)
    return [
        # Names that are cut to the same text would say even less.
        name if item.per_period and len(alike[label]) > 1 else label
        for item, label, name in zip(series, labels, names, strict=True)
    ]


@dataclass(frozen=True, slots=True)
class LegendEntry:
    """A name with a sample of its line or bars before it."""

    item: Series
    sample: Box
    label: dict[str, Any]

    def draw(self, width: int, *, has_narrow_bars: bool) -> Iterator[dict[str, Any]]:
        """Draw the sample the same way as the chart draws the item."""
        if self.item.is_meter:
            yield from fill_bar(
                self.item.index,
                self.item.color,
                self.sample,
                is_narrow=has_narrow_bars,
            )
        else:
            y = self.label["y"]
            points = [(self.sample.x, y), (self.sample.right, y)]
            yield from self.item.strokes(points, width)
        yield self.label


def _legend(
    context: WidgetContext, series: list[Series], inner: Box, size: int, width: int
) -> Iterator[LegendEntry]:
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
    labels = _legend_labels(series, room, size, is_long=is_long)
    for index, (item, text) in enumerate(zip(series, labels, strict=True)):
        x = inner.x + index % columns * cell
        y = inner.y + size + index // columns * (line_height(size) + 4)
        label = look.text(text, size=size, x=x + sample + size // 2, y=y, anchor="lm")
        yield LegendEntry(item, Box(x, y - size // 2, sample, size), label)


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


def _bar_marks(
    chart: Chart, context: WidgetContext, window: BarWindow
) -> Iterator[Marks]:
    """Return the name of a day, week, month or year below the middle of its bar."""
    middles = {start: (start + end) / 2 for start, end in window.periods()}
    span, zone = context.options["span"], context.now.tzinfo
    if span != HOURS and window.period != "year":
        for marks in date_marks(span, chart.start, chart.end, zone, context.language):
            yield [(middles[at], label) for at, label in marks if at in middles]
        return
    named = []
    for start, middle in middles.items():
        day = datetime.fromtimestamp(start, zone).date()
        is_year = window.period == "year"
        label = str(day.year) if is_year else weekday_name(day, context.language)
        named.append((middle, label))
    for step in (1, 2, 3):
        # Begin with a later one where the first is cut off at the edge.
        for first in range(step):
            yield named[first::step]


def _marks(
    chart: Chart, context: WidgetContext, window: BarWindow | None
) -> Iterator[Marks]:
    """Return the times to write, from the closest marks to the widest."""
    span = context.options["span"]
    if window and window.period not in {"hour", "week"}:
        yield from _bar_marks(chart, context, window)
        return
    if span == HOURS:
        yield from _hour_marks(chart, context)
        return
    # The bars of three months are weeks, and the names below them are of months.
    zone = context.now.tzinfo
    choices = list(date_marks(span, chart.start, chart.end, zone, context.language))
    yield from choices
    if window:
        # Two bar scales can leave room for only every other one of three months.
        yield choices[0][::2]


def _times(
    chart: Chart, context: WidgetContext, look: Look, window: BarWindow | None
) -> Iterator[dict[str, Any]]:
    """Write the closest marks that fit below the chart."""
    size = chart.size
    for marks in _marks(chart, context, window):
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


def _draw_scales(
    chart: Chart, scales: dict[str, Scale], look: Look
) -> Iterator[dict[str, Any]]:
    area, size = chart.area, chart.size
    draw_grid = True
    for side, scale in enumerate(scales.values()):
        ticks = scale.ticks
        if not ticks:
            continue
        x = area.right + size // 2 if side else area.x - size // 2
        shown = (
            ticks
            if area.height > line_height(size) * (len(ticks) - 1)
            else [ticks[0], ticks[-1]]
        )
        for value in shown:
            y = chart.y(value, scale)
            if draw_grid:
                yield _dotted(chart, y, look)
            label = scale.label(value, size, chart.label_width, chart.language)
            if label:
                yield look.text(
                    label, size=size, x=x, y=y, anchor="lm" if side else "rm"
                )
        draw_grid = False


def _dotted(chart: Chart, y: int, look: Look) -> dict[str, Any]:
    ends = (chart.area.x, y), (chart.area.right - 1, y)
    return {
        **line(*ends, color=look.ink),
        "dashed": True,
        "dash_length": 1,
        "space_length": 4,
    }


@dataclass(frozen=True, slots=True)
class Bars:
    """Where the bars of all meters are that have a scale and room."""

    chart: Chart
    columns: BarColumns
    meters: list[tuple[Series, Scale]]

    @classmethod
    def of(
        cls,
        chart: Chart,
        scales: dict[str, Scale],
        series: list[Series],
        periods: list[Period],
    ) -> Bars | None:
        """Return nothing when there are no bars to draw."""
        meters = [
            (item, scales[item.unit])
            for item in series
            if item.amounts and item.unit in scales
        ]
        if not meters:
            return None
        edges = [(chart.x(start), chart.x(end)) for start, end in periods]
        columns = BarColumns.of(edges, len(meters))
        return cls(chart, columns, meters[: columns.count])

    @property
    def are_narrow(self) -> bool:
        """Tell whether an outline has no room for its inside."""
        return self.columns.width < NARROWEST_OUTLINE

    def boxes(self) -> list[tuple[Series, Box, bool]]:
        """Return the pixels of each bar, and whether it hangs from zero."""
        return [
            (item, self._box(position, scale, period, value), value < 0)
            for position, (item, scale) in enumerate(self.meters)
            for period, value in item.amounts.items()
            if value
        ]

    def draw(self) -> Iterator[dict[str, Any]]:
        """Draw the bars, from the first meter to the last."""
        for item, box, hangs in self.boxes():
            yield from fill_bar(
                item.index, item.color, box, is_narrow=self.are_narrow, hangs=hangs
            )

    def _box(self, position: int, scale: Scale, period: int, value: float) -> Box:
        zero, end = self.chart.y(0, scale), self.chart.y(value, scale)
        if end == zero:
            # A little is still more than nothing.
            end += 1 if value < 0 else -1
        left = self.columns.left(period, position)
        return bar_box(left, self.columns.width, zero, end)

    def baselines(self, look: Look) -> Iterator[dict[str, Any]]:
        """Draw zero as a line where an amount is known, and as dots elsewhere."""
        for y in sorted({self.chart.y(0, scale) for _, scale in self.meters}):
            yield _dotted(self.chart, y, look)
        for period, (left, right) in enumerate(self.columns.periods):
            known = [period in item.amounts for item, _ in self.meters]
            if all(known):
                y = self.chart.y(0, self.meters[0][1])
                yield line((left, y), (right, y), color=look.ink)
                continue
            for position, (_, scale) in enumerate(self.meters):
                if known[position]:
                    x, y = self.columns.left(period, position), self.chart.y(0, scale)
                    ends = (x, y), (x + self.columns.width - 1, y)
                    yield line(*ends, color=look.ink)


def _curves(
    chart: Chart, scales: dict[str, Scale], series: list[Series]
) -> Iterator[tuple[Series, list[Point]]]:
    """Return the corners of each line that has a scale."""
    for item in series:
        if item.unit not in scales:
            continue
        for run in item.runs:
            points: list[Point] = []
            for moment, value in run:
                x, y = chart.x(moment), chart.y(value, scales[item.unit])
                if points:
                    points.append((x, points[-1][1]))
                points.append((x, y))
            yield item, points


def _draw(
    chart: Chart,
    scales: dict[str, Scale],
    series: list[Series],
    bars: Bars | None,
    look: Look,
) -> Iterator[dict[str, Any]]:
    """Draw the lines last, so that they stay visible on the bars."""
    yield from _draw_scales(chart, scales, look)
    curves = list(_curves(chart, scales, series))
    if bars:
        yield from bars.draw()
        boxes = sorted((box for _, box, _ in bars.boxes()), key=lambda box: box.x)
        for _, points in curves:
            yield from edges_over_bars(boxes, points, chart.stroke, look.paper)
        yield from bars.baselines(look)
    for item, points in curves:
        yield from item.strokes(points, chart.stroke)


def _reason(span: str, series: list[Series], *, with_bars: bool) -> str:
    """Return the text that says why there is no curve and no bar at all."""
    has_failed = any(item.failed for item in series)
    if has_failed and (span != HOURS or with_bars):
        return "unavailable"
    if span != HOURS or any(item.is_meter for item in series):
        return "no_long_term_statistics"
    return "no_history"


def _axis(context: WidgetContext, window: BarWindow | None) -> tuple[float, float]:
    """Return when the chart begins and ends. Bars need whole periods."""
    if window:
        return window.start.timestamp(), window.end.timestamp()
    span, end = context.options["span"], context.now.timestamp()
    if span == HOURS:
        return end - int(context.options["hours"]) * SECONDS_PER_HOUR, end
    return span_start(span, context.now).timestamp(), end


def _samples(
    legend: list[LegendEntry], width: int, bars: Bars | None
) -> Iterator[dict[str, Any]]:
    for entry in legend:
        yield from entry.draw(
            width, has_narrow_bars=bars is not None and bars.are_narrow
        )


@dataclass(frozen=True, slots=True)
class Plot:
    """What is drawn between the legend and the times."""

    chart: Chart
    scales: dict[str, Scale]
    bars: Bars | None


def _plot(
    context: WidgetContext,
    whole: Chart,
    groups: dict[str, list[float]],
    series: list[Series],
    window: BarWindow | None,
) -> Plot | None:
    """
    Share the room between the numbers and the chart, or return nothing without any.

    A scale without its bars would say that nothing was counted. So a unit of which
    nothing can be drawn loses its scale, and the others get its room. It never comes
    back, although its bars could then fit, because the scale would take the room again.
    """
    bar_units = {item.unit for item in series if item.amounts and item.unit in groups}
    steps = clamp((whole.area.height - 1) // (line_height(whole.size) + 3), 2, 6)
    scales = scales_of(groups, bar_units, context, steps)
    chart = _beside_scales(whole, scales)
    if chart is None:
        return None
    bars = Bars.of(chart, scales, series, window.periods()) if window else None
    drawn = {item.unit for item in series if item.runs}
    if bars:
        drawn |= {item.unit for item, _ in bars.meters}
    if bar_units <= drawn:
        return Plot(chart, scales, bars)
    left = {
        unit: values
        for unit, values in groups.items()
        if unit in drawn or unit not in bar_units
    }
    return _plot(context, whole, left, series, window)


def _beside_scales(whole: Chart, scales: dict[str, Scale]) -> Chart | None:
    """Return the chart without the room for the numbers, if enough is left."""
    room, size = whole.area, whole.size
    label_width = (room.width - 7 * size) // len(scales)
    margins = [
        max(
            (
                text_width(scale.label(value, size, label_width, whole.language), size)
                for value in scale.ticks
            ),
            default=0,
        )
        + size // 2
        for scale in scales.values()
    ]
    area = Box(room.x + margins[0], room.y, room.width - sum(margins), room.height)
    if area.width < 12 or area.height <= line_height(size):
        return None
    return replace(whole, area=area, label_width=label_width)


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
    span, hours = context.options["span"], int(context.options["hours"])
    window = bar_window(span, hours, context.now) if context.options["bars"] else None
    start, end = _axis(context, window)
    series = series_of(context, look, start, window)
    groups: dict[str, list[float]] = {}
    for item in series:
        # Without long-term statistics there is never a curve that needs a scale.
        has_scale = item.values or (
            span == HOURS and not item.missing and not item.is_meter
        )
        if has_scale and (item.unit in groups or len(groups) < 2):
            groups.setdefault(item.unit, []).extend(item.values)
    if not any(item.values for item in series):
        reason = _reason(span, series, with_bars=window is not None)
        return compose(context, look.message(box, context.t(reason)))
    frame = compose(context, frame_node)
    inner = box.inset(clamp(min(box.width, box.height) // 18, 4, 18))
    size = clamp(min(inner.height // 12, inner.width // 24), 10, 22)
    width = clamp(inner.height // 55, 2, 5)
    legend = []
    if context.options["showLegend"]:
        legend = list(_legend(context, series, inner, size, width))
    top = max((entry.label["y"] for entry in legend), default=inner.y - size) + 2 * size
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
            frame.extend([*_samples(legend, width, None), message])
        return frame
    label_height = line_height(size)
    height = inner.bottom - top - 2 * label_height
    if height <= label_height:
        # With a warning strip, use the spare space below the time labels
        # to keep the highest and lowest value labels apart.
        height += label_height // 3
    whole = Chart(
        Box(inner.x, top, inner.width, height),
        start,
        end,
        size,
        inner.width,
        context.language,
        width,
    )
    plot = _plot(context, whole, groups, series, window)
    if plot is None:
        return frame
    return [
        *frame,
        *_samples(legend, width, plot.bars),
        *_times(plot.chart, context, look, window),
        *_draw(plot.chart, plot.scales, series, plot.bars, look),
    ]


RENDERER = render
