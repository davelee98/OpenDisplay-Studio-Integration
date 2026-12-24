"""The clock shows the time and date of the render, as the language writes them."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest

from custom_components.opendisplay_studio import measure
from custom_components.opendisplay_studio.fonts import STUDIO_FOLDER
from custom_components.opendisplay_studio.measure import primitive_box, text_lines
from custom_components.opendisplay_studio.odl import Box
from custom_components.opendisplay_studio.sdk import fit_height, line_height
from custom_components.opendisplay_studio.sdk.typeface import (
    measuring_with,
    render_in_font,
)
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import catalog_sizes, context_for, draw
from tests.test_items import dashboard
from tests.test_widgets import compile_widget, widget_item

if TYPE_CHECKING:
    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

WIDGET = "clock"
WARSAW = ZoneInfo("Europe/Warsaw")
MORNING = datetime(2026, 9, 30, 8, 5, tzinfo=WARSAW)
SIZES = catalog_sizes(DEFAULT_REGISTRY, WIDGET)
STRIP = (400, 60)
TALL = (160, 400)


def elements_of(
    now: datetime = MORNING,
    frame: tuple[int, int] = SIZES["default"],
    language: str = "en",
    **options: Any,
) -> list[dict[str, Any]]:
    context = context_for(
        DEFAULT_REGISTRY, WIDGET, state_of(now, language, options), frame
    )
    return render_in_font(DEFAULT_REGISTRY.renderer(WIDGET), context)


def state_of(now: datetime, language: str, options: dict[str, Any]) -> dict[str, Any]:
    return {
        "language": language,
        "now": now,
        "options": options,
        "sources": {},
        "data": {},
    }


def text_elements(elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [element for element in elements if element["type"] == "text"]


def texts(*arguments: Any, **options: Any) -> list[str]:
    return [e["value"] for e in text_elements(elements_of(*arguments, **options))]


def test_the_time_is_above_the_date_and_larger() -> None:
    time, date = text_elements(elements_of())

    assert time["value"] == "08:05"
    assert date["value"] == "Wednesday, 30 September"
    assert time["y"] < date["y"]
    assert time["size"] >= 2 * date["size"]


@pytest.mark.parametrize(
    ("hour", "minute", "with_24_hours", "with_12_hours"),
    [
        (0, 0, "00:00", "12:00 AM"),
        (0, 59, "00:59", "12:59 AM"),
        (9, 5, "09:05", "9:05 AM"),
        (12, 0, "12:00", "12:00 PM"),
        (23, 59, "23:59", "11:59 PM"),
    ],
)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
def test_the_time_in_24_and_12_hours(
    language: str, hour: int, minute: int, with_24_hours: str, with_12_hours: str
) -> None:
    now = MORNING.replace(hour=hour, minute=minute)

    assert texts(now, language=language, format="time") == [with_24_hours]
    assert texts(now, language=language, format="time", use24h=False) == [with_12_hours]


def test_the_date_changes_at_midnight() -> None:
    before = datetime(2026, 12, 31, 23, 59, tzinfo=WARSAW)

    assert texts(before) == ["23:59", "Thursday, 31 December"]
    assert texts(before + timedelta(minutes=1)) == ["00:00", "Friday, 1 January"]


@pytest.mark.parametrize(
    ("utc", "shown"),
    [
        # An hour is skipped in spring.
        (datetime(2026, 3, 29, 0, 59, tzinfo=UTC), ["01:59", "Sunday, 29 March"]),
        (datetime(2026, 3, 29, 1, 0, tzinfo=UTC), ["03:00", "Sunday, 29 March"]),
        # An hour comes twice in autumn.
        (datetime(2026, 10, 25, 0, 30, tzinfo=UTC), ["02:30", "Sunday, 25 October"]),
        (datetime(2026, 10, 25, 1, 30, tzinfo=UTC), ["02:30", "Sunday, 25 October"]),
        (datetime(2026, 10, 25, 2, 0, tzinfo=UTC), ["03:00", "Sunday, 25 October"]),
        # The day at home differs from the day in UTC.
        (datetime(2026, 6, 30, 22, 0, tzinfo=UTC), ["00:00", "Wednesday, 1 July"]),
    ],
)
async def test_a_dashboard_shows_the_time_zone_of_home_assistant(
    hass: HomeAssistant,
    freezer: FrozenDateTimeFactory,
    utc: datetime,
    shown: list[str],
) -> None:
    await hass.config.async_set_time_zone(str(WARSAW))
    freezer.move_to(utc)

    compiled = await compile_widget(hass, widget_item(WIDGET))

    assert [e["value"] for e in text_elements(compiled.elements)] == shown
    assert compiled.warnings == []


@pytest.mark.parametrize(
    ("language", "with_weekday", "without_weekday"),
    [
        ("en", "Wednesday, 30 September", "30 September"),
        ("de", "Mittwoch, 30. September", "30. September"),
        ("pl", "Środa, 30 września", "30 września"),
    ],
)
def test_the_date_is_written_the_way_of_the_language(
    language: str, with_weekday: str, without_weekday: str
) -> None:
    assert texts(language=language)[1] == with_weekday
    assert texts(language=language, showWeekday=False)[1] == without_weekday


def test_only_the_date_puts_the_weekday_on_its_own_line_when_that_is_larger() -> None:
    assert texts(format="date") == ["Wednesday", "30 September"]
    assert texts(format="date", showWeekday=False) == ["30 September"]
    assert texts(frame=STRIP, format="date") == ["Wednesday, 30 September"]


@pytest.mark.parametrize(
    ("language", "month", "day", "short"),
    [
        ("en", 9, 30, "Wed, Sep 30"),
        ("de", 9, 24, "Do, 24. Sep"),
        ("pl", 10, 26, "pon., 26 paź"),
    ],
)
def test_a_small_frame_uses_the_short_names_when_the_full_ones_do_not_fit(
    language: str, month: int, day: int, short: str
) -> None:
    now = MORNING.replace(month=month, day=day)

    assert texts(now, SIZES["min"], language) == ["08:05", short]


def test_a_frame_without_room_for_the_date_keeps_the_time() -> None:
    assert texts(frame=(60, 30)) == ["08:05"]


def test_a_date_without_room_for_the_weekday_leaves_it_out() -> None:
    assert texts(frame=(60, 30), format="date") == ["Sep 30"]


def test_a_strip_puts_the_date_beside_the_time() -> None:
    time, date = text_elements(elements_of(frame=STRIP))

    assert date["x"] > time["x"] + primitive_box(time, STRIP).width
    assert time["size"] >= 30


def test_the_size_does_not_depend_on_which_digits_the_time_has() -> None:
    sizes = {
        text_elements(elements_of(MORNING.replace(hour=hour, minute=minute)))[0]["size"]
        for hour, minute in ((11, 11), (8, 8), (20, 0), (23, 59))
    }

    assert len(sizes) == 1


def test_a_smaller_size_shrinks_everything_and_still_follows_the_frame() -> None:
    def sizes(size: str, frame: str) -> list[int]:
        elements = text_elements(elements_of(frame=SIZES[frame], size=size))
        return [element["size"] for element in elements]

    for frame in ("default", "large"):
        automatic, medium, small = (
            sizes(choice, frame) for choice in ("auto", "medium", "small")
        )
        assert automatic[0] > medium[0] > small[0]
        assert automatic[1] > medium[1] >= small[1]
    # The date stays readable where the frame has room for it.
    assert sizes("small", "default")[1] >= 14
    assert sizes("small", "large")[0] > sizes("small", "default")[0]
    assert min(sizes("small", "min")) >= 10


@pytest.mark.parametrize(
    "font", ["ppb.ttf", "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"]
)
@pytest.mark.parametrize("options", [{"use24h": True}, {"use24h": False}])
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("shown", ["both", "time", "date"])
def test_no_weekday_or_month_breaks_a_line_or_leaves_the_frame(
    shown: str, language: str, options: dict[str, bool], font: str
) -> None:
    chosen = {**options, "format": shown, "font": font}
    # These twelve days fall on all seven weekdays.
    days = [datetime(2026, month, 28, 22, 58, tzinfo=WARSAW) for month in range(1, 13)]
    for frame in (*SIZES.values(), STRIP, TALL):
        for now in days:
            for element in text_elements(elements_of(now, frame, language, **chosen)):
                box = primitive_box(element, frame)
                assert len(text_lines(element)) == 1
                assert box.x >= 0
                assert box.y >= 0
                assert box.right <= frame[0]
                assert box.bottom <= frame[1]


SMALL_SIDES = (1, 8, 14, 18, 24, 31, 46, 60)


@pytest.mark.parametrize("shown", ["both", "time", "date"])
@pytest.mark.parametrize(
    "frame",
    [
        *((width, height) for width in SMALL_SIDES for height in SMALL_SIDES),
        *((800, height) for height in SMALL_SIDES),
        *((width, 480) for width in SMALL_SIDES),
    ],
)
async def test_a_tiny_frame_leaves_out_what_does_not_fit(
    frame: tuple[int, int], shown: str
) -> None:
    width, height = frame
    state = state_of(MORNING, "en", {"format": shown, "showFrame": False})
    context = context_for(DEFAULT_REGISTRY, WIDGET, state, frame)
    elements = DEFAULT_REGISTRY.renderer(WIDGET)(context)
    # Room around the frame shows what would leave it.
    margin = 40
    moved = [{**e, "x": e["x"] + margin, "y": e["y"] + margin} for e in elements]
    surroundings = Box(0, 0, width + 2 * margin, height + 2 * margin)

    image, _ = await draw(replace(context, box=surroundings), lambda _: moved)

    ink = image.convert("L").point(lambda level: 255 - level).getbbox()
    if ink is not None:
        assert ink[0] >= margin
        assert ink[1] >= margin
        assert ink[2] <= margin + width
        assert ink[3] <= margin + height


def test_a_text_that_does_not_fit_is_never_cut_off() -> None:
    assert texts(frame=(36, 36)) == []
    assert texts(frame=(46, 14)) == []


@pytest.mark.parametrize("shown", ["both", "time", "date"])
@pytest.mark.parametrize("frame", [(400, 300), (800, 480), (1600, 1200)])
def test_a_large_frame_needs_few_measurements(
    frame: tuple[int, int], shown: str
) -> None:
    measure._measured_size.cache_clear()

    elements_of(frame=frame, format=shown)

    assert measure._measured_size.cache_info().misses <= 90


def test_a_line_never_gets_lower_as_its_text_grows() -> None:
    for font in sorted(path.name for path in STUDIO_FOLDER.glob("*.ttf")):
        with measuring_with(font):
            heights = [line_height(size) for size in range(8, 400)]
        assert heights == sorted(heights), font


def test_the_tallest_text_that_fits_a_height() -> None:
    size = fit_height(40, maximum=200)

    assert line_height(size) <= 40 < line_height(size + 1)
    assert fit_height(40, maximum=12) == 12
    assert fit_height(4, maximum=200) == 10
    assert fit_height(4, maximum=6) == 6


@pytest.mark.parametrize(("clock", "expected"), [("12", "2:05 PM"), ("24", "14:05")])
async def test_dashboard_time_format_wins_without_changing_the_switch(
    hass, freezer, call, clock, expected
) -> None:
    await hass.config.async_set_time_zone("UTC")
    freezer.move_to("2026-03-20T14:05:00Z")
    options = {"use24h": clock == "12", "format": "time"}
    value = dashboard([widget_item(WIDGET, options=options)])
    response = await call("compose_preview", dashboard={**value, "timeFormat": clock})
    assert expected in response["result"]["yaml"]
    old = await call("compose_preview", dashboard=value)
    assert expected not in old["result"]["yaml"]
