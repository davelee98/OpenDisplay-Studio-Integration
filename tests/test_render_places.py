"""No more than two jobs of all pictures together use the processor at a time."""

from __future__ import annotations

import asyncio
import sys
import threading
import time
from datetime import timedelta
from functools import wraps
from typing import TYPE_CHECKING, Any, NamedTuple

import pytest

from custom_components.opendisplay_studio import (
    compiler,
    contained_drawing,
    refresh_rules,
    rendering,
    thumbnails,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.rendering import OdlRenderService
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)

from .test_automatic_layout import FLEX, automatic, block
from .test_items import text
from .test_send_dashboard import (
    UNCONFIRMED,
    Uploads,
    add_display,
    design,
    media_picture,
    send,
)
from .test_widgets import HELLO_MANIFEST, HELLO_RENDERER, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine, Iterator
    from pathlib import Path

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

PLACES = 2
# The work for a picture that is done in a thread.
THREAD_JOBS = (
    (compiler, "arrange"),
    (compiler, "free_container"),
    (compiler, "prepare_primitives"),
    (compiler, "_run_widget"),
    (compiler, "_placeholder_elements"),
    (contained_drawing, "failed_widget_elements"),
    (contained_drawing, "fitted"),
    (rendering, "_encode_png"),
    (thumbnails, "thumbnail_png"),
)
UNDRAWABLE_RENDERER = """
def render(context):
    place = {"x": context.box.x, "y": context.box.y}
    return [{"type": "icon", **place, "size": 20, "value": "no-such-icon"}]


RENDERER = render
"""

WAITS = """
import threading

BEGUN, END = threading.Event(), threading.Event()


def render(context):
    BEGUN.set()
    END.wait(10)
    return []


RENDERER = render
"""


class SlowInklet(NamedTuple):
    """A dashboard whose Inklet says when it begins, and ends when it is told."""

    dashboard: dict[str, Any]
    begun: threading.Event
    end: threading.Event


class Jobs:
    """Counts the jobs that run at the same time, and which kinds there were."""

    def __init__(self) -> None:
        self.most = 0
        self.kinds: set[str] = set()
        self._running = 0
        self._lock = threading.Lock()

    def begin(self, kind: str) -> None:
        with self._lock:
            self.kinds.add(kind)
            self._running += 1
            self.most = max(self.most, self._running)

    def end(self) -> None:
        with self._lock:
            self._running -= 1


@pytest.fixture
def jobs(monkeypatch: pytest.MonkeyPatch) -> Jobs:
    """Each job takes a moment longer, so that those of several pictures meet."""
    counted = Jobs()

    def slow(kind: str, job: Callable[..., Any]) -> Callable[..., Any]:
        @wraps(job)
        def run(*arguments: Any, **options: Any) -> Any:
            counted.begin(kind)
            try:
                time.sleep(0.01)
                return job(*arguments, **options)
            finally:
                counted.end()

        return run

    for module, name in THREAD_JOBS:
        monkeypatch.setattr(module, name, slow(name, getattr(module, name)))

    draw = rendering.generate_image

    async def draw_slowly(*arguments: Any, **options: Any) -> Any:
        counted.begin("generate_image")
        try:
            await asyncio.sleep(0.01)
            return await draw(*arguments, **options)
        finally:
            counted.end()

    monkeypatch.setattr(rendering, "generate_image", draw_slowly)
    return counted


@pytest.fixture
def inklets(studio: OpenDisplayStudioData, tmp_path: Path) -> None:
    """Install an Inklet that greets and one that the renderer cannot draw."""
    renderers = {
        "hello": HELLO_RENDERER.format(greeting="Hi"),
        "undrawable": UNDRAWABLE_RENDERER,
    }
    for name, renderer in renderers.items():
        package(tmp_path, name, HELLO_MANIFEST.format(widget_id=name), renderer)
    studio.widgets = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert studio.widgets.errors == []
    studio.dashboards.revalidate(studio.widgets)


