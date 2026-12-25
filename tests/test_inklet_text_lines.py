"""An Inklet can return a text with several lines at every anchor."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest
import yaml  # type: ignore[import-untyped]

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    RenderedDashboard,
    async_render_dashboard,
    preview_margin,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)
from scripts.widget_devkit.scenario import (
    context_for,
    draw,
    picture_of,
    render_with_warnings,
)

from .test_items import dashboard
from .test_measure import ink_box
from .test_output_matches_preview import (
    picture,
    same_picture,
)
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from pathlib import Path

    from homeassistant.core import HomeAssistant
    from PIL import Image

    from custom_components.opendisplay_studio import OpenDisplayStudioData

pytestmark = pytest.mark.usefixtures("studio")

FRAME = {"x": 0, "y": 0, "width": 400, "height": 240}
X, Y = 170, 120
SIZE = 24
LINE_HEIGHT = 30
SHORT = "Bins"
LONG = "Bring the bins out tonight"

RENDERER = """
from opendisplay_studio.sdk import fit_exact_text, text


def render(context):
    return [{element}]


RENDERER = render
"""

SOURCE = """
sources:
  - key: readings
    label: Readings
    required: true
    selector: {entity: {}}
    data: entity_state
"""

EXAMPLE = """
reading:
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources: {readings: [{id: sensor.example}]}
  data: {readings: ["One\\nTwo"]}
