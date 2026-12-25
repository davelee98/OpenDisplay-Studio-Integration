"""Exporting a dashboard to a file and importing it into another one."""

from __future__ import annotations

from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio.color_mapping import nearest_color
from custom_components.opendisplay_studio.dashboard_files import (
    FILE_FORMAT,
    DashboardFileError,
    export_file,
    read_file,
)
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    Installation,
    prepare_import,
    prepare_new,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_broken_dashboards import nested
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Client = Any
    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]


EMPTY = {"mode": "advanced", "display": {}, "items": []}
# Widgets take their colors from options and sources, which are checked by themselves.
ODD_COLOR = [
    widget_item("sensor-card", options={"color": []}),
    widget_item(
        "gauge",
        options={"ranges": [{"from": None, "color": {}}]},
    ),
]


HERE = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)


def display(palette: str) -> dict[str, Any]:
    return {
        "width": 800,
        "height": 480,
        "palette": palette,
        "background": "white",
        "padding": 0,
        "snapSize": 5,
        "deviceId": "kitchen",
    }


def dashboard(palette: str, items: list[dict[str, Any]]) -> dict[str, Any]:
    return validate_dashboard(
        {
            "schemaVersion": 1,
            "name": "Hall",
            "status": "draft",
            "language": "en",
            "display": display(palette),
            "items": items,
        },
        DEFAULT_REGISTRY,
    )


def rectangle(item_id: str, **fields: Any) -> dict[str, Any]:
    return {
        "id": item_id,
        "kind": "primitive",
        "primitive": {
            "type": "rectangle",
            "x_start": 10,
            "y_start": 10,
            "x_end": 90,
            "y_end": 50,
            **fields,
        },
    }


def markup_text(value: str, **fields: Any) -> dict[str, Any]:
    """Make a text whose colors are written in it."""
    primitive = {"type": "text", "x": 10, "y": 10, "value": value, "parse_colors": True}
    return {"id": "t", "kind": "primitive", "primitive": {**primitive, **fields}}


SIX_COLORS = dashboard(
    "spectra6",
    [
        rectangle("r", fill="red", outline="blue"),
        rectangle("y", fill="yellow", outline="black"),
        {
            "id": "plot",
            "kind": "primitive",
            "primitive": {
                "type": "plot",
                "x_start": 10,
                "y_start": 100,
                "x_end": 300,
                "y_end": 200,
                "data": [{"entity": "sensor.a", "color": "green"}],
            },
        },
        {
            "id": "agenda",
            "kind": "widget",
            "widget": {
                "type": "agenda",
                "version": "1.0.0",
                "sources": {"calendars": [{"id": "calendar.a", "color": "red"}]},
            },
            "frame": {"x": 0, "y": 250, "width": 300, "height": 200},
        },
        {
            "id": "box",
            "kind": "container",
            "x": 400,
            "y": 10,
            "width": 100,
            "height": 100,
            "background": {"fill": "yellow", "outline": "black", "width": 1},
            "children": [],
        },
    ],
)


def import_file(
    file: object,
    into: dict[str, Any],
    color_map: dict[str, str] | None = None,
    mode: str = "advanced",
) -> dict[str, Any]:
    return prepare_import(
        file,
        mode,
        into,
        Choices(color_map=color_map or {}),
        HERE,
    )


def import_into(
    palette: str, color_map: dict[str, str] | None = None
) -> dict[str, Any]:
    return import_file(export_file(SIX_COLORS), display(palette), color_map)


def corners_after_import(
    kind: str, values: dict[str, Any], corners: tuple[int, ...]
) -> tuple[int, ...]:
    """Import an element of a display of 800 by 480 into one of 296 by 128."""
    keys = ("x_start", "y_start", "x_end", "y_end")
    primitive = {"type": kind, **values, **dict(zip(keys, corners, strict=True))}
    item = {"id": "shape", "kind": "primitive", "primitive": primitive}
    file = export_file(dashboard("bwr", [item]))

    result = import_file(file, {**display("bwr"), "width": 296, "height": 128})

    fitted = result["content"]["items"][0]["primitive"]
    return tuple(fitted[key] for key in keys)


