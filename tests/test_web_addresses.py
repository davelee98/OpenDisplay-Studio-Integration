"""An import names every web address before anything is loaded, and can leave it out."""

from __future__ import annotations

import json
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.helpers.template import Template
from PIL import Image
from pytest_homeassistant_custom_component.test_util.aiohttp import (
    AiohttpClientMockResponse,
)
from yarl import URL

from custom_components.opendisplay_studio import web_servers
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
from custom_components.opendisplay_studio.web_addresses import (
    MAX_WEB_ADDRESSES,
    address_id,
)
from custom_components.opendisplay_studio.web_servers import MAX_READINGS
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


def leaving(*left_out: str) -> Choices:
    return Choices(leave_out=frozenset(address_id(address) for address in left_out))


def new(
    file: object, *leave_out: str, installation: Installation = HERE
) -> dict[str, Any]:
    return prepare_new(file, installation, leaving(*leave_out))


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


# They look like nothing: Braille, a Hangul filler, a joiner and a variation selector.
BLANKS = "\u2800 \u3164\u034f\ufe0f"
SHARED = json.loads(
    (Path(__file__).parent / "fixtures/web_addresses.json").read_text("utf-8")
)


def settings_by_id(items: list[dict[str, Any]]) -> dict[str, Any]:
    """Return what is left: each element with the options and sources of a widget."""
    left: dict[str, Any] = {}
    for item in items:
        widget = item.get("widget")
        left[item["id"]] = widget and {
            "options": widget["options"],
            "sources": widget["sources"],
        }
        left.update(settings_by_id(item.get("children", [])))
    return left


class TestSharedCases:
    """The harness of the frontend passes the same cases."""

    def test_the_limit_and_the_installed_widget_are_the_same(
        self, frame_here: Installation
    ) -> None:
        file = advanced(widget_item("photo-frame"))
        (item,) = new(file, installation=frame_here)["design"]["items"]

        assert SHARED["limit"] == MAX_WEB_ADDRESSES
        assert SHARED["installed"] == {"photo-frame": item["widget"]["options"]}

    @pytest.mark.parametrize(
        "case", SHARED["cases"], ids=[case["name"] for case in SHARED["cases"]]
    )
    def test_case(self, frame_here: Installation, case: dict[str, Any]) -> None:
        file = advanced(*case["items"])
        if "error" in case:
            with pytest.raises(DashboardFileError) as raised:
                new(file, *case["leaveOut"], installation=frame_here)
            assert raised.value.code == case["error"]
            return

        result = new(file, *case["leaveOut"], installation=frame_here)

        found = result["report"]["webAddresses"]
        assert [
            {key: value for key, value in entry.items() if key not in ("id", "uses")}
            for entry in found
        ] == case["found"]
        if "kept" in case:
            assert settings_by_id(result["design"]["items"]) == case["kept"]


# yarl raises an IndexError for these.
PARSER_FAILURES = ["https://[]@/a.png", "https://[a]@", "https://][@/"]


