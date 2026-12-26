"""A display whose frame hides some pixels gets a dashboard that fits beside them."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any

import pytest
from PIL import Image, ImageChops

from custom_components.opendisplay_studio import (
    compiler,
    contained_drawing,
    display_settings,
    rendering,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    async_render_dashboard,
    preview_margin,
)
from custom_components.opendisplay_studio.display_settings import (
    SETTINGS_KEY,
    DisplaySettingsStore,
)
from custom_components.opendisplay_studio.margins import (
    NO_MARGINS,
    Margins,
    check_room,
)
from custom_components.opendisplay_studio.websocket_displays import _describe_displays
from custom_components.opendisplay_studio.widgets import WidgetRegistry

from .test_automatic_layout import MODES, automatic, block
from .test_items import text
from .test_output_matches_preview import same_picture
from .test_preview_sending import as_picture, shown_picture
from .test_send_dashboard import (
    LANDSCAPE,
    PORTRAIT,
    SMALL,
    Uploads,
    add_display,
    design,
    entry_of,
    media_picture,
    save,
    send,
)
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

ROTATIONS = (0, 90, 180, 270)
MARGINS = {"top": 7, "right": 13, "bottom": 21, "left": 2}
NOTHING = {"top": 0, "right": 0, "bottom": 0, "left": 0}
BLACK = {
    "id": "black",
    "kind": "primitive",
    "name": "Black",
    "primitive": {
        "type": "rectangle",
        "x_start": 0,
        "y_start": 0,
        "x_end": 799,
        "y_end": 799,
        "fill": "black",
        "outline": "black",
    },
}


@pytest.fixture
def uploads(hass: HomeAssistant, action: None) -> Uploads:
    return Uploads(hass)


async def hide(
    studio: OpenDisplayStudioData,
    device_id: str,
    size: tuple[int, int] = LANDSCAPE,
    rotation: int = 0,
    **margins: int,
) -> None:
    """Let the frame of a display hide something: `MARGINS` without a choice."""
    hidden = {**NOTHING, **margins} if margins else MARGINS
    await studio.display_settings.async_set_margins(
        device_id, "Hall", hidden, size, rotation
    )


def turned_display(rotation: int, **display: Any) -> dict[str, Any]:
    """Return the display of a dashboard that fills an 800 x 480 panel."""
    width, height = PORTRAIT if rotation in (90, 270) else LANDSCAPE
    return {"width": width, "height": height, "rotation": rotation, **display}


def black_dashboard(rotation: int, **display: Any) -> dict[str, Any]:
    """Return a dashboard that is black to its last pixel."""
    return {**design(**turned_display(rotation, **display)), "items": [BLACK]}


class TestWhatADisplayGets:
    @pytest.mark.parametrize("rotation", ROTATIONS)
    async def test_all_of_the_dashboard_is_beside_the_frame(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        rotation: int,
    ) -> None:
        hall = add_display(hass, "Hall")
        await hide(studio, hall)
        value = black_dashboard(rotation, deviceId=hall)
        dashboard = await studio.dashboards.async_create(value)

        await send(hass, dashboard["id"])

        picture = as_picture(uploads.pictures[hall])
        assert picture.size == LANDSCAPE
        left, top, right, bottom = ImageChops.invert(picture).getbbox() or (0,) * 4
        free = Margins(top, 800 - right, 480 - bottom, left)
        hidden = Margins(**MARGINS)
        beside = [mine - its for mine, its in zip(free, hidden, strict=True)]
        assert min(beside) == 0
        above, at_right, below, at_left = beside
        assert abs(above - below) <= 1
        assert abs(at_right - at_left) <= 1
        # As black as before to the last pixel, with the proportions of the panel.
        assert picture.crop((left, top, right, bottom)).getextrema() == ((0, 0),) * 3
        assert abs((right - left) / 800 - (bottom - top) / 480) < 1 / 480

    @pytest.mark.parametrize("rotation", ROTATIONS)
    async def test_every_way_to_a_picture_gives_the_same_pixels(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        call: Call,
        rotation: int,
    ) -> None:
        hall = add_display(hass, "Hall")
        await hide(studio, hall)
        display = turned_display(rotation, deviceId=hall)
        value = design(**display)
        value["items"].append(text(x=100, y=200, value="Dinner at seven", size=30))
        dashboard = await studio.dashboards.async_create(value)

        await send(hass, dashboard["id"])

        sent = as_picture(uploads.pictures[hall])
        media = as_picture(await media_picture(hass, dashboard["id"]))
        assert same_picture(sent, media)
        seen = sent.rotate(rotation, expand=True)
        editor = await async_render_dashboard(
            hass, dashboard, for_device=False, with_margin=True
        )
        margin = preview_margin(dashboard["display"])
        shown = as_picture(editor.picture.png)
        inside = (margin, margin, shown.width - margin, shown.height - margin)
        assert same_picture(shown.crop(inside), seen)
        display["mediaAsDesigned"] = True
        as_designed = await studio.dashboards.async_create(
            {**value, "display": {**value["display"], **display}}
        )
        designed = as_picture(await media_picture(hass, as_designed["id"]))
        assert same_picture(designed, seen)
        result = (await call("preview_sending", dashboard=dashboard))["result"]
        assert same_picture(shown_picture(studio, result), seen)

    @pytest.mark.parametrize("rotation", [0, 90])
    async def test_a_display_that_is_only_tried_shows_its_own(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        call: Call,
        rotation: int,
    ) -> None:
        hall, door = add_display(hass, "Hall"), add_display(hass, "Door", SMALL)
        await hide(studio, door, SMALL)
        dashboard = black_dashboard(0, deviceId=hall)
        width, height = SMALL if rotation == 0 else reversed(SMALL)
        size = {"width": width, "height": height, "rotation": rotation}
        display = {**dashboard["display"], **size, "deviceId": door}
        changed = await call("change_display", dashboard=dashboard, display=display)
        tried = {**dashboard, "display": display, **changed["result"]["content"]}

        result = (await call("preview_sending", dashboard=tried))["result"]
        shown = shown_picture(studio, result).rotate(-rotation, expand=True)
        assert uploads.pictures == {}
        await call("send_to_device", dashboard=tried)

        assert same_picture(shown, as_picture(uploads.pictures[door]))
        left, top, right, bottom = ImageChops.invert(shown).getbbox() or (0,) * 4
        assert (left >= MARGINS["left"], top >= MARGINS["top"]) == (True, True)
        assert right <= SMALL[0] - MARGINS["right"]
        assert bottom <= SMALL[1] - MARGINS["bottom"]

    async def test_it_counts_for_the_display_that_gets_it(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        hall, desk, office, attic = (
            add_display(hass, name) for name in ("Hall", "Desk", "Office", "Attic")
        )
        await hide(studio, hall)
        await hide(studio, desk)
        await hide(studio, office, top=40)
        value = design(deviceId=hall)
        value["items"].append(
            {
                **text("live", value="?", y=200),
                "expressions": {"value": "{{ states('sensor.hall') }}"},
            }
        )
        dashboard = await studio.dashboards.async_create(value)
        compiled: list[str] = []
        drawn: list[int] = []
        prepare = compiler.prepare_primitives
        encode = rendering._encode_png

        def count_compiled(*args: Any, **options: Any) -> Any:
            compiled.append("once")
            return prepare(*args, **options)

        def count_drawn(*args: Any, **options: Any) -> bytes:
            drawn.append(1)
            return encode(*args, **options)

        monkeypatch.setattr(compiler, "prepare_primitives", count_compiled)
        monkeypatch.setattr(rendering, "_encode_png", count_drawn)

        await send(hass, dashboard["id"], hall, desk, office, attic)

        assert len(compiled) == 1
        assert len(drawn) == 3
        got = uploads.pictures
        assert got[hall] == got[desk]
        assert len({got[hall], got[office], got[attic]}) == 3

    async def test_a_picture_of_another_size_stays_as_it_is(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        hall = add_display(hass, "Hall", SMALL)
        plain = await save(studio)
        dashboard = await save(studio, deviceId=hall)
        await hide(studio, hall, SMALL)

        pictures = [await media_picture(hass, one["id"]) for one in (plain, dashboard)]

        assert pictures[0] == pictures[1]

    async def test_a_display_that_is_not_loaded_keeps_its_margins(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        hall = add_display(hass, "Hall")
        await hide(studio, hall)
        dashboard = await save(studio, deviceId=hall)
        expected = await media_picture(hass, dashboard["id"])
        [entry] = hass.config_entries.async_entries("opendisplay")

        del entry.runtime_data

        assert await media_picture(hass, dashboard["id"]) == expected


async def test_margins_without_room_on_a_smaller_panel_are_told(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
) -> None:
    """The panel was replaced since they were saved. Its pictures leave nothing free."""
    hall = add_display(hass, "Hall")
    await hide(studio, hall, left=390)

    async def told() -> dict[str, Any]:
        [device] = (await call("list_devices"))["result"]["devices"]
        assert device["margins"] == {**NOTHING, "left": 390}
        return dict(device)

    assert "marginsError" not in await told()
    [panel] = entry_of(hass, hall).runtime_data.device_config.displays
    panel.pixel_width, panel.pixel_height = SMALL
    message = "Hall: left and right can hide at most 148 pixels together"

    assert (await told())["marginsError"] == message
    [display] = _describe_displays(hass)
    assert display["marginsError"] == message
    value = design(width=SMALL[0], height=SMALL[1], deviceId=hall)
    assert "fit" not in (await call("compose_preview", dashboard=value))["result"]


class TestWithoutMargins:
    async def test_nothing_is_scaled_and_the_bytes_are_the_same(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        def refuse(*_: Any) -> None:
            pytest.fail("Nothing is hidden, so nothing may be scaled")

        monkeypatch.setattr(contained_drawing, "fitted", refuse)
        never, cleared, removed = (
            add_display(hass, name) for name in ("Never", "Cleared", "Removed")
        )
        await hide(studio, cleared)
        await hide(studio, removed)
        await studio.display_settings.async_set_margins(
            cleared, "Cleared", NOTHING, LANDSCAPE, 0
        )
        entry = hass.config_entries.async_entry_for_domain_unique_id(
            "opendisplay", "Removed"
        )
        assert entry is not None
        await hass.config_entries.async_remove(entry.entry_id)
        unlinked = await save(studio)
        expected = await media_picture(hass, unlinked["id"])

        for device_id in (never, cleared, removed):
            dashboard = await save(studio, deviceId=device_id)
            assert await media_picture(hass, dashboard["id"]) == expected

    async def test_the_preview_says_nothing_of_a_fit(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        value = design(deviceId=add_display(hass, "Hall"))

        result = (await call("compose_preview", dashboard=value))["result"]

        assert not {"fit", "hidden"} & result.keys()


async def test_the_preview_tells_where_the_dashboard_is(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
) -> None:
    hall = add_display(hass, "Hall")
    value = design(**turned_display(90, deviceId=hall))
    before = (await call("compose_preview", dashboard=value))["result"]
    await hide(studio, hall)

    result = (await call("compose_preview", dashboard=value))["result"]

    assert result["hidden"] == {"top": 13, "right": 21, "bottom": 2, "left": 7}
    assert result["fit"] == {
        "scale": 452 / 480,
        "x": 7,
        "y": 13 + 16,
        "width": 452,
        "height": 753,
    }
    # The editor goes on in pixels of the dashboard, and so does the Code view.
    same = ("itemBounds", "itemPivots", "yaml", "margin", "warnings")
    assert {key: result[key] for key in same} == {key: before[key] for key in same}


class TestWhatIsStored:
    async def test_it_is_read_again_after_a_start(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
    ) -> None:
        hall = add_display(hass, "Hall")
        await hide(studio, hall)

        entry = {"margins": MARGINS, "configuredRotation": 0}
        assert hass_storage[SETTINGS_KEY]["data"] == {"displays": {hall: entry}}
        again = DisplaySettingsStore(hass)
        await again.async_load()
        assert again.margins(hall) == Margins(**MARGINS)

        await studio.display_settings.async_set_margins(
            hall, "Hall", NOTHING, LANDSCAPE, 0
        )
        assert hass_storage[SETTINGS_KEY]["data"] == {"displays": {}}

    @pytest.mark.parametrize("before", ROTATIONS)
    @pytest.mark.parametrize("after", ROTATIONS)
    async def test_the_margins_stay_at_the_glass(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        before: int,
        after: int,
    ) -> None:
        """OpenDisplay turns every picture clockwise by what the panel says."""
        hall = add_display(hass, "Hall", turned_by=before)
        await hide(studio, hall, rotation=before)

        def on_the_glass(turned_by: int) -> Image.Image:
            picture = Image.new("RGB", (100, 100), "black")
            margins = studio.display_settings.margins(hall)
            seen = (margins.left, margins.top, 99 - margins.right, 99 - margins.bottom)
            picture.paste("white", (seen[0], seen[1], seen[2] + 1, seen[3] + 1))
            return picture.rotate(-turned_by)

        expected = on_the_glass(before)
        [panel] = entry_of(hass, hall).runtime_data.device_config.displays
        panel.rotation_enum = after

        assert same_picture(on_the_glass(after), expected)

    @pytest.mark.parametrize(
        "damage",
        [
            7,
            {"margins": {"top": -1}},
            {"margins": MARGINS, "configuredRotation": 45, "later": 1},
        ],
    )
    async def test_a_damaged_entry_is_kept_and_hides_nothing(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
        *,
        damage: Any,
    ) -> None:
        hall, desk = add_display(hass, "Hall"), add_display(hass, "Desk")
        stored = {"displays": {hall: damage}}
        hass_storage[SETTINGS_KEY] = {
            "version": 1,
            "minor_version": 1,
            "key": SETTINGS_KEY,
            "data": stored,
        }
        await studio.display_settings.async_load()

        assert studio.display_settings.margins(hall) == NO_MARGINS
        assert studio.display_settings.error(hall)
        await hide(studio, desk)
        displays = hass_storage[SETTINGS_KEY]["data"]["displays"]
        assert displays[hall] == damage
        answer = await call("set_display_margins", device_id=hall, margins=MARGINS)
        assert answer["result"] == {"margins": MARGINS}
        assert studio.display_settings.error(hall) is None
        # What the user changes for a damaged entry starts from nothing.
        displays = hass_storage[SETTINGS_KEY]["data"]["displays"]
        assert displays[hall] == {"margins": MARGINS, "configuredRotation": 0}

    async def test_an_unreadable_file_is_never_written_over(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
    ) -> None:
        hall = add_display(hass, "Hall")
        damaged = {
            "version": 1,
            "minor_version": 1,
            "key": SETTINGS_KEY,
            "data": {"displays": []},
        }
        hass_storage[SETTINGS_KEY] = damaged
        await studio.display_settings.async_load()

        answer = await call("set_display_margins", device_id=hall, margins=MARGINS)

        assert answer["error"]["code"] == "save_unconfirmed"
        assert hass_storage[SETTINGS_KEY] == damaged
        assert studio.display_settings.margins(hall) == NO_MARGINS

    async def test_other_settings_of_a_display_stay(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
    ) -> None:
        """A later version may keep more for each display."""
        hall = add_display(hass, "Hall")
        hass_storage[SETTINGS_KEY] = {
            "version": 1,
            "minor_version": 1,
            "key": SETTINGS_KEY,
            "data": {"displays": {hall: {"later": 1}}},
        }
        await studio.display_settings.async_load()
        await hide(studio, hall)
        await studio.display_settings.async_set_margins(
            hall, "Hall", NOTHING, LANDSCAPE, 0
        )

        stored = hass_storage[SETTINGS_KEY]["data"]
        assert stored == {"displays": {hall: {"later": 1}}}

    async def test_a_dashboard_never_holds_them(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
    ) -> None:
        hall = add_display(hass, "Hall")
        dashboard = await save(studio, deviceId=hall)
        before = (await call("export_dashboard", dashboard=dashboard))["result"]["file"]

        await hide(studio, hall)

        after = (await call("export_dashboard", dashboard=dashboard))["result"]["file"]
        assert after["dashboard"] == before["dashboard"]
        assert studio.dashboards.get(dashboard["id"]) == dashboard


class TestTheCommand:
    async def test_a_display_that_unloads_during_the_save_keeps_its_rotation(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hass_storage: dict[str, Any],
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        hall = add_display(hass, "Hall", turned_by=90)
        reached = asyncio.Event()

        def check(*arguments: Any) -> None:
            check_room(*arguments)
            reached.set()

        monkeypatch.setattr(display_settings, "check_room", check)

        # Another save is not done yet, so this one waits.
        async with studio.display_settings._lock:
            answer = hass.async_create_task(
                call("set_display_margins", device_id=hall, margins=MARGINS)
            )
            await reached.wait()
            del entry_of(hass, hall).runtime_data

        assert (await answer)["success"]

        entry = {"margins": MARGINS, "configuredRotation": 90}
        assert hass_storage[SETTINGS_KEY]["data"] == {"displays": {hall: entry}}

    @pytest.mark.parametrize(
        ("name", "margins", "code"),
        [
            ("Hall", {**MARGINS, "top": -1}, "invalid_margins"),
            ("Hall", {**NOTHING, "left": 200, "right": 201}, "invalid_margins"),
            ("Hall", "7", "invalid_margins"),
            ("Attic", MARGINS, "display_unavailable"),
            (None, MARGINS, "display_unknown"),
        ],
    )
    async def test_what_is_refused(  # noqa: PLR0913
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        *,
        name: str | None,
        margins: Any,
        code: str,
    ) -> None:
        devices = {
            "Hall": add_display(hass, "Hall"),
            "Attic": add_display(hass, "Attic", loaded=False),
            None: "gone",
        }

        answer = await call(
            "set_display_margins", device_id=devices[name], margins=margins
        )

        assert answer["error"]["code"] == code
        assert studio.display_settings.margins(devices[name]) == NO_MARGINS

    async def test_only_for_administrators(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        call: Call,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
    ) -> None:
        assert call
        hall = add_display(hass, "Hall")
        client = await hass_ws_client(hass, hass_read_only_access_token)

        await client.send_json_auto_id(
            {
                "type": "opendisplay_studio/set_display_margins",
                "device_id": hall,
                "margins": MARGINS,
            }
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
        assert studio.display_settings.margins(hall) == NO_MARGINS


async def test_the_small_picture_of_the_list_is_drawn_again(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
) -> None:
    hall = add_display(hass, "Hall")
    dashboard = await save(studio, deviceId=hall)
    fields = {"dashboard_id": dashboard["id"]}
    before = (await call("dashboard_picture", **fields, draw=True))["result"]
    assert before["isCurrent"]

    await hide(studio, hall)

    known = (await call("dashboard_picture", **fields))["result"]
    assert not known["isCurrent"]
    after = (await call("dashboard_picture", **fields, draw=True))["result"]
    assert after["isCurrent"]
    assert after["picture"] != before["picture"]


BREAKS = """
def render(context):
    place = {"x": context.box.x, "y": context.box.y}
    return [{"type": "icon", **place, "size": 20, "value": "no-such-icon"}]