class TestFile:
    def test_a_file_carries_the_design_and_nothing_of_the_installation(self) -> None:
        file = export_file(SIX_COLORS)

        assert file["format"] == FILE_FORMAT
        assert file["version"] == 2
        assert "deviceId" not in file["dashboard"]["display"]
        assert "id" not in file["dashboard"]
        assert file["dashboard"]["name"] == "Hall"
        assert file["dashboard"]["items"] == SIX_COLORS["items"]

    def test_a_file_is_read_back(self) -> None:
        assert read_file(export_file(SIX_COLORS)).design["items"] == SIX_COLORS["items"]

    @pytest.mark.parametrize(
        ("raw", "code"),
        [
            ("text", "not_a_dashboard_file"),
            ({"format": "other", "version": 1}, "not_a_dashboard_file"),
            ({"format": FILE_FORMAT, "version": "1"}, "not_a_dashboard_file"),
            (
                {"format": FILE_FORMAT, "version": 1, "dashboard": {}},
                "not_a_dashboard_file",
            ),
            ({"format": FILE_FORMAT, "version": 99, "dashboard": {}}, "file_too_new"),
        ],
    )
    def test_a_file_that_cannot_be_read_is_refused_with_a_code(
        self, raw: object, code: str
    ) -> None:
        with pytest.raises(DashboardFileError) as raised:
            read_file(raw)

        assert raised.value.code == code


class TestImport:
    def test_a_file_for_the_same_colors_needs_no_mapping(self) -> None:
        result = import_into("spectra6")

        assert result["colorsToMap"] == []
        assert result["content"]["items"] == SIX_COLORS["items"]
        assert result["sourcePalette"] == "spectra6"

    def test_colors_the_palette_lacks_are_listed_once_with_a_suggestion(self) -> None:
        rows = import_into("bw")["colorsToMap"]

        assert rows == [
            {"source": "red", "suggestion": "black"},
            {"source": "blue", "suggestion": "black"},
            {"source": "yellow", "suggestion": "white"},
            {"source": "green", "suggestion": "black"},
        ]

    def test_only_colors_really_used_are_listed(self) -> None:
        only_black = dashboard("spectra6", [rectangle("r", fill="black")])

        result = import_file(export_file(only_black), display("bw"))

        assert result["colorsToMap"] == []

    def test_a_mapping_recolors_primitives_nested_fields_widgets_and_containers(
        self,
    ) -> None:
        mapping = {"red": "black", "blue": "white", "yellow": "white", "green": "black"}

        result = import_into("bw", mapping)

        items = {item["id"]: item for item in result["content"]["items"]}
        assert result["colorsToMap"] == []
        assert items["r"]["primitive"]["fill"] == "black"
        assert items["r"]["primitive"]["outline"] == "white"
        assert items["y"]["primitive"]["fill"] == "white"
        assert items["plot"]["primitive"]["data"][0]["color"] == "black"
        assert items["agenda"]["widget"]["sources"]["calendars"][0]["color"] == "black"
        assert items["box"]["background"]["fill"] == "white"

    def test_colors_left_out_of_a_partial_mapping_are_still_asked_for(self) -> None:
        result = import_into("bw", {"red": "black"})

        assert [row["source"] for row in result["colorsToMap"]] == [
            "blue",
            "yellow",
            "green",
        ]

    @pytest.mark.parametrize("name", ["red", "r", "#f00", "#FF0000", "#ff0000ff"])
    def test_colors_written_in_a_text_are_mapped(self, name: str) -> None:
        value = f"[{name}]Hot[/{name}] and [black]cold[/black]"
        file = export_file(dashboard("bwr", [markup_text(value)]))

        assert import_file(file, display("bw"))["colorsToMap"] == [
            {"source": "red", "suggestion": "black"}
        ]
        result = import_file(file, display("bw"), {"red": "white"})
        assert result["colorsToMap"] == []
        [item] = result["content"]["items"]
        text = item["primitive"]["value"]
        assert text == "[white]Hot[/white] and [black]cold[/black]"

    @pytest.mark.parametrize(
        ("value", "changes"),
        [
            ("[red]Hot[/red]", {"parse_colors": False}),
            ("[red]Hot[/blue] [red]", {}),
            ("[accent]Hot[/accent] [gray]Warm[/gray]", {}),
            ("[red]One|Two[/red]", {"type": "multiline", "offset_y": 40}),
        ],
    )
    def test_what_is_not_drawn_in_a_color_of_a_palette_stays(
        self, value: str, changes: dict[str, Any]
    ) -> None:
        file = export_file(dashboard("bwr", [markup_text(value, **changes)]))

        result = import_file(file, display("bw"), {"red": "white"})

        [item] = result["content"]["items"]
        assert import_file(file, display("bw"))["colorsToMap"] == []
        assert item["primitive"]["value"] == value

    def test_each_line_of_a_multiline_text_is_mapped(self) -> None:
        value = "[red]One[/red]|[red]Two[/red]"
        item = markup_text(value, type="multiline", offset_y=40)
        file = export_file(dashboard("bwr", [item]))

        result = import_file(file, display("bw"), {"red": "white"})

        [item] = result["content"]["items"]
        assert item["primitive"]["value"] == "[white]One[/white]|[white]Two[/white]"

    def test_a_text_with_a_template_stays(self) -> None:
        template = "{{ '[red]Hot[/red]' }}"
        item = markup_text("[red]Hot[/red]")
        item["expressions"] = {"value": template}
        file = export_file(dashboard("bwr", [item]))

        result = import_file(file, display("bw"), {"red": "white"})

        [item] = result["content"]["items"]
        assert import_file(file, display("bw"))["colorsToMap"] == []
        assert item["expressions"]["value"] == template
        assert item["primitive"]["value"] == "[red]Hot[/red]"

    def test_a_mapping_onto_a_color_the_palette_lacks_is_refused(self) -> None:
        with pytest.raises(DashboardValidationError, match=r"colorMap\.red"):
            import_into("bw", {"red": "green"})

    def test_elements_that_are_not_valid_are_refused_with_their_field(self) -> None:
        file = export_file(SIX_COLORS)
        file["dashboard"]["items"][0]["primitive"]["type"] = "nonsense"

        with pytest.raises(DashboardValidationError, match="nonsense"):
            import_file(file, display("spectra6"))


