"""An Inklet that fails is replaced by a placeholder, and the rest is still drawn."""

from __future__ import annotations

import asyncio
import logging
import threading
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from typing import TYPE_CHECKING, Any, cast
from unittest.mock import AsyncMock

import pytest
import yaml  # type: ignore[import-untyped]
from homeassistant.components.media_source import MediaSourceItem
from PIL import Image, ImageChops

from custom_components.opendisplay_studio import rendering
from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    RenderedDashboard,
    async_render_dashboard,
)
from custom_components.opendisplay_studio.item_failures import (
    MAX_KINDS,
    FailureLog,
    error_text,
)
from custom_components.opendisplay_studio.media_source import async_get_media_source
from custom_components.opendisplay_studio.odl import Box, rectangle
from custom_components.opendisplay_studio.placeholders import (
    failed_widget_elements,
    missing_widget_elements,
)
from custom_components.opendisplay_studio.rendering import (
    OdlElementError,
    OdlRenderError,
    OdlRenderService,
)
from custom_components.opendisplay_studio.widget_reload import async_reload_widgets
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    LoadError,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.origin import BUILT_IN

from .test_images import WEB, png
from .test_items import container, dashboard, text
from .test_widgets import HELLO_MANIFEST, HELLO_RENDERER, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall
    from pytest_homeassistant_custom_component.test_util.aiohttp import (
        AiohttpClientMocker,
    )

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Install = Callable[[str, str], None]

FRAME = {"x": 20, "y": 20, "width": 160, "height": 80}
GOOD_FRAME = {"x": 220, "y": 20, "width": 100, "height": 60}
GOOD = "return [rectangle(context.box, fill='black')]"

RENDERER = """
import sys
from datetime import date, datetime, time
from enum import StrEnum

from opendisplay_studio.sdk import rectangle, text


class Unreadable(Exception):
    def __str__(self):
        raise ValueError("no text")


class Leaves(Exception):
    def __str__(self):
        sys.exit(3)


class Empty(Exception):
    def __len__(self):
        return 0


class Kind(StrEnum):
    LINE = "line"


def nested(depth):
    return [nested(depth - 1)] if depth else []


def wide(depth):
    return [wide(depth - 1)] * 10 if depth else []


POINTS = [[0, 0], [0, 0], [0, 0], [0, 0]]
SHARED = [{{"type": "polygon", "points": POINTS, "fill": "black"}}]


def move_shared(box):
    left, right = box.x, box.x + box.width - 1
    top, bottom = box.y, box.y + box.height - 1
    corners = [[left, top], [right, top], [right, bottom], [left, bottom]]
    for point, corner in zip(POINTS, corners):
        point[:] = corner
    return SHARED


def draw(**fields):
    return [{{"x": 30, "y": 30, "size": 20, **fields}}]


def render(context):
    {body}


RENDERER = render
"""


@pytest.fixture
def install(studio: OpenDisplayStudioData, tmp_path: Path) -> Install:
    """Install Inklets whose renderer has the given body."""

    def add(widget_id: str, body: str) -> None:
        package(
            tmp_path,
            widget_id,
            HELLO_MANIFEST.format(widget_id=widget_id),
            RENDERER.format(body=body),
        )
        studio.widgets = WidgetRegistry.from_directories(
            BUILTIN_WIDGET_DIRECTORY, tmp_path
        )
        assert studio.widgets.errors == []

    return add


def inklet(widget_id: str, frame: dict[str, int], name: str = "Weather") -> Any:
    return {**widget_item(widget_id, frame=frame, item_id=widget_id), "name": name}


def with_neighbour(language: str = "en") -> dict[str, Any]:
    value = dashboard([inklet("bad", FRAME), inklet("good", GOOD_FRAME, "Good")])
    return {**value, "language": language}


async def draw(
    hass: HomeAssistant, value: dict[str, Any], **options: Any
) -> RenderedDashboard:
    checked = validate_dashboard(value, hass.data[DOMAIN].widgets)
    return await async_render_dashboard(hass, checked, for_device=True, **options)


def picture(png: bytes) -> Image.Image:
    with Image.open(BytesIO(png)) as image:
        return image.convert("RGB")


