"""Every version of the dashboard file, in both modes, for a new or open dashboard."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
import yaml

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
from custom_components.opendisplay_studio.items import every_item
from custom_components.opendisplay_studio.layout_rules import LAYOUT_PROPERTIES
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from custom_components.opendisplay_studio.widgets.options import option_defaults

from .test_basic_layout import region
from .test_items import container, text
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

FILES = Path(__file__).parent / "fixtures" / "dashboard_files"
HERE = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
NOTHING_TO_REPORT = {
    "missingWidgets": [],
    "missingFonts": [],
    "webAddresses": [],
    "gridLost": False,
}

# The files that are there as JSON and as YAML. To add a case, add both and its name.
# `dashboard-yaml.test.ts` checks that Studio writes and reads each YAML file exactly.
PAIRS = [
    "version-2-advanced",
    "version-2-basic",
    "version-2-moved-and-split",
    "version-2-texts",
    "automatic-layouts",
    "missing-inklet",
    "three-layouts",
]
LARGER_DISPLAY = {"width": 1000, "height": 800, "palette": "bwr", "padding": 20}


def stored_file(name: str) -> dict[str, Any]:
    file: dict[str, Any] = json.loads((FILES / f"{name}.json").read_text("utf-8"))
    return file


def stored_yaml(name: str) -> dict[str, Any]:
    """Read a file as other programs do; Studio reads it in the browser."""
    file: dict[str, Any] = yaml.safe_load((FILES / f"{name}.yaml").read_text("utf-8"))
    return file


def with_items(name: str, items: list[Any]) -> dict[str, Any]:
    file = stored_file(name)
    file["dashboard"]["items"] = items
    return file


def as_installed(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return the items of a file as a check gives them; the files are older."""
    result = deepcopy(items)
    for item in every_item(result):
        widget = item.get("widget")
        if widget and widget["type"] in DEFAULT_REGISTRY.widget_types:
            definition = DEFAULT_REGISTRY.definition(widget["type"])
            widget["version"] = definition["version"]
            widget["options"] = option_defaults(definition) | widget["options"]
            empty = {source["key"]: [] for source in definition["sources"]}
            widget["sources"] = empty | widget["sources"]
    return result


def new(file: object) -> dict[str, Any]:
    return prepare_new(file, HERE)


def created(file: object) -> dict[str, Any]:
    """Return the dashboard the panel makes from a file, in a panel set to English."""
    design = {"schemaVersion": 1, "language": "en", **new(file)["design"]}
    return validate_dashboard(design, DEFAULT_REGISTRY)


def replacing(
    file: object, mode: str, display: dict[str, Any] | None = None
) -> dict[str, Any]:
    return prepare_import(file, mode, display or LARGER_DISPLAY, Choices(), HERE)


async def pixels(hass: HomeAssistant, dashboard: dict[str, Any]) -> bytes:
    rendered = await async_render_dashboard(hass, dashboard, for_device=False)
    return rendered.picture.png