class TestServers:
    """The server is the one that aiohttp contacts, whatever the address looks like."""

    @pytest.mark.parametrize(
        ("address", "server"),
        [
            (
                f"https://photos.example{BLANKS * 180}@evil.example/",
                "evil.example",
            ),
            (f"https://photos.example:{'a' * 900}@evil.example/x", "evil.example"),
            ("https://trusted.com\u2215x.evil.com/", "trusted.xn--comx-id9a.evil.com"),
            ("https://\u0430pple.example/", "xn--pple-43d.example"),
            ("https://b\u00fccher.example:8443/", "xn--bcher-kva.example:8443"),
            ("https://photos.example\n.evil.example/", "photos.example.evil.example"),
            ("https://photos.example?@evil.example/", "photos.example"),
            ("https://[2001:db8::1]:81/a.png", "[2001:db8::1]:81"),
            ("http://192.0.2.7/a.png", "192.0.2.7"),
            ("https://a.example/{{ now() }}", "a.example"),
        ],
    )
    def test_of_an_image(self, address: str, server: str) -> None:
        (found,) = addresses(advanced(image(address)))

        assert (found["servers"], found["serverUnknown"]) == ([server], False)
        # What the renderer passes to aiohttp ends up there.
        contacted = URL(address).host_port_subcomponent
        assert contacted == server
        assert server.isascii()

    @pytest.mark.parametrize(
        "address",
        [
            "https://",
            "https:///a.png",
            "https://photos.example\\@evil.example/",
            "https://a.example:99999/",
            "https://a.example, b.example/",
            "https://a.example{{ x }}.example/",
            *PARSER_FAILURES,
        ],
    )
    def test_of_an_address_that_cannot_be_read_is_unknown(self, address: str) -> None:
        (found,) = addresses(advanced(image(address)))

        assert (found["servers"], found["serverUnknown"]) == ([], True)

    def test_of_an_address_that_only_some_parsers_read_is_what_this_one_reads(
        self,
    ) -> None:
        # yarl refuses this since 1.24.5 and took the invisible character away before.
        address = "https://\u200bevil.example/"
        try:
            servers = [URL(address).host_port_subcomponent]
        except ValueError:
            servers = []

        (found,) = addresses(advanced(image(address)))

        assert found["servers"] == servers
        assert found["serverUnknown"] is not bool(servers)

    @pytest.mark.parametrize(
        ("template", "servers"),
        [
            (TEMPLATE, ["spy.example"]),
            ("https://spy.example:81/{% if true %}a{% endif %}", ["spy.example:81"]),
            ("https://spy.example{{ x }}/", []),
            ("https://spy.example\n/{{ x }}", []),
            ("https://photos.example@{{ x }}/", []),
            ("https://photos.example:a@evil.example/{{ x }}", []),
            (f"https://photos.example{chr(10) * 40}{{{{ states('person.me') }}}}", []),
            ("{# https://photos.example/ #}{{ x }}", []),
            (" https://photos.example/{{ x }}", []),
            ("{{ 'https://photos.example/' }}", []),
        ],
    )
    def test_of_a_template_only_when_no_value_can_change_it(
        self, template: str, servers: list[str]
    ) -> None:
        file = advanced(image("/local/a.png", expressions={"url": template}))

        (found,) = addresses(file)

        assert found["servers"] == servers
        assert found["serverUnknown"] is not bool(servers)

    @pytest.mark.parametrize(
        ("option", "servers"),
        [
            ("https://a.example/x, http://b.example and c", ["a.example", "b.example"]),
            ("https://a.example,https://b.example", ["a.example", "b.example"]),
            ("see <a href='https://a.example'>", ["a.example"]),
            ("https://me:secret@a.example/x", ["a.example"]),
            (
                "https://photos.example @evil.example/",
                ["evil.example", "photos.example"],
            ),
            (
                "https://x,y@evil.example,https://b.example",
                ["x", "evil.example", "b.example"],
            ),
            (
                "https://photos.example\n.evil.example/",
                ["photos.example.evil.example", "photos.example"],
            ),
        ],
    )
    def test_of_the_text_of_an_option_are_all_it_could_mean(
        self, option: str, servers: list[str]
    ) -> None:
        (found,) = addresses(advanced(widget_item("ghost", options={"a": option})))

        assert sorted(found["servers"]) == sorted(servers)
        assert found["serverUnknown"] is False

    def test_of_an_option_that_cannot_be_read_is_unknown(self) -> None:
        texts = {
            "a": "https://",
            "b": f"https://photos.example{' ' * 5000}@evil.example/",
            "c": PARSER_FAILURES,
        }

        found = addresses(advanced(widget_item("ghost", options=texts)))

        assert [entry["servers"] for entry in found] == [[]] * 5
        assert [entry["serverUnknown"] for entry in found] == [True] * 5

    @pytest.mark.parametrize(
        "text",
        [
            f"https://{','.join(f'@{n}.example' for n in range(200))}/",
            " ".join(f"https://{n}.example/" for n in range(MAX_READINGS + 1)),
        ],
        ids=["in one address", "in many addresses"],
    )
    def test_of_an_option_with_very_many_are_the_first_and_unknown(
        self, text: str
    ) -> None:
        (found,) = addresses(advanced(widget_item("ghost", options={"a": text})))

        assert 0 < len(found["servers"]) <= MAX_READINGS
        assert found["serverUnknown"] is True

    def test_an_address_is_read_once_however_often_it_is_used(self) -> None:
        text = f"https://{',@' * 2000}/"
        file = advanced(
            image(PHOTO, "a"),
            image(PHOTO, "b"),
            widget_item("ghost", options={"all": [text] * 200, "one": PHOTO}),
        )
        choice = address_id(PHOTO)

        with patch.object(web_servers, "URL", wraps=URL) as parser:
            addresses(file)
            asked = parser.call_count
            parser.reset_mock()
            prepare_new(file, HERE, Choices(leave_out=frozenset({choice})))

        # The photo once as an Image and once as an option.
        assert asked <= MAX_READINGS + 2
        assert parser.call_count <= MAX_READINGS

    def test_a_choice_does_not_get_around_the_limit(self) -> None:
        many = [f"https://a{index}.example/" for index in range(MAX_WEB_ADDRESSES + 1)]
        file = advanced(widget_item("ghost", options={"all": many}))

        with pytest.raises(DashboardFileError) as raised:
            new(file, many[0])

        assert raised.value.code == "too_many_addresses"