def picture_address(mode: str, size: tuple[int, int]) -> str:
    """Return a picture inside its address."""
    output = BytesIO()
    Image.new(mode, size).save(output, format="PNG")
    return f"data:image/png;base64,{b64encode(output.getvalue()).decode()}"


# The renderer cannot fit a picture with 16 bits per pixel into a narrow frame.
DEEP_PICTURE = picture_address("I;16", (120, 90))


def crop(rendered: RenderedDashboard, frame: dict[str, int]) -> Image.Image:
    x, y, width, height = (frame[key] for key in ("x", "y", "width", "height"))
    return picture(rendered.picture.png).crop((x, y, x + width, y + height))


def sent(rendered: RenderedDashboard) -> list[dict[str, Any]]:
    return [warning.as_dict() for warning in rendered.compiled.warnings]


def assert_contained(rendered: RenderedDashboard, message: str) -> None:
    """The bad Inklet has a placeholder and one warning, and the good one is whole."""
    (warning,) = sent(rendered)
    assert message in warning.pop("message")
    assert warning == {
        "code": "widget_failed",
        "itemId": "bad",
        "itemName": "Weather",
    }
    inside = {**FRAME, "x": 24, "y": 24, "width": 152, "height": 72}
    assert crop(rendered, FRAME).getpixel((0, 0)) == (0, 0, 0)
    assert ImageChops.invert(crop(rendered, inside)).getbbox() is not None
    assert crop(rendered, GOOD_FRAME).getcolors() == [(6000, (0, 0, 0))]


