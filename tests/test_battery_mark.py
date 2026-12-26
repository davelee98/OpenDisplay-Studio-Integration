"""A small mark in the picture says that the battery of the display is low."""

from __future__ import annotations

import asyncio
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.helpers import device_registry as dr
from PIL import Image, ImageChops

from custom_components.opendisplay_studio import (
    compiler,
    delivery,
    display_entries,
    rendering,
)
from custom_components.opendisplay_studio.battery_mark import battery_mark
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.display_settings import (
    SETTINGS_KEY,
    DisplaySettingsStore,
)
from custom_components.opendisplay_studio.palette import PALETTE_COLORS
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_display_battery import add_entity, feed_with
from .test_display_margins import (
    MARGINS,
    NOTHING,
    ROTATIONS,
    SMALL,
    black_dashboard,
    hide,
)
from .test_items import text
from .test_output_matches_preview import same_picture
from .test_preview_sending import as_picture, shown_picture
from .test_send_dashboard import (
    Uploads,
    add_display,
    design,
    entry_of,
    media_picture,
    save,
    send,
)
from .test_thumbnails import asked, shown
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.delivery import RenderedDashboard

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Box = tuple[int, int, int, int]

pytestmark = pytest.mark.usefixtures("unpaced")

WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
SET = "set_display_battery_mark"
# Where the plate is on an upright dashboard of 800 x 480 pixels.
PLATE = (760, 0, 800, 24)


@pytest.fixture
def uploads(hass: HomeAssistant, action: None) -> Uploads:
    return Uploads(hass)


def measure(hass: HomeAssistant, name: str, percent: object) -> str:
    """Let the battery sensor of a display say something, and return its ID."""
    entry = hass.config_entries.async_entry_for_domain_unique_id("opendisplay", name)
    assert entry is not None
    [device] = dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)
    return add_entity(hass, device.id, f"{name}-battery", str(percent))


def changed_box(before: Image.Image, after: Image.Image) -> Box | None:
    """Return the smallest box with all pixels that differ."""
    return ImageChops.difference(before, after).getbbox()


def place_of_plate(rendered: RenderedDashboard) -> Box:
    """Return where the plate is on an 800 x 480 or 480 x 800 dashboard."""
    width = as_picture(rendered.picture.png).width
    left, right = width - 40, width
    fit = rendered.traits.fit
    if fit is None:
        return left, 0, right, 24
    return (
        fit.across(left),
        fit.down(0),
        fit.across(right - 1) + 1,
        fit.down(23) + 1,
    )


class TestTheElements:
    @pytest.mark.parametrize(
        ("size", "plate"),
        [
            ((296, 128), (276, 0, 295, 11)),
            ((128, 296), (108, 0, 127, 11)),
            ((400, 300), (360, 0, 399, 23)),
            ((800, 480), (760, 0, 799, 23)),
            ((480, 800), (440, 0, 479, 23)),
            ((1600, 1200), (1480, 0, 1599, 71)),
            ((64, 64), (44, 0, 63, 11)),
        ],
    )
    def test_they_lie_in_the_top_right_corner_and_grow_with_the_display(
        self, size: tuple[int, int], plate: Box
    ) -> None:
        first, *others = battery_mark(*size, "red")

        keys = ("x_start", "y_start", "x_end", "y_end")
        assert tuple(first[key] for key in keys) == plate
        for element in others:
            left, top, right, bottom = (element[key] for key in keys)
            assert plate[0] < left < right < plate[2]
            assert plate[1] < top < bottom < plate[3]
        colors = {one[key] for one in (first, *others) for key in ("fill", "outline")}
        assert colors == {"white", "black", "red"}

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize("palette", sorted(PALETTE_COLORS))
    @pytest.mark.parametrize("background", ["white", "black"])
    async def test_it_can_be_seen_on_every_background_and_in_every_palette(
        self, hass: HomeAssistant, palette: str, background: str
    ) -> None:
        hall = add_display(hass, "Hall")
        measure(hass, "Hall", 5)
        value = design(deviceId=hall, palette=palette, background=background)
        value = validate_dashboard({**value, "items": []}, DEFAULT_REGISTRY)

        rendered = await async_render_dashboard(hass, value, for_device=True)

        picture = as_picture(rendered.picture.png)
        width, height = picture.size
        plate = picture.crop(PLATE)
        counts = {color: count for count, color in plate.getcolors() or []}
        # The outline is black on white whatever the accent color is.
        assert counts[BLACK] >= 4 * (14 * 8 - 12 * 6)
        assert counts[WHITE] >= 4 * 20 * 12 / 2
        rest = picture.copy()
        rest.paste(background, PLATE)
        assert rest.getcolors() == [(width * height, picture.getpixel((0, 0)))]


