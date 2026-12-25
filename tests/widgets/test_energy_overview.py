"""Energy overview: what is said about solar, grid, battery and home, and where."""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from custom_components.opendisplay_studio.widgets.energy_overview.amounts import (
    energy_text,
    power_text,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    draw,
    load_states,
    picture_of,
    with_options,
)

WIDGET = "energy-overview"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "energy_overview")
DEFAULT = catalog_sizes(DEFAULT_REGISTRY, WIDGET)["default"]
SMALLEST = catalog_sizes(DEFAULT_REGISTRY, WIDGET)["min"]


def with_data(state: str = "sunny", **changes: Any) -> dict[str, Any]:
    """Return a state in which the provider gave something else."""
    chosen = STATES[state]
    data = {**chosen["data"]["energy"][0], **changes}
    return {**chosen, "data": {"energy": [data]}}


def elements_of(
    state: dict[str, Any] | str = "sunny",
    frame: tuple[int, int] = DEFAULT,
    language: str | None = None,
    **options: Any,
) -> list[dict[str, Any]]:
    chosen = STATES[state] if isinstance(state, str) else state
    chosen = with_options(chosen, options)
    if language:
        chosen = {**chosen, "language": language}
    context = context_for(DEFAULT_REGISTRY, WIDGET, chosen, frame)
    return DEFAULT_REGISTRY.renderer(WIDGET)(context)


def texts(*arguments: Any, **options: Any) -> list[str]:
    elements = elements_of(*arguments, **options)
    return [element["value"] for element in elements if element["type"] == "text"]


def icons(*arguments: Any, **options: Any) -> list[str]:
    elements = elements_of(*arguments, **options)
    return [element["value"] for element in elements if element["type"] == "icon"]


@pytest.mark.parametrize(
    ("watts", "text"),
    [
        (0.4, "0 W"),
        (40, "40 W"),
        (-300, "300 W"),
        (999.4, "999 W"),
        # Never "1000 W".
        (999.7, "1.0 kW"),
        (1040, "1.0 kW"),
        (248800, "248.8 kW"),
        (999960, "1.0 MW"),
        (None, "—"),
    ],
)
def test_a_power_has_the_unit_that_suits_it(watts: float | None, text: str) -> None:
    assert power_text(watts, 1, "en") == text


@pytest.mark.parametrize(
    ("energy", "text"),
    [
        (0, "0 kWh"),
        (0.04, "40 Wh"),
        (12.44, "12,4 kWh"),
        (1450, "1,4 MWh"),
        (-2.5, "-2,5 kWh"),
        (None, "—"),
    ],
)
def test_an_energy_has_the_unit_that_suits_it(energy: float | None, text: str) -> None:
    assert energy_text(energy, 1, "de") == text


def test_the_default_frame_says_everything() -> None:
    assert texts() == [
        "Now",
        "Today",
        "Solar",
        "2.4 kW",
        "12.4 kWh",
        "Grid",
        "to grid",
        "300 W",
        "3.1 kWh used",
        "5.2 kWh returned",
        "Battery 64%",
        "charging",
        "1.1 kW",
        "4.0 kWh charged",
        "2.2 kWh used",
        "Home",
        "1.0 kW",
        "8.5 kWh",
    ]


@pytest.mark.parametrize(
    ("grid", "battery", "words"),
    [
        (300.0, 900.0, {"from grid", "discharging"}),
        (-300.0, -900.0, {"to grid", "charging"}),
        # What is drawn as 0 has no direction.
        (0.3, -0.2, set()),
        (None, None, set()),
    ],
)
def test_words_tell_the_direction(
    grid: float | None, battery: float | None, words: set[str]
) -> None:
    now = {"solar": 0.0, "grid": grid, "battery": battery, "home": 300.0}
    directions = {"from grid", "to grid", "charging", "discharging"}

    assert set(texts(with_data(now=now))) & directions == words


def test_a_home_shows_only_what_it_has() -> None:
    assert not {"Solar", "Battery"} & set(texts("only-grid"))
    assert {"Grid", "Home"} <= set(texts("only-grid"))
    # It does not measure what goes back.
    assert not any("returned" in text for text in texts("only-grid"))


def test_the_user_picks_what_is_shown() -> None:
    assert "Solar" not in texts(showSolar=False)
    assert "Grid" not in texts(showGrid=False)
    assert "Battery 64%" not in texts(showBattery=False)
    assert "Home" not in texts(showHome=False)
    assert not any("kWh" in text for text in texts(showToday=False))
    assert not any("kW" in text.split() for text in texts(showNow=False))
    assert "2.40 kW" in texts(decimals="2")