class TestOtherDisplaySize:
    def test_a_design_for_a_bigger_display_is_fitted_not_refused(self) -> None:
        file = export_file(SIX_COLORS)
        rectangle_fields = file["dashboard"]["items"][0]["primitive"]
        rectangle_fields["x_end"] = 2000
        file["dashboard"]["items"].append(
            {
                "id": "photo",
                "kind": "primitive",
                "primitive": {
                    "type": "dlimg",
                    "url": "/media/local/a.jpg",
                    "x": 0,
                    "y": 0,
                    "xsize": 480,
                    "ysize": 5000,
                    "resize_method": "contain",
                    "rotate": 0,
                },
            }
        )
        smaller = {**display("spectra6"), "width": 480, "height": 480}

        result = import_file(file, smaller)

        items = {item["id"]: item for item in result["content"]["items"]}
        assert result["adjusted"] is True
        assert items["r"]["primitive"]["x_end"] == 960
        assert items["photo"]["primitive"]["ysize"] == 960
        assert items["photo"]["primitive"]["xsize"] == 480

    def test_a_design_that_fits_is_not_marked_adjusted(self) -> None:
        assert import_into("spectra6")["adjusted"] is False

    def test_widgets_containers_and_points_are_fitted_too(self) -> None:
        file = export_file(SIX_COLORS)
        items = {item["id"]: item for item in file["dashboard"]["items"]}
        items["agenda"]["frame"].update(x=5000, width=3000)
        items["box"].update(y=-9000, height=9000)
        smaller = {**display("spectra6"), "width": 400, "height": 400}

        result = import_file(file, smaller)

        fitted = {item["id"]: item for item in result["content"]["items"]}
        assert fitted["agenda"]["frame"]["x"] == 800
        assert fitted["agenda"]["frame"]["width"] == 800
        assert fitted["box"]["y"] == -400
        assert fitted["box"]["height"] == 800

    @pytest.mark.parametrize(
        ("kind", "values"),
        [
            ("rectangle", {"fill": "red"}),
            ("ellipse", {"fill": "red"}),
            ("line", {"fill": "black", "width": 1}),
            ("progress_bar", {"progress": 50}),
            ("plot", {"data": [{"entity": "sensor.power"}]}),
        ],
    )
    @pytest.mark.parametrize(
        ("corners", "fitted"),
        [
            ((10, 10, 100, 60), (10, 10, 100, 60)),
            ((500, 100, 790, 470), (500, 100, 592, 256)),
            ((200, 10, 700, 20), (200, 10, 592, 20)),
            ((100, 10, 790, 470), (100, 10, 592, 256)),
        ],
    )
    def test_what_is_partly_within_reach_is_cut_off_there(
        self,
        kind: str,
        values: dict[str, Any],
        corners: tuple[int, ...],
        fitted: tuple[int, ...],
    ) -> None:
        assert corners_after_import(kind, values, corners) == fitted

    @pytest.mark.parametrize(
        ("corners", "fitted"),
        [
            ((700, 10, 790, 60), (592, 10, 592, 60)),
            ((10, 400, 100, 470), (10, 256, 100, 256)),
            ((20, 30, 280, 30), (20, 30, 280, 30)),
            ((610, 20, 610, 470), (592, 20, 592, 256)),
            ((20, 300, 280, 300), (20, 256, 280, 256)),
        ],
    )
    def test_a_line_may_become_or_stay_level_or_upright(
        self, corners: tuple[int, ...], fitted: tuple[int, ...]
    ) -> None:
        line = {"fill": "black", "width": 1}
        assert corners_after_import("line", line, corners) == fitted


