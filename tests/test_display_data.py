"""An Inklet can show something about the display that the picture is for."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

import pytest
import yaml
from homeassistant.const import STATE_UNKNOWN
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio import delivery
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    async_render_dashboard,
    async_render_for_displays,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import (
    ManifestError,
    parse_manifest,
)

from . import test_display_health as health
from .test_battery_mark import measure
from .test_display_battery import Unusable, add_entity, feed_with
from .test_preview_sending import as_picture, shown_picture
from .test_send_dashboard import (
    LANDSCAPE,
    Uploads,
    add_display,
    entry_of,
    media_picture,
    send,
)
from .test_thumbnails import dashboard_with
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.compiler import CompiledDashboard

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

pytestmark = pytest.mark.usefixtures("unpaced")

heard = health.heard
AFTERNOON = datetime.fromisoformat("2026-12-25T14:05:00+00:00")
LATER = datetime.fromisoformat("2026-12-25T18:30:00+00:00")
READER_MANIFEST = """
provider: provider.py
displayData:
  display: reader:name
"""
READER = """
from opendisplay_studio.sdk import text


def render(context):
    [display] = context.data["display"]
    [things] = context.data.get("things") or [""]
    shown = f"{display} {things} {context.now:%H:%M:%S.%f}"
    return [text(shown, x=context.box.x, y=context.box.y)]


RENDERER = render
"""
PROVIDER = """
from opendisplay_studio.data_providers import DataProvider


class Name(DataProvider):
    name = "name"

    async def async_fetch(self, hass, source_id, params, language):
        {body}


PROVIDER = Name()
"""


@pytest.fixture
def uploads(hass: HomeAssistant, action: None) -> Uploads:
    return Uploads(hass)


@pytest.fixture(autouse=True)
async def afternoon(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    await hass.config.async_set_time_zone("UTC")
    freezer.move_to(AFTERNOON)


def with_strip(*others: dict[str, Any], **display: Any) -> dict[str, Any]:
    """Return a dashboard with a status strip on its lower edge."""
    frame = {"x": 0, "y": 440, "width": 800, "height": 40}
    value = dashboard_with([*others, widget_item("status-strip", frame=frame)])
    width, height = LANDSCAPE
    value["display"] |= {"width": width, "height": height, **display}
    return {**value, "name": "Hall view", "status": "ready"}


def shown(compiled: CompiledDashboard, item_id: str = "w") -> list[str]:
    """Return the texts and icons of an Inklet, and its signal as the number of bars."""
    elements = [
        element
        for owner, element in zip(
            compiled.element_items, compiled.elements, strict=True
        )
        if owner == item_id
    ]
    words = [e["value"] for e in elements if e["type"] in {"text", "icon"}]
    signal = [e for e in elements if e["type"] == "rectangle"][-4:]
    heights = [e["y_end"] - e["y_start"] for e in signal]
    # A bar that is missing is a dot.
    bars = sum(height > 3 for height in heights)
    return [*words, f"{bars} bars"]


def use_reader(
    studio: OpenDisplayStudioData,
    folder: Path,
    monkeypatch: pytest.MonkeyPatch,
    body: str,
    more: str = "",
) -> WidgetRegistry:
    """Install an Inklet whose provider has this body, and that has `more` to read."""
    manifest = HELLO_MANIFEST.format(widget_id="reader") + READER_MANIFEST + more
    reader = package(folder, "reader", manifest, READER)
    (reader / "provider.py").write_text(PROVIDER.format(body=body))
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, folder)
    assert registry.errors == []
    # As without a reload, so that earlier data would still be there.
    registry.last_data = studio.widgets.last_data
    monkeypatch.setattr(studio, "widgets", registry)
    return registry


def take_until(
    moment: datetime, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Let the drawing of each picture take until this moment."""
    draw = delivery._async_draw

    async def draw_slowly(*arguments: Any, **options: Any) -> Any:
        freezer.move_to(moment)
        return await draw(*arguments, **options)

    monkeypatch.setattr(delivery, "_async_draw", draw_slowly)