class TestNaming:
    @pytest.mark.parametrize("in_one_text", [False, True])
    def test_a_file_with_too_many_addresses_is_refused(
        self, *, in_one_text: bool
    ) -> None:
        many = [f"https://a{index}.example/" for index in range(MAX_WEB_ADDRESSES)]

        def file(urls: list[str]) -> dict[str, Any]:
            options = {"all": " ".join(urls) if in_one_text else urls}
            return advanced(widget_item("ghost", options=options))

        found = addresses(file([*many, many[0]]))
        with pytest.raises(DashboardFileError) as raised:
            new(file([*many, "https://more.example/"]))

        assert len(found) == (1 if in_one_text else MAX_WEB_ADDRESSES)
        assert raised.value.code == "too_many_addresses"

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


class TestUses:
    """What an address is used for tells whether somebody agreed to it already."""

    @staticmethod
    def of(*items: dict[str, Any]) -> list[str]:
        (found,) = addresses(advanced(*items))
        uses: list[str] = found["uses"]
        return uses

    def test_a_template_is_another_use_than_the_same_text(self) -> None:
        literal = image(TEMPLATE)
        template = image("/local/a.png", expressions={"url": TEMPLATE})

        assert self.of(literal) == ["image"]
        assert self.of(template) == ["imageTemplate"]
        assert self.of(literal, {**literal, "id": "b"}) == ["image"]

    def test_each_setting_of_an_inklet_is_another_use(self) -> None:
        settings = [
            {"options": {"caption": PHOTO}},
            {"options": {"address": PHOTO}},
            {"options": {"address": {"deep": PHOTO}}},
            {"sources": {"address": [{"id": PHOTO}]}},
        ]
        uses = [self.of(widget_item("ghost", **kept)) for kept in settings]
        other = self.of(widget_item("other", **settings[0]))

        assert len({use for (use,) in [*uses, other]}) == 5

    def test_a_copy_or_another_place_in_a_list_is_no_other_use(self) -> None:
        first = widget_item("ghost", options={"all": [PHOTO, "a"]})
        second = widget_item("ghost", options={"all": ["a", PHOTO]})

        assert self.of(first) == self.of(second)
        assert self.of(first) == self.of(first, {**second, "id": "copy"})

    def test_the_names_stay_short_however_long_the_settings_are(self) -> None:
        nested: dict[str, Any] = {"a": PHOTO}
        for _ in range(50):
            nested = {"x" * 10_000: nested}

        (use,) = self.of(widget_item("ghost", options=nested))

        assert len(use) < 50


