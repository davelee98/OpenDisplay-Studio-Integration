"""Another display for a dashboard that has elements already."""

from __future__ import annotations

from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    prepare_import,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.display_change import (
    Installation,
    change_display,
)
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.validation import (
    DashboardValidationError,
    LayoutDoesNotFitError,
)
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_basic_layout import basic, in_region, two_by_two
from .test_broken_dashboards import nested
from .test_items import container, dashboard, text
from .test_media_rotation import media_picture
from .test_output_matches_preview import (
    picture,
    received_by_the_display,
    rectangle_item,
    same_picture,
    shown_in_the_editor,
    text_item,
)
from .test_widget_migrations import notice, registry_with, widget_of
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Item = dict[str, Any]

HERE = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
SMALL = {"width": 296, "height": 128}


def validated(value: dict[str, Any]) -> dict[str, Any]:
    return validate_dashboard(value, DEFAULT_REGISTRY)


def advanced(items: list[Item]) -> dict[str, Any]:
    return validated(dashboard(items))


def changed(
    value: dict[str, Any], color_map: dict[str, str] | None = None, **display: Any
) -> dict[str, Any]:
    new_display = {**value["display"], **display}
    return change_display(value, new_display, color_map or {}, HERE)


def items_of(result: dict[str, Any]) -> list[Item]:
    items: list[Item] = result["content"]["items"]
    return items


def far_away(item_id: str = "far") -> Item:
    return text(item_id, x=700, y=20)


def on_small_display(value: dict[str, Any], items: list[Item]) -> dict[str, Any]:
    display = {**value["display"], **SMALL}
    return validated({**value, "display": display, "items": items})


class TestAdvanced:
    def test_a_smaller_display_keeps_every_element_and_names_what_moved(self) -> None:
        value = advanced([text("near"), {**far_away(), "name": "Far away"}])

        result = changed(value, **SMALL)

        near, far = items_of(result)
        assert near == value["items"][0]
        assert far["primitive"]["x"] == 2 * SMALL["width"]
        assert result["moved"] == ["Far away"]
        assert on_small_display(value, items_of(result))["items"] == items_of(result)

    def test_the_same_display_changes_nothing(self) -> None:
        value = advanced([far_away(), container(children=[text("in")])])

        result = changed(value)

        assert items_of(result) == value["items"]
        assert result["moved"] == []

    def test_the_dashboard_it_got_stays_as_it_was(self) -> None:
        value = advanced([far_away()])
        before = deepcopy(value)

        changed(value, **SMALL)

        assert value == before

    def test_an_element_in_a_container_is_named_apart_from_it(self) -> None:
        wide = container("box", [text("in", x=650)], x=0, width=700, height=100)
        value = advanced([{**wide, "name": "Box"}])
        value["items"][0]["children"][0]["name"] = "Inside"

        assert changed(value, **SMALL)["moved"] == ["Box", "Inside"]

    def test_locked_and_hidden_elements_are_changed_and_templates_kept(self) -> None:
        template = {"x": "{{ states('sensor.x') }}"}
        item = {**far_away(), "locked": True, "hidden": True, "expressions": template}
        value = advanced([item])

        [far] = items_of(changed(value, **SMALL))

        assert far["primitive"]["x"] == 592
        assert far["expressions"] == template
        assert (far["locked"], far["hidden"]) == (True, True)

    @pytest.mark.parametrize("start", [700, -760])
    def test_a_shape_far_outside_keeps_its_size(self, start: int) -> None:
        """Both of its ends come to the same limit, and it needs a size to be valid."""
        x = {"x_start": start, "x_end": start + 60}
        band = rectangle_item(**x, y_start=10, y_end=40)
        line = {"type": "line", "x_start": start + 60, "x_end": start}
        rule = {**band, "id": "rule", "name": "Rule"}
        rule["primitive"] = {**line, "y_start": 10, "y_end": 10, "width": 2}

        result = changed(advanced([band, rule]), **SMALL)

        ends = (532, 592) if start > 0 else (-296, -236)
        shapes = [item["primitive"] for item in items_of(result)]
        assert (shapes[0]["x_start"], shapes[0]["x_end"]) == ends
        assert (shapes[1]["x_end"], shapes[1]["x_start"]) == ends
        assert result["moved"] == ["rectangle_1", "Rule"]

    def test_a_padding_that_leaves_no_room_is_refused(self) -> None:
        with pytest.raises(DashboardValidationError, match="padding"):
            changed(advanced([]), **SMALL, padding=64)

    def test_too_deep_a_dashboard_is_refused_before_anything_walks_it(self) -> None:
        value = {**advanced([]), "items": [nested(600)]}

        with pytest.raises(DashboardValidationError, match="nested"):
            changed(value, **SMALL)


