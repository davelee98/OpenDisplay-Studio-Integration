"""Weather: current conditions and a forecast laid out along the frame's free side."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Final

from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import (
    Look,
    WidgetContext,
    clamp,
    columns,
    compose,
    condition_icon,
    earliest,
    fit_height,
    fit_text,
    format_temperature,
    format_time,
    inset,
    line_height,
    rows,
    show_old_data,
    text_width,
    weekday_name,
)
from custom_components.opendisplay_studio.sdk.changes import (
    hour_later,
    midnight_after,
)

WIDE_RATIO: Final = 1.3
MIN_TEXT: Final = 10
MIN_ICON: Final = 10
COLUMN_WIDTH: Final = 56
ROW_HEIGHT: Final = 26
SECTION_GAP: Final = 8
# What stays free of a gap or padding that a text reaches into.
CLEARANCE: Final = 2


def _condition_label(context: WidgetContext, condition: str) -> str:
    """Return the condition in words, or nothing for one that has none, as "unknown"."""
    return context.strings.get(f"condition.{condition}", "")


def _is_hourly(context: WidgetContext) -> bool:
    return bool(context.options["forecastType"] == "hourly")


def _hour_of(moment: datetime) -> float:
    """
    Return when the hour on the clock began that a moment is in.

    The clock shows an hour twice when summer time ends, so it cannot tell which of two
    hours is the earlier one.
    """
    return moment.replace(minute=0, second=0, microsecond=0).timestamp()


def _end_of_hour(moment: datetime) -> datetime:
    """Return when an entry for this moment is not in the hour of the drawing."""
    end = hour_later(moment)
    # The hour can begin again where the clock moves by half an hour.
    while _hour_of(end) <= moment.timestamp():
        end = hour_later(end)
    return end


def _forecast(context: WidgetContext, data: dict[str, Any]) -> list[dict[str, Any]]:
    """Return the forecast entries still ahead, at most as many as asked for."""
    now = context.now
    hourly = _is_hourly(context)
    this_hour = _hour_of(now)
    upcoming = [
        item
        for item in data["forecast"]
        if item["datetime"] is not None
        and (
            item["datetime"].date() >= now.date()
            if not hourly
            else item["datetime"].timestamp() >= this_hour
        )
    ]
    return upcoming[: context.options["forecastItems"]]


def _label(context: WidgetContext, item: dict[str, Any]) -> str:
    moment = item["datetime"]
    if _is_hourly(context):
        return format_time(moment, use_24h=context.options.get("use24h", True))
    return weekday_name(moment.date(), context.language)


def _temperatures(item: dict[str, Any], context: WidgetContext) -> str:
    decimals = context.options["decimals"]
    high = format_temperature(item["temperature"], "°", decimals, context.language)
    if isinstance(item["templow"], int | float):
        low = format_temperature(item["templow"], "°", decimals, context.language)
        return f"{high}/{low}"
    return high


def _details(context: WidgetContext, data: dict[str, Any]) -> list[str]:
    options = context.options
    details: list[str] = []
    if options["showHumidity"] and data["humidity"] is not None:
        details.append(context.t("humidity", value=round(data["humidity"])))
    if options["showFeelsLike"] and data["apparent_temperature"] is not None:
        feels = format_temperature(
            data["apparent_temperature"],
            data["temperature_unit"],
            context.options["decimals"],
            context.language,
        )
        details.append(context.t("feels_like", value=feels))
    if options["showWind"] and data["wind_speed"] is not None:
        speed = f"{round(data['wind_speed'])} {data['wind_speed_unit']}".strip()
        details.append(context.t("wind", value=speed))
    return details


def _line_size(value: str, width: int, ceiling: int) -> int:
    """Return the size a line is drawn at: as large as fits, never below the minimum."""
    return fit_text(value, width, ceiling, MIN_TEXT)


def _slot(text: dict[str, Any], height: int) -> dict[str, Any]:
    """
    Place a line at the top of a slot of `height`.

    A slot is a little lower than a line, because its size follows the slot. Only the
    tails of letters reach out of it, into the space that is left below every slot.
    """
    line = {**text, "position": "absolute", "x": 0, "y": 0, "w": "100%"}
    return {"type": "stack", "h": height, "children": [line]}


def _reaching(
    text: dict[str, Any], room: int, reach: int, **fields: Any
) -> dict[str, Any]:
    """Let a value take up to `reach` pixels right of its room, rather than cut it."""
    needed = text_width(text["value"], text["size"])
    if not room < needed <= room + reach:
        return {**text, **fields}
    value = {**text, "position": "absolute", "x": 0, "y": 0, "w": needed}
    height = line_height(text["size"])
    return {"type": "stack", "h": height, "children": [value], **fields}


def _current(
    context: WidgetContext, look: Look, area: Box, data: dict[str, Any]
) -> dict[str, Any]:
    """Icon and temperature, the condition in words, then the enabled details."""
    details = _details(context, data)
    parts = rows(area, [3, 1, *[1] * len(details)], gap=2)
    head, condition_row, *detail_rows = parts
    icon_size = clamp(min(head.height, head.width // 3), 20, 96)
    temperature = format_temperature(
        data["temperature"],
        data["temperature_unit"],
        context.options["decimals"],
        context.language,
    )
    reach = SECTION_GAP - CLEARANCE
    room = head.width - icon_size - 8
    missing = text_width(temperature, MIN_TEXT) - room - reach
    if missing > 0:  # the icon gives way, because the smallest text has no room
        given = min(missing, icon_size - MIN_ICON)
        icon_size -= given
        room += given
    temperature_size = fit_text(temperature, room, clamp(head.height, 12, 96))
    # A decimal comma extends below the digits into the condition on the next line.
    if "," in temperature:
        temperature_size = fit_height(head.height, temperature_size)
    children: list[dict[str, Any]] = [
        {
            "type": "row",
            "gap": 8,
            "h": head.height,
            "children": [
                look.icon(condition_icon(data["condition"]), size=icon_size),
                _reaching(
                    look.text(temperature, size=temperature_size, align="center"),
                    room,
                    reach,
                    grow=1,
                ),
            ],
        },
        _line(
            look,
            _condition_label(context, data["condition"]),
            condition_row,
            clamp(condition_row.height - 2, MIN_TEXT, 22),
        ),
    ]
    for row, detail in zip(detail_rows, details, strict=True):
        if row.height < MIN_TEXT + 2:
            break
        if text_width(detail, MIN_TEXT) > area.width:
            continue  # a cut-off detail is worse than none
        children.append(_line(look, detail, row, clamp(row.height - 2, MIN_TEXT, 18)))
    return {
        "type": "column",
        "gap": 2,
        "w": area.width,
        "h": area.height,
        "children": children,
    }


def _line(look: Look, value: str, row: Box, ceiling: int) -> dict[str, Any]:
    size = _line_size(value, row.width, ceiling)
    return _slot(look.text(value, size=size, truncate=True), row.height)


def _shared_size(values: list[str], slots: list[Box], line: Box) -> int:
    """Return one size at which every value fits its column, and the line's height."""
    ceiling = clamp(line.height - 2, MIN_TEXT, 28)
    width = min(slot.width for slot in slots) - 4
    return min(fit_text(value, width, ceiling, MIN_TEXT) for value in values)


