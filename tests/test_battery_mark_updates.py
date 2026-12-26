"""The mark of a low battery comes and goes with the usual updates of a display."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.display_settings import SETTINGS_KEY

from . import test_auto_refresh as automatic
from . import test_display_commands as commands
from . import test_paced_sends as paced
from .test_battery_mark import SET, measure
from .test_display_rules import LAUNDRY, SCHEDULE
from .test_display_rules import SET as SET_RULE
from .test_send_dashboard import Uploads, add_display
from .test_widgets import widget_item

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .test_auto_refresh import Kept
    from .test_display_commands import Panel
    from .test_paced_sends import Call, Home

home = paced.home
call = paced.call
kept = automatic.kept
uploads = automatic.uploads
panel = commands.panel


async def pass_time(kept: Kept, minutes: float) -> None:
    """Let time pass in steps that no timer of Studio is longer than."""
    end = kept.minute + minutes
    while kept.minute + 10 < end:
        await kept.until(kept.minute + 10)
    await kept.until(end)


def causes(kept: Kept) -> list[str]:
    """Return why the display was updated, the newest first."""
    return [send.cause.kind for send in kept.studio.send_log.sends(kept.home.hall)]


async def test_a_low_battery_sends_nothing_by_itself_and_one_picture_later(
    kept: Kept, uploads: Uploads
) -> None:
    measure(kept.hass, "Hall", 16)
    await kept.show(await kept.save())
    assert len(uploads.calls) == 1
    full = uploads.pictures[kept.home.hall]

    measure(kept.hass, "Hall", 15)
    await pass_time(kept, 59)
    assert len(uploads.calls) == 1
    # The check after the longest interval.
    await pass_time(kept, 2)
    assert len(uploads.calls) == 2
    low = uploads.pictures[kept.home.hall]
    assert low != full
    assert causes(kept)[0] == "longest_interval"

    # The number goes up and down around 15 %, and the mark stays.
    for percent in (15, 16, 15, 17, 19):
        measure(kept.hass, "Hall", percent)
        await pass_time(kept, 61)
    assert len(uploads.calls) == 2

    measure(kept.hass, "Hall", 25)
    await pass_time(kept, 61)
    assert len(uploads.calls) == 3
    assert uploads.pictures[kept.home.hall] == full
    await pass_time(kept, 122)
    assert len(uploads.calls) == 3


async def test_a_status_strip_makes_nothing_due(kept: Kept, uploads: Uploads) -> None:
    """Else each send would cause the next one, because it can change the battery."""
    measure(kept.hass, "Hall", 80)
    dashboard = await kept.save()
    strip = widget_item("status-strip", item_id="strip")
    dashboard = await kept.change(dashboard, items=[*dashboard["items"], strip])
    await kept.show(dashboard)
    shown = uploads.pictures[kept.home.hall]

    measure(kept.hass, "Hall", 60)
    await pass_time(kept, 59)
    assert len(uploads.calls) == 1

    await pass_time(kept, 2)
    assert len(uploads.calls) == 2
    assert uploads.pictures[kept.home.hall] != shown
    assert causes(kept)[0] == "longest_interval"


async def test_a_change_of_the_dashboard_brings_it_too(
    kept: Kept, uploads: Uploads
) -> None:
    measure(kept.hass, "Hall", 80)
    await kept.show(await kept.save(template="{{ states('sensor.power')[:0] }}"))
    before = uploads.pictures[kept.home.hall]
    measure(kept.hass, "Hall", 10)
    await pass_time(kept, 5)

    kept.measure(1, "sensor.power")
    await pass_time(kept, 1)

    assert len(uploads.calls) == 2
    assert uploads.pictures[kept.home.hall] != before


class TestTheSwitch:
    async def test_a_low_battery_makes_the_display_due_at_once(
        self, kept: Kept, uploads: Uploads, call: Call
    ) -> None:
        hall = kept.home.hall
        measure(kept.hass, "Hall", 10)
        await kept.show(await kept.save())
        low = uploads.pictures[hall]
        await kept.until(3)

        await call(SET, device_id=hall, shown=False)
        await kept.until(5)

        assert len(uploads.calls) == 2
        assert uploads.pictures[hall] != low
        assert causes(kept)[0] == "battery_mark"

        await call(SET, device_id=hall, shown=False)
        await kept.until(8)
        assert kept.drawn == ["X", "X"]
        await call(SET, device_id=hall, shown=True)
        await kept.until(10)
        assert uploads.pictures[hall] == low

    async def test_a_full_battery_needs_no_drawing(
        self, kept: Kept, uploads: Uploads, call: Call
    ) -> None:
        hall = kept.home.hall
        measure(kept.hass, "Hall", 80)
        await kept.show(await kept.save())
        await kept.until(3)

        assert (await call(SET, device_id=hall, shown=False))["success"]
        await kept.until(5)

        assert kept.drawn == ["X"]
        assert len(uploads.calls) == 1

    async def test_margins_keep_their_own_reason(
        self, kept: Kept, uploads: Uploads, call: Call
    ) -> None:
        hall = kept.home.hall
        measure(kept.hass, "Hall", 10)
        await kept.show(await kept.save())
        await kept.until(3)
        margins = {"top": 7, "right": 13, "bottom": 21, "left": 2}

        await call("set_display_margins", device_id=hall, margins=margins)
        await kept.until(5)

        assert len(uploads.calls) == 2
        assert causes(kept)[0] == "margins"

    @pytest.mark.parametrize("why", ["pause", "quiet hours"])
    async def test_it_waits_like_every_update(
        self, kept: Kept, uploads: Uploads, call: Call, why: str
    ) -> None:
        hall = kept.home.hall
        measure(kept.hass, "Hall", 10)
        quiet = {"from": "00:00", "to": "23:59"} if why == "quiet hours" else None
        await kept.show(await kept.save())
        before = len(uploads.calls)
        if quiet:
            await kept.studio.schedules.async_change(
                hall, "Hall", {"quietHours": quiet}
            )
        else:
            await kept.studio.pauses.async_pause(hall, "Hall", None)

        assert (await call(SET, device_id=hall, shown=False))["success"]
        measure(kept.hass, "Hall", 90)
        await pass_time(kept, 120)

        assert len(uploads.calls) == before


async def test_the_panel_hears_of_each_percent_only_of_a_low_battery(
    hass: HomeAssistant, home: Home, panel: Panel, call: Call
) -> None:
    add_display(hass, "Attic")
    measure(hass, "Hall", 80)

    def battery(displays: list[dict[str, Any]]) -> Any:
        attic, hall = displays
        assert attic["battery"] is None
        return hall["battery"]

    told = battery(await panel.subscribe())
    assert told == {"level": 80, "isLow": False, "isMarkShown": True}

    for percent in (79, 50, 16):
        measure(hass, "Hall", percent)
    assert await panel.newest() == []
    measure(hass, "Hall", 15)
    told = battery(await panel.next())
    assert told == {"level": 15, "isLow": True, "isMarkShown": True}
    # The card says how low it is.
    for state, level in ((14, 14), ("unavailable", None)):
        measure(hass, "Hall", state)
        told = battery(await panel.next())
        assert told == {"level": level, "isLow": True, "isMarkShown": True}

    await call(SET, device_id=home.hall, shown=False)
    told = battery(await panel.next())
    assert told == {"level": None, "isLow": True, "isMarkShown": False}
    measure(hass, "Hall", 20)
    told = battery(await panel.next())
    assert told == {"level": 20, "isLow": False, "isMarkShown": False}
    measure(hass, "Hall", 21)
    assert await panel.newest() == []


async def test_a_sensor_that_comes_later_is_told(
    hass: HomeAssistant, home: Home, panel: Panel
) -> None:
    [hall] = await panel.subscribe()
    assert (hall["deviceId"], hall["battery"]) == (home.hall, None)

    measure(hass, "Hall", 80)

    [hall] = await panel.next()
    assert hall["battery"]["isLow"] is False


async def test_the_battery_and_the_rules_of_a_display_are_told_together(
    hass: HomeAssistant, home: Home, panel: Panel, call: Call
) -> None:
    measure(hass, "Hall", 80)
    hass.states.async_set("binary_sensor.washer", "on")
    normal = await home.save("Normal")
    changes = {"dashboardId": normal["id"], "automatic": False}
    assert (await call(SCHEDULE, device_id=home.hall, **changes))["success"]
    rule = (await call(SET_RULE, device_id=home.hall, rule=LAUNDRY))["result"]["rule"]
    await panel.subscribe()
    await home.settle()
    await panel.newest()

    measure(hass, "Hall", 15)
    [hall] = await panel.next()
    assert (hall["battery"]["isLow"], hall["rules"]) == (True, [rule])

    renamed = {**rule, "name": "Washer"}
    assert (await call(SET_RULE, device_id=home.hall, rule=renamed))["success"]
    await home.settle()
    [hall] = await panel.newest()
    assert (hall["battery"]["isLow"], hall["rules"]) == (True, [renamed])


HIDDEN = {"top": 7, "right": 13, "bottom": 21, "left": 2}
NOT_HIDDEN = dict.fromkeys(HIDDEN, 0)
GOOD_MARGINS: dict[str, Any] = {"margins": HIDDEN, "configuredRotation": 90}


@pytest.mark.parametrize(
    ("entry", "margins", "is_mark_shown"),
    [
        # OpenDisplay does not turn the pictures now, so the edges are other ones.
        (
            {**GOOD_MARGINS, "lowBatteryMark": "no"},
            {"top": 2, "right": 7, "bottom": 13, "left": 21},
            True,
        ),
        ({"margins": {"top": -1}, "lowBatteryMark": False}, NOT_HIDDEN, False),
        (
            {**GOOD_MARGINS, "configuredRotation": 45, "lowBatteryMark": False},
            NOT_HIDDEN,
            False,
        ),
        ({"margins": {"top": -1}, "lowBatteryMark": "no"}, NOT_HIDDEN, True),
        (7, NOT_HIDDEN, True),
    ],
    ids=["mark", "margins", "rotation", "both", "all"],
)
@pytest.mark.parametrize("first", ["margins", "mark"])
async def test_what_is_valid_in_damaged_settings_is_told_and_never_lost(  # noqa: PLR0913
    hass_storage: dict[str, Any],
    home: Home,
    panel: Panel,
    call: Call,
    *,
    entry: Any,
    margins: dict[str, int],
    is_mark_shown: bool,
    first: str,
) -> None:
    measure(home.hass, "Hall", 80)
    hass_storage[SETTINGS_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": SETTINGS_KEY,
        "data": {"displays": {home.hall: entry}},
    }
    settings = home.studio.display_settings
    await settings.async_load()

    [hall] = await panel.subscribe()

    assert hall["marginsError"]
    assert hall["margins"] == margins
    assert hall["battery"]["isMarkShown"] is is_mark_shown
    # Reading changes nothing, and until a save nothing of it counts in a picture.
    assert hass_storage[SETTINGS_KEY]["data"]["displays"] == {home.hall: entry}
    assert settings.margins(home.hall)._asdict() == NOT_HIDDEN
    assert settings.has_battery_mark(home.hall)

    # Whatever the user saves as it is shown, the other one stays too.
    if first == "margins":
        command, change = "set_display_margins", {"margins": margins}
    else:
        command, change = "set_display_battery_mark", {"shown": is_mark_shown}
    assert (await call(command, device_id=home.hall, **change))["success"]
    [hall] = await panel.newest()
    assert "marginsError" not in hall
    assert hall["margins"] == margins
    assert hall["battery"]["isMarkShown"] is is_mark_shown