@pytest.mark.parametrize("rotation", ROTATIONS)
@pytest.mark.parametrize("has_margins", [False, True])
async def test_every_picture_has_the_same_mark_and_nothing_else_changes(  # noqa: PLR0913, PLR0917
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    uploads: Uploads,
    call: Call,
    rotation: int,
    has_margins: bool,  # noqa: FBT001
) -> None:
    hall = add_display(hass, "Hall")
    if has_margins:
        await hide(studio, hall)
    value = black_dashboard(rotation, deviceId=hall)
    # The editor shows what hangs out, so nothing does.
    black = deepcopy(value["items"][0])
    black["primitive"]["x_end"] = value["display"]["width"] - 1
    black["primitive"]["y_end"] = value["display"]["height"] - 1
    dinner = text(x=100, y=200, value="Dinner at seven", size=30, color="white")
    value["items"] = [black, dinner]
    dashboard = await studio.dashboards.async_create(value)
    as_designed = await studio.dashboards.async_create(
        {**value, "display": {**value["display"], "mediaAsDesigned": True}}
    )

    async def upright_pictures() -> dict[str, Image.Image]:
        # Only one picture is kept, so each is read before the next one is drawn.
        preview = (await call("compose_preview", dashboard=dashboard))["result"]
        margin = preview["margin"]
        canvas = shown_picture(studio, preview)
        inside = (margin, margin, canvas.width - margin, canvas.height - margin)
        result = (await call("preview_sending", dashboard=dashboard))["result"]
        sending = shown_picture(studio, result)
        await send(hass, dashboard["id"], force=True)
        sent = uploads.pictures[hall]
        assert sent == await media_picture(hass, dashboard["id"])
        return {
            "editor": canvas.crop(inside),
            "before sending": sending,
            "sent": as_picture(sent).rotate(rotation, expand=True),
            "as designed": as_picture(await media_picture(hass, as_designed["id"])),
        }

    before = await upright_pictures()
    measure(hass, "Hall", 15)
    after = await upright_pictures()

    rendered = await async_render_dashboard(hass, dashboard, for_device=False)
    plate = place_of_plate(rendered)
    corner = (plate[2] - 1, plate[1])
    for name, picture in after.items():
        assert same_picture(picture, after["sent"]), name
        # The dashboard is black there, so nearly all of the plate is new.
        assert changed_box(before[name], picture) == plate, name
        assert picture.getpixel(corner) == WHITE, name