class TestVersion2:
    @pytest.mark.parametrize("mode", ["advanced", "basic"])
    def test_a_stored_file_is_what_export_writes(self, mode: str) -> None:
        file = stored_file(f"version-2-{mode}")

        exported = export_file(created(file))

        expected = file["dashboard"]
        expected["items"] = as_installed(expected["items"])
        assert exported["version"] == 2
        assert exported["dashboard"] == expected

    def test_a_basic_file_has_the_whole_layout_with_its_empty_regions(self) -> None:
        design = new(stored_file("version-2-basic"))["design"]

        assert design["mode"] == "basic"
        assert design["language"] == "pl"
        assert [entry["id"] for entry in design["layout"]["regions"]] == [
            "wide",
            "tall",
            "empty",
            "small",
        ]
        assert [item["region"] for item in design["items"]] == ["wide", "tall"]

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize("mode", ["advanced", "basic"])
    async def test_a_round_trip_keeps_the_settings_and_the_pixels(
        self, hass: HomeAssistant, mode: str
    ) -> None:
        original = created(stored_file(f"version-2-{mode}"))

        copy = created(json.loads(json.dumps(export_file(original))))

        assert copy == original
        assert await pixels(hass, copy) == await pixels(hass, original)

    @pytest.mark.parametrize("mode", ["basic", "advanced"])
    @pytest.mark.parametrize("clock", ["12", "24"])
    def test_time_format_round_trips(self, mode: str, clock: str) -> None:
        dashboard = created(stored_file(f"version-2-{mode}"))
        assert "timeFormat" not in dashboard
        assert "timeFormat" not in replacing(export_file(dashboard), mode)["content"]
        file = export_file({**dashboard, "timeFormat": clock})
        assert created(file)["timeFormat"] == clock
        assert replacing(file, mode)["content"]["timeFormat"] == clock

    @pytest.mark.parametrize(
        ("change", "message"),
        [
            ({"mode": []}, "mode must be"),
            ({"mode": "other"}, "mode must be"),
            ({"layout": {"columns": 1, "rows": 1, "regions": []}}, r"layout\.regions"),
            ({"items": [text()]}, "widgets only"),
            ({"items": [widget_item("gauge")]}, "needs a region"),
            ({"timeFormat": 12}, "timeFormat"),
            ({"timeFormat": "am"}, "timeFormat"),
            ({"timeFormat": None}, "timeFormat"),
            ({"language": 5}, "language is invalid"),
        ],
    )
    def test_a_basic_file_that_does_not_fit_together_is_refused(
        self, change: dict[str, Any], message: str
    ) -> None:
        file = stored_file("version-2-basic")
        file["dashboard"].update(change)

        for prepare in (new, lambda raw: replacing(raw, "basic")):
            with pytest.raises(DashboardValidationError, match=message):
                prepare(file)

    @pytest.mark.parametrize("nested", [False, True])
    def test_an_advanced_file_may_not_have_regions(self, *, nested: bool) -> None:
        in_region = {**widget_item("gauge"), "region": "a"}
        items = [container(children=[in_region])] if nested else [in_region]

        with pytest.raises(DashboardValidationError, match="region belongs"):
            new(with_items("version-2-advanced", items))

    def test_an_advanced_file_may_not_have_a_layout(self) -> None:
        file = with_items("version-2-basic", [])
        file["dashboard"]["mode"] = "advanced"

        for prepare in (new, lambda raw: replacing(raw, "advanced")):
            with pytest.raises(DashboardValidationError, match="layout belongs"):
                prepare(file)

    def test_an_automatic_container_is_imported_with_its_rules(self) -> None:
        flex = container(layoutRules={"display": "flex", "gap": 4})

        result = new(with_items("version-2-advanced", [flex]))

        assert result["report"] == NOTHING_TO_REPORT
        assert result["design"]["items"][0]["layoutRules"] == flex["layoutRules"]


class TestYaml:
    """A file is the same dashboard in both formats, before and after the import."""

    def test_every_yaml_file_is_in_a_list(self) -> None:
        names = {path.stem for path in FILES.glob("*.yaml")}

        assert names == set(PAIRS)

    @pytest.mark.parametrize("name", PAIRS)
    def test_the_document_is_the_same(self, name: str) -> None:
        # As text, because `1 == 1.0 == True` in Python.
        assert json.dumps(stored_yaml(name)) == json.dumps(stored_file(name))

    @pytest.mark.usefixtures("studio")
    @pytest.mark.parametrize("name", PAIRS)
    async def test_a_new_dashboard_is_the_same_with_the_same_pixels(
        self, hass: HomeAssistant, name: str
    ) -> None:
        hass.states.async_set("sensor.garden", "26.4")
        from_json = created(stored_file(name))

        from_yaml = created(stored_yaml(name))

        assert new(stored_yaml(name)) == new(stored_file(name))
        assert from_yaml == from_json
        expected = stored_file(name)["dashboard"]
        expected["items"] = as_installed(expected["items"])
        if name == "automatic-layouts":
            # This older file predates fallbackSize. Its gauge is installed.
            widget = expected["items"][0]["children"][1]["widget"]
            widget["fallbackSize"] = {"width": 240, "height": 160}
        assert export_file(from_yaml)["dashboard"] == expected
        assert await pixels(hass, from_yaml) == await pixels(hass, from_json)

    @pytest.mark.parametrize("name", PAIRS)
    def test_replacing_a_dashboard_gives_the_same(self, name: str) -> None:
        file = stored_file(name)
        mode = file["dashboard"]["mode"]

        assert replacing(stored_yaml(name), mode) == replacing(file, mode)

    def test_the_automatic_layouts_have_every_layout_setting(self) -> None:
        def settings(items: list[dict[str, Any]]) -> set[str]:
            return {
                key
                for item in items
                for key in (*item["layoutRules"], *settings(item.get("children", [])))
            }

        items = stored_yaml("automatic-layouts")["dashboard"]["items"]

        assert settings(items) == set(LAYOUT_PROPERTIES)


