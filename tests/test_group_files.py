"""A group or a container as a file, for another dashboard."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.dashboard_files import (
    GROUP_FORMAT,
    DashboardFileError,
    export_file,
    export_group_file,
)
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    prepare_group,
    prepare_import,
    prepare_new,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.display_change import Installation
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.group_scale import scaled_item
from custom_components.opendisplay_studio.items import MAX_DEPTH, MAX_ITEMS, every_item
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_automatic_layout import FLEX, GRID, MASONRY, Studio, draw, same
from .test_broken_dashboards import nested
from .test_items import container, dashboard, text
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Client = Any
    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Item = dict[str, Any]

__all__ = ["draw"]

FIXTURES = Path(__file__).parent / "fixtures"
STORED_FILE = FIXTURES / "group_files" / "version-1.json"
HERE = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
LARGE = {"width": 800, "height": 480, "palette": "bwr", "padding": 0}
SMALL = {**LARGE, "width": 296, "height": 128}
PHOTO = "https://photos.example/garden.png"


def image(item_id: str = "photo", url: str = PHOTO) -> Item:
    primitive = {"type": "dlimg", "url": url, "x": 5, "y": 5, "xsize": 40, "ysize": 30}
    return {"id": item_id, "kind": "primitive", "primitive": primitive}


def card(item_id: str = "card", **fields: Any) -> Item:
    item = widget_item("sensor-card", item_id=item_id, **fields)
    item["widget"]["sources"] = {"entities": [{"id": "sensor.garden"}]}
    return item


def exported(group: Item, **display: Any) -> dict[str, Any]:
    """Return the file of a group of a dashboard for this display."""
    value = dashboard([group])
    value["display"] |= {**LARGE, **display}
    return export_group_file(validate_dashboard(value, DEFAULT_REGISTRY))


def prepared(
    file: object, display: dict[str, Any] = LARGE, **choices: Any
) -> dict[str, Any]:
    return prepare_group(file, display, Choices(**choices), HERE)


def refusal(file: object, display: dict[str, Any] = LARGE) -> DashboardFileError:
    with pytest.raises(DashboardFileError) as raised:
        prepared(file, display)
    return raised.value


def in_containers(depth: int) -> Item:
    """Return an element in this many containers, one in the other."""
    item = text()
    for level in range(depth):
        item = container(f"c{level}", [item])
    return item


class TestFile:
    def test_a_file_has_the_group_and_nothing_of_the_dashboard(self) -> None:
        group = container("g", [text()], name="Weather block", grouped=True)

        file = exported(group, deviceId="kitchen", profileId="mine", rotation=90)

        assert file.keys() == {"format", "version", "exportedAt", "display", "group"}
        assert (file["format"], file["version"]) == (GROUP_FORMAT, 1)
        assert file["display"] == LARGE
        assert file["group"]["name"] == "Weather block"
        assert "kitchen" not in json.dumps(file)

    def test_only_a_container_can_be_exported(self) -> None:
        with pytest.raises(ValueError, match="container"):
            exported(text())

    def test_the_stored_file_can_still_be_read(self) -> None:
        file = json.loads(STORED_FILE.read_text("utf-8"))

        result = prepared(file)

        assert result["group"]["name"] == "Weather block"
        assert result["group"] == file["group"]

    @pytest.mark.parametrize("rules", [None, FLEX, GRID, MASONRY])
    @pytest.mark.usefixtures("studio")
    async def test_a_group_draws_the_same_on_the_way_through_a_file(
        self, draw: Studio, rules: Item | None
    ) -> None:
        own_rules = {} if rules is None else {"layoutRules": rules}
        children = [
            text(),
            card("card", frame={"x": 9, "y": 40, "width": 99, "height": 60}),
        ]
        group = container("g", children, **own_rules)
        before = await draw.picture([group])

        result = prepared(exported(group))

        assert result["adjusted"] is False
        assert same(await draw.picture([result["group"]]), before)


class TestRefusals:
    @pytest.mark.parametrize(
        ("change", "code"),
        [
            ({"format": "other"}, "not_a_group_file"),
            ({"version": "1"}, "not_a_group_file"),
            ({"version": True}, "not_a_group_file"),
            ({"version": 0}, "not_a_group_file"),
            ({"version": 2}, "file_too_new"),
            ({"group": None}, "not_a_group_file"),
            ({"group": text()}, "not_a_group_file"),
            ({"display": None}, "not_a_group_file"),
            ({"display": {}}, "invalid_group"),
            ({"display": {**LARGE, "width": 99_999}}, "invalid_group"),
            ({"display": {**LARGE, "palette": []}}, "invalid_group"),
            ({"group": container(width=0)}, "invalid_group"),
            ({"group": container(children=["text"])}, "invalid_group"),
            ({"group": container(children=[text(size=9999)])}, "invalid_group"),
            ({"group": container(children=[text(color="pink")])}, "invalid_group"),
            ({"group": container(children=[text("c")])}, "invalid_group"),
            ({"group": container(more=nested(600))}, "invalid_group"),
            ({"slots": "weather"}, "invalid_group"),
            (
                {"group": container(children=[{**card(), "region": "top"}])},
                "invalid_group",
            ),
        ],
    )
    def test_a_file_that_is_no_use_is_refused_with_a_code(
        self, change: dict[str, Any], code: str
    ) -> None:
        file = {**exported(container(children=[text()])), **change}

        assert refusal(file).code == code

    @pytest.mark.parametrize("raw", ["text", None, [], 5])
    def test_what_is_no_object_is_refused(self, raw: object) -> None:
        assert refusal(raw).code == "not_a_group_file"

    def test_a_dashboard_file_says_that_it_is_one(self) -> None:
        file = export_file(validate_dashboard(dashboard([]), DEFAULT_REGISTRY))

        assert refusal(file).code == "file_is_dashboard"

    def test_a_group_file_is_no_dashboard(self) -> None:
        file = exported(container())

        for read in (
            lambda: prepare_new(file, HERE),
            lambda: prepare_import(file, "advanced", LARGE, Choices(), HERE),
        ):
            with pytest.raises(DashboardFileError) as raised:
                read()
            assert raised.value.code == "file_is_group"

    def test_a_group_can_have_as_many_elements_as_a_dashboard(self) -> None:
        file = exported(container())
        children = [text(f"t{index}") for index in range(MAX_ITEMS - 1)]
        file["group"]["children"] = children
        assert len(list(every_item([prepared(file)["group"]]))) == MAX_ITEMS

        file["group"]["children"] = [*children, text("one-more")]

        assert refusal(file).code == "too_many_elements"

    def test_containers_can_be_nested_as_deep_as_in_a_dashboard(self) -> None:
        file = exported(container())
        file["group"] = in_containers(MAX_DEPTH)
        assert prepared(file)["group"]["id"] == f"c{MAX_DEPTH - 1}"

        file["group"] = in_containers(MAX_DEPTH + 1)

        assert refusal(file).code == "nested_too_deep"

    def test_too_many_web_addresses_keep_their_code(self) -> None:
        images = [image(f"i{index}", f"{PHOTO}?{index}") for index in range(101)]

        file = exported(container(children=images))

        assert refusal(file).code == "too_many_addresses"


class TestReview:
    def test_it_is_that_of_a_dashboard_file(self) -> None:
        children = [
            image(),
            text("t", font="gone.ttf", color="red"),
            card(),
            widget_item("not-installed", item_id="other"),
        ]
        group = container("g", children)
        value = dashboard([group])
        value["display"] |= LARGE
        whole = export_file(validate_dashboard(value, DEFAULT_REGISTRY))
        black = {**LARGE, "palette": "bw"}

        of_group = prepared(exported(group), black)
        of_dashboard = prepare_import(whole, "advanced", black, Choices(), HERE)

        assert of_group.pop("group") == of_dashboard.pop("content")["items"][0]
        assert of_group == of_dashboard
        assert of_group["report"]["missingWidgets"] == ["not-installed"]
        assert of_group["report"]["missingFonts"] == ["gone.ttf"]
        assert of_group["report"]["webAddresses"] != []
        assert of_group["colorsToMap"] == [{"source": "red", "suggestion": "black"}]
        assert [one["id"] for one in of_group["entities"]["entities"]] == [
            "sensor.garden"
        ]

    def test_the_choices_are_applied(self) -> None:
        file = exported(container(children=[image(), text(color="red")]))
        display = {**LARGE, "palette": "bw"}
        [address] = prepared(file, display)["report"]["webAddresses"]

        result = prepared(
            file,
            display,
            leave_out=frozenset({address["id"]}),
            color_map={"red": "white"},
        )

        assert result["colorsToMap"] == []
        [left] = result["group"]["children"]
        assert left["primitive"]["color"] == "white"

    def test_a_slot_can_stay_empty(self) -> None:
        file = exported(container(children=[widget_item("weather", item_id="today")]))
        fills = [{"item": "today", "source": "weather"}]
        file["slots"] = [{"id": "weather", "label": "Weather", "fills": fills}]

        result = prepared(file)

        assert [slot["id"] for slot in result["entities"]["slots"]] == ["weather"]
        [widget] = result["group"]["children"]
        assert not widget["widget"]["sources"].get("weather")

    def test_a_choice_that_the_file_does_not_have_keeps_its_code(self) -> None:
        with pytest.raises(DashboardFileError) as raised:
            prepared(exported(container()), leave_out=frozenset({"other"}))

        assert raised.value.code == "choice_not_in_file"


class TestAnotherDisplay:
    def test_a_group_that_is_too_large_is_scaled_and_told(self) -> None:
        group = container("g", [text(size=40)], x=300, y=100, width=400, height=240)

        result = prepared(exported(group), SMALL)

        assert result["adjusted"] is True
        scaled = result["group"]
        box = [scaled[key] for key in ("x", "y", "width", "height")]
        assert box == [83, 0, 213, 128]
        assert scaled["children"][0]["primitive"]["size"] == 21

    def test_one_that_fits_keeps_its_size_and_comes_nearer(self) -> None:
        group = container("g", [text()], x=700, y=400, width=80, height=40)

        result = prepared(exported(group), {**SMALL, "padding": 10})

        assert result["adjusted"] is True
        moved = result["group"]
        box = [moved[key] for key in ("x", "y", "width", "height")]
        assert box == [206, 78, 80, 40]

    def test_it_is_never_made_larger(self) -> None:
        group = container("g", [text()], x=20, y=30, width=80, height=40)

        result = prepared(exported(group, width=296, height=128), LARGE)

        assert result["adjusted"] is False
        assert result["group"]["width"] == 80

    def test_one_that_hangs_out_stays_on_a_display_of_the_same_size(self) -> None:
        group = container("g", [text()], x=-50, y=30, width=1200, height=40)

        result = prepared(exported(group))

        assert result["adjusted"] is False
        assert (result["group"]["x"], result["group"]["width"]) == (-50, 1200)

    def test_what_is_far_out_of_the_group_comes_within_reach(self) -> None:
        group = container("g", [text(x=1500)], width=80, height=40)

        result = prepared(exported(group), SMALL)

        [far] = result["group"]["children"]
        assert far["primitive"]["x"] == 2 * SMALL["width"]
        assert result["adjusted"] is True

    @pytest.mark.parametrize(
        "case",
        json.loads((FIXTURES / "scaled_groups.json").read_text("utf-8")),
        ids=lambda case: case["case"],
    )
    def test_the_editor_scales_a_group_in_the_same_way(
        self, case: dict[str, Any]
    ) -> None:
        before = deepcopy(case["group"])

        scaled = scaled_item(
            case["group"], case["factor"], case["display"], DEFAULT_PRIMITIVES
        )

        assert case["group"] == before
        for item in every_item([scaled]):
            assert geometry(item).items() >= case["scaled"][item["id"]].items()


def geometry(item: Item) -> Item:
    """Return where an element is and how large."""
    if item["kind"] == "primitive":
        values: Item = item["primitive"]
        return values
    if item["kind"] == "widget":
        return {**item["frame"], **item["layout"]}
    return item


@pytest.mark.usefixtures("studio")
class TestCommands:
    async def test_a_group_goes_from_one_dashboard_to_another(self, call: Call) -> None:
        group = container("g", [text()], name="Block")

        sent = await call("export_group", group=group, display=LARGE)
        file = sent["result"]["file"]
        got = await call("prepare_group", file=file, display=LARGE)

        assert got["result"]["group"] == file["group"]
        assert (await call("bootstrap"))["result"]["dashboards"] == []

    async def test_what_cannot_be_exported_is_refused(self, call: Call) -> None:
        response = await call("export_group", group=text(), display=LARGE)

        assert response["error"]["code"] == "invalid_dashboard"

    async def test_a_refused_file_gives_its_code(self, call: Call) -> None:
        file = {**exported(container()), "version": 9}

        response = await call("prepare_group", file=file, display=LARGE)

        assert response["error"]["code"] == "file_too_new"

    @pytest.mark.parametrize("command", ["export_group", "prepare_group"])
    async def test_only_an_administrator_may_use_them(
        self,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
        hass: HomeAssistant,
        hass_read_only_access_token: str,
        command: str,
    ) -> None:
        client = await hass_ws_client(hass, hass_read_only_access_token)
        fields = {"group": container()} if command == "export_group" else {"file": {}}

        await client.send_json_auto_id(
            {"type": f"opendisplay_studio/{command}", "display": LARGE, **fields}
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
