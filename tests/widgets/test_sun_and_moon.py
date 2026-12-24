"""Sun and moon: what is drawn for the sun of the day and the phase of the moon."""

from __future__ import annotations

from dataclasses import replace
from datetime import datetime
from itertools import combinations
from typing import Any

import pytest

from custom_components.opendisplay_studio import measure
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.palette import PALETTE_COLORS, lightness
from custom_components.opendisplay_studio.sdk.typeface import render_in_font
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    draw,
    load_states,
    with_options,
)

WIDGET = "sun-and-moon"
STATES = load_states(BUILTIN_WIDGET_DIRECTORY / "sun_and_moon")
SIZES = catalog_sizes(DEFAULT_REGISTRY, WIDGET)
STRIP = (400, 60)
TALL = (160, 400)
MOON_FRAME = (120, 120)


def elements_of(
    state: dict[str, Any] | str = "both",
    frame: tuple[int, int] = SIZES["default"],
    language: str = "en",
    **options: Any,
) -> list[dict[str, Any]]:
    chosen = STATES[state] if isinstance(state, str) else state
    chosen = {**with_options(chosen, options), "language": language}
    context = context_for(DEFAULT_REGISTRY, WIDGET, chosen, frame)
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


def texts(*arguments: Any, **options: Any) -> list[str]:
    elements = elements_of(*arguments, **options)
    return [element["value"] for element in elements if element["type"] == "text"]


def has_moon(elements: list[dict[str, Any]]) -> bool:
    return any(element["type"] == "circle" for element in elements)


def with_moon(angle: float, *, southern: bool = False) -> dict[str, Any]:
    """Return a state that shows only a moon."""
    sky = {
        "sun": None,
        "moon": {"phase": "full_moon", "angle": angle},
        "southern": southern,
    }
    return {
        **STATES["only-moon"],
        "options": {"show": "moon", "showFrame": False},
        "data": {"sky": [sky]},
    }


async def dark_shares(state: dict[str, Any], **options: Any) -> tuple[float, float]:
    """Return how much of the left and of the right half of the moon is dark."""
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, with_options(state, options), MOON_FRAME
    )
    image, elements = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
    disc = next(element for element in elements if element["type"] == "circle")
    x, y, radius = disc["x"], disc["y"], disc["radius"]
    # The upright line through the middle, without the outline.
    gray = image.convert("L")
    inner = radius - 3
    left = [gray.getpixel((x - offset, y)) < 128 for offset in range(1, inner)]
    right = [gray.getpixel((x + offset, y)) < 128 for offset in range(1, inner)]
    return sum(left) / len(left), sum(right) / len(right)


def test_the_times_are_beside_the_moon_with_what_they_are() -> None:
    assert texts() == [
        "Sunrise",
        "07:38",
        "Sunset",
        "18:06",
        "Day length",
        "10 h 28 min",
        "Waxing",
        "gibbous",
    ]


@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("de", {"Aufgang", "Untergang", "Tageslänge", "Zunehmender Dreiviertelmond"}),
        ("pl", {"Wschód", "Zachód", "Długość dnia", "Przybywający garbaty"}),
    ],
)
def test_the_words_are_those_of_the_language(language: str, words: set[str]) -> None:
    assert words <= set(texts(frame=(800, 480), language=language))


def test_the_user_picks_what_is_shown() -> None:
    assert texts(show="moon") == ["Waxing gibbous"]
    assert has_moon(elements_of(show="moon"))
    assert "Waxing gibbous" not in texts(show="sun")
    assert not has_moon(elements_of(show="sun"))
    assert "Day length" not in texts(showDayLength=False)
    assert "6:06 PM" in texts(use24h=False)