class TestVersion1:
    @pytest.mark.parametrize("name", ["version-1-advanced", "version-1-empty"])
    def test_a_file_without_regions_is_an_advanced_dashboard(self, name: str) -> None:
        file = stored_file(name)

        result = new(file)

        assert result["report"] == NOTHING_TO_REPORT
        assert result["design"] == {
            **file["dashboard"],
            "items": as_installed(file["dashboard"]["items"]),
            "mode": "advanced",
            "display": {**file["dashboard"]["display"], "deviceId": None},
        }

    def test_what_it_says_of_later_settings_is_ignored(self) -> None:
        file = stored_file("version-1-empty")
        file["dashboard"].update(mode="basic", layout=[], language=5)

        assert set(new(file)["design"]) == {"name", "mode", "display", "items"}

    def test_widgets_of_a_lost_grid_keep_their_frames_in_an_advanced_dashboard(
        self,
    ) -> None:
        file = stored_file("version-1-basic")

        result = new(file)

        design = result["design"]
        saved = file["dashboard"]["items"]
        assert result["report"] == {**NOTHING_TO_REPORT, "gridLost": True}
        assert design["mode"] == "advanced"
        assert "layout" not in design
        assert not any("region" in item for item in design["items"])
        assert [item["frame"] for item in design["items"]] == [
            item["frame"] for item in saved
        ]
        assert created(file)["mode"] == "advanced"

    @pytest.mark.usefixtures("studio")
    async def test_a_recovered_dashboard_looks_as_it_did(
        self, hass: HomeAssistant
    ) -> None:
        recovered = created(stored_file("version-1-basic"))
        original = created(stored_file("version-2-basic"))
        original["language"] = "en"

        assert await pixels(hass, recovered) == await pixels(hass, original)

    @pytest.mark.parametrize(
        "frame",
        [
            None,
            {"x": 0, "y": 0, "width": 0, "height": 10},
            {"x": 0, "y": 0, "width": 9999, "height": 10},
            {"x": -5000, "y": 0, "width": 10, "height": 10},
        ],
    )
    def test_an_invalid_frame_is_refused_and_not_adjusted(self, frame: object) -> None:
        file = stored_file("version-1-basic")
        file["dashboard"]["items"][0]["frame"] = frame

        with pytest.raises(DashboardValidationError, match="frame"):
            new(file)

    @pytest.mark.parametrize(
        "other",
        [
            text(),
            widget_item("gauge", item_id="free"),
            container(children=[{**widget_item("gauge"), "region": "a"}]),
            {**text("odd"), "region": "small"},
            {**widget_item("gauge", item_id="odd"), "region": None},
            "text",
        ],
    )
    def test_regions_mixed_with_anything_else_are_refused(self, other: object) -> None:
        items = stored_file("version-1-basic")["dashboard"]["items"]

        with pytest.raises(DashboardValidationError):
            new(with_items("version-1-basic", [*items, other]))