@pytest.mark.parametrize(
    ("options", "message"),
    [
        ({"showNow": False, "showToday": False}, "Choose what to show"),
        (
            dict.fromkeys(("showSolar", "showGrid", "showBattery", "showHome"), False),
            "Choose what to show",
        ),
        ({"showToday": False}, "The energy dashboard has no power sensors"),
    ],
)
def test_nothing_to_show_says_why(options: dict[str, Any], message: str) -> None:
    assert " ".join(texts("no-power-sensors", **options)) == message


def test_a_provider_that_failed_says_so() -> None:
    state = {**STATES["sunny"], "data": {"energy": [{"id": "", "missing": True}]}}

    assert " ".join(texts(state)) == "Energy data unavailable"


def test_the_energy_of_yesterday_is_not_that_of_today() -> None:
    today = {**STATES["sunny"]["data"]["energy"][0]["today"], "date": "2026-06-20"}

    shown = texts(with_data(today=today))

    assert "2.4 kW" in shown
    assert not any("kWh" in text for text in shown if any(map(str.isdigit, text)))


def test_the_battery_looks_as_full_as_it_is() -> None:
    assert "battery-charging-60" in icons()
    assert "battery-40" in icons("night")
    assert "battery-outline" in icons("after-midnight")
    assert "battery" in icons("only-now")
    assert "battery-charging-100" in icons(with_data(battery_level=99.6))


@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("de", {"Jetzt", "Heute", "Netz", "ins Netz", "lädt", "5,2 kWh eingespeist"}),
        ("pl", {"Teraz", "Dzisiaj", "Sieć", "do sieci", "5,2 kWh oddane"}),
    ],
)
def test_the_words_are_those_of_the_language(language: str, words: set[str]) -> None:
    assert words <= set(texts(frame=(800, 480), language=language))


@pytest.mark.parametrize("language", ["en", "de", "pl"])
def test_the_smallest_frame_tells_the_direction_and_leaves_out_today(
    language: str,
) -> None:
    shown = texts("sunny", SMALLEST, language)
    direction = {"en": "To grid", "de": "Ins Netz", "pl": "Do sieci"}[language]

    assert direction in shown
    assert not any("kWh" in text for text in shown)
    assert sum("W" in text for text in shown) == 4


def test_a_frame_that_is_too_low_keeps_the_home_and_solar() -> None:
    assert texts("sunny", (160, 48)) == ["Solar", "2.4 kW", "Home", "1.0 kW"]


@pytest.mark.parametrize("height", range(24, 128, 4))
@pytest.mark.parametrize("hidden", [{}, {"showHome": False, "showSolar": False}])
def test_what_goes_both_ways_is_shown_whole_or_not_at_all(
    hidden: dict[str, bool], height: int
) -> None:
    """Only one of the two would look as if nothing had gone the other way."""
    shown = texts("no-power-sensors", (160, height), **hidden)

    assert ("From grid" in shown) == ("To grid" in shown)
    assert ("Charged" in shown) == ("Discharged" in shown)


@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("font", ["ppb.ttf", "rbm.ttf"])
@pytest.mark.parametrize("state", ["polish", "large-numbers", "no-power-sensors"])
@pytest.mark.parametrize(
    "frame",
    [(160, 80), (240, 96), (200, 200), (296, 128), (160, 400), (400, 160), (640, 200)],
)
async def test_every_text_is_whole_and_alone(
    state: str, language: str, frame: tuple[int, int], font: str
) -> None:
    """Each text is drawn twice: what it draws alone must be there, with a margin."""
    chosen = with_options({**STATES[state], "language": language}, {"font": font})
    context = context_for(DEFAULT_REGISTRY, WIDGET, chosen, frame)
    _, elements = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
    boxes = []
    for element in elements:
        if element["type"] not in {"text", "icon"}:
            continue
        assert "…" not in element["value"]
        # On a larger picture, so that what would be cut off is seen.
        moved = {**element, "x": element["x"] + 50, "y": element["y"] + 50}
        larger = (frame[0] + 100, frame[1] + 100)
        alone = await picture_of(context, [moved], larger)
        ink = alone.convert("L").point(lambda level: 255 - level).getbbox()
        assert ink is not None
        left, top, right, bottom = (edge - 50 for edge in ink)
        assert left >= 1
        assert top >= 1
        assert right <= frame[0] - 1
        assert bottom <= frame[1] - 1
        boxes.append((left, top, right, bottom, element["value"]))
    for index, first in enumerate(boxes):
        for second in boxes[index + 1 :]:
            assert (
                first[2] <= second[0]
                or second[2] <= first[0]
                or first[3] <= second[1]
                or second[3] <= first[1]
            ), f"{first} is on {second}"