async def linked(hass: HomeAssistant, dashboard: dict[str, Any]) -> list[str]:
    """Return what the strip shows in a picture for the linked display."""
    valid = validate_dashboard(dashboard, hass.data[DOMAIN].widgets)
    return shown((await async_render_dashboard(hass, valid, for_device=True)).compiled)


class TestTheStatusOfADisplay:
    @pytest.mark.usefixtures("studio")
    async def test_everything_it_reports(
        self, hass: HomeAssistant, heard: dict[str, Any]
    ) -> None:
        hall = add_display(hass, "Hall")
        measure(hass, "Hall", 80)
        heard["Hall"] = health.advertisement(signal=-67)

        assert await linked(hass, with_strip(deviceId=hall)) == [
            "clock-outline",
            "Updated Dec 25, 14:05",
            "battery-80",
            "80%",
            "3 bars",
        ]

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize("why", ["unlinked", "removed", "silent", "cable"])
    async def test_what_nobody_knows_is_left_out(
        self, hass: HomeAssistant, why: str
    ) -> None:
        """Also in a home without Bluetooth."""
        hall = add_display(hass, "Hall")
        if why == "silent":
            measure(hass, "Hall", STATE_UNKNOWN)
        elif why != "unlinked":
            measure(hass, "Hall", 80)
        if why == "cable":
            feed_with(hass, hall, "USB")
        if why == "removed":
            dr.async_get(hass).async_remove_device(hall)

        device_id = None if why == "unlinked" else hall
        words = await linked(hass, with_strip(deviceId=device_id))

        assert words[:-1] == ["clock-outline", "Updated Dec 25, 14:05"]

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize(
        ("signal", "bars"),
        [(-40, 4), (-60, 4), (-61, 3), (-70, 3), (-71, 2), (-81, 1), (-91, 0)],
    )
    async def test_the_signal_in_bars(
        self, hass: HomeAssistant, heard: dict[str, Any], signal: int, bars: int
    ) -> None:
        hall = add_display(hass, "Hall")
        # It is off by default in OpenDisplay from HACS, and missing in the other one.
        add_entity(hass, hall, "Hall-rssi", "-20")
        heard["Hall"] = health.advertisement(signal=signal)

        words = await linked(hass, with_strip(deviceId=hall))

        assert (words[0], words[-1]) == ("clock-outline", f"{bars} bars")

    @pytest.mark.usefixtures("studio")
    async def test_a_low_battery_is_low_exactly_when_the_mark_says_so(
        self, hass: HomeAssistant
    ) -> None:
        """At 17 % it depends on what was before."""
        hall = add_display(hass, "Hall")
        value = validate_dashboard(with_strip(deviceId=hall), hass.data[DOMAIN].widgets)
        seen = []
        for percent in (17, 15, 17, STATE_UNKNOWN, 20, 17):
            measure(hass, "Hall", percent)
            rendered = await async_render_dashboard(hass, value, for_device=True)
            is_low = "battery-alert-variant-outline" in shown(rendered.compiled)
            assert is_low == rendered.traits.has_battery_mark
            seen.append(is_low)

        assert seen == [False, True, True, True, False, False]

    @pytest.mark.usefixtures("studio")
    async def test_a_silent_low_battery_has_no_number(
        self, hass: HomeAssistant
    ) -> None:
        hall = add_display(hass, "Hall")
        measure(hass, "Hall", 12)
        measure(hass, "Hall", STATE_UNKNOWN)

        words = await linked(hass, with_strip(deviceId=hall))

        assert words[2:-1] == ["battery-alert-variant-outline"]

    @pytest.mark.usefixtures("studio")
    async def test_a_display_that_cannot_be_read_does_not_spoil_the_picture(
        self,
        hass: HomeAssistant,
        heard: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        hall = add_display(hass, "Hall")
        assert not heard
        entry_of(hass, hall).runtime_data.coordinator = Unusable()

        words = await linked(hass, with_strip(deviceId=hall))
        await linked(hass, with_strip(deviceId=hall))

        assert words[1] == "Updated Dec 25, 14:05"
        assert caplog.text.count("Could not read last of display") == 1

    @pytest.mark.usefixtures("studio")
    async def test_the_time_is_that_of_the_home(self, hass: HomeAssistant) -> None:
        await hass.config.async_set_time_zone("Asia/Tokyo")

        words = await linked(hass, with_strip())

        assert words[1] == "Updated Dec 25, 23:05"
        dt_util.set_default_time_zone(dt_util.UTC)


class TestOnePath:
    async def test_editor_media_source_and_send_show_the_same(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        call: Call,
    ) -> None:
        hall = add_display(hass, "Hall")
        measure(hass, "Hall", 45)
        dashboard = await studio.dashboards.async_create(with_strip(deviceId=hall))

        preview = (await call("compose_preview", dashboard=dashboard))["result"]
        assert "45%" in preview["yaml"]
        margin = preview["margin"]
        canvas = shown_picture(studio, preview)
        await send(hass, dashboard["id"])

        inside = (margin, margin, canvas.width - margin, canvas.height - margin)
        sent = as_picture(uploads.pictures[hall])
        assert canvas.crop(inside).tobytes() == sent.tobytes()
        assert uploads.pictures[hall] == await media_picture(hass, dashboard["id"])

    async def test_the_preview_follows_the_battery_and_not_the_signal(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        hall = add_display(hass, "Hall")
        measure(hass, "Hall", 45)
        signal = add_entity(hass, hall, "Hall-rssi", "-60")
        # Without the mark, the strip is the only reason to follow it.
        off = await call("set_display_battery_mark", device_id=hall, shown=False)
        assert off["success"]
        valid = validate_dashboard(with_strip(deviceId=hall), hass.data[DOMAIN].widgets)

        preview = (await call("compose_preview", dashboard=valid))["result"]

        followed = preview["dependencies"]["entities"]
        sensor = hass.data[DOMAIN].display_batteries.sensor(hall)
        assert (followed, signal in followed) == ([sensor], False)


class TestSeveralDisplays:
    @pytest.fixture
    def compiles(self, monkeypatch: pytest.MonkeyPatch) -> list[str | None]:
        """The display of each compile."""
        done: list[str | None] = []
        compile_it = delivery.async_compile_dashboard

        async def count(*arguments: Any, **options: Any) -> CompiledDashboard:
            done.append(options.get("device_id"))
            return await compile_it(*arguments, **options)

        monkeypatch.setattr(delivery, "async_compile_dashboard", count)
        return done

    async def test_each_one_shows_its_own_battery(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        compiles: list[str | None],
    ) -> None:
        hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
        measure(hass, "Hall", 80)
        measure(hass, "Kitchen", 12)
        dashboard = await studio.dashboards.async_create(with_strip(deviceId=hall))
        in_kitchen = await studio.dashboards.async_create(with_strip(deviceId=kitchen))
        expected = {
            hall: await media_picture(hass, dashboard["id"]),
            kitchen: await media_picture(hass, in_kitchen["id"]),
        }
        assert expected[hall] != expected[kitchen]
        compiles.clear()

        await send(hass, dashboard["id"], hall, kitchen)

        assert uploads.pictures == expected
        assert compiles == [hall, kitchen]

    @pytest.mark.usefixtures("studio")
    async def test_all_strips_of_a_send_have_the_same_time(
        self,
        hass: HomeAssistant,
        monkeypatch: pytest.MonkeyPatch,
        freezer: FrozenDateTimeFactory,
    ) -> None:
        """Also when the drawing for the first display takes until the next minute."""
        displays = [add_display(hass, "Hall"), add_display(hass, "Kitchen")]
        valid = validate_dashboard(with_strip(), hass.data[DOMAIN].widgets)
        take_until(AFTERNOON + timedelta(minutes=1), freezer, monkeypatch)

        rendered = await async_render_for_displays(hass, valid, device_ids=displays)

        times = [shown(one.compiled)[1] for one in rendered.values()]
        assert times == ["Updated Dec 25, 14:05"] * 2

    async def test_the_action_tells_the_first_change_of_all_displays(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
        body = f"""from datetime import datetime
        hour = 15 if source_id == "{kitchen}" else 19
        return datetime.fromisoformat(f"2026-12-25T{{hour}}:00:00+00:00")

    def next_change(self, source_id, value):
        return value"""
        use_reader(studio, tmp_path, monkeypatch, body)
        value = with_strip(deviceId=hall)
        value["items"] = [widget_item("reader")]
        dashboard = await studio.dashboards.async_create(value)

        answers = [
            await send(hass, dashboard["id"], *displays)
            for displays in ([hall, kitchen], [kitchen, hall], [hall])
        ]

        assert len(uploads.pictures) == 2
        assert [answer["next_change_at"] for answer in answers] == [
            "2026-12-25T15:00:00+00:00",
            "2026-12-25T15:00:00+00:00",
            "2026-12-25T19:00:00+00:00",
        ]

    @pytest.mark.usefixtures("studio")
    async def test_without_such_an_inklet_nothing_is_done_twice(
        self, hass: HomeAssistant, compiles: list[str | None]
    ) -> None:
        displays = [add_display(hass, "Hall"), add_display(hass, "Kitchen")]
        value = with_strip()
        value["items"] = [widget_item("clock"), widget_item("gone", item_id="x")]
        valid = validate_dashboard(value, hass.data[DOMAIN].widgets)

        rendered = await async_render_for_displays(hass, valid, device_ids=displays)

        assert compiles == [None]
        assert rendered[displays[0]] is rendered[displays[1]]

    async def test_all_else_is_read_once_and_shown_alike(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
        freezer: FrozenDateTimeFactory,
    ) -> None:
        """An Inklet that changes its data does not change that of the next picture."""
        things = (
            "sources:\n  - key: things\n    label: Things\n"
            "    selector: { entity: {} }\n    data: reader:name\n"
        )
        folder = package(
            tmp_path,
            "reader",
            HELLO_MANIFEST.format(widget_id="reader") + things + READER_MANIFEST,
            READER.replace('or [""]', "").replace(
                "    shown =", "    things.append(len(things))\n    shown ="
            ),
        )
        body = 'self.read = [*getattr(self, "read", []), source_id]\n'
        body += " " * 8 + "return [source_id]"
        (folder / "provider.py").write_text(PROVIDER.format(body=body))
        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
        assert registry.errors == []
        monkeypatch.setattr(studio, "widgets", registry)
        displays = [add_display(hass, "Hall"), add_display(hass, "Kitchen")]
        value = with_strip()
        sources = {"things": [{"id": "sensor.one"}]}
        value["items"] = [widget_item("reader", sources=sources)]
        take_until(LATER, freezer, monkeypatch)

        rendered = await async_render_for_displays(
            hass, validate_dashboard(value, registry), device_ids=displays
        )

        assert [one.compiled.elements[0]["value"] for one in rendered.values()] == [
            f"['{device_id}'] ['sensor.one', 1] 14:05:00.000000"
            for device_id in displays
        ]
        read = registry.providers["reader:name"].read
        assert sorted(read) == sorted(["sensor.one", *displays])


class TestAUserPackage:
    @pytest.fixture
    def draw(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> Callable[..., Coroutine[Any, Any, CompiledDashboard]]:
        """Draw an Inklet whose provider has this body."""

        async def draw(
            body: str, device_id: str | None, more: str = ""
        ) -> CompiledDashboard:
            registry = use_reader(studio, tmp_path, monkeypatch, body, more)
            value = with_strip(deviceId=device_id)
            value["items"] = [widget_item("reader")]
            valid = validate_dashboard(value, registry)
            return (
                await async_render_dashboard(hass, valid, for_device=False)
            ).compiled

        return draw

    async def test_is_asked_with_the_id_of_the_display(
        self, hass: HomeAssistant, draw: Any
    ) -> None:
        hall = add_display(hass, "Hall")

        compiled = await draw("return f'<{source_id}>'", hall)
        unlinked = await draw("return f'<{source_id}>'", None)

        assert compiled.elements[0]["value"].startswith(f"<{hall}>")
        assert unlinked.elements[0]["value"].startswith("<>")
        # A display is no entity.
        assert compiled.dependencies.entities == set()

    async def test_never_gets_what_was_true_for_an_earlier_picture(
        self, hass: HomeAssistant, draw: Any
    ) -> None:
        hall = add_display(hass, "Hall")
        await draw("return 'drawn at noon'", hall)

        compiled = await draw("raise OSError('no answer')", hall)

        assert "noon" not in compiled.elements[0]["value"]
        assert compiled.elements[0]["value"].startswith("{'id': ")
        # The ID of the device would say nothing to the user.
        [warning] = [one.as_dict() for one in compiled.warnings]
        assert warning["source"] == "reader:name"

    @pytest.mark.parametrize("is_linked", [True, False])
    async def test_data_about_the_home_keeps_its_last_data(
        self, hass: HomeAssistant, draw: Any, *, is_linked: bool
    ) -> None:
        """Also when the same provider tells something about no display at all."""
        device_id = add_display(hass, "Hall") if is_linked else None
        home = "homeData:\n  things: reader:name\n"
        await draw("return 'noon'", device_id, home)

        compiled = await draw("raise OSError('no answer')", device_id, home)

        about_display, about_home = compiled.elements[0]["value"].rsplit(" ", 2)[:2]
        assert about_display.startswith("{'id': ")
        assert about_home == "noon"

    async def test_a_broken_hook_does_not_make_the_display_an_entity(
        self, hass: HomeAssistant, draw: Any
    ) -> None:
        hall = add_display(hass, "Hall")
        body = "return 'x'\n\n    def entities_read(self, source_id, value):\n"

        compiled = await draw(body + "        raise ValueError", hall)

        assert compiled.dependencies.entities == set()


class TestTheManifest:
    @pytest.mark.parametrize(
        ("more", "place", "reason"),
        [
            (
                {"displayData": {"2": "entity_state"}},
                "displayData.2",
                "must be a name of letters, digits and underscores",
            ),
            (
                {
                    "homeData": {"same": "home_energy"},
                    "displayData": {"same": "display_status"},
                },
                "displayData",
                "duplicate key same",
            ),
            (
                {
                    "displayData": {"display": "display_status"},
                    "data": {"display_status": {"x": "@pick.x"}},
                },
                "data.display_status.x",
                "displayData has no picks",
            ),
        ],
    )
    def test_what_is_wrong_is_named(
        self, more: dict[str, Any], place: str, reason: str
    ) -> None:
        manifest = yaml.safe_load(HELLO_MANIFEST.format(widget_id="reader"))

        with pytest.raises(ManifestError) as caught:
            parse_manifest({**manifest, **more}, "reader")

        assert str(caught.value) == f"reader/widget.yml: {place}: {reason}"

    def test_the_provider_has_to_exist(self, tmp_path: Path) -> None:
        text = HELLO_MANIFEST.format(widget_id="reader") + (
            "displayData:\n  display: nothing\n"
        )
        package(tmp_path, "reader", text, READER)

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert "displayData: unknown data provider nothing" in (
            registry.errors[0].message
        )