def full_design(
    studio: OpenDisplayStudioData, label: str = "one", **display: Any
) -> dict[str, Any]:
    """Return a dashboard that needs every kind of job but one."""
    value = design("Full", **display)
    value["items"] += [
        text(value=label, x=600, y=300),
        automatic("box", FLEX, [block("a", 9, 9)]),
        *(
            widget_item(widget_type, item_id=widget_type)
            for widget_type in ("hello", "undrawable")
        ),
    ]
    return validate_dashboard(value, studio.widgets)


def with_missing_inklet(studio: OpenDisplayStudioData) -> dict[str, Any]:
    """Return a dashboard with an Inklet whose package was removed."""
    value = full_design(studio)
    [inklet] = [item for item in value["items"] if item["id"] == "hello"]
    inklet["widget"]["type"] = "gone"
    return value


@pytest.mark.usefixtures("inklets")
async def test_edits_sends_and_the_media_source_share_two_places(  # noqa: PLR0913, PLR0917
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    action: None,
    call: Call,
    jobs: Jobs,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    uploads = Uploads(hass)
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    stored = await studio.dashboards.async_create(full_design(studio, deviceId=hall))
    for display in (hall, kitchen):
        await studio.display_settings.async_set_margins(
            display,
            "Hall",
            {"top": 7, "right": 13, "bottom": 21, "left": 2},
            (800, 480),
            0,
        )
    # Studio keeps the kitchen up to date, and that begins now.
    monkeypatch.setattr(refresh_rules, "SETTLE_TIME", timedelta(0))
    chosen = {"dashboardId": stored["id"]}
    await studio.schedules.async_change(kitchen, "Kitchen", chosen)
    studio.auto_refresh.start()
    drawn = [
        *(full_design(studio, label=f"edit {number}") for number in range(10)),
        with_missing_inklet(studio),
    ]

    async with asyncio.timeout(60):
        pictures, sent, media, freed = await asyncio.gather(
            asyncio.gather(
                *(
                    async_render_dashboard(hass, dashboard, for_device=False)
                    for dashboard in drawn
                )
            ),
            send(hass, stored["id"]),
            media_picture(hass, stored["id"]),
            call("free_container", dashboard=drawn[0], container_id="box"),
        )
        last = await call("compose_preview", dashboard=full_design(studio, "last"))
        await studio.thumbnails.async_draw(hass, stored["id"])
        await hass.async_block_till_done(wait_background_tasks=True)
    studio.auto_refresh.stop()

    assert jobs.kinds == {name for _, name in THREAD_JOBS} | {"generate_image"}
    assert jobs.most == PLACES
    assert len({rendered.picture.png for rendered in pictures}) == len(drawn)
    assert last["success"]
    assert freed["success"]
    assert sent["results"] == {hall: UNCONFIRMED}
    assert uploads.pictures == {hall: media, kitchen: media}


@pytest.mark.usefixtures("inklets")
async def test_no_job_waits_for_a_place_inside_of_another(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    """With one place, such a job would wait forever."""
    studio.renderer = OdlRenderService(None, concurrency=1)  # type: ignore[arg-type]

    async with asyncio.timeout(20):
        one, two = await asyncio.gather(
            *(
                async_render_dashboard(hass, full_design(studio), for_device=False)
                for _ in range(2)
            )
        )

    assert one.picture.png == two.picture.png


@pytest.mark.usefixtures("inklets")
async def test_another_picture_goes_on_between_the_inklets_of_a_slow_one(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    """A dashboard with many Inklets takes one place for each, not for all of them."""
    studio.renderer = OdlRenderService(None, concurrency=1)  # type: ignore[arg-type]
    order: list[str] = []
    run_job = studio.renderer.async_run_job

    run_limited = studio.renderer.async_run_limited

    def noted(job: Any) -> Any:
        @wraps(job)
        def run(*arguments: Any) -> Any:
            order.append(job.__name__)
            return job(*arguments)

        return run

    async def noted_job(job: Any, *arguments: Any) -> Any:
        return await run_job(noted(job), *arguments)

    async def noted_inklet(limit: Any, job: Any, *arguments: Any) -> Any:
        return await run_limited(limit, noted(job), *arguments)

    studio.renderer.async_run_job = noted_job  # type: ignore[method-assign]
    studio.renderer.async_run_limited = noted_inklet  # type: ignore[method-assign]
    many, plain = design("Many"), design("Plain")
    many["items"] = [widget_item("hello", item_id=f"w{n}") for n in range(8)]
    plain["items"].append(text())

    def draw(value: dict[str, Any]) -> asyncio.Task[Any]:
        checked = validate_dashboard(value, studio.widgets)
        return hass.async_create_task(
            async_render_dashboard(hass, checked, for_device=False)
        )

    async with asyncio.timeout(20):
        slow, quick = draw(many), draw(plain)
        await quick
        assert not slow.done()
        await slow

    assert order.count("_run_widget") == len(many["items"])


class TestAnInkletThatDoesNotEnd:
    @pytest.fixture
    def drawing(
        self,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
        tmp_path: Path,
    ) -> Iterator[SlowInklet]:
        """An Inklet that draws until it is told to end, and a short limit."""
        monkeypatch.setattr(compiler, "LATE_SECONDS", 0.05)
        package(tmp_path, "slow", HELLO_MANIFEST.format(widget_id="slow"), WAITS)
        studio.widgets = WidgetRegistry.from_directories(
            BUILTIN_WIDGET_DIRECTORY, tmp_path
        )
        value = design("Slow")
        value["items"] = [widget_item("slow", item_id="late")]
        module = sys.modules[studio.widgets.package("slow").renderer.__module__]
        inklet = SlowInklet(
            validate_dashboard(value, studio.widgets), module.BEGUN, module.END
        )
        yield inklet
        inklet.end.set()

    @pytest.mark.parametrize("is_cancelled", [False, True])
    async def test_the_log_names_it_once(
        self,
        hass: HomeAssistant,
        drawing: SlowInklet,
        caplog: pytest.LogCaptureFixture,
        *,
        is_cancelled: bool,
    ) -> None:
        """It does so also when nobody waits for the picture any more."""
        task = hass.async_create_task(
            async_render_dashboard(hass, drawing.dashboard, for_device=False)
        )
        await asyncio.to_thread(drawing.begun.wait, 5)
        if is_cancelled:
            task.cancel()
        await asyncio.sleep(0.2)

        [warning] = late_warnings(caplog)
        assert "slow (item late of dashboard unsaved)" in warning
        assert "not drawn again on any dashboard until it ends" in warning
        assert "Home Assistant restarts" in warning

        drawing.end.set()
        if not is_cancelled:
            await task
        await asyncio.sleep(0.2)
        assert len(late_warnings(caplog)) == 1

    @pytest.mark.parametrize("is_cancelled", [False, True])
    async def test_nothing_is_logged_or_left_when_it_ends_in_time(
        self,
        hass: HomeAssistant,
        drawing: SlowInklet,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
        *,
        is_cancelled: bool,
    ) -> None:
        """A timer that is left makes the test fail in its own cleanup too."""
        monkeypatch.setattr(compiler, "LATE_SECONDS", 1234)
        task = hass.async_create_task(
            async_render_dashboard(hass, drawing.dashboard, for_device=False)
        )
        await asyncio.to_thread(drawing.begun.wait, 5)
        await asyncio.sleep(0)
        assert len(timers_over(hass, 1000)) == 1
        if is_cancelled:
            task.cancel()
        drawing.end.set()
        await asyncio.wait([task])
        await asyncio.sleep(0.1)

        assert not timers_over(hass, 1000)
        assert not late_warnings(caplog)


def late_warnings(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [
        record.getMessage()
        for record in caplog.records
        if "still draws" in record.getMessage()
    ]


def timers_over(hass: HomeAssistant, seconds: float) -> list[asyncio.TimerHandle]:
    """Return the timers that wait for at least that long."""
    latest = hass.loop.time() + seconds
    timers: list[asyncio.TimerHandle] = hass.loop._scheduled  # type: ignore[attr-defined]
    return [
        timer
        for timer in timers
        if latest < timer.when() < latest + 300 and not timer.cancelled()
    ]
