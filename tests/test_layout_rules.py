"""The layout rules of automatic containers and what may be placed in them."""

from __future__ import annotations

import importlib
import json
import re
from copy import deepcopy
from itertools import product
from typing import Any

import pytest

from custom_components.opendisplay_studio.dashboard_files import FILE_FORMAT
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    Installation,
    prepare_import,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.items import validate_items
from custom_components.opendisplay_studio.layout_rules import (
    LAYOUT_MODES,
    LAYOUT_PROPERTIES,
    validate_layout_rules,
)
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

WIDTH = 800
HEIGHT = 480

FLEX = {"display": "flex"}
GRID = {"display": "grid", "columns": 3}
MASONRY = {"display": "masonry", "columns": 2}
CONTAINERS: dict[str, dict[str, Any]] = {"flex": FLEX, "grid": GRID, "masonry": MASONRY}

AUTOMATIC_TYPES = {
    "text",
    "multiline",
    "icon",
    "icon_sequence",
    "dlimg",
    "qrcode",
    "rectangle",
    "ellipse",
    "progress_bar",
    "plot",
    "line",
    "circle",
    "arc",
    "polygon",
}
ALL_TYPES = [definition["type"] for definition in DEFAULT_PRIMITIVES.definitions]

# The rules of an item and the mode of the container around it. An item is a container
# when it has a `display`. The layout library must accept each of these too.
VALID: list[tuple[dict[str, Any], str | None]] = [
    (FLEX, None),
    ({**FLEX, "direction": "column", "wrap": True, "justify": "space-between"}, None),
    ({**FLEX, "align": "center", "gap": 8, "row_gap": 0, "column_gap": 2.5}, None),
    ({**FLEX, "padding": 4}, None),
    ({**FLEX, "padding": [4, 8]}, None),
    ({**FLEX, "padding": [1, 2, 3, 4]}, None),
    ({**FLEX, "w": "50%", "min_h": "auto", "max_h": 10000}, "flex"),
    (GRID, None),
    ({"display": "grid", "columns": ["2fr", "0.5fr"], "rows": 2}, None),
    ({"display": "grid", "columns": 2.0, "rows": ["1fr"]}, None),
    (MASONRY, None),
    ({**FLEX, "grow": 1}, "flex"),
    ({**FLEX, "span": 2}, "grid"),
    ({**GRID, "h": "auto"}, "masonry"),
    ({"grow": 1, "shrink": 0, "align_self": "end"}, "flex"),
    ({"span": 2, "row_span": 3, "aspect_ratio": 1.5}, "grid"),
    ({"w": "33.3%", "h": 40}, "masonry"),
    ({}, "masonry"),
]

# The same with a rule that is wrong, and the field and reason the error names.
INVALID: list[tuple[dict[str, Any], str | None, str]] = [
    # Unknown properties
    ({**FLEX, "colour": "red"}, None, "colour is not a layout property"),
    ({"dense": True}, "grid", "dense is not a layout property"),
    # Modes
    ({"display": "block"}, None, 'display must be "flex", "grid" or "masonry"'),
    ({"display": None}, None, "display must be"),
    ({"display": ["flex"]}, None, "display must be"),
    (
        {**GRID, "direction": "row"},
        None,
        "direction applies only to an automatic container with display: flex",
    ),
    (
        {**FLEX, "columns": 2},
        None,
        "columns applies only to an automatic container with display: grid or masonry",
    ),
    ({**MASONRY, "rows": 2}, None, "rows applies only to an automatic container"),
    ({**MASONRY, "columns": ["1fr"]}, None, "columns must be a whole number from 1"),
    # Required properties
    ({"display": "grid"}, None, "columns is required with display: grid"),
    ({"display": "masonry"}, "flex", "columns is required with display: masonry"),
    # Roles
    (
        {**FLEX, "grow": 1},
        None,
        "grow applies only directly inside an automatic container with display: flex",
    ),
    ({**GRID, "span": 2}, "masonry", "span applies only directly inside"),
    ({"span": 2}, "flex", "span applies only directly inside"),
    ({"padding": 4}, "flex", "padding applies only to an automatic container"),
    # Units
    ({"w": "12px"}, "flex", "w must be pixels as a number from 0 to 10000, a percent"),
    ({"w": "1fr"}, "grid", "w must be"),
    ({"w": True}, "flex", "w must be"),
    ({"w": None}, "flex", "w must be"),
    ({"w": "{{ width }}"}, "flex", "w must be"),
    ({"w": "50% - 8"}, "flex", "w must be"),
    ({"h": "calc(100% - 8px)"}, "flex", "h must be"),
    ({"w": "10%\n"}, "flex", "w must be"),
    ({**FLEX, "gap": "10%"}, None, "gap must be pixels as a number from 0 to 10000"),
    ({"display": "grid", "columns": ["1fr", 200]}, None, "columns[1] must be a share"),
    ({"display": "grid", "columns": "1fr 1fr"}, None, "columns must be"),
    ({**FLEX, "wrap": "true"}, None, "wrap must be true or false"),
    ({**FLEX, "justify": "space-around"}, None, "justify must be"),
    # Limits
    ({"w": -1}, "flex", "w must be"),
    ({"w": 10001}, "flex", "w must be"),
    ({"w": float("nan")}, "flex", "w must be"),
    ({"w": 10**400}, "flex", "w must be"),
    ({"aspect_ratio": 0}, "flex", "aspect_ratio must be width divided by height"),
    ({"span": 0}, "grid", "span must be a whole number from 1 to 100"),
    ({"span": 1.5}, "grid", "span must be"),
    ({"display": "grid", "columns": []}, None, "columns must be"),
    ({"display": "grid", "columns": ["0fr"]}, None, "columns[0] must be a share"),
    ({"display": "grid", "columns": ["1fr"] * 101}, None, "columns must be"),
    ({**FLEX, "padding": [1, 2, 3]}, None, "padding must be"),
    ({**FLEX, "padding": [1, -2]}, None, "padding[1] must be pixels"),
]


