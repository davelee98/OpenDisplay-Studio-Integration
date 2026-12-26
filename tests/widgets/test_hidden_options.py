"""
An option that the panel hides has no effect on the picture.

The panel hides an option because of `showWhen` in `widget.yml`, but its value stays in
the dashboard and the renderer still gets it. So a built-in may only hide what changes
nothing. The cases come from the manifests: every state is drawn in every shape with
each value of an option that others need, once for each of several values of all options
that are hidden then.
"""

from __future__ import annotations

import math
from collections.abc import Iterator
from copy import deepcopy
from datetime import datetime
from typing import Any

import pytest

from custom_components.opendisplay_studio.fonts import DEFAULT_FONT
from custom_components.opendisplay_studio.sdk.charts import LONG_SPANS, bar_window
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.calendar.provider import fetch_range
from custom_components.opendisplay_studio.widgets.options import (
    option_defaults,
    option_fields,
)
from scripts.widget_devkit.scenario import context_for, with_options

from .test_catalog import STATES, sizes

# Wider, higher and flatter than any limit at which an Inklet changes its layout.
SHAPES = {"square": (1, 1), "tall": (0.6, 1.7), "strip": (2.6, 0.38)}
LONGEST_SQUARE = 400
# More values of a hidden option take long and tell nothing new.
ENOUGH_VALUES = 3

NOW = datetime.fromisoformat("2026-06-17T10:30:00+02:00")
FIELDS = {
    widget_id: option_fields(DEFAULT_REGISTRY.definition(widget_id))
    for widget_id in sorted(DEFAULT_REGISTRY.widget_types)
}
SAMPLES = {
    "boolean": [True, False],
    "date": ["2026-06-17", "2027-02-28"],
    "icon": ["mdi:home", "mdi:star"],
    "opendisplay_ranges": [
        [],
        [{"from": None, "color": "yellow"}, {"from": 20, "color": "red"}],
    ],
    "state": ["21.4", "unlocked", "heating"],
    "text": ["", "Something else"],
    "opendisplay_color": ["black", "red", "white"],
    "opendisplay_font": [DEFAULT_FONT, "rbm.ttf"],
}


def shapes(widget_id: str) -> list[tuple[int, int]]:
    """Return sizes that reach every layout; the catalog only has the usual shape."""
    usual = sizes(widget_id)
    side = min(math.sqrt(math.prod(usual["default"])), LONGEST_SQUARE)
    return [
        usual["min"],
        usual["default"],
        *((round(side * x), round(side * y)) for x, y in SHAPES.values()),
    ]


def values_of(field: dict[str, Any]) -> list[Any]:
    """Return different values that the option can have."""
    kind, config = next(iter(field["selector"].items()))
    if kind == "select":
        return list(config["options"])
    if kind == "number":
        return [config.get("min", -10), config.get("max", 200)]
    return SAMPLES[kind]


def is_shown(widget_id: str, key: str, options: dict[str, Any]) -> bool:
    """Say what the panel shows: a chain hides what follows a hidden option."""
    return all(
        options[needed] in wanted and is_shown(widget_id, needed, options)
        for needed, wanted in FIELDS[widget_id][key].get("showWhen", {}).items()
    )


def making_shown(widget_id: str, key: str) -> dict[str, Any]:
    """Return the values that make the panel show an option."""
    values: dict[str, Any] = {}
    for needed, wanted in FIELDS[widget_id][key].get("showWhen", {}).items():
        values |= {needed: wanted[0]} | making_shown(widget_id, needed)
    return values


def needed_options(widget_id: str) -> list[str]:
    """Return every option on which another one depends."""
    needed = [
        next(iter(field["showWhen"]))
        for field in FIELDS[widget_id].values()
        if "showWhen" in field
    ]
    return list(dict.fromkeys(needed))


def everything_on(widget_id: str) -> dict[str, Any]:
    """Return other choices than the states make: every switch on, every last choice."""
    choices = {}
    for key, field in FIELDS[widget_id].items():
        kind = next(iter(field["selector"]))
        if kind == "boolean":
            choices[key] = True
        elif kind == "select":
            choices[key] = values_of(field)[-1]
    return choices


def cases_with_hidden_options(
    widget_id: str, base: dict[str, Any]
) -> Iterator[tuple[dict[str, Any], list[dict[str, Any]]]]:
    """Give the options of a case, and several sets of values for those hidden in it."""
    fields = FIELDS[widget_id]
    defaults = option_defaults(DEFAULT_REGISTRY.definition(widget_id))
    for needed in needed_options(widget_id):
        for value in values_of(fields[needed]):
            chosen = {**making_shown(widget_id, needed), needed: value}
            options = {**defaults, **base, **chosen}
            hidden = {
                key: values_of(field)
                for key, field in fields.items()
                if not is_shown(widget_id, key, options)
            }
            most = max((len(values) for values in hidden.values()), default=0)
            count = min(most, ENOUGH_VALUES)
            yield (
                chosen,
                [
                    {key: values[i % len(values)] for key, values in hidden.items()}
                    for i in range(count)
                ],
            )


def drawing(
    widget_id: str,
    state: dict[str, Any],
    options: dict[str, Any],
    size: tuple[int, int],
) -> tuple[list[dict[str, Any]], datetime | None]:
    """Return the elements and the time of the next picture, on which all depends."""
    package = DEFAULT_REGISTRY.package(widget_id)
    context = context_for(
        DEFAULT_REGISTRY, widget_id, with_options(state, options), size
    )
    change = package.next_change and package.next_change(context)
    return render_in_font(package.renderer, context), change


CASES = [
    pytest.param(widget_id, state_id, id=f"{widget_id}-{state_id}")
    for widget_id, states in STATES.items()
    if needed_options(widget_id)
    for state_id in states
]


@pytest.mark.parametrize(("widget_id", "state_id"), CASES)
def test_a_hidden_option_changes_nothing(widget_id: str, state_id: str) -> None:
    state = deepcopy(STATES[widget_id][state_id])
    everything = {**state["options"], **everything_on(widget_id)}
    drawings = [
        (state["options"], shapes(widget_id)),
        (everything, [sizes(widget_id)["default"]]),
    ]
    for base, drawn in drawings:
        for chosen, hidden in cases_with_hidden_options(widget_id, base):
            for size in drawn:
                seen = [
                    drawing(widget_id, state, {**base, **chosen, **values}, size)
                    for values in hidden
                ]
                assert all(one == seen[0] for one in seen), f"{chosen} at {size}"


def test_every_built_in_hides_something() -> None:
    assert all(needed_options(widget_id) for widget_id in FIELDS)


@pytest.mark.parametrize(
    "view", FIELDS["calendar"]["view"]["selector"]["select"]["options"]
)
def test_the_calendar_reads_the_same_events_whatever_is_hidden(view: str) -> None:
    fields = FIELDS["calendar"]
    parameters = DEFAULT_REGISTRY.definition("calendar")["data"]["calendar:events"]
    options = {**option_defaults(DEFAULT_REGISTRY.definition("calendar")), "view": view}
    hidden = [key for key in parameters if not is_shown("calendar", key, options)]

    assert hidden
    for key in hidden:
        ranges = {fetch_range({**options, key: v}, NOW) for v in values_of(fields[key])}
        assert len(ranges) == 1, key


@pytest.mark.parametrize("span", LONG_SPANS)
def test_a_long_history_does_not_depend_on_the_hidden_hours(span: str) -> None:
    hours = values_of(FIELDS["history-chart"]["hours"])

    assert not is_shown("history-chart", "hours", {"span": span})
    assert len({bar_window(span, count, NOW) for count in hours}) == 1
