"""
The main dashboard of community mockup 02, built as a user would build it (R 9.13h).

It is a file that can be imported. `home.json` has what its entities say. The picture
shows both, so it is the acceptance of all steps of 9.13. To write it again on Linux, in
the environment of `scripts.dev_environment`, run this file with `UPDATE_GOLDEN=1`.
"""

from __future__ import annotations

import json
import os
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

import pytest
from homeassistant.core import ServiceCall, SupportsResponse
from PIL import Image

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.dashboard_files import export_group_file
from custom_components.opendisplay_studio.dashboard_import import (
    Installation,
    prepare_new,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.items import every_item
from custom_components.opendisplay_studio.measure import use_font_directories
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
)
from scripts.community_landscape import LANDSCAPE_FILE, draw_landscape
from scripts.render_comparison.compare import marked_picture
from scripts.render_comparison.report import side_by_side
from scripts.widget_devkit.scenario import load_registry

from .test_output_matches_preview import same_picture
from .test_reliability import preview, saved_picture, sent_picture

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Item = dict[str, Any]

FOLDER: Final = Path(__file__).parent / "fixtures" / "community_dashboard"
GOLDEN: Final = FOLDER / "picture.png"
CATALOG: Final = load_registry(BUILTIN_WIDGET_DIRECTORY)
STATUS_CARDS: Final = ("light", "climate", "door", "energy")
# Black, white, red and yellow, as in the mockup.
DISPLAY_COLORS: Final = {(0, 0, 0), (255, 255, 255), (255, 0, 0), (255, 255, 0)}


def read(name: str) -> dict[str, Any]:
    content: dict[str, Any] = json.loads((FOLDER / name).read_text("utf-8"))
    return content