class TestFailuresWhileCompiling:
    @pytest.mark.parametrize(
        ("body", "message"),
        [
            ("raise ValueError('no forecast')", "ValueError: no forecast"),
            ("return [][1]", "IndexError: "),
            ("return 1 / 0", "ZeroDivisionError: "),
            ("sys.exit(3)", "SystemExit: 3"),
            ("raise StopIteration", "StopIteration"),
            ("raise KeyboardInterrupt", "KeyboardInterrupt"),
            ("raise Unreadable", "Unreadable"),
            ("raise Leaves", "Leaves"),
            ("raise Empty('nothing')", "Empty: nothing"),
            ("raise ValueError('\\ud800')", "ValueError: ?"),
            ("return None", "TypeError: "),
            ("return 'text'", "entry 1 is not an ODL element but str"),
            ("return [None]", "entry 1 is not an ODL element but NoneType"),
            ("return [{'x': 1}]", "entry 1 has no type"),
            ("return draw(type='text', value='a', x='50%')", "x must be a number"),
            ("return draw(type='text', value='a', y=None)", "y must be a number"),
            ("return draw(type='line', fill=Kind.LINE)", "fill has a value of the"),
            ("return draw(type='text', value={'a': [Kind.LINE]})", "value has a value"),
            ("return draw(type='polygon', points=[['a', 1]])", "pairs of numbers"),
            ("return draw(type='polygon', points=[1])", "TypeError: "),
            ("return draw(type='dlimg')", "url is missing"),
            ("return draw(type='plot')", "KeyError: 'data'"),
            ("return draw(type='plot', data=[{'entity': 1}])", "must be a text"),
            (
                "return draw(type='plot', data=[{'entity': 'a.b'}], duration=1e30)",
                "OverflowError",
            ),
            ("return draw(type='plot', data=[])", "data is empty"),
            ("return draw(type='text', value={Kind.LINE})", "value has a value"),
            ("return draw(type='text', value=10**5000)", "too large a number"),
            ("return draw(type='text', value=nested(700))", "nested too deeply"),
            ("return draw(type='text', value=wide(9))", "too many values"),
            ("return draw(type='debug_grid', spacing=0)", "ValueError: "),
        ],
    )
    async def test_only_the_failing_inklet_is_replaced(
        self, hass: HomeAssistant, install: Install, body: str, message: str
    ) -> None:
        install("bad", body)
        install("good", GOOD)

        rendered = await draw(hass, with_neighbour())

        assert_contained(rendered, message)
        assert rendered.compiled.item_bounds["bad"] == FRAME

        # Only the editor gets the text of the Code view; it must not fail there either.
        editor = await draw(hass, with_neighbour(), with_margin=True)

        assert sent(editor) == sent(rendered)
        assert editor.compiled.elements == rendered.compiled.elements
        assert rendered.compiled.yaml == ""
        assert editor.compiled.yaml.count("- type") == 1

    async def test_a_generator_of_elements_still_works(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("bad", "yield rectangle(context.box, fill='black')")

        rendered = await draw(hass, dashboard([inklet("bad", FRAME)]))

        assert rendered.compiled.warnings == []
        assert crop(rendered, FRAME).getcolors() == [(160 * 80, (0, 0, 0))]

    async def test_two_instances_do_not_share_what_they_draw(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("shared", "return move_shared(context.box)")
        frames = [FRAME, GOOD_FRAME]
        items = [
            {**inklet("shared", frame), "id": str(number)}
            for number, frame in enumerate(frames)
        ]

        rendered = await draw(hass, dashboard(items), with_margin=True)
        in_code = yaml.safe_load(rendered.compiled.yaml)
        delivered = await draw(hass, dashboard(items))

        for frame, element in zip(frames, in_code, strict=True):
            assert element["points"][0] == [frame["x"], frame["y"]]
            pixels = frame["width"] * frame["height"]
            assert crop(delivered, frame).getcolors() == [(pixels, (0, 0, 0))]

    @pytest.mark.parametrize(
        ("body", "shown"),
        [
            ("date(2026, 12, 24)", "2026-12-24"),
            ("time(8, 5)", "08:05:00"),
            ("datetime(2026, 12, 24, 8, 5)", "2026-12-24 08:05:00"),
        ],
    )
    async def test_a_date_or_time_is_drawn_as_its_text(
        self, hass: HomeAssistant, install: Install, body: str, shown: str
    ) -> None:
        install("bad", f"return draw(type='text', value={body})")

        rendered = await draw(hass, dashboard([inklet("bad", FRAME)]))

        assert sent(rendered) == []
        assert rendered.compiled.elements[0]["value"] == shown

    async def test_an_option_that_is_no_parameter_for_a_provider_is_contained(
        self, hass: HomeAssistant, install: Install, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        install("bad", GOOD)
        install("good", GOOD)
        manifest = hass.data[DOMAIN].widgets.definition("bad")
        monkeypatch.setitem(manifest, "homeData", {"sun": "sun"})
        monkeypatch.setitem(manifest, "data", {"sun": {"ranges": [{"from": 1}]}})

        assert_contained(await draw(hass, with_neighbour()), "unhashable")

    async def test_an_inklet_in_a_container_fails_in_its_place(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("bad", "return [][1]")
        frame = {"x": 10, "y": 5, "width": 100, "height": 60}
        value = dashboard([container(children=[inklet("bad", frame)])])

        rendered = await draw(hass, value)

        ink = ImageChops.invert(picture(rendered.picture.png)).getbbox()
        assert ink == (110, 55, 210, 115)

    async def test_a_hidden_inklet_does_not_fail(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("bad", "return [][1]")
        hidden = {**inklet("bad", FRAME), "hidden": True}

        assert sent(await draw(hass, dashboard([hidden]))) == []


REJECTED = [
    ("return draw(type='icon', value='no-such-icon')", "no-such-icon"),
    ("return draw(type='text', value='a\\nb', anchor='l')", "ValueError: "),
    ("return draw(type='no_such_type')", "no_such_type"),
    ("return draw(type='text', value='a', font='../secret.ttf')", "secret.ttf"),
    (
        (
            "return draw(type='progress_bar', x_start=30, y_start=30, x_end=90,"
            " y_end=50, progress=5, show_percentage=True, font_name='../secret.ttf')"
        ),
        "secret.ttf",
    ),
]


class TestElementsTheRendererRejects:
    @pytest.mark.parametrize(("body", "message"), REJECTED)
    async def test_the_whole_inklet_is_replaced(
        self, hass: HomeAssistant, install: Install, body: str, message: str
    ) -> None:
        install("bad", body.replace("return ", "return [rectangle(context.box)] + "))
        install("good", GOOD)

        rendered = await draw(hass, with_neighbour())

        assert_contained(rendered, message)
        assert "Element " not in sent(rendered)[0]["message"]

    @pytest.mark.parametrize(
        "unused",
        [
            "'type': 'text', 'value': 'a', 'visible': False, 'font': '../secret.ttf'",
            "'type': 'text', 'value': '../secret.ttf', 'color': 'black'",
            (
                "'type': 'progress_bar', 'x_start': 230, 'y_start': 30, 'x_end': 250,"
                " 'y_end': 50, 'progress': 5, 'font_name': '../secret.ttf'"
            ),
        ],
    )
    async def test_a_refused_font_is_blamed_on_the_inklet_that_uses_it(
        self, hass: HomeAssistant, install: Install, unused: str
    ) -> None:
        install(
            "good",
            f"return [{{'x': 230, 'y': 30, 'size': 9, {unused}}},"
            " rectangle(context.box, fill='black')]",
        )
        install("bad", REJECTED[3][0])
        value = with_neighbour()
        value["items"].reverse()

        assert_contained(await draw(hass, value), "secret.ttf")

    @pytest.mark.parametrize(
        "fields",
        [
            "url=DEEP, resize_method='contain', ysize=30",
            "url=SMALL, resize_method='cover', xsize=float('inf')",
            "url=SMALL, resize_method='crop', ysize=float('nan')",
            "url=SMALL, resize_method='cover', rotate=float('inf')",
            "url=SMALL, resize_method='cover', xsize=1e30, ysize=1e30",
            "url=SMALL, xsize='wide'",
        ],
    )
    async def test_a_picture_the_renderer_cannot_draw_costs_only_its_inklet(
        self, hass: HomeAssistant, install: Install, fields: str
    ) -> None:
        small = picture_address("RGB", (5, 5))
        pictures = f"DEEP, SMALL = {DEEP_PICTURE!r}, {small!r}"
        element = f"{{'type': 'dlimg', 'xsize': 9, 'ysize': 9, **dict({fields})}}"
        install("bad", f"{pictures}; return draw(**{element})")
        install("good", GOOD)

        assert_contained(await draw(hass, with_neighbour()), "")

    async def test_a_picture_that_cannot_be_loaded_leaves_the_rest_of_its_inklet(
        self, hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, install: Install
    ) -> None:
        aioclient_mock.get(WEB, status=404)
        image = f"draw(type='dlimg', url='{WEB}', xsize=9, ysize=9)"
        install("bad", f"{GOOD} + {image}")
        install("good", GOOD)

        rendered = await draw(hass, with_neighbour())

        assert [warning["code"] for warning in sent(rendered)] == ["image_failed"]
        assert crop(rendered, FRAME).getcolors() == [(160 * 80, (0, 0, 0))]
        assert crop(rendered, GOOD_FRAME).getcolors() == [(6000, (0, 0, 0))]

    async def test_a_web_picture_is_loaded_once_when_the_drawing_is_repeated(
        self, hass: HomeAssistant, aioclient_mock: AiohttpClientMocker, install: Install
    ) -> None:
        aioclient_mock.get(WEB, content=png())
        for widget_id in ("one", "two"):
            install(widget_id, REJECTED[0][0])
        image = f"x=220, y=20, url='{WEB}', xsize=100, ysize=60"
        install("good", f"return draw(type='dlimg', {image})")
        frames = {"one": FRAME, "two": {**FRAME, "y": 120}, "good": GOOD_FRAME}

        items = [inklet(key, frame) for key, frame in frames.items()]

        rendered = await draw(hass, dashboard(items))

        assert {warning["itemId"] for warning in sent(rendered)} == {"one", "two"}
        assert crop(rendered, GOOD_FRAME).getcolors() == [(6000, (0, 0, 0))]
        assert aioclient_mock.call_count == 1

    async def test_the_code_view_keeps_the_rejected_element(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("bad", REJECTED[0][0])

        value = dashboard([inklet("bad", FRAME)])

        rendered = await draw(hass, value, with_margin=True)

        assert "no-such-icon" in rendered.compiled.yaml

    async def test_hints_about_a_picture_that_is_not_shown_are_left_out(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("bad", f"{REJECTED[0][0]} + draw(type='text', x=900)")
        small = {**FRAME, "width": 40}

        rendered = await draw(hass, dashboard([inklet("bad", small)]))

        assert [warning["code"] for warning in sent(rendered)] == ["widget_failed"]

    async def test_every_failing_inklet_is_replaced(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        frames = {"one": FRAME, "two": {**FRAME, "y": 120}}
        for widget_id in frames:
            install(widget_id, f"{REJECTED[0][0][:-1]}, y=context.box.y)")
        install("good", GOOD)
        items = [inklet(key, frame, key) for key, frame in frames.items()]
        items.insert(1, inklet("good", GOOD_FRAME))

        rendered = await draw(hass, dashboard(items))

        assert [warning["itemId"] for warning in sent(rendered)] == ["one", "two"]
        assert crop(rendered, GOOD_FRAME).getcolors() == [(6000, (0, 0, 0))]
        for frame in frames.values():
            assert crop(rendered, frame).getpixel((0, 0)) == (0, 0, 0)

    async def test_the_placeholder_keeps_the_place_in_the_drawing_order(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("bad", REJECTED[0][0])
        install("good", GOOD)
        items = [
            inklet("bad", FRAME),
            inklet("good", {"x": 20, "y": 20, "width": 100, "height": 50}),
        ]

        rendered = await draw(hass, dashboard(items))

        covered = {"x": 20, "y": 20, "width": 100, "height": 50}
        assert crop(rendered, covered).getcolors() == [(5000, (0, 0, 0))]

    async def test_a_primitive_that_cannot_be_drawn_is_left_out(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("good", GOOD)
        image = {
            "id": "photo",
            "name": "Photo",
            "kind": "primitive",
            "primitive": {
                "type": "dlimg",
                "url": DEEP_PICTURE,
                "resize_method": "contain",
                "x": 20,
                "y": 20,
                "xsize": 9,
                "ysize": 30,
            },
        }

        rendered = await draw(hass, dashboard([image, inklet("good", GOOD_FRAME)]))

        (warning,) = sent(rendered)
        assert warning["code"] == "element_failed"
        assert warning["itemName"] == "Photo"
        assert crop(rendered, FRAME).getcolors() == [(160 * 80, (255, 255, 255))]
        assert crop(rendered, GOOD_FRAME).getcolors() == [(6000, (0, 0, 0))]

    @pytest.mark.usefixtures("studio")
    async def test_a_failure_that_names_no_element_stops_the_picture(
        self, hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        error = AsyncMock(side_effect=ValueError("Invalid canvas"))
        monkeypatch.setattr(rendering, "generate_image", error)

        with pytest.raises(OdlRenderError) as caught:
            await draw(hass, dashboard([text()]))

        assert not isinstance(caught.value, OdlElementError)

    async def test_without_a_failure_the_picture_is_drawn_once(
        self, hass: HomeAssistant, install: Install, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        install("good", GOOD)
        renderer = hass.data[DOMAIN].renderer
        async_render, calls = renderer.async_render, []

        async def counted(**arguments: Any) -> Any:
            calls.append(arguments)
            return await async_render(**arguments)

        monkeypatch.setattr(renderer, "async_render", counted)
        await draw(hass, dashboard([inklet("good", GOOD_FRAME)]))

        assert len(calls) == 1


async def test_the_renderer_says_which_element_it_cannot_draw() -> None:
    """Containing an element depends on this text of `odl-renderer`."""
    good = rectangle(Box(0, 0, 5, 5))

    for bad in ({"type": "icon", "value": "none", "x": 0, "y": 0, "size": 9}, {}):
        with pytest.raises(OdlElementError) as caught:
            await OdlRenderService(cast("Any", None)).async_render(
                width=20,
                height=20,
                elements=[good, bad, good],
                background="white",
                accent_color="red",
            )
        assert caught.value.index == 1


@pytest.mark.parametrize("body", ["return [][1]", REJECTED[0][0]])
class TestEveryOutput:
    async def test_the_preview_shows_the_placeholder_and_the_warning(
        self, install: Install, call: Call, body: str
    ) -> None:
        install("bad", body)
        install("good", GOOD)

        response = await call("compose_preview", dashboard=with_neighbour())

        assert response["success"], response
        (warning,) = response["result"]["warnings"]
        assert warning["code"] == "widget_failed"

    async def test_the_media_source_gives_the_picture(
        self, hass: HomeAssistant, install: Install, body: str
    ) -> None:
        install("bad", body)
        install("good", GOOD)
        studio = hass.data[DOMAIN]
        studio.dashboards.revalidate(studio.widgets)
        stored = await studio.dashboards.async_create(
            {**with_neighbour(), "status": "ready"}
        )

        source = await async_get_media_source(hass)
        item = MediaSourceItem(hass, DOMAIN, stored["id"], None)
        played = await source.async_resolve_media(item)

        png = studio.cache.get(played.url.rsplit("/", 1)[1].removesuffix(".png"))
        expected = await async_render_dashboard(hass, stored, for_device=True)
        assert png == expected.picture.png

    async def test_the_display_receives_the_picture(
        self, hass: HomeAssistant, install: Install, call: Call, body: str
    ) -> None:
        uploads: list[ServiceCall] = []

        async def upload(service_call: ServiceCall) -> None:
            uploads.append(service_call)

        hass.services.async_register("opendisplay", "upload_image", upload)
        install("bad", body)
        install("good", GOOD)
        value = with_neighbour()
        value["display"]["deviceId"] = "device-1"

        response = await call("send_to_device", dashboard=value)

        assert response["success"], response
        assert len(uploads) == 1


class TestPlaceholder:
    @pytest.mark.parametrize(
        ("language", "sentence"),
        [
            ("en", "Weather could not be drawn"),
            ("de", "Weather konnte nicht gezeichnet werden"),
            ("pl", "Nie udało się narysować: Weather"),
        ],
    )
    async def test_it_says_which_inklet_failed_in_the_language_of_the_dashboard(
        self, hass: HomeAssistant, install: Install, language: str, sentence: str
    ) -> None:
        install("bad", "raise ValueError('secret')")
        install("good", GOOD)
        registry = hass.data[DOMAIN].widgets
        value = validate_dashboard(with_neighbour(language), registry)

        compiled = await async_compile_dashboard(hass, value, registry)

        lines = [e["value"] for e in compiled.elements if e["type"] == "text"]
        assert " ".join(lines) == sentence

    @pytest.mark.parametrize("size", [(1, 1), (24, 24), (40, 200), (160, 80), (300, 8)])
    @pytest.mark.parametrize("name", ["Weather", "Wetterstationsübersicht {x}", "W W"])
    @pytest.mark.parametrize("rotation", [0, 90])
    async def test_nothing_is_drawn_outside_the_frame(
        self,
        studio: OpenDisplayStudioData,
        size: tuple[int, int],
        name: str,
        rotation: int,
    ) -> None:
        box = Box(100, 100, *size)
        strings = {"widget_failed": "{name} could not be drawn"}
        for elements in (
            failed_widget_elements(box, name, strings),
            missing_widget_elements(box, name),
        ):
            result = await studio.renderer.async_render(
                width=500,
                height=400,
                elements=elements,
                background="white",
                accent_color="red",
                rotation=rotation,
            )
            image = picture(result.png)
            upright = image.rotate(rotation, expand=True)
            ink = ImageChops.invert(upright).getbbox()
            assert ink == (100, 100, 100 + size[0], 100 + size[1])

    def test_a_long_text_is_cut_and_not_left_out(self) -> None:
        strings = {"widget_failed": "{name} could not be drawn"}

        small = failed_widget_elements(Box(0, 0, 60, 24), "Weather", strings)

        (line,) = [e["value"] for e in small if e["type"] == "text"]
        assert line.startswith("Wea")
        assert line.endswith("…")


def logged_errors(caplog: pytest.LogCaptureFixture) -> list[logging.LogRecord]:
    return [
        record
        for record in caplog.records
        if record.levelno == logging.ERROR and "Could not draw" in record.message
    ]


class TestLog:
    async def test_the_traceback_is_logged_once(
        self, hass: HomeAssistant, install: Install, caplog: pytest.LogCaptureFixture
    ) -> None:
        install("bad", "return [][1]")
        value = dashboard([inklet("bad", FRAME)])

        await draw(hass, value)
        await draw(hass, value)

        records = [r for r in caplog.records if "Could not draw bad" in r.message]
        assert [record.levelno for record in records] == [logging.ERROR, logging.DEBUG]
        assert "renderer.py" in caplog.text

        install("bad", "return [][1]  # reloaded")
        caplog.clear()
        await draw(hass, value)
        assert "Could not draw bad" in caplog.text

    async def test_a_message_that_changes_is_not_logged_again(
        self, hass: HomeAssistant, install: Install, caplog: pytest.LogCaptureFixture
    ) -> None:
        install("bad", "raise ValueError(str(object()))")

        for _ in range(5):
            await draw(hass, dashboard([inklet("bad", FRAME)]))

        assert len(logged_errors(caplog)) == 1

    async def test_another_failure_of_the_item_is_logged(
        self, hass: HomeAssistant, install: Install, caplog: pytest.LogCaptureFixture
    ) -> None:
        install(
            "bad",
            "if context.language == 'en': raise ValueError('here')\n"
            "    if context.language == 'de': raise ValueError('there')\n"
            "    raise KeyError",
        )
        value = validate_dashboard(
            dashboard([inklet("bad", FRAME)]), hass.data[DOMAIN].widgets
        )

        for language in ("en", "de", "pl", "en", "de", "pl"):
            await async_render_dashboard(
                hass, {**value, "language": language}, for_device=True
            )

        assert len(logged_errors(caplog)) == 3

    def test_made_up_types_of_errors_do_not_fill_the_log(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        log = FailureLog()

        for number in range(100):
            error = type(f"Error{number}", (Exception,), {})()
            log.write("hall", inklet("bad", FRAME), "", error)

        assert len(logged_errors(caplog)) == MAX_KINDS

    @pytest.mark.parametrize("body", ["return [][1]", REJECTED[0][0]])
    async def test_a_copy_of_the_dashboard_is_logged_too(
        self,
        hass: HomeAssistant,
        install: Install,
        caplog: pytest.LogCaptureFixture,
        body: str,
    ) -> None:
        install("bad", body)
        value = validate_dashboard(
            dashboard([inklet("bad", FRAME)]), hass.data[DOMAIN].widgets
        )

        for dashboard_id in ("hall", "kitchen", "hall"):
            await async_render_dashboard(
                hass, {**value, "id": dashboard_id}, for_device=True
            )

        assert len(logged_errors(caplog)) == 2

    async def test_an_error_that_counts_as_false_has_its_traceback(
        self, hass: HomeAssistant, install: Install, caplog: pytest.LogCaptureFixture
    ) -> None:
        install("bad", "raise Empty('nothing')")

        await draw(hass, dashboard([inklet("bad", FRAME)]))

        assert "renderer.py" in caplog.text

    @pytest.mark.parametrize("hidden", ["__traceback__", "__cause__", "__name__"])
    @pytest.mark.parametrize("escape", [ValueError, SystemExit])
    def test_an_error_that_cannot_be_looked_at_is_logged_once_all_the_same(
        self,
        caplog: pytest.LogCaptureFixture,
        hidden: str,
        escape: type[BaseException],
    ) -> None:
        def hide(_: object) -> None:
            raise escape

        of_type = {"__name__": property(hide)} if hidden == "__name__" else {}
        of_error = {} if of_type else {hidden: property(hide)}
        kind = type("Meta", (type,), of_type)("Hostile", (Exception,), of_error)
        log = FailureLog()

        error = kind("no forecast")

        for _ in range(2):
            log.write("hall", inklet("bad", FRAME), error_text(error), error)

        (logged,) = logged_errors(caplog)
        assert "Hostile: no forecast" in logged.getMessage()

    def test_a_long_message_is_cut(self) -> None:
        assert len(error_text(ValueError("x" * 5000))) < 400


class TestLoading:
    @pytest.mark.parametrize(
        "statement", ["import sys; sys.exit(3)", "raise SystemExit"]
    )
    def test_a_package_that_exits_is_reported(
        self, tmp_path: Path, statement: str
    ) -> None:
        manifest = HELLO_MANIFEST.format(widget_id="exits")
        package(tmp_path, "exits", manifest, statement)

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert "clock" in registry.widget_types
        (error,) = registry.errors
        assert error.folder == "exits"
        assert error.message.startswith("SystemExit")


@pytest.mark.usefixtures("storage")
class TestLoadingInStudio:
    @pytest.mark.parametrize("file", ["renderer.py", "provider.py", "migrations.py"])
    @pytest.mark.parametrize(
        ("statement", "message"),
        [
            ("import asyncio; raise asyncio.CancelledError", "CancelledError"),
            ("raise KeyboardInterrupt", "KeyboardInterrupt"),
            ("class Panic(BaseException): pass\nraise Panic('rust')", "Panic: rust"),
        ],
        ids=["cancels", "interrupts", "panics"],
    )
    async def test_a_package_that_raises_no_exception_stops_only_itself(
        self,
        hass: HomeAssistant,
        call: Call,
        file: str,
        statement: str,
        message: str,
    ) -> None:
        await hass.async_add_executor_job(install_bad, hass, file, statement)

        for command in ("reload_widgets", "bootstrap"):
            result = (await call(command))["result"]

            assert result["widgetErrors"] == [
                {
                    "folder": "bad",
                    "message": message,
                    "origin": "user",
                }
            ]
            installed = {widget["id"] for widget in result["widgets"]}
            assert installed == {*DEFAULT_REGISTRY.widget_types, "good"}

    async def test_an_error_that_cannot_be_sent_does_not_stop_the_answers(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        statement = "raise ValueError('half \\ud83d')"
        await hass.async_add_executor_job(install_bad, hass, "renderer.py", statement)

        for command in ("reload_widgets", "bootstrap"):
            response = await call(command)

            assert response["success"], response
            assert response["result"]["widgetErrors"] == [
                {
                    "folder": "bad",
                    "message": "half ?",
                    "origin": "user",
                }
            ]

    async def test_an_inklet_of_studio_that_failed_is_told_apart(
        self, hass: HomeAssistant, call: Call, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        # The panel offers to remove only what the user added.
        failed = LoadError("gauge", "it is broken", BUILT_IN)
        # All tests share this catalog, so it must be as before afterwards.
        monkeypatch.setattr(hass.data[DOMAIN].widgets, "errors", [failed])

        result = (await call("list_widgets"))["result"]

        assert result["widgetErrors"] == [
            {
                "folder": "gauge",
                "message": "it is broken",
                "origin": "builtin",
            }
        ]

    async def test_an_error_that_interrupts_when_described_is_reported(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        await hass.async_add_executor_job(
            install_bad, hass, "renderer.py", INTERRUPTING_ERROR
        )

        result = (await call("reload_widgets"))["result"]

        assert [error["folder"] for error in result["widgetErrors"]] == ["bad"]

    async def test_a_reload_goes_on_without_the_one_who_asked(
        self,
        hass: HomeAssistant,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        before = hass.data[DOMAIN].widgets
        started = asyncio.Event()
        finish = threading.Event()
        load = WidgetRegistry.from_directories

        def slowly(*roots: Path) -> WidgetRegistry:
            hass.loop.call_soon_threadsafe(started.set)
            finish.wait(10)
            return load(*roots)

        monkeypatch.setattr(WidgetRegistry, "from_directories", slowly)
        reload = asyncio.create_task(async_reload_widgets(hass))
        await started.wait()

        reload.cancel()
        with pytest.raises(asyncio.CancelledError):
            await reload

        assert hass.data[DOMAIN].widgets is before
        finish.set()
        await hass.async_block_till_done()
        assert hass.data[DOMAIN].widgets is not before


INTERRUPTING_ERROR = """
class Hostile(type):
    def __getattribute__(cls, name):
        if name == "__module__":
            raise KeyboardInterrupt
        return super().__getattribute__(name)


class HostileError(Exception, metaclass=Hostile):
    pass


raise HostileError
"""


def install_bad(hass: HomeAssistant, file: str, code: str) -> None:
    """Install a package that works after one whose `file` runs `code`."""
    root = Path(hass.config.path(DOMAIN, "widgets"))
    for name in ("bad", "good"):
        manifest = HELLO_MANIFEST.format(widget_id=name)
        if name == "bad" and file == "provider.py":
            manifest += "provider: provider.py\n"
        package(root, name, manifest, HELLO_RENDERER.format(greeting="Hi"))
    (root / "bad" / file).write_text(code, "utf-8")