# They set the size of an item in an automatic container. An outermost one has the size
# of its own width and height instead, which the library does not know.
SIZE_RULES = ("w", "h", "min_w", "min_h", "max_w", "max_h", "aspect_ratio")

# Every property with a default, in each role and mode it applies to.
DEFAULTS = [
    (name, role, mode)
    for name, definition in LAYOUT_PROPERTIES.items()
    if "default" in definition
    for role, mode in product(definition["roles"], definition["modes"])
]


def rules_of(rules: object, parent_mode: str | None) -> dict[str, Any]:
    return validate_layout_rules(
        rules,
        "Sensors",
        is_container=isinstance(rules, dict) and "display" in rules,
        parent_mode=parent_mode,
    )


def primitive_of(primitive_type: str) -> dict[str, Any]:
    """A valid primitive of a type."""
    corners = {"x_start": 0, "y_start": 0, "x_end": 100, "y_end": 60}
    known = DEFAULT_PRIMITIVES.field_keys(primitive_type)
    values = {**corners, "x": 10, "y": 10, "value": "home", "data": "a"}
    definition = DEFAULT_PRIMITIVES.definition(primitive_type)
    defaults = {
        field["key"]: field["default"]
        for field in definition["fields"]
        if field.get("required") and "default" in field
    }
    given = {key: value for key, value in values.items() if key in known}
    return {"type": primitive_type, **given, **defaults}


def primitive_item(primitive_type: str = "text", **overrides: Any) -> dict[str, Any]:
    return {
        "id": "child",
        "name": "Label",
        "kind": "primitive",
        "primitive": primitive_of(primitive_type),
        **overrides,
    }


def container(children: list[dict[str, Any]], **overrides: Any) -> dict[str, Any]:
    return {
        "id": "box",
        "name": "Sensors",
        "kind": "container",
        "x": 10,
        "y": 20,
        "width": 300,
        "height": 200,
        **overrides,
        "children": children,
    }


