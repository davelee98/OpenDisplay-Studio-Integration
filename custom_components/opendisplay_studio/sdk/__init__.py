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
from .lists import (
    LIST_GAP,
    ListRows,
    fits_counter,
    list_counter,
    list_rows,
    list_text_size,
    most_important,
    text_room,
    value_width,
)
from .locale import (
    day_heading,
    long_date,
    month_name,
    month_year,
    short_date,
    state_word,
)
from .look import ALIGN_JUSTIFY, Look
from .old_data import show_old_data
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
from .wrapping import clip, one_line, wrap

__all__ = [
    "ALIGN_JUSTIFY",
    "LIST_GAP",
    "SIZE_SCALE",
    "Box",
    "Dial",
    "DisplayContext",
    "ListRows",
    "Look",
    "Reading",
    "Span",
    "Stroke",
    "WidgetContext",
    "clamp",
    "clip",
    "columns",
    "compose",
    "condition_icon",
    "day_heading",
    "dial",
    "drawable_icon",
    "entity_icon",
    "fit_height",
    "fit_text",
    "fits_counter",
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
    "list_counter",
    "list_rows",
    "list_text_size",
    "long_date",
    "mentions_any",
    "month_name",
    "month_year",
    "most_important",
    "number_of",
    "one_line",
    "progress_bar",
    "readings_of",
    "rectangle",
    "rows",
    "short_date",
    "show_old_data",
    "size_limit",
    "spans_of",
    "state_word",
    "text",
    "text_room",
    "text_width",
    "truncate",
    "value_width",
    "week_start",
    "weekday_name",
    "widest_digits",
    "wrap",
]
