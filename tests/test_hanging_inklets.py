"""An Inklet that never returns stops itself, but neither Studio nor Home Assistant."""

from __future__ import annotations

import asyncio
import logging
import shutil
import threading
from base64 import b64decode
from typing import TYPE_CHECKING, Any, NamedTuple

import pytest
from homeassistant.core import CoreState
from PIL import ImageChops
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.opendisplay_studio import compiler, widget_reload
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    RenderedDashboard,
    async_render_dashboard,
)
from custom_components.opendisplay_studio.widget_reload import (
    async_reload_widgets,
    installed_widgets_path,
)
from custom_components.opendisplay_studio.widgets import BUILTIN_WIDGET_DIRECTORY
from custom_components.opendisplay_studio.widgets.section_title import (
    renderer as section_title,
)

from .test_failing_inklets import picture
from .test_items import text
from .test_render_places import timers_over
from .test_send_dashboard import Uploads, add_display, design, media_picture, send
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine, Iterator
    from pathlib import Path

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.odl import WidgetContext

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Drawing = asyncio.Task[RenderedDashboard]

# No test waits that long: `Hanging.pass_limit` lets the time of the runs pass.
LIMIT = 1234
REASON = f"No result after {LIMIT} s"
TOO_MANY = "4 other widgets do not end"
# How many different Inklets may hang until no Inklet is drawn.
MOST = 4
PLACES = 2
BLACK, WHITE = (0, 0, 0), (255, 255, 255)
# Each Inklet has its own place on the canvas, and is black when it draws itself.
FRAMES = {
    item_id: {"x": 20 + 180 * index, "y": 20, "width": 160, "height": 80}
    for index, item_id in enumerate(("one", "two", "good"))
}

HANGS = """
import threading

from opendisplay_studio.sdk import rectangle

BEGUN, END, RUNS = threading.Semaphore(0), threading.Semaphore(0), []


def render(context):
    RUNS.append(context.instance_id)
    BEGUN.release()
    END.acquire()
    return [rectangle(context.box, fill="black")]


RENDERER = render
"""
DRAWS = """
from opendisplay_studio.sdk import rectangle

RENDERER = lambda context: [rectangle(context.box, fill="black")]
"""
RAISES = """
def render(context):
    raise ValueError("no")


RENDERER = render
"""


class Inklet(NamedTuple):
    """An Inklet whose runs say that they begin, and end one by one when told to."""

    begun: threading.Semaphore
    end: threading.Semaphore
    runs: list[str]

    def end_all(self) -> None:
        """End its runs, also those that have not begun."""
        self.end.release(1000)


