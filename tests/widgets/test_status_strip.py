"""The status strip leaves out what matters least, and never cuts a number."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.sdk.layout_overflow import (
    render_with_overflows,
)
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.widget_devkit.scenario import context_for, draw

if TYPE_CHECKING:
    from custom_components.opendisplay_studio.odl import WidgetContext

WIDGET = "status-strip"
MOMENT = datetime(2026, 9, 28, 22, 8, tzinfo=UTC)
FULL = {
    "drawn_at": MOMENT,
    "battery": 100,
    "battery_low": False,
    "battery_entity": "sensor.battery",
    "signal": 4,
}
FONTS = ["ppb.ttf", "BarlowCondensed-Bold.ttf", "IBMPlexMono-Medium.ttf"]


def context_of(
    frame: tuple[int, int] = (296, 32),
    language: str = "en",
    palette: str = "bw",
    options: dict[str, Any] | None = None,
    **status: Any,
) -> WidgetContext:
    state = {
        "language": language,
        # The strip never shows this time.
        "now": datetime(2030, 1, 1, tzinfo=UTC),
        "options": options or {},
        "sources": {},
        "data": {"display": [{**FULL, **status}]},
    }
    return context_for(DEFAULT_REGISTRY, WIDGET, state, frame, palette)


def elements_of(context: WidgetContext) -> list[dict[str, Any]]:
    elements, overflows = render_with_overflows(
        DEFAULT_REGISTRY.renderer(WIDGET), context
    )
    assert overflows == []
    return elements


def texts(context: WidgetContext) -> list[str]:
    return [e["value"] for e in elements_of(context) if e["type"] == "text"]


def icons(context: WidgetContext) -> list[str]:
    return [e["value"] for e in elements_of(context) if e["type"] == "icon"]


def bars(context: WidgetContext) -> list[int]:
    """Return the heights of the four bars, without the frame around everything."""
    boxes = [e for e in elements_of(context) if e["type"] == "rectangle"][1:]
    return [e["y_end"] - e["y_start"] + 1 for e in boxes]


def test_what_a_narrower_frame_leaves_out_first() -> None:
    """The word, the date, the signal and the percent. The rest always stays."""
    seen: list[tuple[str, ...]] = []
    for width in range(400, 60, -4):
        context = context_of((width, 28))
        signal = ["signal"] if bars(context) else []
        found = (*texts(context), *icons(context)[1:], *signal)
        if not seen or seen[-1] != found:
            seen.append(found)

    battery = "battery-100"
    assert seen == [
        ("Updated Sep 28, 22:08", "100%", battery, "signal"),
        ("Sep 28, 22:08", "100%", battery, "signal"),
        ("22:08", "100%", battery, "signal"),
        ("22:08", "100%", battery),
        ("22:08", battery),
        ("22:08",),
    ]


@pytest.mark.parametrize("font", FONTS)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
@pytest.mark.parametrize("use_24h", [True, False])
@pytest.mark.parametrize(
    "frame", [(96, 20), (128, 24), (200, 28), (296, 32), (800, 40), (128, 296)]
)
def test_nothing_is_cut(
    font: str,
    language: str,
    use_24h: bool,  # noqa: FBT001
    frame: tuple[int, int],
) -> None:
    options = {"font": font, "use24h": use_24h}
    for month in range(1, 13):
        moment = MOMENT.replace(month=month)
        context = context_of(frame, language, options=options, drawn_at=moment)
        elements = elements_of(context)

        [time, *_] = [e["value"] for e in elements if e["type"] == "text"]
        assert ("22:08" if use_24h else "10:08 PM") in time
        assert "…" not in time
        right = max(e.get("x_end", e.get("x", 0)) for e in elements)
        assert right < frame[0]


def test_the_size_does_not_change_with_the_digits() -> None:
    def size(hour: int, battery: int) -> set[int]:
        moment = MOMENT.replace(hour=hour, minute=hour, day=hour + 1)
        elements = elements_of(context_of(drawn_at=moment, battery=battery))
        return {e["size"] for e in elements if e["type"] == "text"}

    assert len({*size(11, 11), *size(20, 88), *size(14, 44)}) == 1


@pytest.mark.parametrize(
    ("level", "icon"),
    [(100, "battery-100"), (96, "battery-100"), (54, "battery-50"), (4, None)],
)
def test_the_symbol_follows_the_battery(level: int, icon: str | None) -> None:
    assert icons(context_of(battery=level))[1] == (icon or "battery-outline")


def test_more_signal_is_more_bars() -> None:
    heights = [bars(context_of(signal=level)) for level in range(5)]

    assert all(len(found) == 4 for found in heights)
    missing = heights[0][0]
    assert heights[0] == [missing] * 4
    assert sorted(set(heights[4])) == heights[4]
    assert [sum(h > missing for h in found) for found in heights] == [0, 1, 2, 3, 4]


@pytest.mark.parametrize(
    ("palette", "color"),
    [("bw", (0, 0, 0)), ("bwr", (255, 0, 0)), ("bwy", (255, 255, 0))],
)
async def test_a_low_battery_looks_different_with_and_without_color(
    palette: str, color: tuple[int, int, int]
) -> None:
    context = context_of(palette=palette, battery=12, battery_low=True)
    image, _ = await draw(context, DEFAULT_REGISTRY.renderer(WIDGET))
    colors = {found for _, found in image.convert("RGB").getcolors()}

    assert icons(context)[1] == "battery-alert-variant-outline"
    assert colors == {(0, 0, 0), (255, 255, 255), color}
    assert icons(context_of(battery=12))[1] == "battery-10"


@pytest.mark.parametrize(
    ("options", "status", "message"),
    [
        (
            {"showTime": False, "showBattery": False, "showSignal": False},
            {},
            "Choose what to show",
        ),
        (
            {"showTime": False},
            {"battery": None, "signal": None},
            "Battery and signal not known",
        ),
    ],
)
def test_an_empty_strip_says_why(
    options: dict[str, Any], status: dict[str, Any], message: str
) -> None:
    assert texts(context_of(options=options, **status)) == [message]


def test_it_never_asks_to_be_drawn_again() -> None:
    package = DEFAULT_REGISTRY.package(WIDGET)

    assert package.next_change is None