class TestNewDashboard:
    def read(self, file: object) -> dict[str, Any]:
        result = prepare_new(file, HERE)
        design: dict[str, Any] = result["design"]
        return design

    def test_the_name_display_and_elements_come_from_the_file(self) -> None:
        design = self.read(export_file(SIX_COLORS))

        assert design == {
            "name": "Hall",
            "mode": "advanced",
            "language": "en",
            "display": {**SIX_COLORS["display"], "deviceId": None},
            "items": SIX_COLORS["items"],
        }

    def test_a_custom_size_keeps_every_setting_and_color(self) -> None:
        original = deepcopy(SIX_COLORS)
        original["display"].update(
            profileId="custom",
            width=333,
            height=777,
            palette="bw",
            background="red",
            padding=7,
            snapSize=3,
            rotation=270,
            mediaAsDesigned=True,
        )
        original = validate_dashboard(original, DEFAULT_REGISTRY)

        design = self.read(export_file(original))

        assert design["display"] == {**original["display"], "deviceId": None}
        assert design["items"] == original["items"]

    def test_what_belongs_to_an_installation_is_ignored(self) -> None:
        file = export_file(SIX_COLORS)
        file["dashboard"].update(id="hall", status="ready")
        file["dashboard"]["display"]["deviceId"] = "someone-elses"

        design = self.read(file)

        assert set(design) == {"name", "mode", "language", "display", "items"}
        assert design["display"]["deviceId"] is None

    @pytest.mark.parametrize(
        ("change", "message"),
        [
            ({"name": " "}, "name must contain"),
            ({"display": {"width": 1}}, r"display\.width"),
            ({"items": [rectangle("r", type="nonsense")]}, "nonsense"),
            *(
                ({"items": [item]}, "not a supported palette color")
                for item in ODD_COLOR
            ),
            *(
                ({"display": {**display("bw"), key: value}}, message)
                for value in ([], {}, [1])
                for key, message in (
                    ("width", "display.width"),
                    ("palette", "display.palette"),
                    ("background", "display.background"),
                    ("padding", "display.padding"),
                    ("snapSize", "display.snapSize"),
                    ("rotation", "display.rotation"),
                    ("mediaAsDesigned", "display.mediaAsDesigned"),
                )
            ),
        ],
    )
    def test_a_design_that_is_not_valid_is_refused(
        self, change: dict[str, Any], message: str
    ) -> None:
        file = export_file(SIX_COLORS)
        file["dashboard"].update(change)

        with pytest.raises(DashboardValidationError, match=message):
            self.read(file)