class Hanging:
    """Installs Inklets that hang, and lets the time of their runs pass."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._folder = installed_widgets_path(hass)
        self._installed: list[Inklet] = []

    async def install(self, *names: str) -> list[Inklet]:
        """Install Inklets that hang, load all again and return the new ones."""
        for name in names:
            self.write(name, HANGS)
        await async_reload_widgets(self._hass)
        return [self.loaded(name) for name in names]

    def write(self, name: str, renderer: str) -> None:
        manifest = HELLO_MANIFEST.format(widget_id=name)
        package(self._folder, name, manifest, renderer)

    def loaded(self, name: str) -> Inklet:
        """Return the package as it is loaded now."""
        renderer: Any = self._hass.data[DOMAIN].widgets.package(name).renderer
        names = renderer.__globals__
        inklet = Inklet(names["BEGUN"], names["END"], names["RUNS"])
        self.end_later(inklet)
        return inklet

    def end_later(self, inklet: Inklet) -> None:
        """End the runs of this Inklet after the test."""
        self._installed.append(inklet)

    async def pass_limit(self, *inklets: Inklet) -> None:
        """Wait until these began to draw, and then let the time of all runs pass."""
        for inklet in inklets:
            assert await asyncio.to_thread(inklet.begun.acquire, timeout=5)
        await until(lambda: len(self._timers()) >= len(inklets))
        for timer in self._timers():
            timer._run()  # type: ignore[attr-defined]
            timer.cancel()

    def _timers(self) -> list[asyncio.TimerHandle]:
        return timers_over(self._hass, LIMIT - 100)

    def end(self) -> None:
        for inklet in self._installed:
            inklet.end_all()


async def until(is_true: Callable[[], bool]) -> None:
    """Let the event loop go on until something is true, which it is soon or never."""
    async with asyncio.timeout(5):
        while not is_true():  # noqa: ASYNC110 - Studio tells nobody
            await asyncio.sleep(0.001)


@pytest.fixture
def hanging(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    monkeypatch: pytest.MonkeyPatch,
) -> Iterator[Hanging]:
    """Leave no thread behind, whatever the test did."""
    monkeypatch.setattr(compiler, "LATE_SECONDS", LIMIT)
    installed = Hanging(hass)
    installed.write("good", DRAWS)
    yield installed
    installed.end()


def canvas(*types: str, language: str = "en", **display: Any) -> dict[str, Any]:
    """Return a dashboard with a text, these Inklets and one that is well."""
    value = design("Wall", **display)
    placed = zip(("one", "two"), types, strict=False)
    value["items"] = [
        text(value="Kitchen", x=20, y=300, size=60),
        *(inklet_item(item_id, widget_type) for item_id, widget_type in placed),
        inklet_item("good", "good"),
    ]
    return {**value, "language": language}


def inklet_item(item_id: str, widget_type: str) -> dict[str, Any]:
    item = widget_item(widget_type, item_id=item_id, frame=FRAMES[item_id])
    return {**item, "name": "Moon"}


def start(hass: HomeAssistant, value: dict[str, Any]) -> Drawing:
    checked = validate_dashboard(value, hass.data[DOMAIN].widgets)
    return hass.async_create_task(
        async_render_dashboard(hass, checked, for_device=True)
    )


async def answer(drawing: Any) -> Any:
    """Return what a task returns, which it does soon or never."""
    async with asyncio.timeout(5):
        return await asyncio.shield(drawing)


def reasons(rendered: RenderedDashboard) -> dict[str, str]:
    """Return why Inklets failed, by item id."""
    warnings = [warning.as_dict() for warning in rendered.compiled.warnings]
    return {
        warning["itemId"]: warning["message"]
        for warning in warnings
        if warning["code"] == "widget_failed"
    }


def is_drawn(png: bytes, item_id: str) -> bool:
    """Return whether an Inklet drew itself; a placeholder is mostly white."""
    frame = FRAMES[item_id]
    pixel = picture(png).getpixel((frame["x"] + 5, frame["y"] + 5))
    assert pixel in {BLACK, WHITE}
    return pixel == BLACK


def has_text(png: bytes) -> bool:
    colors = picture(png).crop((0, 290, 400, 400)).getcolors(9999) or []
    return BLACK in {color for _, color in colors}


def assert_rest_is_drawn(png: bytes, *hanging: str) -> None:
    for item_id in hanging:
        assert not is_drawn(png, item_id)
    assert is_drawn(png, "good")
    assert has_text(png)


def log_about(caplog: pytest.LogCaptureFixture, words: str) -> list[str]:
    return [
        record.getMessage()
        for record in caplog.records
        if words in record.getMessage() and record.levelno >= logging.WARNING
    ]


async def let_one_end(studio: OpenDisplayStudioData, inklet: Inklet) -> None:
    """End one run of an Inklet, and wait until Studio has noticed."""
    hanging = studio.renderer._hanging._runs
    before = hanging.total()
    inklet.end.release()
    await until(lambda: hanging.total() < before)


def free_places(studio: OpenDisplayStudioData) -> int:
    return studio.renderer._semaphore._value


class TestTheRestIsDrawn:
    async def test_with_the_same_one_twice_on_a_dashboard(
        self,
        hass: HomeAssistant,
        hanging: Hanging,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        [slow] = await hanging.install("slow")
        drawing = start(hass, canvas("slow", "slow"))
        await hanging.pass_limit(slow)

        rendered = await answer(drawing)

        assert slow.runs == ["one"]
        assert_rest_is_drawn(rendered.picture.png, "one", "two")
        failed = reasons(rendered)
        assert failed.keys() == {"one", "two"}
        assert all(reason.startswith(REASON) for reason in failed.values())
        [warning] = log_about(caplog, "slow")
        assert "slow (item one of dashboard unsaved) still draws" in warning

    async def test_with_the_same_one_on_two_dashboards(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hanging: Hanging,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """Both began before the first was late. A third one waits for a place."""
        [slow] = await hanging.install("slow")
        drawings = [start(hass, canvas("slow")) for _ in range(3)]
        await hanging.pass_limit(slow, slow)

        for drawing in drawings:
            assert_rest_is_drawn((await answer(drawing)).picture.png, "one")
        later = await answer(start(hass, canvas("slow")))

        assert_rest_is_drawn(later.picture.png, "one")
        assert reasons(later)["one"].startswith(REASON)
        assert len(slow.runs) == PLACES
        assert len(log_about(caplog, "slow")) == 1
        assert free_places(studio) == PLACES

    async def test_with_two_different_ones(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hanging: Hanging,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        slow, stuck = await hanging.install("slow", "stuck")
        drawings = [start(hass, canvas(name)) for name in ("slow", "stuck")]
        await hanging.pass_limit(slow, stuck)

        for drawing in [*drawings, start(hass, canvas("slow", "stuck"))]:
            assert_rest_is_drawn((await answer(drawing)).picture.png, "one")

        assert (len(slow.runs), len(stuck.runs)) == (1, 1)
        assert len(log_about(caplog, "still draws")) == 2
        assert free_places(studio) == PLACES

    async def test_when_nobody_waits_for_the_picture_any_more(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, hanging: Hanging
    ) -> None:
        """The user closes the panel before the time is over."""
        [slow] = await hanging.install("slow")
        drawing = start(hass, canvas("slow"))
        assert await asyncio.to_thread(slow.begun.acquire, timeout=5)
        drawing.cancel()
        await asyncio.wait([drawing])
        slow.begun.release()
        await hanging.pass_limit(slow)

        rendered = await answer(start(hass, canvas("slow")))

        assert_rest_is_drawn(rendered.picture.png, "one")
        assert len(slow.runs) == 1
        assert free_places(studio) == PLACES


class TestEveryOutput:
    """The one that meets the hanging run first, and those after it."""

    async def test_the_preview(self, hanging: Hanging, call: Call) -> None:
        [slow] = await hanging.install("slow")
        asked = asyncio.create_task(call("compose_preview", dashboard=canvas("slow")))
        await hanging.pass_limit(slow)

        first = await answer(asked)
        second = await answer(call_task(call, "compose_preview", canvas("slow")))

        for response in (first, second):
            assert response["success"], response
            [warning] = response["result"]["warnings"]
            assert warning["code"] == "widget_failed"
            assert warning["itemName"] == "Moon"
            assert warning["message"].startswith(REASON)
        assert len(slow.runs) == 1

    @pytest.mark.usefixtures("action")
    async def test_a_send_and_the_media_source(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hanging: Hanging,
    ) -> None:
        [slow] = await hanging.install("slow")
        uploads = Uploads(hass)
        hall = add_display(hass, "Hall")
        stored = await studio.dashboards.async_create(canvas("slow", deviceId=hall))
        sending = hass.async_create_task(send(hass, stored["id"]))
        media = hass.async_create_task(media_picture(hass, stored["id"]))
        await hanging.pass_limit(slow, slow)

        await answer(sending)
        pictures = [uploads.pictures[hall], await answer(media)]
        pictures.append(
            await answer(hass.async_create_task(media_picture(hass, stored["id"])))
        )

        for png in pictures:
            assert_rest_is_drawn(png, "one")
        assert len(slow.runs) == PLACES

    async def test_the_pictures_in_the_list_and_the_library(
        self, studio: OpenDisplayStudioData, hanging: Hanging, call: Call
    ) -> None:
        """One dashboard after the other, so that one that waits stops the list."""
        [slow] = await hanging.install("slow")
        ill, other = [
            await studio.dashboards.async_create(canvas("slow")) for _ in range(2)
        ]
        asked = asyncio.create_task(
            call("dashboard_picture", dashboard_id=ill["id"], draw=True)
        )
        await hanging.pass_limit(slow)

        first = await answer(asked)
        second = await answer(
            asyncio.create_task(
                call("dashboard_picture", dashboard_id=other["id"], draw=True)
            )
        )
        library = await answer(asyncio.create_task(call("bootstrap")))

        for response in (first, second):
            assert response["result"]["isCurrent"]
            small = b64decode(response["result"]["picture"].rpartition(",")[2])
            assert BLACK in {pixel for _, pixel in picture(small).getcolors(999) or []}
        assert "slow" in {widget["id"] for widget in library["result"]["widgets"]}
        assert len(slow.runs) == 1


def call_task(call: Call, command: str, value: dict[str, Any]) -> asyncio.Task[Any]:
    return asyncio.create_task(call(command, dashboard=value))


@pytest.mark.parametrize("language", ["en", "de", "pl"])
async def test_the_picture_has_the_usual_message(
    hass: HomeAssistant, hanging: Hanging, language: str
) -> None:
    """It is that of an Inklet that raises, in the language of the dashboard."""
    hanging.write("raises", RAISES)
    [slow] = await hanging.install("slow")
    drawing = start(hass, canvas("slow", language=language))
    await hanging.pass_limit(slow)

    hung = await answer(drawing)
    raised = await answer(start(hass, canvas("raises", language=language)))

    difference = ImageChops.difference(
        picture(hung.picture.png), picture(raised.picture.png)
    )
    assert difference.getbbox() is None


class TestItRunsAgain:
    async def test_when_its_run_ended_after_all(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hanging: Hanging,
    ) -> None:
        """The place that it lost is not given back a second time."""
        [slow] = await hanging.install("slow")
        drawing = start(hass, canvas("slow"))
        await hanging.pass_limit(slow)
        await answer(drawing)

        await let_one_end(studio, slow)
        slow.end_all()
        rendered = await answer(start(hass, canvas("slow")))

        assert is_drawn(rendered.picture.png, "one")
        assert reasons(rendered) == {}
        assert len(slow.runs) == 2
        assert free_places(studio) == PLACES

    async def test_only_when_the_last_of_its_runs_ended(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hanging: Hanging,
    ) -> None:
        [slow] = await hanging.install("slow")
        drawings = [start(hass, canvas("slow")) for _ in range(PLACES)]
        await hanging.pass_limit(slow, slow)
        for drawing in drawings:
            await answer(drawing)

        await let_one_end(studio, slow)
        refused = await answer(start(hass, canvas("slow")))
        await let_one_end(studio, slow)
        slow.end_all()
        drawn = await answer(start(hass, canvas("slow")))

        assert not is_drawn(refused.picture.png, "one")
        assert is_drawn(drawn.picture.png, "one")
        assert len(slow.runs) == PLACES + 1

    async def test_not_after_an_update_of_a_built_in_without_a_restart(
        self,
        hass: HomeAssistant,
        hanging: Hanging,
        monkeypatch: pytest.MonkeyPatch,
        tmp_path: Path,
    ) -> None:
        """Python keeps the code of a built-in, though its files are other ones."""
        slow = Inklet(threading.Semaphore(0), threading.Semaphore(0), [])
        hanging.end_later(slow)

        def render(context: WidgetContext) -> list[dict[str, Any]]:
            slow.runs.append(context.instance_id)
            slow.begun.release()
            slow.end.acquire()
            return []

        monkeypatch.setattr(section_title, "RENDERER", render)
        updated = tmp_path / "section_title"
        shutil.copytree(BUILTIN_WIDGET_DIRECTORY / updated.name, updated)
        monkeypatch.setattr(widget_reload, "BUILTIN_WIDGET_DIRECTORY", tmp_path)
        await async_reload_widgets(hass)
        drawing = start(hass, canvas("section-title"))
        await hanging.pass_limit(slow)
        await answer(drawing)

        (updated / "renderer.py").write_text(DRAWS, encoding="utf-8")
        await async_reload_widgets(hass)
        refused = await answer(start(hass, canvas("section-title")))

        assert reasons(refused)["one"].startswith(REASON)
        assert slow.runs == ["one"]

    async def test_with_new_code_but_not_after_a_mere_reload(
        self, hass: HomeAssistant, hanging: Hanging
    ) -> None:
        [slow] = await hanging.install("slow")
        drawing = start(hass, canvas("slow"))
        await hanging.pass_limit(slow)
        await answer(drawing)

        [same] = await hanging.install("slow")
        refused = await answer(start(hass, canvas("slow")))
        hanging.write("slow", DRAWS)
        await async_reload_widgets(hass)
        updated = await answer(start(hass, canvas("slow")))

        assert not is_drawn(refused.picture.png, "one")
        assert same.runs == []
        assert is_drawn(updated.picture.png, "one")

    async def test_when_a_reload_comes_while_it_draws(
        self, hass: HomeAssistant, hanging: Hanging
    ) -> None:
        """The run of the old code ends late, and says nothing about the new one."""
        [slow] = await hanging.install("slow")
        drawing = start(hass, canvas("slow"))
        assert await asyncio.to_thread(slow.begun.acquire, timeout=5)
        hanging.write("slow", DRAWS)
        await async_reload_widgets(hass)
        slow.begun.release()
        await hanging.pass_limit(slow)

        old = await answer(drawing)
        new = await answer(start(hass, canvas("slow")))

        assert not is_drawn(old.picture.png, "one")
        assert is_drawn(new.picture.png, "one")


async def test_without_any_inklet_when_too_many_different_ones_hang(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    hanging: Hanging,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """The threads are those of Home Assistant, so there is an end to them."""
    names = [f"slow{number}" for number in range(MOST)]
    inklets = await hanging.install(*names)
    for name, inklet in zip(names, inklets, strict=True):
        before = await answer(start(hass, canvas()))
        assert is_drawn(before.picture.png, "good")
        drawing = start(hass, canvas(name))
        await hanging.pass_limit(inklet)
        await answer(drawing)

    refused = await answer(start(hass, canvas()))

    assert not is_drawn(refused.picture.png, "good")
    assert has_text(refused.picture.png)
    assert reasons(refused)["good"].startswith(TOO_MANY)
    assert len(log_about(caplog, "No Inklet is drawn until")) == 1

    await let_one_end(studio, inklets[0])
    again = await answer(start(hass, canvas()))
    assert_rest_is_drawn(again.picture.png)


async def test_slow_ones_that_end_in_time_are_drawn_side_by_side(
    hass: HomeAssistant, hanging: Hanging, caplog: pytest.LogCaptureFixture
) -> None:
    [slow] = await hanging.install("slow")
    drawings = [start(hass, canvas("slow")) for _ in range(PLACES)]
    for _ in drawings:
        assert await asyncio.to_thread(slow.begun.acquire, timeout=5)
    slow.end_all()

    for drawing in drawings:
        rendered = await answer(drawing)
        assert is_drawn(rendered.picture.png, "one")
        assert reasons(rendered) == {}
    assert log_about(caplog, "slow") == []
    assert timers_over(hass, LIMIT - 100) == []


class TestWhileOneHangs:
    @pytest.mark.usefixtures("loadable")
    async def test_studio_can_be_unloaded(
        self, hass: HomeAssistant, hanging: Hanging
    ) -> None:
        entry = MockConfigEntry(domain=DOMAIN, version=2)
        entry.add_to_hass(hass)
        [slow] = await hanging.install("slow")
        drawing = start(hass, canvas("slow"))
        await hanging.pass_limit(slow)
        await answer(drawing)

        async with asyncio.timeout(5):
            assert await hass.config_entries.async_setup(entry.entry_id)
            assert await hass.config_entries.async_unload(entry.entry_id)
            assert await hass.config_entries.async_setup(entry.entry_id)

        rendered = await answer(start(hass, canvas("slow")))
        assert_rest_is_drawn(rendered.picture.png, "one")
        assert len(slow.runs) == 1

    async def test_home_assistant_does_not_wait_for_it_to_stop(
        self, hass: HomeAssistant, hanging: Hanging
    ) -> None:
        """No task of Home Assistant is left that waits for the picture."""
        [slow] = await hanging.install("slow")
        start(hass, canvas("slow"))
        await hanging.pass_limit(slow)

        async with asyncio.timeout(5):
            await hass.async_block_till_done()
            await hass.async_stop()

        assert hass.state is CoreState.stopped