def tree(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return validate_items(items, DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, WIDTH, HEIGHT)


def dashboard(items: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "schemaVersion": 1,
        "name": "Rules",
        "display": {"width": WIDTH, "height": HEIGHT, "palette": "bw"},
        "items": items,
    }


class TestRules:
    @pytest.mark.parametrize(("rules", "parent_mode"), VALID)
    def test_valid_rules_are_kept_as_written(
        self, rules: dict[str, Any], parent_mode: str | None
    ) -> None:
        assert rules_of(rules, parent_mode) == rules

    @pytest.mark.parametrize(("rules", "parent_mode", "message"), INVALID)
    def test_an_error_names_the_item_the_field_and_the_reason(
        self, rules: dict[str, Any], parent_mode: str | None, message: str
    ) -> None:
        expected = f"^{re.escape(f'Sensors.layoutRules.{message}')}"
        with pytest.raises(DashboardValidationError, match=expected):
            rules_of(rules, parent_mode)

    def test_rules_must_be_an_object(self) -> None:
        with pytest.raises(DashboardValidationError, match="layoutRules must be an"):
            rules_of(["flex"], "flex")

    @pytest.mark.parametrize(("name", "role", "mode"), DEFAULTS)
    def test_every_default_is_a_valid_value(
        self, name: str, role: str, mode: str
    ) -> None:
        rules = {name: LAYOUT_PROPERTIES[name]["default"]}

        if role == "container":
            assert rules_of({**CONTAINERS[mode], **rules}, "flex")
        else:
            assert rules_of(rules, mode) == rules

    def test_the_defaults_cover_sizes_as_container_and_as_child(self) -> None:
        for name in ("w", "h", "min_w", "min_h", "max_w", "max_h"):
            for role, mode in product(("container", "child"), LAYOUT_MODES):
                assert (name, role, mode) in DEFAULTS

    @pytest.mark.parametrize("name", SIZE_RULES)
    @pytest.mark.parametrize("mode", LAYOUT_MODES)
    def test_an_outermost_container_has_no_rule_for_its_size(
        self, name: str, mode: str
    ) -> None:
        rules = {**CONTAINERS[mode], name: 1}
        message = (
            f"^Sensors.layoutRules.{name} applies only inside an automatic container; "
            "this one has the size of its width and height$"
        )

        assert rules_of(rules, "flex") == rules
        with pytest.raises(DashboardValidationError, match=message):
            rules_of(rules, None)

    def test_the_outermost_container_can_be_in_an_absolute_one(self) -> None:
        inner = container([], id="inner", name="Inner", layoutRules={**FLEX, "w": 9})
        absolute = container([inner], id="absolute", name="Absolute")

        with pytest.raises(DashboardValidationError, match=r"^Inner\.layoutRules\.w "):
            tree([container([absolute], layoutRules=FLEX)])

    def test_the_result_does_not_share_the_input(self) -> None:
        rules = {**FLEX, "padding": [4, 8]}

        rules_of(rules, None)["padding"].append(1)

        assert rules["padding"] == [4, 8]


class TestLibraryAgreement:
    """Studio and the layout library give the same answer about the same rules."""

    @pytest.fixture
    def library_accepts(self) -> Any:
        try:
            schema = importlib.import_module("odl_layout.schema")
        except ModuleNotFoundError:
            pytest.skip("the installed odl-layout has no layout schema")
        error = importlib.import_module("odl_layout").LayoutError

        def accepts(rules: dict[str, Any], parent_mode: str | None) -> bool:
            try:
                if "display" in rules:
                    schema.validate_container(rules, parent_mode)
                else:
                    schema.validate_child(rules, parent_mode)
            except error:
                return False
            return True

        return accepts

    def test_on_the_shared_examples(self, library_accepts: Any) -> None:
        for rules, parent_mode in VALID:
            assert library_accepts(rules, parent_mode), rules
        for rules, parent_mode, _message in INVALID:
            assert not library_accepts(rules, parent_mode), rules

    def test_on_every_property_with_many_values(self, library_accepts: Any) -> None:
        values: list[Any] = [
            *(None, True, -1, 0, 0.01, 1, 1.5, 2.0, 100, 101, 1000, 10000, 10001),
            *("auto", "0%", "33.3%", "1000%", ".5%", "1fr", "0fr", "10px", "", []),
            *("row", "column", "start", "end", "center", "stretch", "space-between"),
            *([4, 8], [1, 2, 3], [1, 2, 3, 4], ["1fr"], ["1fr", "2fr"], ["1fr", 1]),
            {"a": 1},
        ]
        nodes = [
            (mode, parent)
            for mode, parent in product([None, *LAYOUT_MODES], repeat=2)
            if mode or parent
        ]
        names = [name for name in LAYOUT_PROPERTIES if name != "display"]
        for (mode, parent), name, value in product(nodes, names, values):
            if parent is None and name in SIZE_RULES:
                continue
            rules = {**(CONTAINERS[mode] if mode else {}), name: value}
            try:
                rules_of(rules, parent)
                accepted = True
            except DashboardValidationError:
                accepted = False
            assert accepted == library_accepts(rules, parent), (rules, parent)


class TestDocument:
    def test_rules_stay_apart_from_the_stored_frames(self) -> None:
        widget = {
            "id": "clock",
            "kind": "widget",
            "widget": {"type": "not-installed"},
            "frame": {"x": 1, "y": 2, "width": 30, "height": 40},
            "layoutRules": {"grow": 1},
        }
        nested = container(
            [primitive_item(layoutRules={"span": 2})],
            id="nested",
            layoutRules={**GRID, "shrink": 0},
        )
        [item] = tree([container([widget, nested], layoutRules={**FLEX, "gap": 8})])

        assert item["layoutRules"] == {"display": "flex", "gap": 8}
        assert (item["x"], item["width"]) == (10, 300)
        clock, inner = item["children"]
        assert clock["layoutRules"] == {"grow": 1}
        assert clock["frame"] == widget["frame"]
        assert inner["layoutRules"] == {**GRID, "shrink": 0}
        assert inner["children"][0]["layoutRules"] == {"span": 2}

    def test_items_without_rules_get_none(self) -> None:
        [item] = tree([container([primitive_item()])])

        assert "layoutRules" not in item
        assert "layoutRules" not in item["children"][0]

    def test_rules_in_an_absolute_layout_are_rejected(self) -> None:
        message = "Label.layoutRules applies only directly inside an automatic"
        item = primitive_item(layoutRules={"grow": 1})

        for items in ([item], [container([item])]):
            with pytest.raises(DashboardValidationError, match=re.escape(message)):
                tree(items)

    def test_a_container_that_arranges_needs_a_display(self) -> None:
        message = "Sensors.layoutRules.display is required"

        with pytest.raises(DashboardValidationError, match=re.escape(message)):
            tree([container([], layoutRules={"gap": 4})])

    def test_an_unnamed_item_is_named_by_its_id(self) -> None:
        box = container([], layoutRules={"display": "grid"})
        del box["name"]

        with pytest.raises(DashboardValidationError, match=r"^box\.layoutRules\."):
            tree([box])

    def test_a_group_cannot_arrange_its_members(self) -> None:
        group = container([primitive_item()], grouped=True, layoutRules=FLEX)

        with pytest.raises(
            DashboardValidationError, match=r"^Sensors\.grouped .*layoutRules\.display"
        ):
            tree([group])

    def test_a_group_can_be_placed_in_an_automatic_container(self) -> None:
        group = container([primitive_item()], id="group", grouped=True)

        assert tree([container([group], layoutRules=FLEX)])


class TestDirectPlacement:
    def test_the_definitions_name_the_fourteen_types(self) -> None:
        supported = {
            definition["type"]
            for definition in DEFAULT_PRIMITIVES.definitions
            if definition["automaticPlacement"]
        }

        assert supported == AUTOMATIC_TYPES
        assert len(ALL_TYPES) == 16

    @pytest.mark.parametrize("mode", CONTAINERS)
    @pytest.mark.parametrize("primitive_type", ALL_TYPES)
    def test_only_a_supported_type_can_be_placed_directly(
        self, primitive_type: str, mode: str
    ) -> None:
        box = container([primitive_item(primitive_type)], layoutRules=CONTAINERS[mode])

        if primitive_type in AUTOMATIC_TYPES:
            assert tree([box])
            return
        message = rf"^Label\.primitive\.type {primitive_type} .*absolute container"
        with pytest.raises(DashboardValidationError, match=message):
            tree([box])

    @pytest.mark.parametrize("primitive_type", ALL_TYPES)
    def test_every_type_is_allowed_through_an_absolute_wrapper(
        self, primitive_type: str
    ) -> None:
        wrapper = container(
            [primitive_item(primitive_type)], id="wrapper", layoutRules={"grow": 1}
        )

        assert tree([container([wrapper], layoutRules=FLEX)])

    @pytest.mark.parametrize("primitive_type", ALL_TYPES)
    def test_every_type_stays_valid_in_an_absolute_layout(
        self, primitive_type: str
    ) -> None:
        item = primitive_item(primitive_type)

        assert validate_dashboard(dashboard([item]), DEFAULT_REGISTRY)
        assert validate_dashboard(dashboard([container([item])]), DEFAULT_REGISTRY)

    @pytest.mark.parametrize(
        ("change", "field"),
        [
            ({"primitive": {**primitive_of("line"), "rotation": 45}}, "rotation"),
            ({"expressions": {"rotation": "{{ 45 }}"}}, "rotation"),
            ({"expressions": {"x_end": "{{ 45 }}"}}, "x_end"),
        ],
    )
    def test_a_rotation_or_a_coordinate_template_needs_a_wrapper(
        self, change: dict[str, Any], field: str
    ) -> None:
        item = primitive_item("line", **change)
        where = "primitive" if "primitive" in change else "expressions"

        with pytest.raises(
            DashboardValidationError, match=rf"^Label\.{where}\.{field}"
        ):
            tree([container([item], layoutRules=FLEX)])
        wrapper = container([item], id="wrapper")
        assert tree([container([wrapper], layoutRules=FLEX)])

    @pytest.mark.parametrize("rules", [{}, {"layoutRules": FLEX}])
    def test_a_template_for_points_is_refused_in_every_container(
        self, rules: dict[str, Any]
    ) -> None:
        item = primitive_item(
            "polygon", expressions={"points": "{{ [[0, 0], [9, 0], [9, 9]] }}"}
        )

        assert tree([item])
        with pytest.raises(
            DashboardValidationError, match=r"^Label\.expressions\.points cannot"
        ):
            tree([container([item], **rules)])

    @pytest.mark.parametrize("rules", [{}, {"layoutRules": FLEX}])
    def test_a_coordinate_template_in_a_container_is_a_single_expression(
        self, rules: dict[str, Any]
    ) -> None:
        item = primitive_item(expressions={"x": "{% if true %}1{% endif %}"})

        with pytest.raises(
            DashboardValidationError, match=r"^Label\.expressions\.x must be a single"
        ):
            tree([container([item], **rules)])

    @pytest.mark.parametrize("rules", [{}, {"layoutRules": FLEX}])
    @pytest.mark.parametrize("kind", ["primitive", "widget", "container"])
    def test_visibility_in_a_container_is_a_single_expression(
        self, kind: str, rules: dict[str, Any]
    ) -> None:
        items = {
            "primitive": primitive_item(),
            "widget": {
                "id": "clock",
                "name": "Label",
                "kind": "widget",
                "widget": {"type": "not-installed"},
                "frame": {"x": 1, "y": 2, "width": 30, "height": 40},
            },
            "container": container([], id="inner", name="Label"),
        }
        template = {"visible": "{% if true %}true{% endif %}"}
        item = {**items[kind], "expressions": template}

        with pytest.raises(
            DashboardValidationError,
            match=r"^Label\.expressions\.visible must be a single",
        ):
            tree([container([item], **rules)])

    def test_other_templates_and_an_upright_rotation_are_allowed(self) -> None:
        item = primitive_item(
            "line",
            primitive={**primitive_of("line"), "rotation": 0},
            expressions={"width": "{{ 3 }}", "visible": "{{ true }}"},
        )

        assert tree([container([item], layoutRules=FLEX)])


class TestAcceptance:
    """A dashboard and a file may have automatic containers at any depth."""

    BOX = container([container([primitive_item()], id="grid", layoutRules=GRID)])

    @pytest.mark.parametrize("outer_rules", [{}, {"layoutRules": FLEX}])
    def test_a_dashboard_keeps_its_automatic_containers(
        self, outer_rules: dict[str, Any]
    ) -> None:
        [box] = validate_dashboard(
            dashboard([{**self.BOX, **outer_rules}]), DEFAULT_REGISTRY
        )["items"]

        assert box.get("layoutRules") == outer_rules.get("layoutRules")
        assert box["children"][0]["layoutRules"] == GRID

    def test_a_file_keeps_its_automatic_containers(self) -> None:
        display = {"width": WIDTH, "height": HEIGHT, "palette": "bw"}
        design = {"display": display, "items": [self.BOX]}
        file = {"format": FILE_FORMAT, "version": 1, "dashboard": design}
        installation = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)

        result = prepare_import(file, "advanced", display, Choices(), installation)

        assert result["content"]["items"][0]["children"][0]["layoutRules"] == GRID


def test_validation_never_changes_the_items() -> None:
    items = [container([primitive_item()], layoutRules={**FLEX, "padding": [1, 2]})]
    before = deepcopy(items)

    tree(items)

    assert json.dumps(items) == json.dumps(before)