@pytest.mark.parametrize(
    ("state", "shown"),
    [
        ("polar-day", ["Midnight sun", "Day length", "24 h"]),
        ("polar-night", ["Polar night", "Day length", "0 h"]),
        (
            "no-sunset",
            ["Sunrise", "00:51", "Sunset", "none", "Day length", "23 h 50 min"],
        ),
    ],
)
def test_a_sun_that_stays_up_or_down_is_said_in_words(
    state: str, shown: list[str]
) -> None:
    assert texts(state, show="sun") == shown


def test_a_home_without_a_place_says_what_to_do_and_keeps_the_moon() -> None:
    assert texts("missing-sources") == ["Set your home location", "Waxing", "crescent"]
    assert texts("missing-sources", show="moon") == ["Waxing crescent"]


@pytest.mark.parametrize(
    ("angle", "left", "right"),
    [
        (0, 1, 1),
        (90, 1, 0),
        (180, 0, 0),
        (270, 0, 1),
        (60, 1, 0.5),
        (120, 0.5, 0),
        (240, 0, 0.5),
        (300, 0.5, 1),
    ],
)
async def test_the_lit_side_is_the_one_in_the_sky(
    angle: float, left: float, right: float
) -> None:
    north = await dark_shares(with_moon(angle))
    south = await dark_shares(with_moon(angle, southern=True))

    assert north == pytest.approx((left, right), abs=0.07)
    assert south == pytest.approx((right, left), abs=0.07)


@pytest.mark.parametrize(
    ("ink", "paper"),
    [("white", "black"), ("blue", "white"), ("yellow", "black"), ("white", "white")],
)
async def test_the_shadow_is_dark_whatever_the_colors(ink: str, paper: str) -> None:
    shares = await dark_shares(with_moon(90), color=ink, background=paper)

    assert shares == (1, 0)


@pytest.mark.parametrize("palette", PALETTE_COLORS)
@pytest.mark.parametrize(
    ("ink", "paper"),
    [
        ("accent", "white"),
        ("black", "accent"),
        ("accent", "accent"),
        ("black", "transparent"),
        ("white", "transparent"),
        ("transparent", "transparent"),
    ],
)
def test_a_color_that_every_palette_has_keeps_the_moon_readable(
    ink: str, paper: str, palette: str
) -> None:
    state = with_options(with_moon(90), {"color": ink, "background": paper})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, MOON_FRAME, palette)
    elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)

    shadow = next(element for element in elements if element["type"] == "circle")
    lit = next(element for element in elements if element["type"] == "polygon")
    assert lightness(shadow["fill"]) < lightness(lit["fill"])


def test_a_strip_has_everything_on_one_line() -> None:
    elements = [e for e in elements_of(frame=STRIP) if e["type"] == "text"]

    assert [e["value"] for e in elements] == ["07:38", "18:06", "10 h 28 min"]
    assert len({element["y"] for element in elements}) == 1


def test_a_tall_frame_has_the_moon_under_the_times() -> None:
    elements = elements_of(frame=TALL)

    times = [e["y"] for e in elements if e["type"] == "text"][:3]
    moon = next(e for e in elements if e["type"] == "circle")
    assert moon["y"] > max(times)


def test_the_size_can_be_smaller_and_stays_readable() -> None:
    def largest(size: str) -> int:
        elements = elements_of(frame=SIZES["large"], size=size)
        return max(e["size"] for e in elements if e["type"] == "text")

    assert 14 <= largest("small") < largest("medium") < largest("auto")


@pytest.mark.parametrize(
    "font", ["ppb.ttf", "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"]
)
@pytest.mark.parametrize("frame", [*SIZES.values(), (296, 128), STRIP, TALL])
@pytest.mark.parametrize("state", STATES)
def test_no_line_is_broken_and_no_text_overlaps(
    state: str, frame: tuple[int, int], font: str
) -> None:
    elements = [e for e in elements_of(state, frame, font=font) if e["type"] == "text"]
    boxes = [measure.primitive_box(element, frame) for element in elements]

    assert elements
    assert all(len(measure.text_lines(element)) == 1 for element in elements)
    for first, second in combinations(boxes, 2):
        assert (
            first.right <= second.x
            or second.right <= first.x
            or first.bottom <= second.y
            or second.bottom <= first.y
        )


