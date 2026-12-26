"""Read the state of a sensor as a number, a text to show and an alert."""

from __future__ import annotations

from dataclasses import dataclass
from math import isfinite
from typing import Any, Final

from custom_components.opendisplay_studio.odl import WidgetContext
from custom_components.opendisplay_studio.sdk.locale import DEFAULT_LANGUAGE, locale

# Entities whose state is always a word, and that have numbers as attributes.
WORD_DOMAINS: Final = frozenset({"climate", "humidifier", "water_heater", "weather"})


@dataclass(frozen=True, slots=True)
class Reading:
    """What one entity shows: its name, icon, value, unit and the color of the value."""

    name: str
    icon: str
    value: str
    unit: str
    color: str
    # An attribute can be a long list or text, unlike what a sensor measures.
    is_attribute: bool = False

    @property
    def text(self) -> str:
        """Return the value with its unit, as drawn."""
        return f"{self.value} {self.unit}" if self.unit else self.value


def number_of(value: str) -> float | None:
    """Return `value` as a number, or None when it is not one."""
    try:
        return float(value)
    except ValueError:
        return None


def needs_number(data: dict[str, Any]) -> bool:
    """
    Return whether a dial has a word where another attribute would be a number.

    That is so for a thermostat without an attribute, whose state is a word, and for an
    attribute that is one. A sensor without a number has no other choice.
    """
    if data["missing"] or number_of(data["state"]) is not None:
        return False
    if data.get("attribute"):
        return bool(data["available"])
    return data["id"].partition(".")[0] in WORD_DOMAINS


def number_text(text: str, language: str) -> str:
    """Write a numeric string with the decimal sign of the dashboard."""
    return text.replace(".", locale(language)["format"]["decimal"])


def format_value(
    state: str, display_state: str, decimals: str, language: str = DEFAULT_LANGUAGE
) -> str:
    """
    Return the value of a sensor as it is shown.

    A state that is not a number is shown as Home Assistant words it. A number is shown
    as reported, with `decimals` as "auto", or rounded to that many places.
    A text such as "7e1234567" is no number, because none is that large.
    """
    number = number_of(state)
    if number is None:
        return display_state
    as_reported = decimals == "auto" or not isfinite(number)
    text = state if as_reported else f"{number:.{int(decimals)}f}"
    return number_text(text, language)


def value_of(
    data: dict[str, Any], decimals: str, language: str = DEFAULT_LANGUAGE
) -> str:
    """Return the state in the data of an entity, or its attribute, as it is shown."""
    # An attribute is a number with all its digits, unlike a state.
    is_rounded = data.get("attribute") and decimals == "auto"
    state = data["display_state"] if is_rounded else data["state"]
    return format_value(state, data["display_state"], decimals, language)


def format_temperature(
    value: object, unit: str, decimals: str, language: str = DEFAULT_LANGUAGE
) -> str:
    """
    Return a temperature with its unit as `format_value` does, "—" without one.

    One that rounds to zero has no minus sign.
    """
    if not isinstance(value, int | float):
        return "—"
    number = format_value(str(value), "", decimals)
    if number_of(number) == 0:
        number = number.removeprefix("-")
    return f"{number_text(number, language)}{unit or '°'}"


def limit_of(options: dict[str, Any], key: str) -> float | None:
    """Return the number a text option holds, or None when it is empty or not one."""
    return number_of(str(options.get(key, "")))


def is_alert(state: str, options: dict[str, Any]) -> bool:
    """Return whether the state is below `alertBelow` or above `alertAbove`."""
    number = number_of(state)
    if number is None:
        return False
    below = limit_of(options, "alertBelow")
    above = limit_of(options, "alertAbove")
    return (below is not None and number < below) or (
        above is not None and number > above
    )


def readings_of(context: WidgetContext, ink: str) -> list[Reading]:
    """
    Return what each picked entity shows, in the order they were picked.

    A value outside the limits of `alertBelow` and `alertAbove`, when the widget has
    them, is drawn in `alertColor`; any other is drawn in `ink`.
    """
    options = context.options
    found: list[Reading] = []
    for pick, data in zip(
        context.sources["entities"], context.data["entities"], strict=True
    ):
        alert = is_alert(data["state"], options)
        found.append(
            Reading(
                name=pick.get("label") or data["name"],
                icon=pick.get("icon") or data["icon"],
                value=value_of(data, options["decimals"], context.language),
                unit=data["unit"] if options["showUnit"] else "",
                color=options["alertColor"] if alert else ink,
                is_attribute=bool(data.get("attribute")),
            )
        )
    return found