class TestAutomaticLayouts:
    @pytest.mark.parametrize("mode", ["flex", "grid", "masonry"])
    def test_the_rules_and_the_size_that_is_not_installed_stay(self, mode: str) -> None:
        """A place stored in such a container has no effect, which is no move."""
        inklet = widget_item(
            "not-installed", frame={"x": 700, "y": 400, "width": 90, "height": 60}
        )
        inklet["widget"]["fallbackSize"] = {"width": 700, "height": 400}
        band = rectangle_item(x_start=700, y_start=10, x_end=760, y_end=40)
        inner = container("inner", [far_away("deep")], x=700, width=750, height=50)
        rules = {"display": mode} | ({} if mode == "flex" else {"columns": 2})
        children = [
            far_away(),
            inklet,
            band,
            {**inner, "layoutRules": {"display": "flex"}},
        ]
        box = container("box", children, layoutRules=rules, width=250, height=100)
        value = advanced([box])

        result = changed(value, **SMALL)

        [arranged] = items_of(result)
        assert arranged["layoutRules"] == rules
        assert arranged["children"][1]["widget"]["fallbackSize"] == {
            "width": 700,
            "height": 400,
        }
        assert result["moved"] == []
        # A rectangle is as large as its corners say, so losing a part makes it smaller.
        band["primitive"]["x_start"] = 500
        assert changed(advanced([box]), **SMALL)["moved"] == ["rectangle_1"]

    def test_a_size_that_counts_is_named(self) -> None:
        plain = container("plain", [], name="Plain", x=700, width=750, height=50)
        rules = {"display": "flex"}
        box = container("box", [plain], name="Box", layoutRules=rules, width=700)

        assert changed(advanced([box]), **SMALL)["moved"] == ["Box", "Plain"]


def twelve_columns() -> dict[str, Any]:
    """Return a layout whose gaps alone need more than 400 pixels."""
    regions = [
        {"id": f"r{column}", "row": 0, "column": column, "rowSpan": 1, "columnSpan": 1}
        for column in range(12)
    ]
    return {"columns": 12, "rows": 1, "gap": 40, "regions": regions}


class TestBasic:
    def test_the_regions_adapt_as_in_a_new_dashboard_of_that_size(self) -> None:
        value = validated(basic([in_region("a"), in_region("d")]))
        layout = deepcopy(value["layout"])

        result = changed(value, **SMALL)

        new = basic([in_region("a"), in_region("d")])
        new["display"] = {**new["display"], **SMALL}
        assert items_of(result) == validated(new)["items"]
        assert value["layout"] == layout == two_by_two()
        assert result["content"].keys() == {"items"}
        assert result["moved"] == []

    def test_a_layout_that_does_not_fit_is_refused(self) -> None:
        value = validated(basic([in_region("r11")], twelve_columns()))

        with pytest.raises(LayoutDoesNotFitError):
            changed(value, width=200)

    def test_a_layout_too_dense_for_the_old_display_may_fit_the_new_one(self) -> None:
        # The user widened the gap, was told of the problem, and picks a larger display.
        value = basic([in_region("r11")], twelve_columns())
        value["display"]["width"] = 200
        with pytest.raises(LayoutDoesNotFitError):
            validated(value)

        assert len(items_of(changed(value, width=800))) == 1


class TestColors:
    def test_the_colors_that_the_palette_lacks_are_told_and_mapped(self) -> None:
        value = dashboard([rectangle_item()])
        value["display"]["palette"] = "bwr"
        value = validated(value)

        assert changed(value, palette="bw")["colorsToMap"][0]["source"] == "red"
        mapped = changed(value, {"red": "black"}, palette="bw")
        assert mapped["colorsToMap"] == []
        assert items_of(mapped)[0]["primitive"]["fill"] == "black"
        with pytest.raises(DashboardValidationError, match="colorMap"):
            changed(value, {"red": "yellow"}, palette="bw")

    def test_the_mapping_reaches_containers_inklets_and_ranges(self) -> None:
        ranges = [{"from": None, "color": "red"}]
        gauge = widget_item("gauge", options={"ranges": ranges})
        box = container("box", [gauge, text(color="red")])
        box["background"] = {"fill": "red", "outline": "black", "width": 1, "radius": 0}
        group = container("group", grouped=True)
        group["savedBackground"] = {**box["background"]}
        value = advanced([box, group])
        value["display"]["palette"] = "bwr"

        assert changed(value, palette="bw")["colorsToMap"] == [
            {"source": "red", "suggestion": "black"}
        ]
        mapped = changed(value, {"red": "white"}, palette="bw")
        assert mapped["colorsToMap"] == []
        new_box, new_group = items_of(mapped)
        new_gauge, new_text = new_box["children"]
        assert new_box["background"]["fill"] == "white"
        assert new_group["savedBackground"]["fill"] == "white"
        assert new_gauge["widget"]["options"]["ranges"][0]["color"] == "white"
        assert new_text["primitive"]["color"] == "white"


