"""Applying the YAML of the open dashboard, and the fixed layouts of Checkpoint 3."""

from __future__ import annotations

from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_dashboard_file_versions import created, stored_file, stored_yaml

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
        assert design == file["dashboard"]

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


@pytest.mark.usefixtures("studio")
class TestCheckpoint3:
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
        options = expected["items"][0]["children"][0]["widget"]["options"]
        options["text"] = "Living room"
        assert exported["dashboard"] == expected
