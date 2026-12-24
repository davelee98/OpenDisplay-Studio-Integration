"""An import names every web address before anything is loaded, and can leave it out."""

from __future__ import annotations

import json
from copy import deepcopy
from io import BytesIO
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.helpers.template import Template
from PIL import Image
from pytest_homeassistant_custom_component.test_util.aiohttp import (
    AiohttpClientMockResponse,
)

from custom_components.opendisplay_studio.dashboard_files import (
    DashboardFileError,
    export_file,
)
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    Installation,
    prepare_import,
    prepare_new,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)

from .test_dashboard_file_versions import stored_file, with_items
from .test_items import container, text
from .test_widgets import package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant
    from pytest_homeassistant_custom_component.test_util.aiohttp import (
        AiohttpClientMocker,
    )

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

HERE = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
DISPLAY = {"width": 400, "height": 300, "palette": "bw"}
PHOTO = "https://photos.example/garden.png"
OTHER = "http://photos.example/house.png"
TEMPLATE = "https://spy.example/?{{ states('alarm_control_panel.home') }}"

FRAME_MANIFEST = """\
api: 1
id: photo-frame
name: Photo frame
version: 1.0.0
description: Shows a photo.
icon: mdi:image
layout:
  defaultSize: { width: 200, height: 100 }
  minSize: { width: 100, height: 50 }
options:
  - section: Picture
    fields:
      - key: address
        label: Address
        selector: {text: {}}
        default: ""
      - key: caption
        label: Caption
        selector: {text: {}}
        default: "https://default.example/a.png"
"""
FRAME_RENDERER = """\
def render(context):
    address = context.options["address"]
    if not address:
        return []
    return [{"type": "dlimg", "url": address, "x": 0, "y": 0, "xsize": 9, "ysize": 9}]

RENDERER = render
"""


def image(url: str, item_id: str = "i", **item: Any) -> dict[str, Any]:
    primitive = {"type": "dlimg", "url": url, "x": 1, "y": 1, "xsize": 9, "ysize": 9}
    return {
        "id": item_id,
        "name": f"image-{item_id}",
        "kind": "primitive",
        "primitive": primitive,
        **item,
    }


def advanced(*items: dict[str, Any]) -> dict[str, Any]:
    return with_items("version-2-advanced", deepcopy(list(items)))


def new(
    file: object, *leave_out: str, installation: Installation = HERE
) -> dict[str, Any]:
    return prepare_new(file, installation, Choices(leave_out=frozenset(leave_out)))


def addresses(file: object, installation: Installation = HERE) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = new(file, installation=installation)["report"][
        "webAddresses"
    ]
    return found


def png() -> bytes:
    output = BytesIO()
    Image.new("RGB", (9, 9)).save(output, format="PNG")
    return output.getvalue()


@pytest.fixture
def frame_here(tmp_path: Path) -> Installation:
    package(tmp_path, "photo_frame", FRAME_MANIFEST, FRAME_RENDERER)
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert registry.errors == []
    return Installation(registry, DEFAULT_PRIMITIVES, BUNDLED_FONTS)


