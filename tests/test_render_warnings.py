"""The hints about content that does not fit, as the editor receives them."""

from __future__ import annotations

import asyncio
import threading
from copy import deepcopy
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio import compiler
from custom_components.opendisplay_studio.compiler import (
    CompiledDashboard,
    async_compile_dashboard,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.render_warnings import (
    Shortage,
    shortages_by_item,
)
from custom_components.opendisplay_studio.sdk import compose
from custom_components.opendisplay_studio.sdk.layout_overflow import (
    render_with_overflows,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from scripts.widget_devkit.scenario import context_for

from .test_items import container, dashboard, text
from .test_widgets import HELLO_MANIFEST, package, widget_item
from .widgets.test_catalog import STATES

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

# Larger than the minimum of 100 x 50, so that only the content matters.
ROOMY = {"x": 20, "y": 20, "width": 200, "height": 100}

RENDERER = """
from opendisplay_studio.sdk import compose, text


def bar(**size):
    return {{"type": "column", "background": "black", "children": [], **size}}


def column(*heights):
    return {{"type": "column", "children": [bar(h=height) for height in heights]}}


def row(*widths):
    return {{"type": "row", "children": [bar(w=width) for width in widths]}}


def render(context):
    {body}


RENDERER = render
"""


@pytest.fixture
def compiled_widget(
    hass: HomeAssistant, tmp_path: Path
) -> Callable[..., Coroutine[Any, Any, CompiledDashboard]]:
    """Compile a dashboard with one widget whose renderer has the given body."""

    async def compile_body(
        body: str, frame: dict[str, int] | None = None, **item: Any
    ) -> CompiledDashboard:
        package(
            tmp_path,
            "hello",
            HELLO_MANIFEST.format(widget_id="hello"),
            RENDERER.format(body=body),
        )
        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
        assert registry.errors == []
        placed = {**widget_item("hello", frame=frame or ROOMY), "name": "Weather"}
        placed.update(item)
        if "layoutRules" in placed:
            placed = container("row", [placed], layoutRules={"display": "flex"})
        value = validate_dashboard(dashboard([placed]), registry)
        return await async_compile_dashboard(hass, value, registry)

    return compile_body


def sent(compiled: CompiledDashboard) -> list[dict[str, Any]]:
    return [warning.as_dict() for warning in compiled.warnings]


def hint(
    code: str, axis: str, available: int, required: int, name: str = "Weather"
) -> dict[str, Any]:
    return {
        "code": code,
        "itemId": "w",
        "itemName": name,
        "axis": axis,
        "available": available,
        "required": required,
        "excess": required - available,
    }


class TestContentThatDoesNotFit:
    async def test_the_hint_names_the_item_the_axis_and_the_pixels(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget("return compose(context, column(90, 50))")

        assert sent(compiled) == [hint("content_overflow", "height", 100, 140)]

    async def test_content_is_checked_inside_an_automatic_container(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "return compose(context, column(90, 50))", layoutRules={"h": 90}
        )

        assert sent(compiled) == [hint("content_overflow", "height", 90, 140)]

    async def test_content_that_fits_gives_no_hint(self, compiled_widget: Any) -> None:
        compiled = await compiled_widget("return compose(context, column(50, 50))")

        assert compiled.warnings == []

    @pytest.mark.parametrize(("height", "hints"), [(53, 0), (54, 1)])
    async def test_a_few_pixels_of_the_padding_give_no_hint(
        self, compiled_widget: Any, height: int, hints: int
    ) -> None:
        compiled = await compiled_widget(
            f"return compose(context, column(50, {height}))"
        )

        assert len(compiled.warnings) == hints

    async def test_each_axis_has_one_hint_for_its_largest_shortage(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "return compose(context, {'type': 'stack', 'children': ["
            "column(90, 50), row(150, 90), row(150, 100), column(90, 30)]})"
        )

        assert sent(compiled) == [
            hint("content_overflow", "width", 200, 250),
            hint("content_overflow", "height", 100, 140),
        ]

    @pytest.mark.parametrize(
        "kept",
        [
            "compose(context, column(50, 50))",
            "[dict(e) for e in compose(context, column(50, 50))]",
            "[dict(e) for e in fitting]",
            "[{**e, 'fill': 'red'} for e in fitting]",
            "[*[{**e, 'y_end': e['y_end'] - 1} for e in fitting], fitting[0]]",
            "[text('Too small', x=context.box.x, y=context.box.y)]",
            "[]",
        ],
    )
    async def test_a_layout_that_was_tried_and_not_drawn_gives_no_hint(
        self, compiled_widget: Any, kept: str
    ) -> None:
        compiled = await compiled_widget(
            "fitting = compose(context, column(90))\n"
            "    compose(context, column(90, 50))\n"
            f"    return {kept}"
        )

        assert compiled.warnings == []

    async def test_every_layout_that_is_drawn_counts(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "return [*compose(context, column(90, 50)),"
            " *compose(context, column(50, 50))]"
        )

        assert sent(compiled) == [hint("content_overflow", "height", 100, 140)]

    @pytest.mark.parametrize(
        "drawn",
        [
            "[dict(e) for e in large]",
            "[{**e, 'fill': 'red', 'outline': 'red'} for e in large]",
            "[dict(e) for e in [*large, *small]]",
            "[*[dict(e) for e in large], *small]",
            "[*[dict(e) for e in large], text('Hi', x=30, y=30)]",
        ],
    )
    async def test_elements_that_the_renderer_copied_still_count(
        self, compiled_widget: Any, drawn: str
    ) -> None:
        compiled = await compiled_widget(
            "large = compose(context, column(90, 50))\n"
            "    small = compose(context, column(20))\n"
            f"    return {drawn}"
        )

        assert sent(compiled) == [hint("content_overflow", "height", 100, 140)]

    async def test_a_chosen_font_changes_nothing(self, compiled_widget: Any) -> None:
        compiled = await compiled_widget(
            "context.options['font'] = 'rbm.ttf'\n"
            "    return compose(context, [text('Hi', x=0, y=0), column(90, 50)])"
        )

        assert sent(compiled) == [hint("content_overflow", "height", 100, 140)]

    async def test_rows_left_out_on_purpose_give_no_hint(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "return compose(context, {'type': 'list',"
            " 'items': [column(40) for _ in range(9)]})"
        )

        assert len(compiled.elements) < 9
        assert compiled.warnings == []

    @pytest.mark.parametrize("limit", ["'clamp': 1", "'truncate': True"])
    async def test_text_shortened_on_purpose_gives_no_hint(
        self, compiled_widget: Any, limit: str
    ) -> None:
        compiled = await compiled_widget(
            "return compose(context, {'type': 'column', 'children': ["
            f"{{'type': 'text', 'value': 'long ' * 40, 'size': 20, {limit}}}]}})"
        )

        assert len(compiled.elements) == 1
        assert compiled.warnings == []

    async def test_a_hidden_widget_gives_no_hint(self, compiled_widget: Any) -> None:
        compiled = await compiled_widget(
            "return compose(context, column(90, 50))", hidden=True
        )

        assert compiled.warnings == []

    async def test_renders_at_the_same_time_keep_their_own_hints(self) -> None:
        """Both renderers are in the middle of their work when the other one reports."""
        both_composed = threading.Barrier(2, timeout=10)
        hello = context_for(
            DEFAULT_REGISTRY,
            "battery",
            deepcopy(STATES["battery"]["charged"]),
            (100, 100),
        )

        def renderer(height: int) -> Callable[[Any], list[dict[str, Any]]]:
            def render(context: Any) -> list[dict[str, Any]]:
                bar = {"type": "rectangle", "fill": "black", "h": height}
                elements = compose(context, {"type": "column", "children": [bar]})
                both_composed.wait()
                return elements

            return render

        results = await asyncio.gather(
            asyncio.to_thread(render_with_overflows, renderer(140), hello),
            asyncio.to_thread(render_with_overflows, renderer(170), hello),
        )

        assert [
            [overflow.required for overflow in overflows] for _, overflows in results
        ] == [[140], [170]]


class TestSmallerThanItsMinimum:
    async def test_the_hint_names_the_axis_and_the_minimum(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget("return []", {**ROOMY, "height": 40})

        assert sent(compiled) == [hint("below_minimum_size", "height", 40, 50)]

    async def test_a_widget_of_its_minimum_size_gives_no_hint(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "return []", {**ROOMY, "width": 100, "height": 50}
        )

        assert compiled.warnings == []

    @pytest.mark.parametrize(
        ("content", "expected"),
        [
            (45, hint("below_minimum_size", "height", 40, 50)),
            (90, hint("content_overflow", "height", 40, 90)),
        ],
    )
    async def test_only_the_larger_shortage_of_an_axis_is_shown(
        self, compiled_widget: Any, content: int, expected: dict[str, Any]
    ) -> None:
        compiled = await compiled_widget(
            f"return compose(context, column({content}))", {**ROOMY, "height": 40}
        )

        assert sent(compiled) == [expected]

    async def test_a_small_region_of_a_basic_dashboard_gives_the_hint(
        self, hass: HomeAssistant
    ) -> None:
        value = dashboard([{**widget_item("calendar"), "region": "r"}])
        value["mode"] = "basic"
        value["layout"] = {
            "columns": 12,
            "rows": 12,
            "gap": 0,
            "regions": [
                {"id": "r", "column": 0, "row": 0, "columnSpan": 1, "rowSpan": 1},
                {"id": "right", "column": 1, "row": 0, "columnSpan": 11, "rowSpan": 1},
                {"id": "below", "column": 0, "row": 1, "columnSpan": 12, "rowSpan": 11},
            ],
        }

        compiled = await async_compile_dashboard(
            hass, validate_dashboard(value, DEFAULT_REGISTRY), DEFAULT_REGISTRY
        )

        assert {(w.code, w.shortage.axis) for w in compiled.warnings if w.shortage} == {
            ("below_minimum_size", "width"),
            ("below_minimum_size", "height"),
        }


DROPPED = {"code": "elements_dropped", "itemId": "w", "itemName": "Weather"}


class TestElementsOutsideTheFrame:
    async def test_it_is_said_when_nothing_else_tells(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget("return [text('Hi', x=0, y=0)]")

        assert compiled.elements == []
        assert sent(compiled) == [DROPPED]

    async def test_it_is_not_repeated_on_the_axis_of_a_hint(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget("return compose(context, column(110, 50))")

        assert len(compiled.elements) == 1
        assert sent(compiled) == [
            {**hint("content_overflow", "height", 100, 160), "partsDropped": True}
        ]

    async def test_it_is_said_beside_a_hint_for_the_other_axis(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "x, y = context.box.x - 9, context.box.y\n"
            "    return [*compose(context, column(90, 50)), text('Hi', x=x, y=y)]"
        )

        assert sent(compiled) == [
            hint("content_overflow", "height", 100, 140),
            DROPPED,
        ]

    async def test_it_is_said_beside_a_hint_about_the_minimum_only(
        self, compiled_widget: Any
    ) -> None:
        compiled = await compiled_widget(
            "return [text('Hi', x=context.box.x, y=0)]", {**ROOMY, "height": 40}
        )

        assert sent(compiled) == [
            hint("below_minimum_size", "height", 40, 50),
            DROPPED,
        ]


@pytest.mark.parametrize(("seconds", "codes"), [(0.2, []), (0.201, ["widget_slow"])])
async def test_a_widget_that_takes_too_long_gives_a_warning(
    compiled_widget: Any,
    monkeypatch: pytest.MonkeyPatch,
    seconds: float,
    codes: list[str],
) -> None:
    """Only the clock of the test goes on, so a busy computer changes nothing."""
    now = 0.0

    def render_slowly(*arguments: Any) -> Any:
        nonlocal now
        now += seconds
        return render_with_overflows(*arguments)

    monkeypatch.setattr(compiler, "RENDER_BUDGET_SECONDS", 0.2)
    monkeypatch.setattr(compiler, "monotonic", lambda: now)
    monkeypatch.setattr(compiler, "render_with_overflows", render_slowly)

    compiled = await compiled_widget("return compose(context, column(90))")

    about = {"itemId": "w", "itemName": "Weather", "budget": 200}
    assert sent(compiled) == [{"code": code, **about} for code in codes]


async def test_an_element_placed_over_an_edge_gives_no_hint(
    hass: HomeAssistant,
) -> None:
    items = [
        text("beyond the display", x=790, y=470, size=60),
        container("c", [text("beyond the container", x=190, y=110, size=60)]),
        widget_item(
            "sensor-card", frame={"x": -50, "y": 450, "width": 260, "height": 140}
        ),
    ]

    value = validate_dashboard(dashboard(items), DEFAULT_REGISTRY)
    compiled = await async_compile_dashboard(hass, value, DEFAULT_REGISTRY)

    assert compiled.warnings == []


def overflow(
    node_id: str | None, axis: str, required: int, available: int
) -> SimpleNamespace:
    """Return an overflow as odl-layout reports it."""
    return SimpleNamespace(
        node_id=node_id, axis=axis, required=required, available=available
    )


def test_layout_nodes_can_belong_to_different_items() -> None:
    items = {"left": "a", "right": "b", "inner": "b"}

    found = shortages_by_item(
        [
            overflow("left", "width", 60, 40),
            overflow("inner", "height", 90, 50),
            overflow("right", "height", 90, 60),
            overflow("right", "width", 43, 40),
            overflow(None, "height", 90, 60),
        ],
        items.get,
    )

    assert found == {
        "a": [Shortage("width", available=40, required=60)],
        "b": [Shortage("height", available=50, required=90)],
    }


async def test_an_invalid_layout_replaces_its_own_inklet_only(
    compiled_widget: Any,
) -> None:
    compiled = await compiled_widget(
        "return compose(context, {'type': 'column', 'w': 'wide', 'gap': 'x'})"
    )

    (warning,) = sent(compiled)
    assert warning["code"] == "widget_failed"
    assert warning["message"].startswith("LayoutError: ")


@pytest.fixture
def too_small() -> dict[str, Any]:
    frame = {"x": 0, "y": 0, "width": 60, "height": 30}
    item = {**widget_item("sensor-card", frame=frame), "name": "Weather"}
    return dashboard([item])


async def test_the_editor_receives_the_hint(call: Call, too_small: Any) -> None:
    response = await call("compose_preview", dashboard=too_small)

    warnings = response["result"]["warnings"]
    assert {warning["itemName"] for warning in warnings} == {"Weather"}
    assert {warning["code"] for warning in warnings} <= {
        "below_minimum_size",
        "content_overflow",
    }


async def test_a_dashboard_with_hints_is_sent(
    hass: HomeAssistant, call: Call, studio: OpenDisplayStudioData, too_small: Any
) -> None:
    calls: list[ServiceCall] = []

    async def upload(service_call: ServiceCall) -> None:
        calls.append(service_call)

    hass.services.async_register("opendisplay", "upload_image", upload)
    too_small["display"]["deviceId"] = "device-1"

    response = await call("send_to_device", dashboard=too_small)

    assert response["success"]
    assert len(calls) == 1