@pytest.mark.parametrize(
    "value",
    [
        dashboard([far_away(), rectangle_item(x_end=790), container(width=700)]),
        basic([in_region("b")]),
    ],
    ids=["advanced", "basic"],
)
def test_an_import_brings_a_design_onto_the_display_the_same_way(
    value: dict[str, Any],
) -> None:
    value = validated(value)
    display = {**value["display"], **SMALL}

    imported = prepare_import(
        export_file(value), value["mode"], display, Choices(), HERE
    )
    result = changed(value, **SMALL)

    assert imported["content"]["items"] == items_of(result)
    assert imported["colorsToMap"] == result["colorsToMap"]
    assert imported["adjusted"] == bool(result["moved"])


def test_a_widget_of_an_older_version_is_converted_and_fitted(tmp_path: Path) -> None:
    here = Installation(
        registry_with(tmp_path, "3.0.0"), DEFAULT_PRIMITIVES, BUNDLED_FONTS
    )
    item = notice()
    item["frame"]["x"] = 700
    # The package was updated while the dashboard was open.
    value = {**advanced([]), "items": [item]}

    result = change_display(value, {**value["display"], **SMALL}, {}, here)

    assert widget_of(result["content"]) == {
        "type": "notice",
        "version": "3.0.0",
        "sources": {"subject": [{"id": "sensor.door"}]},
        "options": {"title": "Door open!"},
    }
    assert items_of(result)[0]["frame"]["x"] == 2 * SMALL["width"]
    assert len(result["moved"]) == 1


@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
async def test_every_picture_is_the_same_after_the_change(
    hass: HomeAssistant, call: Call, rotation: int
) -> None:
    old = advanced([rectangle_item(), text_item(x=700)])
    display = {**old["display"], "width": 360, "height": 184, "palette": "bwry"}
    display["rotation"] = rotation

    answer = await call("change_display", dashboard=old, display=display)

    content = answer["result"]["content"]
    value = validated({**old, "id": "hall", "display": display, **content})
    editor = await shown_in_the_editor(hass, value)
    assert same_picture(editor, await received_by_the_display(hass, value))
    media = picture(await media_picture(hass, {**value, "status": "ready"}))
    assert same_picture(editor, media.rotate(rotation, expand=True))


@pytest.mark.usefixtures("studio")
class TestCommand:
    async def test_it_stores_nothing(self, hass: HomeAssistant, call: Call) -> None:
        value = advanced([far_away()])
        created = (await call("create_dashboard", dashboard=value))["result"]
        stored = created["dashboard"]

        answer = await call(
            "change_display",
            dashboard=stored,
            display={**stored["display"], **SMALL},
        )

        assert answer["result"].keys() == {"content", "colorsToMap", "moved"}
        assert hass.data[DOMAIN].dashboards.list() == [stored]

    async def test_a_refusal_has_a_code(self, call: Call) -> None:
        value = advanced([])

        answer = await call(
            "change_display",
            dashboard=value,
            display={**value["display"], **SMALL, "padding": 64},
        )

        assert answer["error"]["code"] == "invalid_dashboard"

    @pytest.mark.parametrize("version", [2, None])
    async def test_a_dashboard_of_another_version_is_refused(
        self, call: Call, version: int | None
    ) -> None:
        value = {**advanced([]), "schemaVersion": version}

        answer = await call("change_display", dashboard=value, display=value["display"])

        assert answer["error"]["code"] == "invalid_dashboard"
        assert "schemaVersion" in answer["error"]["message"]

    async def test_only_an_administrator_may_ask(
        self,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass: HomeAssistant,
        hass_read_only_access_token: str,
    ) -> None:
        client = await hass_ws_client(hass, hass_read_only_access_token)
        value = advanced([])

        await client.send_json_auto_id(
            {
                "type": "opendisplay_studio/change_display",
                "dashboard": value,
                "display": value["display"],
            }
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