@pytest.mark.parametrize("shown", ["both", "sun"])
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("state", ["polar-day", "polar-night", "missing-sources"])
def test_a_message_is_said_from_the_smallest_size_on(
    state: str, language: str, shown: str
) -> None:
    key = {
        "polar-day": "always_up",
        "polar-night": "always_down",
        "missing-sources": "no_location",
    }[state]
    message = DEFAULT_REGISTRY.strings(WIDGET, language)[key]
    for width in range(120, 165, 4):
        for height in range(64, 200, 8):
            words = " ".join(texts(state, (width, height), language, show=shown))
            assert words.startswith(message), (width, height)


@pytest.mark.parametrize("shown", ["both", "sun"])
@pytest.mark.parametrize("state", ["polar-day", "polar-night", "missing-sources"])
def test_a_message_without_room_leaves_its_icon(state: str, shown: str) -> None:
    elements = elements_of(state, (60, 40), "de", show=shown)

    icons = [e["value"] for e in elements if e["type"] == "icon"]
    assert len(icons) == 1
    assert not [e for e in elements if e["type"] == "text"]
    assert has_moon(elements) == (shown == "both")


SMALL_SIDES = (1, 8, 14, 18, 24, 31, 46, 60, 90)


@pytest.mark.parametrize(
    "state", ["both", "longest-english", "polish-south", "no-sunset", "missing-sources"]
)
@pytest.mark.parametrize("shown", ["both", "sun", "moon"])
async def test_nothing_leaves_a_small_or_narrow_frame(state: str, shown: str) -> None:
    margin = 40
    frames = [
        *((width, height) for width in SMALL_SIDES for height in SMALL_SIDES),
        *((800, height) for height in SMALL_SIDES),
        *((width, 480) for width in SMALL_SIDES),
    ]
    for width, height in frames:
        options = {"show": shown, "showFrame": False}
        context = context_for(
            DEFAULT_REGISTRY,
            WIDGET,
            with_options(STATES[state], options),
            (width, height),
        )
        elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)
        moved = context_for(
            DEFAULT_REGISTRY,
            WIDGET,
            STATES[state],
            (width + 2 * margin, height + 2 * margin),
        )
        inside = replace(context, box=Box(margin, margin, width, height))
        shifted = DEFAULT_REGISTRY.renderer(WIDGET)(inside)
        assert len(shifted) == len(elements)

        image, _ = await draw(moved, lambda _, drawn=shifted: drawn)

        ink = image.convert("L").point(lambda level: 255 - level).getbbox()
        if ink is not None:
            assert ink[0] >= margin, (width, height)
            assert ink[1] >= margin, (width, height)
            assert ink[2] <= margin + width, (width, height)
            assert ink[3] <= margin + height, (width, height)


@pytest.mark.parametrize("state", STATES)
@pytest.mark.parametrize("frame", [(120, 64), (360, 160), (800, 480), (1600, 1200)])
def test_a_large_frame_needs_few_measurements(
    frame: tuple[int, int], state: str
) -> None:
    measure._measured_size.cache_clear()

    elements_of(state, frame)

    assert measure._measured_size.cache_info().misses <= 100


@pytest.mark.parametrize("digits", ["11:11", "00:00", "07:38"])
def test_the_size_does_not_change_from_day_to_day(digits: str) -> None:
    sky = STATES["both"]["data"]["sky"][0]
    moment = f"2026-10-22T{digits}:00+02:00"
    state = {
        **STATES["both"],
        "data": {"sky": [{**sky, "sun": {**sky["sun"], "start": moment}}]},
    }

    def sizes(chosen: dict[str, Any] | str) -> list[int]:
        return [e["size"] for e in elements_of(chosen) if e["type"] == "text"]

    assert datetime.fromisoformat(moment)
    assert sizes(state) == sizes("both")