def _forecast_columns(
    context: WidgetContext, look: Look, area: Box, items: list[dict[str, Any]]
) -> dict[str, Any]:
    """Forecast as columns: label on top, icon, temperatures below."""
    count = max(1, min(len(items), area.width // COLUMN_WIDTH))
    shown = items[:count]
    slots = columns(area, count)
    label_size = _shared_size(
        [_label(context, item) for item in shown], slots, rows(slots[0], [1, 2, 1])[0]
    )
    temperature_size = _shared_size(
        [_temperatures(item, context) for item in shown],
        slots,
        rows(slots[0], [1, 2, 1])[2],
    )
    cells: list[dict[str, Any]] = []
    for cell, item in zip(slots, shown, strict=True):
        parts = rows(cell, [1, 2, 1])
        icon_size = clamp(min(parts[1].height, cell.width - 6), 16, 72)
        temperatures = _temperatures(item, context)
        cells.append(
            {
                "type": "column",
                "w": cell.width,
                "h": cell.height,
                "children": [
                    _slot(
                        look.text(
                            _label(context, item), size=label_size, align="center"
                        ),
                        parts[0].height,
                    ),
                    {
                        "type": "row",
                        "justify": "center",
                        "h": parts[1].height,
                        "children": [
                            look.icon(
                                condition_icon(item["condition"] or ""),
                                size=icon_size,
                            )
                        ],
                    },
                    _slot(
                        look.text(temperatures, size=temperature_size, align="center"),
                        parts[2].height,
                    ),
                ],
            }
        )
    return {"type": "row", "w": area.width, "h": area.height, "children": cells}


def _usual_row_size(row: Box) -> int:
    """Return the size of the texts in a forecast row that has room for them."""
    return clamp(row.height - 6, MIN_TEXT, 20)


def _temperature_room(row: Box) -> int:
    """Return the width for the temperatures at the end of a forecast row."""
    texts_width = row.width - _row_icon_size(row)
    return texts_width - texts_width // 2


def _row_icon_size(row: Box) -> int:
    return clamp(row.height - 4, 16, 40)


def _row_text_size(
    context: WidgetContext, slots: list[Box], items: list[dict[str, Any]], padding: int
) -> int:
    """Return the size every row fits at, once one has too much for its room."""
    texts = [_temperatures(item, context) for item in items]
    usual = max(_usual_row_size(row) for row in slots)
    room = min(_temperature_room(row) for row in slots)
    # A twelve-hour label can wrap at the space before AM or PM.
    if not context.options.get("use24h", True) and _is_hourly(context):
        label_room = min((row.width - _row_icon_size(row)) // 2 for row in slots)
        usual = min(
            _line_size(_label(context, item), label_room - CLEARANCE, usual)
            for item in items
        )
    reach = padding - CLEARANCE
    if all(text_width(text, usual) <= room + reach for text in texts):
        return usual
    return min(fit_text(text, room, usual, MIN_TEXT) for text in texts)


def _forecast_rows(
    context: WidgetContext,
    look: Look,
    area: Box,
    items: list[dict[str, Any]],
    padding: int,
) -> dict[str, Any]:
    """Forecast as rows: label, icon and temperatures side by side."""
    count = max(1, min(len(items), area.height // ROW_HEIGHT))
    lines: list[dict[str, Any]] = []
    slots = rows(area, count)
    largest = _row_text_size(context, slots, items[:count], padding)
    for row, item in zip(slots, items[:count], strict=False):
        size = min(largest, _usual_row_size(row))
        icon_size = _row_icon_size(row)
        lines.append(
            {
                "type": "column",
                "h": row.height,
                "children": [
                    {
                        "type": "row",
                        "grow": 1,
                        "children": [
                            look.text(_label(context, item), size=size, grow=1),
                            look.icon(
                                condition_icon(item["condition"] or ""),
                                size=icon_size,
                            ),
                            _reaching(
                                look.text(
                                    _temperatures(item, context),
                                    size=size,
                                    align="right",
                                ),
                                _temperature_room(row),
                                padding - CLEARANCE,
                                grow=1,
                            ),
                        ],
                    },
                    look.divider(),
                ],
            }
        )
    return {"type": "column", "w": area.width, "h": area.height, "children": lines}


def _message(context: WidgetContext, look: Look, message: str) -> dict[str, Any]:
    return look.message(context.box, message)


def _card(
    look: Look, padding: int, direction: str, children: list[dict[str, Any]]
) -> dict[str, Any]:
    return {
        "type": direction,
        "gap": SECTION_GAP,
        "padding": padding,
        **look.frame(),
        "children": children,
    }


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the current conditions and lay the forecast out along the free side."""
    look = Look.of(context)
    if not context.sources["weather"]:
        return compose(context, _message(context, look, context.t("choose_weather")))
    data = context.data["weather"][0]
    if data["missing"]:
        return compose(
            context, _message(context, look, context.t("weather_unavailable"))
        )
    box = context.box
    items = _forecast(context, data)
    padding = clamp(min(box.width, box.height) // 16, 4, 12)
    area = inset(Box(0, 0, box.width, box.height), padding)
    if not items:
        return compose(
            context, _card(look, padding, "row", [_current(context, look, area, data)])
        )
    wide = box.width >= box.height * WIDE_RATIO
    if wide:
        current_area, forecast_area = columns(area, [2, 3], gap=SECTION_GAP)
        forecast = _forecast_columns(context, look, forecast_area, items)
    else:
        current_area, forecast_area = rows(area, [1, 1], gap=6)
        forecast = _forecast_rows(context, look, forecast_area, items, padding)
    current = _current(context, look, current_area, data)
    direction = "row" if wide else "column"
    return compose(context, _card(look, padding, direction, [current, forecast]))


def next_change(context: WidgetContext) -> datetime | None:
    """Return when the hour or the day of the first entry is over and it drops out."""
    if not context.sources["weather"]:
        return None
    items = _forecast(context, context.data["weather"][0])
    if not items:
        return None
    first = min((item["datetime"] for item in items), key=datetime.timestamp)
    end = _end_of_hour(first) if _is_hourly(context) else midnight_after(first)
    return earliest(context, [end])


RENDERER = render
NEXT_CHANGE = next_change