class TestWithoutTheMark:
    @pytest.mark.parametrize("why", ["enough", "unknown", "cable", "off", "no sensor"])
    async def test_the_bytes_are_the_same_as_ever(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        call: Call,
        why: str,
    ) -> None:
        plain = await save(studio)
        expected = await media_picture(hass, plain["id"])
        hall = add_display(hass, "Hall")
        dashboard = await save(studio, deviceId=hall)
        if why != "no sensor":
            measure(hass, "Hall", 5)
            assert await media_picture(hass, dashboard["id"]) != expected

        if why == "enough":
            measure(hass, "Hall", 20)
        elif why == "unknown":
            measure(hass, "Hall", 20)
            measure(hass, "Hall", STATE_UNAVAILABLE)
        elif why == "cable":
            feed_with(hass, hall, "USB")
        elif why == "off":
            assert (await call(SET, device_id=hall, shown=False))["success"]

        assert await media_picture(hass, dashboard["id"]) == expected
        await send(hass, dashboard["id"])
        assert uploads.pictures[hall] == expected

    async def test_a_dashboard_that_is_not_linked_or_whose_display_is_gone(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        hall = add_display(hass, "Hall")
        dashboard = await save(studio, deviceId=hall)
        plain = await save(studio)
        expected = await media_picture(hass, dashboard["id"])
        measure(hass, "Hall", 5)
        assert await media_picture(hass, dashboard["id"]) != expected

        assert await media_picture(hass, plain["id"]) == expected
        dr.async_get(hass).async_remove_device(hall)

        assert await media_picture(hass, dashboard["id"]) == expected

    async def test_the_card_that_tells_which_way_a_display_hangs(
        self,
        hass: HomeAssistant,
        uploads: Uploads,
        call: Call,
    ) -> None:
        hall = add_display(hass, "Hall")
        assert (await call("send_orientation_card", device_id=hall))["success"]
        card = uploads.pictures[hall]
        measure(hass, "Hall", 5)

        assert (await call("send_orientation_card", device_id=hall))["success"]

        assert uploads.pictures[hall] == card


async def test_a_sleeping_display_keeps_its_mark(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall = add_display(hass, "Hall")
    dashboard = await save(studio, deviceId=hall)
    full = await media_picture(hass, dashboard["id"])
    measure(hass, "Hall", 5)
    expected = await media_picture(hass, dashboard["id"])
    assert expected != full

    measure(hass, "Hall", STATE_UNAVAILABLE)
    del entry_of(hass, hall).runtime_data

    assert await media_picture(hass, dashboard["id"]) == expected


async def test_a_display_of_another_size_has_the_mark_too(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall = add_display(hass, "Hall", SMALL)
    dashboard = await save(studio, deviceId=hall)
    before = as_picture(await media_picture(hass, dashboard["id"]))

    measure(hass, "Hall", 5)

    after = as_picture(await media_picture(hass, dashboard["id"]))
    left, top, right, bottom = changed_box(before, after) or (0,) * 4
    assert (left >= PLATE[0], top, right, bottom <= PLATE[3]) == (True, 4, 796, True)


class TestSeveralDisplays:
    @pytest.fixture
    def counts(self, monkeypatch: pytest.MonkeyPatch) -> dict[str, int]:
        """How often a dashboard was compiled, and how many pictures were drawn."""
        counted = {"compiled": 0, "drawn": 0}

        def count(module: Any, name: str, what: str) -> None:
            real = getattr(module, name)

            def counting(*args: Any, **options: Any) -> Any:
                counted[what] += 1
                return real(*args, **options)

            monkeypatch.setattr(module, name, counting)

        count(compiler, "prepare_primitives", "compiled")
        count(rendering, "_encode_png", "drawn")
        return counted

    async def test_each_shows_its_own_battery(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        counts: dict[str, int],
    ) -> None:
        hall, desk, office = (
            add_display(hass, name) for name in ("Hall", "Desk", "Office")
        )
        measure(hass, "Hall", 5)
        measure(hass, "Desk", 80)
        measure(hass, "Office", 6)
        dashboard = await save(studio, deviceId=desk)

        await send(hass, dashboard["id"], hall, desk, office)

        assert counts == {"compiled": 1, "drawn": 2}
        got = uploads.pictures
        assert got[hall] == got[office] != got[desk]
        assert got[desk] == await media_picture(hass, dashboard["id"])

    async def test_all_low_are_one_drawing(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        counts: dict[str, int],
    ) -> None:
        hall, desk = add_display(hass, "Hall"), add_display(hass, "Desk")
        measure(hass, "Hall", 5)
        measure(hass, "Desk", 6)
        dashboard = await save(studio)

        await send(hass, dashboard["id"], hall, desk)

        assert counts == {"compiled": 1, "drawn": 1}
        picture = as_picture(uploads.pictures[hall])
        assert picture.getpixel((PLATE[0] + 4, 10)) == BLACK


async def test_an_earlier_picture_is_sent_again_with_the_mark_that_it_had(
    hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads, call: Call
) -> None:
    hall = add_display(hass, "Hall")
    dashboard = await save(studio, deviceId=hall)
    measure(hass, "Hall", 5)
    await send(hass, dashboard["id"])
    low = uploads.pictures[hall]
    measure(hass, "Hall", 90)
    await send(hass, dashboard["id"])
    assert uploads.pictures[hall] != low
    earlier = studio.send_log.sends(hall)[-1]
    assert earlier.kept is not None

    answer = await call(
        "resend_picture",
        device_id=hall,
        send_id=earlier.id,
        digest=earlier.kept.digest,
    )

    assert answer["success"], answer
    assert uploads.pictures[hall] == low


class TestWhenSomethingCannotBeDrawn:
    @pytest.mark.usefixtures("studio")
    async def test_the_mark_stays_beside_an_item_that_fails(
        self, hass: HomeAssistant
    ) -> None:
        hall = add_display(hass, "Hall")
        value = black_dashboard(0, deviceId=hall)
        rejected = text("bad", x=750, y=2, value="Gone")
        rejected["primitive"]["font"] = "nowhere.ttf"
        value["items"] += [rejected, {**widget_item("agenda", item_id="agenda")}]
        measure(hass, "Hall", 5)

        checked = validate_dashboard(value, DEFAULT_REGISTRY)
        rendered = await async_render_dashboard(hass, checked, for_device=True)

        assert "bad" in {warning.item_id for warning in rendered.compiled.warnings}
        picture = as_picture(rendered.picture.png)
        assert picture.getpixel((PLATE[0], 0)) == WHITE

    async def test_a_mark_that_fails_never_costs_the_dashboard(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        hall = add_display(hass, "Hall")
        dashboard = await save(studio, deviceId=hall)
        expected = await media_picture(hass, dashboard["id"])
        measure(hass, "Hall", 5)
        broken = {"type": "rectangle", "x_start": 1}
        monkeypatch.setattr(
            delivery, "battery_mark", lambda *_: [broken], raising=False
        )

        pictures = [await media_picture(hass, dashboard["id"]) for _ in range(2)]

        assert pictures == [expected, expected]
        # Not again with each picture.
        errors = [one for one in caplog.records if one.levelname == "ERROR"]
        told = [one.getMessage() for one in errors]
        assert sum("the mark of a low battery" in message for message in told) == 1


class TestTheEditor:
    @pytest.mark.usefixtures("studio")
    async def test_it_knows_of_the_mark_and_draws_again_with_the_battery(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        hall = add_display(hass, "Hall")
        sensor = measure(hass, "Hall", 80)
        value = design(deviceId=hall)

        async def composed() -> dict[str, Any]:
            result = (await call("compose_preview", dashboard=value))["result"]
            result.pop("imageUrl")
            result.pop("timings")
            return dict(result)

        full = await composed()
        assert "batteryMark" not in full
        assert full["dependencies"]["entities"] == [sensor]
        measure(hass, "Hall", 5)

        # It is no part of the dashboard: not of its code, its items or its warnings.
        assert await composed() == {**full, "batteryMark": True}
        await call(SET, device_id=hall, shown=False)
        off = await composed()

        assert "batteryMark" not in off
        assert off["dependencies"]["entities"] == []

    async def test_the_battery_is_no_reason_to_send(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        hall = add_display(hass, "Hall")
        measure(hass, "Hall", 5)
        dashboard = await save(studio, deviceId=hall)

        rendered = await async_render_dashboard(hass, dashboard, for_device=True)

        assert rendered.traits.has_battery_mark
        assert rendered.compiled.dependencies.entities == set()

    async def test_the_list_of_dashboards_gets_a_new_picture(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
    ) -> None:
        hall = add_display(hass, "Hall")
        dashboard = await save(studio, deviceId=hall)
        first = await asked(call, dashboard, draw=True)
        assert first["isCurrent"]

        measure(hass, "Hall", 15)

        assert not (await asked(call, dashboard, draw=False))["isCurrent"]
        low = await asked(call, dashboard, draw=True)
        assert low["isCurrent"]
        left, _, _, bottom = changed_box(shown(first), shown(low)) or (0,) * 4
        assert (left > 430, bottom < 20) == (True, True)
        # Another percent changes nothing.
        measure(hass, "Hall", 14)
        assert (await asked(call, dashboard, draw=False))["isCurrent"]


def in_file(hass_storage: dict[str, Any]) -> dict[str, Any]:
    displays: dict[str, Any] = hass_storage[SETTINGS_KEY]["data"]["displays"]
    return displays


class TestTheSwitch:
    async def put(
        self, studio: OpenDisplayStudioData, hass_storage: dict[str, Any], displays: Any
    ) -> dict[str, Any]:
        """Start with a file that holds `displays`."""
        stored = {
            "version": 1,
            "minor_version": 1,
            "key": SETTINGS_KEY,
            "data": {"displays": displays},
        }
        hass_storage[SETTINGS_KEY] = stored
        await studio.display_settings.async_load()
        return stored

    async def test_only_off_is_stored_and_survives_a_restart(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        call: Call,
    ) -> None:
        # Nothing about the display is needed for it.
        hall = add_display(hass, "Hall", loaded=False)

        assert (await call(SET, device_id=hall, shown=False))["result"] == {
            "shown": False
        }

        assert in_file(hass_storage) == {hall: {"lowBatteryMark": False}}
        again = DisplaySettingsStore(hass)
        await again.async_load()
        assert not again.has_battery_mark(hall)
        assert (await call(SET, device_id=hall, shown=True))["result"] == {
            "shown": True
        }
        assert in_file(hass_storage) == {}

    async def test_margins_and_mark_leave_each_other_alone(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
    ) -> None:
        hall = add_display(hass, "Hall")
        await self.put(studio, hass_storage, {hall: {"later": 1}})
        await call(SET, device_id=hall, shown=False)
        await call("set_display_margins", device_id=hall, margins=MARGINS)
        margins = {"margins": MARGINS, "configuredRotation": 0}
        everything = {"later": 1, "lowBatteryMark": False, **margins}
        assert in_file(hass_storage) == {hall: everything}
        assert studio.display_settings.margins(hall)._asdict() == MARGINS
        assert not studio.display_settings.has_battery_mark(hall)

        await call("set_display_margins", device_id=hall, margins=NOTHING)
        assert in_file(hass_storage) == {hall: {"later": 1, "lowBatteryMark": False}}
        await call("set_display_margins", device_id=hall, margins=MARGINS)
        await call(SET, device_id=hall, shown=True)

        assert in_file(hass_storage) == {hall: {"later": 1, **margins}}

    @pytest.mark.parametrize("is_shown", [False, True])
    @pytest.mark.parametrize("damage", ["no", 0, None])
    async def test_a_damaged_entry_is_kept_and_does_nothing(  # noqa: PLR0913
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
        caplog: pytest.LogCaptureFixture,
        *,
        damage: Any,
        is_shown: bool,
    ) -> None:
        hall = add_display(hass, "Hall")
        entry = {
            "margins": MARGINS,
            "configuredRotation": 0,
            "lowBatteryMark": damage,
        }
        await self.put(studio, hass_storage, {hall: entry})

        settings = studio.display_settings
        assert "lowBatteryMark must be true or false" in str(settings.error(hall))
        assert "the mark of a low battery" in caplog.text
        assert settings.has_battery_mark(hall)
        assert settings.margins(hall)._asdict() == NOTHING
        assert in_file(hass_storage) == {hall: entry}
        told: list[str] = []
        settings.async_listen_to_changes(lambda _hall, what: told.append(what))
        await call(SET, device_id=hall, shown=is_shown)

        assert settings.error(hall) is None
        # The margins count again, so the picture changes even with a full battery.
        margins = {"margins": MARGINS, "configuredRotation": 0}
        mark = {} if is_shown else {"lowBatteryMark": False}
        assert in_file(hass_storage) == {hall: {**margins, **mark}}
        assert settings.margins(hall)._asdict() == MARGINS
        assert told == ["margins"]

    @pytest.mark.parametrize(
        "damage",
        [{"margins": {"top": -1}}, {"margins": MARGINS, "configuredRotation": 45}],
    )
    async def test_damaged_margins_do_not_come_back_and_leave_the_mark_off(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
        *,
        damage: dict[str, Any],
    ) -> None:
        hall, desk = add_display(hass, "Hall"), add_display(hass, "Desk")
        entry = {**damage, "lowBatteryMark": False}
        await self.put(studio, hass_storage, {hall: entry, desk: entry})

        await call("set_display_margins", device_id=hall, margins=MARGINS)
        await call(SET, device_id=desk, shown=False)

        margins = {"margins": MARGINS, "configuredRotation": 0}
        off = {"lowBatteryMark": False}
        assert in_file(hass_storage) == {hall: {**margins, **off}, desk: off}
        assert studio.display_settings.error(hall) is None

    async def test_two_changes_close_together_are_both_told(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        hall = add_display(hass, "Hall")
        settings = studio.display_settings
        told: list[bool] = []
        settings.async_listen_to_changes(
            lambda device_id, _what: told.append(settings.has_battery_mark(device_id))
        )
        saving, go_on = asyncio.Event(), asyncio.Event()
        save_file = display_entries.async_save_confirmed

        async def hold(*arguments: Any) -> None:
            saving.set()
            await go_on.wait()
            await save_file(*arguments)

        monkeypatch.setattr(display_entries, "async_save_confirmed", hold)
        both_asked = asyncio.Event()
        ask = settings.async_set_battery_mark
        asked_for: list[bool] = []

        async def note(*arguments: Any, is_shown: bool) -> None:
            asked_for.append(is_shown)
            if len(asked_for) == 2:
                both_asked.set()
            await ask(*arguments, is_shown=is_shown)

        monkeypatch.setattr(settings, "async_set_battery_mark", note)
        client = await hass_ws_client()
        command = {"type": f"opendisplay_studio/{SET}", "device_id": hall}

        await client.send_json_auto_id({**command, "shown": False})
        await saving.wait()
        await client.send_json_auto_id({**command, "shown": True})
        await both_asked.wait()
        go_on.set()

        answers = [await client.receive_json() for _ in range(2)]
        assert all(answer["success"] for answer in answers)
        assert settings.has_battery_mark(hall)
        assert told == [False, True]

    async def test_a_file_that_cannot_be_read_is_never_written_over(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        hall = add_display(hass, "Hall")
        stored = await self.put(studio, hass_storage, [])
        assert "the mark of a low battery" in caplog.text

        answer = await call(SET, device_id=hall, shown=False)

        assert answer["error"]["code"] == "save_unconfirmed"
        assert hass_storage[SETTINGS_KEY] == stored
        assert studio.display_settings.has_battery_mark(hall)

    async def test_wrong_requests(self, hass: HomeAssistant, call: Call) -> None:
        hall = add_display(hass, "Hall")

        gone = await call(SET, device_id="gone", shown=False)
        no_answer = await call(SET, device_id=hall, shown="no")

        assert gone["error"]["code"] == "display_unknown"
        assert no_answer["error"]["code"] == "invalid_format"

    async def test_it_is_for_administrators(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
    ) -> None:
        hall = add_display(hass, "Hall")
        client = await hass_ws_client(access_token=hass_read_only_access_token)

        await client.send_json_auto_id(
            {
                "type": f"opendisplay_studio/{SET}",
                "device_id": hall,
                "shown": False,
            }
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
        assert studio.display_settings.has_battery_mark(hall)