"""


def registry_with(root: Path, element: str, manifest: str = "") -> WidgetRegistry:
    """Return the widgets with one more, which draws the Python code `element`."""
    package(
        root,
        "note",
        HELLO_MANIFEST.format(widget_id="note") + manifest,
        RENDERER.format(element=element),
    )
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, root)
    assert registry.errors == []
    return registry


def validated(registry: WidgetRegistry) -> dict[str, Any]:
    return validate_dashboard(
        dashboard([widget_item("note", frame=FRAME, item_id="note")]), registry
    )


async def rendered(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    root: Path,
    element: str,
) -> RenderedDashboard:
    studio.widgets = registry_with(root, element)
    return await async_render_dashboard(
        hass, validated(studio.widgets), for_device=False, with_margin=True
    )


def in_the_frame(result: RenderedDashboard) -> Image.Image:
    """Return what the editor shows of the Inklet, without the margin around it."""
    margin = preview_margin(dashboard([])["display"])
    right, bottom = margin + FRAME["width"], margin + FRAME["height"]
    return picture(result.picture.png).crop((margin, margin, right, bottom))


async def on_the_display(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> Image.Image:
    """Return what a display gets of the Inklet."""
    result = await async_render_dashboard(
        hass, validated(studio.widgets), for_device=True
    )
    size = (FRAME["width"], FRAME["height"])
    return picture(result.picture.png).crop((0, 0, *size))


def messages(result: RenderedDashboard) -> list[str]:
    return [str(warning.as_dict()["message"]) for warning in result.compiled.warnings]


@pytest.mark.parametrize("anchor", ["lt", "mt", "rt", "lb", "mb", "rb"])
@pytest.mark.parametrize(
    "fields",
    ["'One\\nTwo'", f"{LONG!r}, max_width=100", f"'One\\n{LONG}', max_width=100"],
    ids=["line break", "wrapped", "both"],
)
async def test_several_lines_are_drawn_from_the_given_place(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    tmp_path: Path,
    fields: str,
    anchor: str,
) -> None:
    element = f"text({fields}, x={X}, y={Y}, size={SIZE}, anchor={anchor!r})"

    result = await rendered(hass, studio, tmp_path, element)

    assert messages(result) == []
    (in_code,) = yaml.safe_load(result.compiled.yaml)
    assert in_code["exact_layout"] is True
    shown = in_the_frame(result)
    assert same_picture(shown, await on_the_display(hass, studio))
    left, top, right, bottom = ink_box(shown)
    assert bottom - top > LINE_HEIGHT
    starts = {"t": (top, bottom), "b": (240 - bottom, 240 - top)}[anchor[1]]
    assert Y <= starts[0] < Y + 12
    assert starts[1] > Y + LINE_HEIGHT
    middle = {"l": left, "m": (left + right) / 2, "r": right}[anchor[0]]
    assert middle == pytest.approx(X, abs=3)


@pytest.mark.parametrize(
    "fields",
    [
        {},
        {"size": 20.9},
        {"size": "20"},
        {"value": LONG, "max_width": 100.5},
        {"value": ["One Two"], "max_width": 50},
    ],
)
async def test_fields_mean_the_same_as_in_a_text_with_one_line(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    tmp_path: Path,
    fields: dict[str, Any],
) -> None:
    element = {"type": "text", "value": "One\nTwo", "x": X, "y": Y, "anchor": "lt"}
    value = str(fields.get("value", element["value"]))
    explicit = {**element, "size": 20, **fields, "value": value}
    numbers = explicit.keys() & {"size", "max_width"}
    explicit.update({key: int(explicit[key]) for key in numbers})

    short = await rendered(
        hass, studio, tmp_path / "short", repr({**element, **fields})
    )
    long = await rendered(hass, studio, tmp_path / "long", repr(explicit))

    assert messages(short) == messages(long) == []
    assert short.picture.png == long.picture.png


async def test_each_line_is_shortened_by_itself(
    hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    element = f"text('One\\n{LONG}', x={X}, y={Y}, max_width=100, truncate=True)"

    result = await rendered(hass, studio, tmp_path, element)

    assert messages(result) == []
    _, top, _, bottom = ink_box(picture(result.picture.png))
    assert LINE_HEIGHT < bottom - top < 2 * LINE_HEIGHT


@pytest.mark.parametrize(
    "fields",
    [
        {"value": SHORT, "max_width": 100},
        {"value": "One\nTwo", "max_width": 100},
        {"value": SHORT, "max_width": "50%"},
        {"value": SHORT, "size": "10%", "max_width": 100},
        {"value": 5, "max_width": 100},
        {"value": LONG, "max_width": 100, "truncate": True},
        {"value": "One\nTwo", "anchor": "la"},
        {"value": "One\nTwo", "anchor": None},
        {"value": "[red]One[/red]\nTwo", "parse_colors": True},
        {"value": "One\nTwo", "visible": False, "font": "../secret.ttf"},
    ],
)
async def test_what_the_renderer_can_draw_stays_as_it_is(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    tmp_path: Path,
    fields: dict[str, Any],
) -> None:
    element = {"type": "text", "x": X, "y": Y, "anchor": "lt", **fields}

    result = await rendered(hass, studio, tmp_path, repr(element))

    assert messages(result) == []
    assert result.compiled.elements == [element]


async def test_a_text_without_a_place_of_its_own_is_drawn_below_the_last_one(
    hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    element = {"type": "text", "value": SHORT, "x": X, "max_width": 100}

    result = await rendered(hass, studio, tmp_path, repr(element))

    assert messages(result) == []
    assert result.compiled.elements == [element]


async def test_a_text_that_was_fitted_already_stays_as_it_is(
    hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    fields = f"{LONG!r}, x={X}, y={Y}, size=40"
    element = (
        f"fit_exact_text(text({fields}), width=100, height=90, min_size=9).element"
    )

    result = await rendered(hass, studio, tmp_path, element)

    assert messages(result) == []
    (drawn,) = result.compiled.elements
    assert drawn["size"] < 40
    _, elements = await draw(devkit_context(studio.widgets), devkit_renderer(studio))
    assert elements == [drawn]


@pytest.mark.parametrize(
    ("fields", "message"),
    [
        ({"value": LONG, "max_width": "10%"}, "anchor not supported"),
        ({"value": "One\nTwo", "size": "10%"}, "anchor not supported"),
        ({"value": "One\nTwo", "anchor": "l"}, "anchor must be"),
        ({"value": "One\nTwo", "anchor": 5}, ""),
        ({"value": "One\nTwo", "size": 0}, "font size must be greater than 0"),
        ({"value": "One\nTwo", "font": "../secret.ttf"}, "secret.ttf"),
        ({"value": "One\nTwo", "font": "gone.ttf"}, "gone.ttf"),
        ({"value": LONG, "max_width": 100, "font": "gone.ttf"}, "gone.ttf"),
    ],
)
async def test_what_cannot_be_measured_fails_as_before(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    tmp_path: Path,
    fields: dict[str, Any],
    message: str,
) -> None:
    element = {"type": "text", "x": X, "y": Y, "anchor": "lt", **fields}

    result = await rendered(hass, studio, tmp_path, repr(element))

    (warning,) = result.compiled.warnings
    assert warning.code == "widget_failed"
    assert message in messages(result)[0]
    # The renderer refused it, and not the measuring of Studio before.
    assert result.compiled.elements == [element]


def devkit_context(registry: WidgetRegistry) -> Any:
    state = {
        "language": "en",
        "now": "2026-09-30T08:30:00+02:00",
        "options": {},
        "sources": {},
        "data": {},
    }
    return context_for(registry, "note", state, (FRAME["width"], FRAME["height"]))


def devkit_renderer(studio: OpenDisplayStudioData) -> Any:
    return studio.widgets.renderer("note")


async def test_the_devkit_draws_the_same_lines_as_studio(
    hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    studio.widgets = registry_with(
        tmp_path, f"text({LONG!r}, x={X}, y={Y}, max_width=100)"
    )
    shown = await on_the_display(hass, studio)
    context = devkit_context(studio.widgets)
    renderer = devkit_renderer(studio)
    size = (FRAME["width"], FRAME["height"])

    drawn, _ = await draw(context, renderer)
    minimum = {"width": 100, "height": 50}
    elements, warnings = render_with_warnings(context, renderer, "note", minimum)

    assert warnings == []
    assert same_picture(drawn, shown)
    assert same_picture(await picture_of(context, elements, size), drawn)


async def test_example_data_can_have_several_lines(
    hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    element = "text((context.data['readings'] or ['Choose'])[0], x=0, y=0)"
    registry_with(tmp_path, element, SOURCE)
    (tmp_path / "note" / "states.yml").write_text(EXAMPLE, encoding="utf-8")
    studio.widgets = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

    result = await async_render_dashboard(
        hass, validated(studio.widgets), for_device=False, examples=True
    )

    assert list(result.compiled.example_messages) == ["note"]
    (drawn,) = result.compiled.elements
    assert drawn["value"] == "One\nTwo"
    _, top, _, bottom = ink_box(picture(result.picture.png))
    assert bottom - top > 20