class TestReplacing:
    def test_a_basic_file_brings_its_layout_and_the_frames_follow_the_display(
        self,
    ) -> None:
        result = replacing(stored_file("version-2-basic"), "basic")

        content = result["content"]
        assert set(content) == {"language", "layout", "items"}
        assert content["language"] == "pl"
        assert content["layout"]["columns"] == 3
        assert result["adjusted"] is False
        # Two of three columns of the 960 x 760 pixels in the padding, with a gap of 6.
        assert content["items"][0]["frame"] == {
            "x": 20,
            "y": 20,
            "width": 638,
            "height": 377,
        }

    def test_a_smaller_display_gets_smaller_frames(self) -> None:
        small = {"width": 128, "height": 64, "palette": "bw"}

        content = replacing(stored_file("version-2-basic"), "basic", small)["content"]

        tall = content["items"][1]["frame"]
        assert tall["x"] + tall["width"] == 128
        assert tall["height"] == 64

    def test_an_advanced_file_brings_its_language(self) -> None:
        content = replacing(stored_file("version-2-advanced"), "advanced")["content"]

        assert set(content) == {"language", "items"}

    def test_a_file_of_version_1_has_no_language_to_bring(self) -> None:
        content = replacing(stored_file("version-1-advanced"), "advanced")["content"]

        assert set(content) == {"items"}

    @pytest.mark.parametrize(
        ("name", "mode", "code"),
        [
            ("version-2-basic", "advanced", "file_is_basic"),
            ("version-2-advanced", "basic", "file_is_advanced"),
            ("version-1-advanced", "basic", "mode_unknown"),
            ("version-1-empty", "basic", "mode_unknown"),
            ("version-1-basic", "basic", "grid_lost"),
            ("version-1-basic", "advanced", "grid_lost"),
        ],
    )
    def test_a_file_of_the_other_editor_is_refused(
        self, name: str, mode: str, code: str
    ) -> None:
        with pytest.raises(DashboardFileError) as raised:
            replacing(stored_file(name), mode)

        assert raised.value.code == code

    def test_the_display_of_the_open_dashboard_is_checked_with_the_layout(self) -> None:
        no_room = {**LARGER_DISPLAY, "padding": 400}

        with pytest.raises(DashboardValidationError, match="padding"):
            replacing(stored_file("version-2-basic"), "basic", no_room)


class TestReport:
    ITEMS = (
        container(
            children=[
                widget_item("ghost", item_id="one"),
                text(font="Missing.ttf"),
            ]
        ),
        widget_item("ghost", item_id="two"),
        widget_item("another", item_id="three", options={"font": "Other.ttf"}),
        widget_item("gauge", item_id="four"),
    )

    @pytest.mark.parametrize("prepare", [new, lambda raw: replacing(raw, "advanced")])
    def test_missing_widgets_and_fonts_are_named_once_and_kept(
        self, prepare: Callable[[object], dict[str, Any]]
    ) -> None:
        file = with_items("version-2-advanced", deepcopy(list(self.ITEMS)))

        result = prepare(file)

        assert result["report"] == {
            "missingWidgets": ["another", "ghost"],
            "missingFonts": ["Missing.ttf", "Other.ttf"],
            "webAddresses": [],
            "gridLost": False,
        }
        items = (result.get("design") or result["content"])["items"]
        assert items[1]["widget"]["type"] == "ghost"
        assert items[0]["children"][1]["primitive"]["font"] == "Missing.ttf"


@pytest.mark.usefixtures("studio")
class TestCommands:
    async def test_both_answer_with_a_report(self, call: Call) -> None:
        file = stored_file("version-2-basic")

        read = (await call("read_dashboard_file", file=file))["result"]
        prepared = (
            await call(
                "prepare_import", file=file, mode="basic", display=LARGER_DISPLAY
            )
        )["result"]

        assert read["report"] == prepared["report"] == NOTHING_TO_REPORT
        dashboard = {"schemaVersion": 1, **read["design"]}
        saved = (await call("create_dashboard", dashboard=dashboard))["result"]
        assert saved["dashboard"]["layout"] == file["dashboard"]["layout"]
        exported = await call("export_dashboard", dashboard=saved["dashboard"])
        expected = file["dashboard"]
        expected["items"] = as_installed(expected["items"])
        assert exported["result"]["file"]["dashboard"] == expected

    async def test_a_refusal_has_a_stable_code(self, call: Call) -> None:
        response = await call(
            "prepare_import",
            file=stored_file("version-2-basic"),
            mode="advanced",
            display=LARGER_DISPLAY,
        )

        assert response["error"]["code"] == "file_is_basic"


def test_a_region_of_the_grid_is_never_guessed() -> None:
    file = stored_file("version-2-basic")
    file["dashboard"]["layout"]["regions"] = [region("wide", 0, 0)]

    with pytest.raises(DashboardValidationError, match="every cell"):
        new(file)