@pytest.mark.usefixtures("studio")
class TestReadFileCommand:
    async def test_the_design_can_be_saved_as_a_new_dashboard(self, call: Call) -> None:
        file = export_file(SIX_COLORS)

        read = await call("read_dashboard_file", file=file)
        assert (await call("bootstrap"))["result"]["dashboards"] == []
        created = await call(
            "create_dashboard",
            dashboard={"schemaVersion": 1, **read["result"]["design"]},
        )

        dashboard_of_file = created["result"]["dashboard"]
        assert dashboard_of_file["status"] == "draft"
        assert export_file(dashboard_of_file)["dashboard"] == file["dashboard"]

    @pytest.mark.parametrize(
        ("change", "code"),
        [
            ({"format": "other"}, "not_a_dashboard_file"),
            ({"version": 99}, "file_too_new"),
            ({"dashboard": EMPTY}, "invalid_dashboard"),
            ({"dashboard": {"display": {}, "items": []}}, "not_a_dashboard_file"),
            (
                {"dashboard": {"display": {}, "items": [nested(600)]}},
                "invalid_dashboard",
            ),
        ],
    )
    async def test_a_refused_file_gives_a_code(
        self, call: Call, change: dict[str, Any], code: str
    ) -> None:
        response = await call(
            "read_dashboard_file", file={**export_file(SIX_COLORS), **change}
        )

        assert response["error"]["code"] == code
        assert (await call("bootstrap"))["result"]["dashboards"] == []

    async def test_only_an_administrator_may_read_a_file(
        self,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
        hass: HomeAssistant,
        hass_read_only_access_token: str,
    ) -> None:
        client = await hass_ws_client(hass, hass_read_only_access_token)

        await client.send_json_auto_id(
            {
                "type": "opendisplay_studio/read_dashboard_file",
                "file": export_file(SIX_COLORS),
            }
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"


@pytest.mark.usefixtures("studio")
@pytest.mark.parametrize("command", ["create_dashboard", "prepare_import"])
@pytest.mark.parametrize(
    "items",
    [
        ["text"],
        [{}],
        [{"kind": "primitive"}],
        [{"kind": "widget"}],
        [{"kind": "widget", "frame": []}],
        [{"kind": "container", "children": {}}],
        [{"kind": []}],
        [rectangle("r", type=[])],
        [rectangle("r", type="polygon", points=[1, [2], [3, 4, 5]])],
        [{**widget_item("ghost"), "widget": {"type": "ghost", "options": []}}],
        [{**widget_item("ghost"), "widget": {"type": "ghost", "sources": "x"}}],
        [widget_item("not-installed", options=nested(300))],
        [widget_item("not-installed", options=nested(600))],
        *([item] for item in ODD_COLOR),
    ],
)
async def test_elements_of_any_shape_are_refused_with_a_stable_code(
    call: Call, command: str, items: list[Any]
) -> None:
    raw = {**SIX_COLORS, "items": items}
    fields = (
        {"dashboard": raw}
        if command == "create_dashboard"
        else {
            "file": {"format": FILE_FORMAT, "version": 1, "dashboard": raw},
            "mode": "advanced",
            "display": display("bw"),
        }
    )

    response = await call(command, **fields)

    assert response["error"]["code"] == "invalid_dashboard"


@pytest.mark.parametrize("key", ["mode", "status", "language"])
def test_a_setting_of_the_wrong_type_is_refused(key: str) -> None:
    with pytest.raises(DashboardValidationError, match=key):
        validate_dashboard({**SIX_COLORS, key: []}, DEFAULT_REGISTRY)


def test_a_widget_that_is_not_installed_may_keep_nested_options() -> None:
    options = nested(150)

    kept = dashboard("bw", [widget_item("not-installed", options=options)])

    assert kept["items"][0]["widget"]["options"] == options


@pytest.mark.parametrize(
    ("color", "palette", "expected"),
    [
        ("red", "bw", "black"),
        ("yellow", "bw", "white"),
        ("#ff8000", "bwry", "yellow"),
        ("blue", "bwr", "black"),
    ],
)
def test_the_nearest_color_of_a_palette(
    color: str, palette: str, expected: str
) -> None:
    assert nearest_color(color, palette) == expected