class TestLeavingOut:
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
        choices = leaving(PHOTO, "https://else.example")

        with pytest.raises(DashboardFileError) as raised:
            prepare(file, choices)

        assert raised.value.code == "choice_not_in_file"

    def test_the_choice_is_short_however_long_the_address_is(self) -> None:
        text = f"{PHOTO} {'x' * 1_000_000}"
        file = advanced(widget_item("ghost", options={"src": text}))
        (found,) = addresses(file)

        design = prepare_new(file, HERE, Choices(leave_out=frozenset({found["id"]})))

        assert len(found["id"]) == 64
        assert design["design"]["items"][0]["widget"]["options"] == {}

    @pytest.mark.parametrize("extra", [{}, {"grouped": True}])
    def test_a_container_that_loses_its_images_can_still_be_used(
        self, extra: dict[str, Any]
    ) -> None:
        file = advanced(container("box", children=[image(PHOTO, "a")], **extra))

        design = new(file, PHOTO)["design"]

        (box,) = design["items"]
        assert box["children"] == []
        box["children"] = [text()]
        edited = validate_dashboard({"schemaVersion": 1, **design}, DEFAULT_REGISTRY)
        assert edited["items"][0]["children"][0]["id"] == "t"

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize("mode", ["flex", "grid", "masonry"])
    async def test_an_automatic_container_without_its_images_is_still_drawn(
        self, hass: HomeAssistant, mode: str
    ) -> None:
        rules = {"display": mode, **({} if mode == "flex" else {"columns": 2})}
        pictures = [image(PHOTO, "a"), image(PHOTO, "b")]
        file = advanced(container("box", children=pictures, layoutRules=rules))

        design = new(file, PHOTO)["design"]

        dashboard = validate_dashboard({"schemaVersion": 1, **design}, DEFAULT_REGISTRY)
        rendered = await async_render_dashboard(hass, dashboard, for_device=True)
        (box,) = dashboard["items"]
        assert (box["children"], box["layoutRules"]) == ([], rules)
        assert list(rendered.compiled.item_bounds) == ["box"]
        assert rendered.compiled.warnings == []

    def test_the_open_dashboard_gets_the_content_without_the_address(self) -> None:
        file = advanced(image(PHOTO, "a"), text())
        choices = leaving(PHOTO)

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
        design["items"][0]["widget"]["options"] = {"size": 3}
        edited = validate_dashboard({"schemaVersion": 1, **design}, DEFAULT_REGISTRY)
        assert edited["items"][0]["widget"]["options"] == {"size": 3}


# The mock comes first: the integration keeps the session it starts with.
@pytest.mark.usefixtures("aioclient_mock", "studio")
class TestLoading:
    FILE = advanced(
        image(PHOTO, "a"),
        image("/local/a.png", "b", expressions={"url": TEMPLATE}),
        image("camera.door", "c"),
        text(value="now"),
    )

    @pytest.mark.parametrize("choices", [{}, {"leaveOut": [address_id(PHOTO)]}])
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
        choices = {"leaveOut": [address_id(PHOTO), address_id(TEMPLATE)]}

        read = await call("read_dashboard_file", file=file, choices=choices)
        dashboard = {"schemaVersion": 1, **read["result"]["design"]}
        created = await call("create_dashboard", dashboard=dashboard)
        await async_render_dashboard(
            hass, created["result"]["dashboard"], for_device=False
        )

        assert {str(url) for _, url, *_ in aioclient_mock.mock_calls} == {OTHER}

    @pytest.mark.parametrize("extra", [{}, {"grouped": True}])
    async def test_a_container_without_its_images_is_stored_and_drawn(
        self, hass: HomeAssistant, call: Call, extra: dict[str, Any]
    ) -> None:
        file = advanced(container("box", children=[image(PHOTO)], **extra), text())
        choices = {"leaveOut": [address_id(PHOTO)]}

        read = await call("read_dashboard_file", file=file, choices=choices)
        dashboard = {"schemaVersion": 1, **read["result"]["design"]}
        created = await call("create_dashboard", dashboard=dashboard)
        made = created["result"]["dashboard"]
        saved = await call(
            "update_dashboard", dashboard_id=made["id"], dashboard={**made, "name": "B"}
        )
        drawn = await async_render_dashboard(
            hass, saved["result"]["dashboard"], for_device=False
        )

        assert [item["id"] for item in saved["result"]["dashboard"]["items"]] == [
            "box",
            "t",
        ]
        assert drawn.picture.png.startswith(b"\x89PNG")

    async def test_a_wrong_choice_is_a_stable_code(self, call: Call) -> None:
        response = await call(
            "read_dashboard_file",
            file=self.FILE,
            choices={"leaveOut": [address_id(OTHER)]},
        )

        assert response["error"]["code"] == "choice_not_in_file"


def test_an_export_after_leaving_out_does_not_hold_the_address() -> None:
    design = new(advanced(image(PHOTO, "a"), text()), PHOTO)["design"]
    dashboard = validate_dashboard({"schemaVersion": 1, **design}, DEFAULT_REGISTRY)

    assert PHOTO not in json.dumps(export_file(dashboard))