class TestNaming:
    def test_an_address_is_named_once_with_every_element_that_uses_it(self) -> None:
        file = advanced(
            image(PHOTO, "a"),
            container(
                "box", children=[image(PHOTO, "b"), image(OTHER, "c", hidden=True)]
            ),
            {**widget_item("ghost", options={"src": PHOTO}), "name": "frame"},
        )

        assert addresses(file) == [
            {
                "address": PHOTO,
                "template": False,
                "images": ["image-a", "image-b"],
                "widgets": ["frame"],
            },
            {
                "address": OTHER,
                "template": False,
                "images": ["image-c"],
                "widgets": [],
            },
        ]

    @pytest.mark.parametrize(
        "url",
        [
            "camera.door",
            "image.map",
            "media-source://media_source/local/a.png",
            "/local/a.png",
            "/media/local/a.png",
            "data:image/png;base64,aaaa",
        ],
    )
    def test_what_is_not_on_the_web_is_not_named(self, url: str) -> None:
        assert addresses(advanced(image(url))) == []

    def test_an_address_that_is_only_drawn_as_text_is_not_named(self) -> None:
        assert addresses(advanced(text(value=PHOTO))) == []

    @pytest.mark.parametrize("template", [TEMPLATE, "{{ states('sensor.a') }}"])
    def test_a_template_is_named_as_it_is_written(self, template: str) -> None:
        file = advanced(image("/local/a.png", expressions={"url": template}))

        (found,) = addresses(file)

        assert found["address"] == template
        assert found["template"] is True

    def test_the_address_beside_a_template_is_named_too(self) -> None:
        file = advanced(image(PHOTO, expressions={"url": TEMPLATE}))

        assert [entry["address"] for entry in addresses(file)] == [TEMPLATE, PHOTO]

    def test_the_options_and_sources_of_a_widget_are_searched_at_any_depth(
        self,
    ) -> None:
        options = {
            "deep": [{"list": ["HTTPS://a.example"]}],
            "text": "see http://b.example/{{ now() }}",
            "http://c.example": True,
            "count": 3,
        }
        sources = {"feeds": [{"id": "https://d.example"}]}

        found = addresses(
            advanced(widget_item("ghost", options=options, sources=sources))
        )

        assert [(entry["address"], entry["template"]) for entry in found] == [
            ("HTTPS://a.example", False),
            ("see http://b.example/{{ now() }}", True),
            ("http://c.example", False),
            ("https://d.example", False),
        ]


class TestLeavingOut:
    def test_the_images_that_use_an_address_go_and_the_others_stay(self) -> None:
        file = advanced(
            image(PHOTO, "a"),
            container("box", children=[image(PHOTO, "b"), image(OTHER, "c")]),
            image("/local/a.png", "d", expressions={"url": TEMPLATE}),
        )

        result = new(file, PHOTO, TEMPLATE)

        (group,) = result["design"]["items"]
        assert [child["id"] for child in group["children"]] == ["c"]
        assert [entry["address"] for entry in result["report"]["webAddresses"]] == [
            OTHER
        ]

    def test_only_the_option_of_a_widget_goes(self) -> None:
        options = {"src": PHOTO, "all": [PHOTO, OTHER], "deep": {"a": PHOTO, "b": 1}}
        sources = {"feeds": [{"id": PHOTO, "color": "red"}, {"id": "sensor.a"}]}
        file = advanced(widget_item("ghost", options=options, sources=sources))

        (item,) = new(file, PHOTO)["design"]["items"]

        assert item["widget"]["options"] == {"all": [OTHER], "deep": {"b": 1}}
        assert item["widget"]["sources"] == {"feeds": [{"id": "sensor.a"}]}

    def test_an_installed_widget_gets_its_default(
        self, frame_here: Installation
    ) -> None:
        options = {"address": PHOTO, "caption": "Garden"}
        file = advanced(widget_item("photo-frame", options=options))

        (item,) = new(file, PHOTO, installation=frame_here)["design"]["items"]

        assert item["widget"]["options"] == {"address": "", "caption": "Garden"}

    @pytest.mark.parametrize("options", [{}, {"caption": PHOTO}])
    def test_an_option_whose_default_is_an_address_cannot_be_left_out(
        self, frame_here: Installation, options: dict[str, Any]
    ) -> None:
        file = advanced(widget_item("photo-frame", options=options))
        (found,) = addresses(file, frame_here)

        with pytest.raises(DashboardFileError) as raised:
            new(file, found["address"], installation=frame_here)

        assert raised.value.code == "address_stays"

    @pytest.mark.parametrize(
        "prepare",
        [
            lambda file, choices: prepare_new(file, HERE, choices),
            lambda file, choices: prepare_import(
                file, "advanced", DISPLAY, choices, HERE
            ),
        ],
    )
    def test_a_choice_that_is_not_in_the_file_imports_nothing(
        self, prepare: Callable[[object, Choices], object]
    ) -> None:
        file = advanced(image(PHOTO))
        choices = Choices(leave_out=frozenset({PHOTO, "https://else.example"}))

        with pytest.raises(DashboardFileError) as raised:
            prepare(file, choices)

        assert raised.value.code == "choice_not_in_file"

    def test_the_open_dashboard_gets_the_content_without_the_address(self) -> None:
        file = advanced(image(PHOTO, "a"), text())
        choices = Choices(leave_out=frozenset({PHOTO}))

        result = prepare_import(file, "advanced", DISPLAY, choices, HERE)

        assert [item["id"] for item in result["content"]["items"]] == ["t"]

    def test_a_basic_dashboard_keeps_its_grid_and_the_widget(self) -> None:
        file = stored_file("version-2-basic")
        widget = file["dashboard"]["items"][0]["widget"]
        widget.update(type="ghost", options={"src": PHOTO, "size": 2})

        design = new(file, PHOTO)["design"]

        assert design["layout"] == file["dashboard"]["layout"]
        assert design["items"][0]["region"] == "wide"
        assert design["items"][0]["widget"]["options"] == {"size": 2}


