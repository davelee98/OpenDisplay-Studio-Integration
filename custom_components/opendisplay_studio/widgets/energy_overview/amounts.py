"""What the energy overview says: names, power and energy in words and numbers."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Final

from custom_components.opendisplay_studio.sdk import WidgetContext, number_text

UNKNOWN: Final = "—"
POWER_UNITS: Final = ("W", "kW", "MW")
ENERGY_UNITS: Final = ("Wh", "kWh", "MWh")

SOLAR: Final = "solar"
GRID: Final = "grid"
BATTERY: Final = "battery"
HOME: Final = "home"

OPTIONS: Final = {
    SOLAR: "showSolar",
    GRID: "showGrid",
    BATTERY: "showBattery",
    HOME: "showHome",
}
ICONS: Final = {SOLAR: "white-balance-sunny", GRID: "transmission-tower", HOME: "home"}
# The words for power into the home and out of it.
DIRECTIONS: Final = {
    GRID: ("from_grid", "to_grid"),
    BATTERY: ("discharging", "charging"),
}
# What is counted of each kind over the day. One amount alone needs no word.
FLOWS: Final = {
    SOLAR: (SOLAR,),
    GRID: ("used", "returned"),
    BATTERY: ("charged", "discharged"),
    HOME: (HOME,),
}


@dataclass(frozen=True, slots=True)
class Amount:
    """One number with its unit."""

    value: str
    # What it is, when the name of the field stands beside it, or "".
    word: str
    # What it is, when it stands alone.
    name: str


@dataclass(frozen=True, slots=True)
class Field:
    """Solar, grid, battery or home."""

    kind: str
    name: str
    icon: str
    # The charge of the battery, such as "64%", or "".
    level: str
    now: Amount | None
    today: tuple[Amount, ...]

    @property
    def name_with_level(self) -> str:
        """Return the name, with the charge of a battery behind it."""
        return f"{self.name} {self.level}".rstrip()


def _with_unit(
    value: float, units: tuple[str, ...], decimals: int, language: str
) -> str:
    """
    Return an amount of the smallest unit with the unit that suits it.

    The smallest unit has no decimals: 0.04 kW is easier to read as 40 W.
    """
    unit = 0
    # Compared as drawn, so that 999.7 W is 1.0 kW and never 1000 W.
    while round(value) >= 1000 and unit < len(units) - 1:
        value /= 1000
        unit += 1
        if round(value, decimals) < 1000:
            break
    number = f"{value:.{decimals if unit else 0}f}"
    return f"{number_text(number, language)} {units[unit]}"


def _is_nothing(value: float) -> bool:
    """Tell whether an amount is drawn as 0, which has no direction."""
    return round(abs(value)) == 0


def power_text(watts: float | None, decimals: int, language: str) -> str:
    """Return a power without its direction."""
    if watts is None:
        return UNKNOWN
    return _with_unit(abs(watts), POWER_UNITS, decimals, language)


def energy_text(kilowatt_hours: float | None, decimals: int, language: str) -> str:
    """Return an energy; a corrected meter can go below 0."""
    if kilowatt_hours is None:
        return UNKNOWN
    watt_hours = kilowatt_hours * 1000
    if _is_nothing(watt_hours):
        return "0 kWh"
    sign = "-" if watt_hours < 0 else ""
    return sign + _with_unit(abs(watt_hours), ENERGY_UNITS, decimals, language)


def _level(data: dict[str, Any], kind: str) -> float | None:
    level: float | None = data["battery_level"]
    return level if kind == BATTERY else None


def _icon(data: dict[str, Any], kind: str) -> str:
    """Return the icon of a kind; the one of a battery shows how full it is."""
    if kind != BATTERY:
        return ICONS[kind]
    level = _level(data, kind)
    power = data["now"].get(BATTERY)
    name = "battery"
    if power is not None and power < 0 and not _is_nothing(power):
        name = "battery-charging"
    if level is None:
        return name
    tens = min(100, max(0, round(level / 10) * 10))
    if tens == 0:
        return f"{name}-outline"
    # The full battery has no number, except when it is charged.
    return "battery" if (name, tens) == ("battery", 100) else f"{name}-{tens}"


def _now(context: WidgetContext, data: dict[str, Any], kind: str) -> Amount:
    watts = data["now"].get(kind)
    value = power_text(watts, int(context.options["decimals"]), context.language)
    if kind not in DIRECTIONS or watts is None or _is_nothing(watts):
        return Amount(value, "", context.t(kind))
    word = DIRECTIONS[kind][0 if watts > 0 else 1]
    return Amount(value, context.t(word), context.t(f"{word}_alone"))


def _today(
    context: WidgetContext, data: dict[str, Any], kind: str
) -> tuple[Amount, ...]:
    """Return the amounts of today; only those that the home measures."""
    today = data["today"]
    # Old data can be from yesterday.
    is_today = today["date"] == context.now.date().isoformat()
    decimals = int(context.options["decimals"])
    amounts = []
    for flow in FLOWS[kind]:
        if flow not in today:
            continue
        value = energy_text(
            today[flow] if is_today else None, decimals, context.language
        )
        if flow == kind:
            amounts.append(Amount(value, "", context.t(kind)))
        else:
            amounts.append(Amount(value, context.t(flow), context.t(f"{flow}_alone")))
    return tuple(amounts) or (Amount(UNKNOWN, "", context.t(kind)),)


def fields_of(context: WidgetContext) -> list[Field]:
    """
    Return what the home has and the user wants to see.

    The power is left out when no kind has a sensor for it. When only some have one,
    the others say that theirs is not known.
    """
    data = context.data["energy"][0]
    has_now = context.options["showNow"] and bool(data["now"])
    has_today = context.options["showToday"] and data["today"] is not None
    if not has_now and not has_today:
        return []
    fields = []
    for kind in (*data["kinds"], HOME):
        if not context.options[OPTIONS[kind]]:
            continue
        level = _level(data, kind)
        fields.append(
            Field(
                kind=kind,
                name=context.t(kind),
                icon=_icon(data, kind),
                level="" if level is None else f"{round(level)}%",
                now=_now(context, data, kind) if has_now else None,
                today=_today(context, data, kind) if has_today else (),
            )
        )
    return fields