RENDERER = render
"""


async def test_the_message_for_a_failed_inklet_is_beside_the_frame_too(
    hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    package(
        tmp_path, "undrawable", HELLO_MANIFEST.format(widget_id="undrawable"), BREAKS
    )
    studio.widgets = WidgetRegistry.from_directories(tmp_path)
    hall = add_display(hass, "Hall")
    await hide(studio, hall)
    item = widget_item("undrawable", item_id="broken")
    item["frame"] = {"x": 0, "y": 0, "width": 800, "height": 480}
    value = {**design(deviceId=hall), "items": [item]}
    value = validate_dashboard(value, studio.widgets)

    rendered = await async_render_dashboard(hass, value, for_device=True)

    drawn = ImageChops.invert(as_picture(rendered.picture.png)).getbbox()
    assert drawn is not None
    left, top, right, bottom = drawn
    assert left >= MARGINS["left"]
    assert top >= MARGINS["top"]
    assert right <= 800 - MARGINS["right"]
    assert bottom <= 480 - MARGINS["bottom"]


async def test_what_hangs_out_shows_only_in_the_editor(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall = add_display(hass, "Hall")
    await hide(studio, hall, left=100)
    outside = {**BLACK, "primitive": {**BLACK["primitive"], "x_start": -90, "x_end": 5}}
    value = {**design(deviceId=hall), "items": [outside]}
    value = validate_dashboard(value, studio.widgets)

    sent = await async_render_dashboard(hass, value, for_device=True)
    editor = await async_render_dashboard(
        hass, value, for_device=False, with_margin=True
    )

    drawn = ImageChops.invert(as_picture(sent.picture.png)).getbbox()
    assert drawn is not None
    assert drawn[0] == 100
    margin = preview_margin(value["display"])
    assert as_picture(editor.picture.png).getpixel((margin + 50, margin + 240)) == (
        0,
        0,
        0,
    )


@pytest.mark.parametrize("mode", MODES)
async def test_an_automatic_layout_is_made_first_and_then_gets_smaller(
    hass: HomeAssistant, studio: OpenDisplayStudioData, mode: str
) -> None:
    hall = add_display(hass, "Hall")
    blocks = [block("a", 70, 30), block("b", 50, 60), block("c", 90, 20)]
    box = automatic("box", {**MODES[mode], "gap": 10}, blocks)
    dashboard = {**design(deviceId=hall), "items": [box]}
    dashboard = validate_dashboard(dashboard, studio.widgets)
    before = await async_render_dashboard(hass, dashboard, for_device=True)
    await hide(studio, hall)

    after = await async_render_dashboard(hass, dashboard, for_device=True)

    fit = after.traits.fit
    assert fit is not None
    assert after.compiled.item_bounds == before.compiled.item_bounds
    for name in ("a", "b", "c"):
        frame = after.compiled.item_bounds[name]
        left, top = fit.across(frame["x"]), fit.down(frame["y"])
        right = fit.across(frame["x"] + frame["width"] - 1)
        bottom = fit.down(frame["y"] + frame["height"] - 1)
        area = as_picture(after.picture.png).crop((left, top, right + 1, bottom + 1))
        assert area.getextrema() == ((0, 0),) * 3