@pytest.fixture
def design() -> dict[str, Any]:
    """Return the dashboard as an import of its file gives it."""
    here = Installation(CATALOG, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
    prepared = prepare_new(read("dashboard.json"), here)
    assert prepared["report"]["missingWidgets"] == []
    return {**prepared["design"], "schemaVersion": 1, "status": "ready"}


def store_landscape(hass: HomeAssistant) -> None:
    """Put the background where a dashboard finds it as `/local/landscape.png`."""
    pictures = Path(hass.config.path("www"))
    pictures.mkdir(exist_ok=True)
    (pictures / LANDSCAPE_FILE.name).write_bytes(LANDSCAPE_FILE.read_bytes())
    hass.config.allowlist_external_dirs = {str(pictures)}


@pytest.fixture
async def home(
    hass: HomeAssistant, studio: OpenDisplayStudioData, freezer: FrozenDateTimeFactory
) -> AsyncIterator[None]:
    """Make Home Assistant say what `home.json` has."""
    use_font_directories(studio.fonts.directories)
    said = read("home.json")
    freezer.move_to(said["now"])
    await hass.config.async_set_time_zone("UTC")
    for entity_id, state in said["states"].items():
        hass.states.async_set(entity_id, state["state"], state["attributes"])
    store_landscape(hass)

    def serve(domain: str, action: str, key: str) -> None:
        async def answer(call: ServiceCall) -> dict[str, Any]:
            entity_id = call.data["entity_id"]
            return {entity_id: {key: said[key][entity_id]}}

        hass.services.async_register(
            domain, action, answer, supports_response=SupportsResponse.ONLY
        )

    serve("weather", "get_forecasts", "forecast")
    serve("calendar", "get_events", "events")
    yield
    use_font_directories([])


def named(design: dict[str, Any], item_id: str) -> Item:
    [found] = [item for item in every_item(design["items"]) if item["id"] == item_id]
    return found


def structure(item: Item) -> Item:
    """Return an item without what a user changes in a copy."""
    kept = deepcopy(item)
    for child in every_item([kept]):
        for key in ("id", "name", "expressions"):
            child.pop(key, None)
        if child["kind"] == "widget":
            del child["widget"]["sources"], child["widget"]["options"]
        elif child["kind"] == "primitive":
            for key in ("value", "fill", "color"):
                child["primitive"].pop(key, None)
    del kept["x"], kept["y"]
    return kept


def test_it_has_only_catalog_inklets_primitives_and_containers(
    design: dict[str, Any],
) -> None:
    items = list(every_item(design["items"]))

    inklets = {item["widget"]["type"] for item in items if item["kind"] == "widget"}
    assert inklets == {"clock", "hero-weather", "sensor-card", "agenda"}
    assert inklets <= set(CATALOG.widget_types)
    images = [
        item for item in items if item.get("primitive", {}).get("type") == "dlimg"
    ]
    assert len(images) == 1
    display = design["display"]
    assert (display["width"], display["height"]) == (800, 480)


@pytest.mark.usefixtures("home")
async def test_the_four_cards_come_from_one_template(
    design: dict[str, Any], call: Call
) -> None:
    first, *others = [named(design, item_id) for item_id in STATUS_CARDS]
    file = export_group_file({**design, "items": [first]})

    saved = await call("save_group_template", name="Status card", file=file)

    template_id = saved["result"]["template"]["id"]
    kept = await call("get_group_template", template_id=template_id)
    inserted = await call(
        "prepare_group", file=kept["result"]["file"], display=design["display"]
    )
    group = inserted["result"]["group"]
    assert inserted["result"]["adjusted"] is False
    for card in (first, *others):
        assert structure(card) == structure(group)


@pytest.mark.usefixtures("home")
async def test_it_looks_as_the_mockup_asks_and_has_no_warning(
    hass: HomeAssistant, call: Call, design: dict[str, Any], tmp_path: Path
) -> None:
    drawn, warnings = await preview(hass, call, design)

    assert warnings == []
    assert {color for _, color in drawn.getcolors() or []} == DISPLAY_COLORS
    if os.environ.get("UPDATE_GOLDEN"):
        drawn.save(GOLDEN, optimize=True)
    with Image.open(GOLDEN) as file:
        expected = file.convert("RGB")
    if not same_picture(expected, drawn):
        # The workflow keeps this picture of a failed run.
        comparison = tmp_path / "golden-community-dashboard.png"
        marked = marked_picture(expected, drawn)
        side_by_side([expected, drawn, marked]).save(comparison)
        pytest.fail(f"The dashboard looks different, see {comparison}")


@pytest.mark.usefixtures("home")
@pytest.mark.parametrize(
    ("state", "attributes", "shown"),
    [
        ("on", {"brightness": 204}, "Brightness 80%"),
        ("on", {"brightness": None}, "Not dimmable"),
        ("on", {}, "Not dimmable"),
        ("off", {"brightness": None}, "Switched off"),
        ("off", {}, "Switched off"),
        ("unavailable", {}, "No answer"),
    ],
)
async def test_the_card_of_the_light_is_right_in_every_state(
    hass: HomeAssistant,
    design: dict[str, Any],
    state: str,
    attributes: dict[str, Any],
    shown: str,
) -> None:
    hass.states.async_set("light.main", state, attributes)

    checked = validate_dashboard(design, CATALOG)
    compiled = await async_compile_dashboard(hass, checked, CATALOG)

    assert compiled.warnings == []
    elements = compiled.elements
    texts = [element["value"] for element in elements if element["type"] == "text"]
    assert shown in texts
    assert not [text for text in texts if "None" in text]
    discs = [element["fill"] for element in elements if element["type"] == "circle"]
    assert discs.count("yellow") == (state == "on")


@pytest.mark.usefixtures("home")
async def test_a_display_gets_what_the_editor_shows(
    hass: HomeAssistant, call: Call, design: dict[str, Any]
) -> None:
    shown, _ = await preview(hass, call, design)

    assert same_picture(shown, await saved_picture(hass, design))
    on_device = {**design, "display": {**design["display"], "deviceId": "device-1"}}
    assert same_picture(shown, await sent_picture(hass, call, on_device))


def test_the_landscape_is_the_one_that_the_script_draws() -> None:
    with Image.open(LANDSCAPE_FILE) as kept:
        assert kept.tobytes() == draw_landscape().tobytes()
