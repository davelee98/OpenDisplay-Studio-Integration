"""Applying the YAML of the open dashboard, and the fixed layouts of Checkpoint 3."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_dashboard_file_versions import (
    created,
    stored_file,
    stored_yaml,
    with_installed_versions,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

# Worked out by hand: 380 pixels inside, and gaps of 10.
FRAMES = {
    "row": (10, 10, 380, 80),
    "heading": (10, 10, 200, 80),
    "rest": (220, 10, 170, 80),
    "grid": (10, 100, 380, 90),
    "left": (10, 100, 185, 40),
    "right": (205, 100, 185, 40),
    "wide": (10, 150, 380, 40),
    "masonry": (10, 200, 380, 90),
    "short": (10, 200, 185, 40),
    "tall": (205, 200, 185, 60),
    "last": (10, 250, 185, 20),
}


LINE = {"type": "line", "x_start": 1, "y_start": 1, "x_end": 9, "y_end": 9}

FIXTURES = Path(__file__).parent / "fixtures"
FILES = FIXTURES / "dashboard_files"


def element_at(file: dict[str, Any], place: tuple[int, ...]) -> dict[str, Any]:
    """Return an element of a file by its number in each container around it."""
    element: dict[str, Any] = file["dashboard"]["items"][place[0]]
    for number in place[1:]:
        element = element["children"][number]
    return element


def with_group(*, grouped: bool) -> dict[str, Any]:
    """Return the three layouts with Rest as an absolute container or a group."""
    file = stored_yaml("three-layouts")
    row = file["dashboard"]["items"][0]
    row["children"][1] = {
        "id": "rest",
        "name": "Rest",
        "kind": "container",
        "x": 0,
        "y": 0,
        "width": 10,
        "height": 10,
        "grouped": grouped,
    }
    return file


async def refusal(call: Call, file: dict[str, Any], mode: str = "advanced") -> str:
    """Return why the YAML of the open dashboard cannot be applied."""
    response = await call("read_dashboard_file", file=file, mode=mode)
    assert response["error"]["code"] == "invalid_dashboard"
    return str(response["error"]["message"])


def frames(preview: dict[str, Any]) -> dict[str, tuple[int, ...]]:
    return {
        item_id: tuple(bounds[key] for key in ("x", "y", "width", "height"))
        for item_id, bounds in preview["itemBounds"].items()
    }


@pytest.mark.usefixtures("studio")
class TestReadingTheOpenDashboard:
    @pytest.mark.parametrize("mode", ["advanced", "basic"])
    async def test_the_whole_design_is_returned_for_the_same_mode(
        self, call: Call, mode: str
    ) -> None:
        file = stored_yaml(f"version-2-{mode}")
        del file["exportedAt"]

        read = await call("read_dashboard_file", file=file, mode=mode)

        design = read["result"]["design"]
        assert design["display"].pop("deviceId") is None
        expected = file["dashboard"]
        expected["items"] = with_installed_versions(expected["items"])
        assert design == expected

    @pytest.mark.parametrize(
        ("name", "mode", "code"),
        [
            ("version-2-basic", "advanced", "file_is_basic"),
            ("version-2-advanced", "basic", "file_is_advanced"),
            ("version-1-advanced", "basic", "mode_unknown"),
            ("version-1-basic", "basic", "grid_lost"),
            ("version-1-basic", "advanced", "grid_lost"),
        ],
    )
    async def test_the_mode_of_the_open_dashboard_never_changes(
        self, call: Call, name: str, mode: str, code: str
    ) -> None:
        response = await call("read_dashboard_file", file=stored_file(name), mode=mode)

        assert response["error"]["code"] == code

    async def test_an_error_names_the_element_and_the_field(self, call: Call) -> None:
        file = stored_yaml("three-layouts")
        file["dashboard"]["items"][0]["children"][1]["layoutRules"] = {"span": 2}

        response = await call("read_dashboard_file", file=file, mode="advanced")

        assert response["error"]["code"] == "invalid_dashboard"
        assert "Rest.layoutRules.span" in response["error"]["message"]

    async def test_a_time_format_without_quotes_is_explained(self, call: Call) -> None:
        file = stored_yaml("three-layouts")
        file["dashboard"]["timeFormat"] = 12

        response = await call("read_dashboard_file", file=file, mode="advanced")

        assert response["error"]["message"] == 'timeFormat must be "12" or "24"'

    @pytest.mark.parametrize(
        ("place", "change", "message"),
        [
            ((0, 0), {"id": "row"}, "Heading.id"),
            ((0, 0), {"id": 5}, "Heading.id"),
            ((0, 0), {"name": ""}, "heading.name"),
            ((0, 0), {"name": "", "id": ""}, "Row.children[0].id"),
            ((0, 0), {"locked": "yes"}, "Heading.locked"),
            ((0, 0), {"kind": "picture"}, "Heading.kind"),
            ((0, 0), {"children": []}, "Heading.children"),
            ((0, 0), {"widget": None}, "Heading.widget"),
            ((0, 0), {"layout": {"padding": -1}}, "Heading.layout.padding"),
            ((0, 0), {"layout": 1}, "Heading.layout"),
            ((0, 0), {"frame": 1}, "Heading.frame"),
            ((0, 0), {"frame": {"x": "a"}}, "Heading.frame.x"),
            ((0, 0), {"expressions": {"no": "{{ 1 }}"}}, "Heading.expressions.no"),
            ((0,), {"x": None}, "Row.x"),
            ((0,), {"width": 0}, "Row.width"),
            ((0,), {"children": 1}, "Row.children"),
            ((0,), {"children": [1]}, "Row.children[0] must be"),
            ((0,), {"grouped": 1}, "Row.grouped"),
            ((0,), {"background": 1}, "Row.background"),
            ((0,), {"background": {"fill": "pink"}}, "Row.background.fill"),
        ],
    )
    async def test_every_refusal_names_the_element_and_the_field(
        self, call: Call, place: tuple[int, ...], change: dict[str, Any], message: str
    ) -> None:
        file = stored_yaml("three-layouts")
        element_at(file, place).update(change)

        assert (await refusal(call, file)).startswith(message)

    @pytest.mark.parametrize(
        ("widget", "message"),
        [
            ({"type": 1}, "Heading.widget.type"),
            ({"options": {"nope": 1}}, "Heading.widget.options.nope"),
            ({"sources": {"nope": []}}, "Heading.widget.sources.nope"),
            ({"type": "gone", "options": 1}, "Heading.widget.options"),
            ({"fallbackSize": 1}, "Heading.widget.fallbackSize"),
        ],
    )
    async def test_a_wrong_widget_setting_names_the_element(
        self, call: Call, widget: dict[str, Any], message: str
    ) -> None:
        file = stored_yaml("three-layouts")
        element_at(file, (0, 0))["widget"].update(widget)

        assert (await refusal(call, file)).startswith(message)

    @pytest.mark.parametrize(
        ("primitive", "message"),
        [
            (1, "Line.primitive"),
            ({"type": 1}, "Line.primitive.type"),
            ({"type": "hexagon"}, "Line.primitive.type"),
            ({**LINE, "width": "a"}, "Line.primitive.width"),
            (
                {**LINE, "x_end": 1, "y_end": 1},
                "Line.primitive: line must have two distinct points",
            ),
        ],
    )
    async def test_a_wrong_primitive_setting_names_the_element(
        self, call: Call, primitive: object, message: str
    ) -> None:
        file = stored_yaml("three-layouts")
        file["dashboard"]["items"].append(
            {"id": "line", "name": "Line", "kind": "primitive", "primitive": primitive}
        )

        assert (await refusal(call, file)).startswith(message)

    async def test_a_wrong_former_background_is_not_called_the_background(
        self, call: Call
    ) -> None:
        file = with_group(grouped=True)
        element_at(file, (0, 1))["savedBackground"] = {"width": 99}

        message = await refusal(call, file)

        assert message.startswith("Rest.savedBackground.width")

    async def test_the_place_is_told_only_once(self, call: Call) -> None:
        file = stored_yaml("three-layouts")
        element_at(file, (0, 0))["frame"]["x"] = "a"

        message = await refusal(call, file)

        assert message == "Heading.frame.x must be an integer"

    async def test_too_deep_containers_and_a_second_grid_are_named(
        self, call: Call
    ) -> None:
        file = stored_yaml("three-layouts")
        items = file["dashboard"]["items"]
        deep = {**items[0], "id": "9", "name": "Deepest", "children": []}
        del deep["layoutRules"]
        for level in range(8, 0, -1):
            deep = {**deep, "id": str(level), "name": str(level), "children": [deep]}
        file["dashboard"]["items"] = [deep]
        assert (await refusal(call, file)).startswith("Deepest.children")

        grid = {"kind": "primitive", "primitive": {"type": "debug_grid"}}
        file["dashboard"]["items"] = [
            {**grid, "id": "a", "name": "First"},
            {**grid, "id": "b", "name": "Second"},
        ]
        assert (await refusal(call, file)).startswith("Second.primitive.type")

    async def test_the_limit_of_elements_is_not_about_one_of_them(
        self, call: Call
    ) -> None:
        file = stored_yaml("three-layouts")
        row = file["dashboard"]["items"][0]
        rest = row["children"][1]
        row["children"] = [{**rest, "id": str(number)} for number in range(300)]

        assert (await refusal(call, file)).startswith("items must contain at most")

    @pytest.mark.parametrize(
        ("change", "message"),
        [
            ({"region": "nowhere"}, "{name}.region"),
            ({"kind": "container"}, "{name}."),
        ],
    )
    async def test_a_wrong_region_names_the_widget(
        self, call: Call, change: dict[str, Any], message: str
    ) -> None:
        file = stored_yaml("version-2-basic")
        item = file["dashboard"]["items"][0]
        item.update(change)

        expected = message.format(name=item["name"])
        assert (await refusal(call, file, "basic")).startswith(expected)

    async def test_two_widgets_in_a_region_name_the_second(self, call: Call) -> None:
        file = stored_yaml("version-2-basic")
        items = file["dashboard"]["items"]
        items.append({**items[0], "id": "second", "name": "Second"})

        assert (await refusal(call, file, "basic")).startswith("Second.region")

    @pytest.mark.parametrize("place", [(0,), (0, 0)])
    async def test_a_region_in_an_advanced_dashboard_names_the_element(
        self, call: Call, place: tuple[int, ...]
    ) -> None:
        file = stored_yaml("three-layouts")
        element = element_at(file, place)
        element["region"] = "a"

        assert (await refusal(call, file)).startswith(f"{element['name']}.region")


@pytest.mark.usefixtures("studio")
class TestUnknownSettings:
    @pytest.mark.parametrize(
        ("path", "key", "message"),
        [
            ((), "exportedAtt", "exportedAtt"),
            ((), "slots", "slots"),
            (("dashboard",), "status", "dashboard.status"),
            (("dashboard",), "timeFromat", "dashboard.timeFromat"),
            (("dashboard", "display"), "paddingg", "display.paddingg"),
            (("dashboard", "display"), "deviceId", "display.deviceId"),
            (("dashboard", "items", 0), "lockd", "Row.lockd"),
            (("dashboard", "items", 0, "children", 0), "lockd", "Heading.lockd"),
            (
                ("dashboard", "items", 0, "children", 0),
                "savedBackground",
                "Heading.savedBackground",
            ),
            (
                ("dashboard", "items", 0, "children", 0, "layout"),
                "margin",
                "Heading.layout.margin",
            ),
            (
                ("dashboard", "items", 0, "children", 0, "frame"),
                "z",
                "Heading.frame.z",
            ),
            (
                ("dashboard", "items", 0, "children", 0, "widget"),
                "option",
                "Heading.widget.option",
            ),
        ],
    )
    async def test_are_refused_by_name(
        self, call: Call, path: tuple[str | int, ...], key: str, message: str
    ) -> None:
        file: Any = stored_yaml("three-layouts")
        part = file
        for step in path:
            part = part[step]
        part[key] = "ready"

        assert (await refusal(call, file)).startswith(f"{message} is not a setting")

    async def test_are_refused_in_a_primitive_and_a_background(
        self, call: Call
    ) -> None:
        file = stored_yaml("three-layouts")
        item = {"id": "line", "kind": "primitive", "primitive": {**LINE, "colour": 1}}
        file["dashboard"]["items"].append(item)
        assert (await refusal(call, file)).startswith("line.primitive.colour is not")

        item["primitive"] = LINE
        row = file["dashboard"]["items"][0]
        row["background"] = {"fill": "white", "outlin": "red"}
        assert (await refusal(call, file)).startswith("Row.background.outlin is not")

    @pytest.mark.parametrize(
        ("grouped", "key"), [(True, "background"), (False, "savedBackground")]
    )
    async def test_are_refused_in_a_background_that_is_not_used(
        self, call: Call, key: str, *, grouped: bool
    ) -> None:
        file = with_group(grouped=grouped)
        rest = element_at(file, (0, 1))
        rest[key] = {"outlin": "red"}
        assert (await refusal(call, file)).startswith(f"Rest.{key}.outlin is not a")
        assert (await call("read_dashboard_file", file=file))["success"]

        for background in (None, {"fill": "white", "outline": "black"}):
            rest[key] = background
            answer = await call("read_dashboard_file", file=file, mode="advanced")
            assert answer["success"]

    @pytest.mark.parametrize(
        ("path", "message"),
        [
            (("layout",), "layout.wide"),
            (("layout", "regions", 1), "layout.regions[1].wide"),
        ],
    )
    async def test_are_refused_in_the_layout_of_a_basic_dashboard(
        self, call: Call, path: tuple[str | int, ...], message: str
    ) -> None:
        file: Any = stored_yaml("version-2-basic")
        part = file["dashboard"]
        for step in path:
            part = part[step]
        part["wide"] = 1

        refused = await refusal(call, file, "basic")
        assert refused.startswith(f"{message} is not a setting")

    async def test_are_accepted_in_a_file_that_is_imported(self, call: Call) -> None:
        file = stored_yaml("three-layouts")
        file["dashboard"]["status"] = "ready"
        element_at(file, (0, 0))["lockd"] = True
        display = created(stored_file("three-layouts"))["display"]

        read = await call("read_dashboard_file", file=file)
        prepared = await call(
            "prepare_import", file=file, mode="advanced", display=display
        )

        assert read["success"]
        assert prepared["success"]

    @pytest.mark.parametrize(
        "name",
        sorted(
            path.stem for path in FILES.glob("*.json") if "version-1" not in path.stem
        ),
    )
    async def test_every_exported_dashboard_can_be_applied(
        self, call: Call, name: str
    ) -> None:
        file = stored_file(name)

        response = await call(
            "read_dashboard_file", file=file, mode=file["dashboard"]["mode"]
        )

        assert response["success"]

    async def test_what_only_a_removed_widget_or_a_former_group_has_is_accepted(
        self, call: Call
    ) -> None:
        file = stored_yaml("three-layouts")
        heading = element_at(file, (0, 0))
        heading["expressions"] = {}
        settings = {"deep": {"anything": [1, {"else": None}]}}
        heading["widget"].update(type="gone", options=settings, sources=settings)
        element_at(file, (0,))["savedBackground"] = None

        response = await call("read_dashboard_file", file=file, mode="advanced")

        widget = response["result"]["design"]["items"][0]["children"][0]["widget"]
        assert widget["options"] == widget["sources"] == settings


@pytest.mark.usefixtures("studio")
class TestCheckpoint3:
    async def test_what_the_panel_makes_of_the_answer_has_the_same_frames(
        self, call: Call
    ) -> None:
        """`yaml-draft.test.ts` checks that the panel makes `applied` of `design`."""
        shared = json.loads((FIXTURES / "applied_yaml.json").read_text("utf-8"))

        read = await call(
            "read_dashboard_file", file=stored_yaml("three-layouts"), mode="advanced"
        )
        preview = await call("compose_preview", dashboard=shared["applied"])

        assert read["result"]["design"] == shared["design"]
        assert frames(preview["result"]) == FRAMES

    async def test_the_backend_places_the_three_layouts(
        self, call: Call, hass: HomeAssistant
    ) -> None:
        opened = (
            await call(
                "create_dashboard",
                dashboard={**created(stored_file("version-2-advanced")), "items": []},
            )
        )["result"]["dashboard"]
        read = await call(
            "read_dashboard_file", file=stored_yaml("three-layouts"), mode="advanced"
        )
        applied = {**opened, **read["result"]["design"]}

        preview = (await call("compose_preview", dashboard=applied))["result"]

        assert frames(preview) == FRAMES
        assert preview["warnings"] == []
        rendered = await async_render_dashboard(
            hass, validate_dashboard(applied, DEFAULT_REGISTRY), for_device=False
        )
        from_json = await async_render_dashboard(
            hass, created(stored_file("three-layouts")), for_device=False
        )
        assert rendered.picture.png == from_json.picture.png
        assert rendered.compiled.yaml == from_json.compiled.yaml

    async def test_an_inklet_edit_keeps_every_rule_in_the_next_export(
        self, call: Call
    ) -> None:
        dashboard = created(stored_yaml("three-layouts"))
        edited = deepcopy(dashboard)
        heading = edited["items"][0]["children"][0]
        heading["widget"]["options"]["text"] = "Living room"

        before = (await call("compose_preview", dashboard=dashboard))["result"]
        after = (await call("compose_preview", dashboard=edited))["result"]
        exported = (await call("export_dashboard", dashboard=edited))["result"]["file"]

        assert frames(after) == frames(before) == FRAMES
        assert after["yaml"] != before["yaml"]
        expected = stored_file("three-layouts")["dashboard"]
        widget = expected["items"][0]["children"][0]["widget"]
        widget["options"]["text"] = "Living room"
        package = DEFAULT_REGISTRY.package(widget["type"])
        widget["version"] = package.manifest["version"]
        assert exported["dashboard"] == expected
