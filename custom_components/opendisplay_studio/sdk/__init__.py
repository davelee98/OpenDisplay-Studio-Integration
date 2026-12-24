"""What a widget renderer needs: its context, ODL builders, layout and text helpers."""

from __future__ import annotations

from custom_components.opendisplay_studio.odl import (
    Box,
    DisplayContext,
    WidgetContext,
    clamp,
    icon,
    line,
    progress_bar,
    rectangle,
    text,
)

from . import dial
from .compose import compose
from .dial import Dial, Stroke
from .events import last_day_of, lines_of, mentions_any
from .fitting import (
    SIZE_SCALE,
    fit_height,
    fit_text,
    largest_size,
    line_height,
    line_width,
    size_limit,
    text_width,
    truncate,
    widest_digits,
)
from .formatting import (
    condition_icon,
    drawable_icon,
    entity_icon,
    format_date,
    format_long_date,
    format_relative_day,
    format_time,
    week_start,
    weekday_name,
)
from .layout import columns, grid, inset, rows
from .locale import (
    day_heading,
    long_date,
    month_name,
    month_year,
    short_date,
    state_word,
)
from .look import Look
from .ranges import Span, spans_of
from .readings import (
    Reading,
    format_temperature,
    format_value,
    is_alert,
    limit_of,
    number_of,
    readings_of,
)

__all__ = [
    "SIZE_SCALE",
    "Box",
    "Dial",
    "DisplayContext",
    "Look",
    "Reading",
    "Span",
    "Stroke",
    "WidgetContext",
    "clamp",
    "columns",
    "compose",
    "condition_icon",
    "day_heading",
    "dial",
    "drawable_icon",
    "entity_icon",
    "fit_height",
    "fit_text",
    "format_date",
    "format_long_date",
    "format_relative_day",
    "format_temperature",
    "format_time",
    "format_value",
    "grid",
    "icon",
    "inset",
    "is_alert",
    "largest_size",
    "last_day_of",
    "limit_of",
    "line",
    "line_height",
    "line_width",
    "lines_of",
    "long_date",
    "mentions_any",
    "month_name",
    "month_year",
    "number_of",
    "progress_bar",
    "readings_of",
    "rectangle",
    "rows",
    "short_date",
    "size_limit",
    "spans_of",
    "state_word",
    "text",
    "text_width",
    "truncate",
    "week_start",
    "weekday_name",
    "widest_digits",
]