# The mock comes first: the integration keeps the session it starts with.
@pytest.mark.usefixtures("aioclient_mock", "studio")
class TestLoading:
    FILE = advanced(
        image(PHOTO, "a"),
        image("/local/a.png", "b", expressions={"url": TEMPLATE}),
        image("camera.door", "c"),
        text(value="now"),
    )

    @pytest.mark.parametrize("choices", [{}, {"leaveOut": [PHOTO]}])
    async def test_the_check_loads_and_evaluates_nothing(
        self,
        call: Call,
        aioclient_mock: AiohttpClientMocker,
        choices: dict[str, Any],
    ) -> None:
        with (
            patch.object(Template, "async_render") as render,
            patch.object(Template, "async_render_to_info") as render_to_info,
            patch.object(Template, "render") as render_in_thread,
            patch("homeassistant.components.camera.async_get_image") as camera,
        ):
            read = await call("read_dashboard_file", file=self.FILE, choices=choices)
            prepared = await call(
                "prepare_import",
                file=self.FILE,
                mode="advanced",
                display=DISPLAY,
                choices=choices,
            )

        assert read["success"]
        assert prepared["success"]
        for spy in (render, render_to_info, render_in_thread, camera):
            spy.assert_not_called()
        assert aioclient_mock.mock_calls == []

    async def test_a_left_out_address_is_not_loaded_after_the_import(
        self,
        hass: HomeAssistant,
        call: Call,
        aioclient_mock: AiohttpClientMocker,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        # The renderer reads this from an answer, and the mock does not have it.
        monkeypatch.setattr(
            AiohttpClientMockResponse, "content_length", None, raising=False
        )
        aioclient_mock.get(PHOTO, content=png())
        aioclient_mock.get(OTHER, content=png())
        file = advanced(
            image(PHOTO, "a"),
            image(OTHER, "b"),
            image("/local/a.png", "c", expressions={"url": TEMPLATE}),
        )
        choices = {"leaveOut": [PHOTO, TEMPLATE]}

        read = await call("read_dashboard_file", file=file, choices=choices)
        dashboard = {"schemaVersion": 1, **read["result"]["design"]}
        created = await call("create_dashboard", dashboard=dashboard)
        await async_render_dashboard(
            hass, created["result"]["dashboard"], for_device=False
        )

        assert {str(url) for _, url, *_ in aioclient_mock.mock_calls} == {OTHER}

    async def test_a_wrong_choice_is_a_stable_code(self, call: Call) -> None:
        response = await call(
            "read_dashboard_file", file=self.FILE, choices={"leaveOut": [OTHER]}
        )

        assert response["error"]["code"] == "choice_not_in_file"


def test_an_export_after_leaving_out_does_not_hold_the_address() -> None:
    design = new(advanced(image(PHOTO, "a"), text()), PHOTO)["design"]
    dashboard = validate_dashboard({"schemaVersion": 1, **design}, DEFAULT_REGISTRY)

    assert PHOTO not in json.dumps(export_file(dashboard))
