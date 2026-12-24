"""A device name and its most useful states and measurements."""

from __future__ import annotations

from collections import Counter
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import (
    Look,
    Reading,
    WidgetContext,
    clamp,
    compose,
    fit_text,
    format_value,
    line_width,
    list_text_size,
    show_old_data,
    size_limit,
)
from custom_components.opendisplay_studio.widgets.device_card.choice import (
    Entity,
    choose,
)

WIDE: Final = 2.2
MIN_WIDTH: Final = 160
MIN_HEIGHT: Final = 80
GAP: Final = 5


def _name(entity: Entity) -> str:
    return str(entity["short_name"] or entity["kind_name"] or entity["name"])


def _readings(
    entities: list[Entity], context: WidgetContext, ink: str
) -> list[Reading]:
    names = Counter(map(_name, entities))
    return [
        Reading(
            name=entity["name"] if names[_name(entity)] > 1 else _name(entity),
            value=format_value(
                entity["state"],
                entity["display_state"],
                context.options["decimals"],
                context.language,
            ),
            unit=entity["unit"] if entity["available"] else "",
            icon=entity["icon"],
            color=ink,
        )
        for entity in entities
    ]


def _cell(
    look: Look, reading: Reading, width: int, size: int, *, icon: bool
) -> dict[str, Any]:
    """Give the value first claim on space. Drop the icon before cutting a name."""
    room = width - 2 * GAP
    value = reading.text
    value_size = fit_text(value, room - 4, size)
    remaining = room - line_width(value, value_size) - GAP
    children: list[dict[str, Any]] = []
    if icon and remaining >= size * 4 + GAP:
        children.append(look.icon(reading.icon, size=size))
    if remaining >= size * 2:
        children.append(look.text(reading.name, size=size, grow=1, truncate=True))
    children.append(
        look.text(
            value,
            size=value_size,
            align="right",
            w=min(room, line_width(value, value_size) + 2),
        )
    )
    return {
        "type": "row",
        "w": width,
        "gap": GAP,
        "justify": "end",
        "padding": [0, GAP],
        "children": children,
    }


def _rows(
    context: WidgetContext, look: Look, entities: list[Entity], height: int
) -> list[dict[str, Any]]:
    box = context.box
    columns = 2 if box.width >= 2 * MIN_WIDTH and box.width > WIDE * box.height else 1
    width = box.width // columns
    capacity = max(2, height // clamp(box.width // 9, 22, 38)) * columns
    if context.options["maxRows"] is not None:
        capacity = min(capacity, int(context.options["maxRows"]))
    shown = _readings(entities[:capacity], context, look.ink)
    rows = -(-len(shown) // columns)
    icon = context.options["showIcon"] and box.height >= 100

    def fits(size: int) -> bool:
        room = width - 4 * GAP - (size + GAP if icon else 0)
        return all(
            line_width(item.name, size) + line_width(item.text, size) <= room
            for item in shown
        )

    size = list_text_size(context.options, height // rows, fits)
    children: list[dict[str, Any]] = []
    for start in range(0, len(shown), columns):
        if children and context.options["showDividers"]:
            children.append(look.divider())
        cells = [
            _cell(look, item, width, size, icon=icon)
            for item in shown[start : start + columns]
        ]
        children.append({"type": "row", "grow": 1, "children": cells})
    return children


def _card(context: WidgetContext, look: Look, device: Entity) -> dict[str, Any]:
    options = context.options
    box = context.box
    title = options["title"] or device["name"] or device["model"]
    entities = choose(device["entities"])
    message = ""
    if not entities:
        message = context.t("nothing")
    elif all(item["state"] == "unavailable" for item in entities):
        message = entities[0]["display_state"]
    if box.width < MIN_WIDTH or box.height < MIN_HEIGHT:
        value = message or _readings(entities[:1], context, look.ink)[0].text
        return look.message(box, value)
    size = min(clamp(box.height // 6, 14, 36), size_limit(options, 36))
    height = box.height - size * 2
    children = [look.text(title, size=size, align="center", truncate=True)]
    if message:
        children.append(
            look.text(
                message,
                size=fit_text(message, box.width - 16, size),
                align="center",
                truncate=True,
            )
        )
        return {
            "type": "column",
            **look.frame(),
            "justify": "center",
            "gap": GAP,
            "padding": GAP,
            "children": children,
        }
    if options["showArea"] and device["area"] and box.height >= 120:
        area_size = max(10, size * 2 // 3)
        children.append(
            look.text(device["area"], size=area_size, align="center", truncate=True)
        )
        height -= area_size * 3 // 2
    children.extend(_rows(context, look, entities, height))
    return {"type": "column", **look.frame(), "padding": [GAP, 0], "children": children}


@show_old_data
def render(context: WidgetContext) -> list[dict[str, Any]]:
    """Draw the device, or explain why it cannot be shown."""
    look = Look.of(context)
    devices = context.data["device"]
    if not devices:
        return compose(context, look.message(context.box, context.t("choose_device")))
    if devices[0]["missing"]:
        return compose(context, look.message(context.box, context.t("not_found")))
    return compose(context, _card(context, look, devices[0]))


RENDERER = render
