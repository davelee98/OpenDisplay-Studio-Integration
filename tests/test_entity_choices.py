"""An import asks for the user's own entities and applies them to the whole file."""

from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.template import Template
from pytest_homeassistant_custom_component.common import MockConfigEntry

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
from custom_components.opendisplay_studio.entity_choices import (
    MAX_ENTITIES,
    MAX_TEMPLATE_TEXT,
)
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.home_entities import HomeEntities
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.source_slots import MAX_SLOTS
from custom_components.opendisplay_studio.template_entities import TemplateReader
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.web_addresses import address_id
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)

from .test_dashboard_file_versions import stored_file, with_items
from .test_items import text
from .test_widgets import package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Import = Callable[..., dict[str, Any]]

SHARED = json.loads(
    (Path(__file__).parent / "fixtures" / "entity_choices.json").read_text("utf-8")
)
DISPLAY = {"width": 400, "height": 300, "palette": "bw"}
WEATHER_SLOT = {
    "id": "weather",
    "label": "Weather",
    "fills": [{"item": "w", "source": "weather"}],
}
TEMPERATURE = {"entity": {"filter": {"device_class": "temperature"}}}

PANEL_MANIFEST = """\
api: 1
id: panel
name: Panel
version: 1.0.0
description: Shows things.
icon: mdi:home
layout:
  defaultSize: { width: 200, height: 100 }
  minSize: { width: 100, height: 50 }
sources:
  - key: lamps
    label: Lamps
    selector:
      entity:
        multiple: true
        filter:
          - domain: light
            supported_features: [light.LightEntityFeature.EFFECT]
          - domain: switch
            device_class: outlet
    max: 3
    perSource:
      - key: power
        label: Power
        selector: {entity: {domain: sensor, device_class: power}}
  - key: rooms
    label: Rooms
    selector: {area: {}}
options:
  - section: More
    fields:
      - key: list
        label: To-do list
        selector: {entity: {filter: {integration: local_todo}}}
        default: todo.shopping
      - key: people
        label: People
        selector: {entity: {filter: {domain: person}, multiple: true}}
        default: []
      - key: future
        label: Future
        selector: {entity: {filter: {from_a_later_version: true}}}
        default: ""
"""
PANEL_RENDERER = "def render(context):\n    return []\n\nRENDERER = render\n"


HALL = "{{ states('sensor.hall') }}"


def templated(template: str, item_id: str = "t") -> dict[str, Any]:
    return {**text(item_id), "expressions": {"value": template}}


def with_slots(items: list[dict[str, Any]], *slots: dict[str, Any]) -> dict[str, Any]:
    return {**with_items("version-2-advanced", deepcopy(items)), "slots": list(slots)}


def asked(item: dict[str, Any], *addresses: str) -> dict[str, Any]:
    """Return how a question names an element that uses an entity."""
    return {"name": item["name"], "leftOutWith": [address_id(one) for one in addresses]}


def image(item_id: str, template: str, name: str) -> dict[str, Any]:
    primitive = {"type": "dlimg", "url": "/local/a.png", "x": 1, "y": 1}
    return {
        "id": item_id,
        "name": name,
        "kind": "primitive",
        "primitive": {**primitive, "xsize": 9, "ysize": 9},
        "expressions": {"url": template},
    }


def here(hass: HomeAssistant, registry: WidgetRegistry | None = None) -> Installation:
    return Installation(
        registry or DEFAULT_REGISTRY,
        DEFAULT_PRIMITIVES,
        BUNDLED_FONTS,
        HomeEntities(hass),
    )


def as_new(
    file: object,
    hass: HomeAssistant,
    choices: Choices,
    registry: WidgetRegistry | None = None,
) -> dict[str, Any]:
    result = prepare_new(file, here(hass, registry), choices)
    return {"items": result["design"]["items"], "entities": result["entities"]}


def as_replacement(
    file: object,
    hass: HomeAssistant,
    choices: Choices,
    registry: WidgetRegistry | None = None,
) -> dict[str, Any]:
    result = prepare_import(file, "advanced", DISPLAY, choices, here(hass, registry))
    return {"items": result["content"]["items"], "entities": result["entities"]}


def bindings(items: list[dict[str, Any]]) -> dict[str, Any]:
    """Return what each element gets its data from."""
    found: dict[str, Any] = {}
    for item in items:
        primitive = item.get("primitive", {})
        template = item.get("expressions", {}).get("value")
        series = [line["entity"] for line in primitive.get("data", [])]
        sources = item.get("widget", {}).get("sources")
        if sources is not None:
            sources = {
                key: [{"id": pick["id"]} for pick in picks]
                for key, picks in sources.items()
            }
        value = template or series or primitive.get("url")
        found[item["id"]] = value if sources is None else sources
        found.update(bindings(item.get("children", [])))
    return found


@pytest.fixture
def states(hass: HomeAssistant) -> None:
    for entity_id in SHARED["here"]:
        hass.states.async_set(entity_id, "1")


@pytest.fixture
def panel_here(tmp_path: Path) -> WidgetRegistry:
    package(tmp_path, "panel", PANEL_MANIFEST, PANEL_RENDERER)
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert not registry.errors
    return registry


@pytest.fixture
def shared_registry(tmp_path: Path) -> WidgetRegistry:
    """Return the built-in Inklets and those only the cases have."""
    head = PANEL_MANIFEST.partition("sources:")[0]
    for name, sources in SHARED["packages"].items():
        manifest = head.replace("id: panel", f"id: {name}")
        package(
            tmp_path,
            name,
            f"{manifest}sources: {json.dumps(sources)}\n",
            PANEL_RENDERER,
        )
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert not registry.errors
    return registry


def with_address_ids(found: dict[str, Any]) -> dict[str, Any]:
    """Return what a case expects; it has addresses where the backend has ids."""
    found = deepcopy(found)
    for question in [*found["entities"], *found["templates"]]:
        for user in question["usedBy"]:
            user["leftOutWith"] = [address_id(one) for one in user["leftOutWith"]]
    return found


@pytest.mark.parametrize("read", [as_new, as_replacement])
@pytest.mark.parametrize("case", SHARED["cases"], ids=lambda case: case["name"])
@pytest.mark.usefixtures("states")
async def test_the_cases_the_harness_shares(
    hass: HomeAssistant,
    case: dict[str, Any],
    read: Import,
    shared_registry: WidgetRegistry,
) -> None:
    file = with_slots(case["items"], *case.get("slots", []))
    choices = Choices(**case["choices"])
    if "error" in case:
        with pytest.raises(DashboardFileError) as raised:
            read(file, hass, choices, shared_registry)
        assert raised.value.code == case["error"]
        return

    if "found" in case:
        found = read(file, hass, Choices(), shared_registry)["entities"]
        assert found == with_address_ids(case["found"])
    items = read(file, hass, choices, shared_registry)["items"]
    assert bindings(items) == case["kept"]


def test_the_harness_knows_the_sources_of_the_built_in_widgets() -> None:
    for widget_type, sources in SHARED["installed"].items():
        manifest = DEFAULT_REGISTRY.definition(widget_type)["sources"]
        for source, known in zip(manifest, sources, strict=True):
            assert {key: source[key] for key in known} == known
    assert SHARED["limit"] == MAX_ENTITIES


class TestSelectors:
    """Everything a manifest can ask for is offered and checked."""

    @pytest.fixture
    def panel(self) -> dict[str, Any]:
        lamps = [{"id": "light.old", "power": "sensor.old"}]
        sources = {"lamps": lamps, "rooms": [{"id": "sensor.not_an_entity"}]}
        options = {"people": ["person.a", "person.b"], "future": "sensor.old_future"}
        item = widget_item("panel", sources=sources, options=options, item_id="p")
        return with_items("version-2-advanced", [item])

    @pytest.fixture
    def home(self, hass: HomeAssistant) -> None:
        def add(entity_id: str, **attributes: Any) -> None:
            hass.states.async_set(entity_id, "on", attributes)

        add("light.plain", supported_features=8)
        add("light.effects", supported_features=4 | 8)
        add("switch.plug", device_class="outlet")
        add("switch.wall", device_class="switch")
        add("sensor.power", device_class="power")
        add("sensor.energy", device_class="energy")
        add("person.ola")
        add("todo.mine")
        entry = MockConfigEntry(domain="local_todo")
        entry.add_to_hass(hass)

    def offered(self, result: dict[str, Any], entity_id: str) -> set[str]:
        entities = result["entities"]["entities"]
        [entry] = [entry for entry in entities if entry["id"] == entity_id]
        offers = [set(result["entities"]["offers"][place]) for place in entry["fits"]]
        return set.intersection(*offers)

    @pytest.mark.usefixtures("home")
    async def test_only_what_fits_is_offered(
        self,
        hass: HomeAssistant,
        panel: dict[str, Any],
        panel_here: WidgetRegistry,
    ) -> None:
        sources = {"todo.mine": {"domain": "local_todo"}}
        with patch(
            "custom_components.opendisplay_studio.home_entities.entity_sources",
            return_value=sources,
        ):
            result = prepare_new(panel, here(hass, panel_here))

        assert self.offered(result, "light.old") == {"light.effects", "switch.plug"}
        assert self.offered(result, "sensor.old") == {"sensor.power"}
        assert self.offered(result, "todo.shopping") == {"todo.mine"}
        assert self.offered(result, "person.a") == {"person.ola"}
        # Nobody can tell what fits a filter this version does not know.
        unknown = {
            entry["id"]: entry["fits"]
            for entry in result["entities"]["entities"]
            if entry["unknownFilter"]
        }
        assert unknown == {"sensor.old_future": []}
        ids = {entry["id"] for entry in result["entities"]["entities"]}
        assert "sensor.not_an_entity" not in ids
        # The room is one of the home the file was made in.
        assert result["entities"]["unclearWidgets"] == ["panel_1"]

    @pytest.mark.parametrize("sources", [{}, {"rooms": []}])
    async def test_a_widget_without_a_room_is_clear(
        self, hass: HomeAssistant, panel_here: WidgetRegistry, sources: dict[str, Any]
    ) -> None:
        item = widget_item("panel", sources=sources, item_id="p")
        file = with_items("version-2-advanced", [item])

        result = prepare_new(file, here(hass, panel_here))

        assert result["entities"]["unclearWidgets"] == []

    async def test_a_slot_with_a_filter_nobody_knows_is_not_filled(
        self, hass: HomeAssistant, shared_registry: WidgetRegistry
    ) -> None:
        fills = [{"item": "p", "source": "future"}]
        slot = {"id": "later", "label": "Later", "fills": fills}
        file = with_slots([widget_item("panel", item_id="p")], slot)
        installation = here(hass, shared_registry)

        [asked_slot] = prepare_new(file, installation)["entities"]["slots"]

        assert asked_slot["unknownFilter"]
        hass.states.async_set("sensor.a", "1")
        with pytest.raises(DashboardFileError) as raised:
            prepare_new(
                file,
                here(hass, shared_registry),
                Choices(slots={"later": ["sensor.a"]}),
            )
        assert raised.value.code == "entity_does_not_fit"

    @pytest.mark.usefixtures("home")
    async def test_options_and_fields_of_a_source_are_replaced(
        self,
        hass: HomeAssistant,
        panel: dict[str, Any],
        panel_here: WidgetRegistry,
    ) -> None:
        chosen = {
            "light.old": "light.effects",
            "sensor.old": "sensor.power",
            "person.b": "person.ola",
        }
        result = prepare_new(panel, here(hass, panel_here), Choices(entities=chosen))

        [item] = result["design"]["items"]
        assert item["widget"]["sources"]["lamps"] == [
            {"id": "light.effects", "power": "sensor.power"}
        ]
        assert item["widget"]["options"]["people"] == ["person.a", "person.ola"]
        assert item["widget"]["options"]["list"] == "todo.shopping"

    @pytest.mark.usefixtures("home")
    @pytest.mark.parametrize("chosen", ["light.plain", "switch.wall", "sensor.power"])
    async def test_what_does_not_fit_is_refused(
        self,
        hass: HomeAssistant,
        panel: dict[str, Any],
        panel_here: WidgetRegistry,
        chosen: str,
    ) -> None:
        with pytest.raises(DashboardFileError) as raised:
            prepare_new(
                panel,
                here(hass, panel_here),
                Choices(entities={"light.old": chosen}),
            )
        assert raised.value.code == "entity_does_not_fit"

    async def test_filters_on_the_device_of_an_entity(
        self, hass: HomeAssistant
    ) -> None:
        entry = MockConfigEntry(domain="hue")
        entry.add_to_hass(hass)
        device = dr.async_get(hass).async_get_or_create(
            config_entry_id=entry.entry_id,
            identifiers={("hue", "1")},
            manufacturer="Signify",
            model="Bulb",
        )
        registered = er.async_get(hass).async_get_or_create(
            "light", "hue", "1", device_id=device.id
        )
        hass.states.async_set(registered.entity_id, "on")
        hass.states.async_set("light.other", "on")
        home = HomeEntities(hass)

        def offered(**wanted: str) -> set[str]:
            state = hass.states.get(registered.entity_id)
            other = hass.states.get("light.other")
            assert state
            assert other
            return {
                one.entity_id
                for one in (state, other)
                if home.matches(one, {"device": wanted})
            }

        assert offered(integration="hue", manufacturer="Signify") == {
            registered.entity_id
        }
        assert offered(model="Lamp") == set()

    @pytest.mark.parametrize(
        ("capabilities", "fits"),
        [
            ({"hvac_modes": ["heat"]}, True),
            ({"hvac_modes": ["dry", "heat"]}, True),
            ({"hvac_modes": ["dry"]}, False),
            # A list within the list asks for all of it.
            ({"hvac_modes": [["heat", "cool"]]}, True),
            ({"hvac_modes": [["heat", "dry"]]}, False),
            ({"hvac_modes": [["heat", "dry"], "cool"]}, True),
            ({"hvac_modes": ["heat"], "mode": ["eco"]}, True),
            ({"hvac_modes": ["heat"], "mode": ["away"]}, False),
            ({"swing_modes": ["on"]}, False),
        ],
    )
    async def test_a_filter_on_what_an_entity_can_do(
        self, hass: HomeAssistant, capabilities: dict[str, Any], *, fits: bool
    ) -> None:
        attributes = {"hvac_modes": ["heat", "cool"], "mode": "eco"}
        hass.states.async_set("climate.hall", "heat", attributes)
        state = hass.states.get("climate.hall")
        assert state

        home = HomeEntities(hass)

        assert home.matches(state, {"capabilities": capabilities}) is fits

    async def test_a_filter_only_home_assistant_knows(
        self, hass: HomeAssistant
    ) -> None:
        hass.states.async_set("sensor.a", "1")
        home = HomeEntities(hass)
        for config in ({"filter": [{"later": "x"}]}, {"later": "x"}):
            with patch(
                "custom_components.opendisplay_studio.home_entities.checked_config",
                return_value=config,
            ):
                assert home.offered(config) is None

    async def test_included_and_excluded_entities(self, hass: HomeAssistant) -> None:
        for name in ("a", "b", "c"):
            hass.states.async_set(f"sensor.{name}", "1")
        home = HomeEntities(hass)

        assert home.offered({"include_entities": ["sensor.a", "sensor.x"]}) == {
            "sensor.a"
        }
        assert home.offered({"exclude_entities": ["sensor.a"]}) == {
            "sensor.b",
            "sensor.c",
        }


class TestSlots:
    """The named sources of a file made for others."""

    def weather(self, **widget: Any) -> dict[str, Any]:
        return widget_item("weather", **widget)

    @pytest.mark.parametrize(
        ("slots", "message"),
        [
            ("weather", "slots must be a list"),
            (["weather"], "slots[0] must have"),
            ([{**WEATHER_SLOT, "more": 1}], "slots[0] must have"),
            ([{**WEATHER_SLOT, "label": " "}], "slots[0].label"),
            ([{**WEATHER_SLOT, "id": 5}], "slots[0].id"),
            ([{**WEATHER_SLOT, "fills": []}], "slots[0].fills must name a source"),
            (
                [{**WEATHER_SLOT, "fills": [{"item": "x", "source": "weather"}]}],
                "slots[0].fills[0].item is not a widget",
            ),
            (
                [{**WEATHER_SLOT, "fills": [{"item": "w", "source": "x"}]}],
                "slots[0].fills[0].source is not a source",
            ),
            ([WEATHER_SLOT, WEATHER_SLOT], "slots[1].id is used twice"),
            ([WEATHER_SLOT, {**WEATHER_SLOT, "id": "b"}], "is filled twice"),
            ([WEATHER_SLOT] * (MAX_SLOTS + 1), "at most"),
        ],
    )
    async def test_a_slot_that_makes_no_sense_is_refused(
        self, hass: HomeAssistant, slots: Any, message: str
    ) -> None:
        file = {**with_items("version-2-advanced", [self.weather()]), "slots": slots}

        with pytest.raises(DashboardValidationError) as raised:
            prepare_new(file, here(hass))
        assert message in str(raised.value)

    @pytest.mark.parametrize(
        ("selector", "message"),
        [
            (None, " must have an entity with a filter and nothing else"),
            ({}, " must have an entity with a filter and nothing else"),
            ({"device": {}}, " must have an entity with a filter and nothing else"),
            ({"entity": {}}, " must have an entity with a filter and nothing else"),
            (
                {**TEMPERATURE, "device": {}},
                " must have an entity with a filter and nothing else",
            ),
            (
                {"entity": {**TEMPERATURE["entity"], "multiple": True}},
                " must have an entity with a filter and nothing else",
            ),
            (
                {"entity": {"filter": {}, "include_entities": ["sensor.a"]}},
                " must have an entity with a filter and nothing else",
            ),
            ({"entity": {"filter": []}}, ".entity.filter must have 1 to 10 filters"),
            ({"entity": {"filter": {}}}, ".entity.filter can only ask for"),
            ({"entity": {"filter": "sensor"}}, ".entity.filter can only ask for"),
            (
                {"entity": {"filter": {"integration": "zha"}}},
                ".entity.filter can only ask for",
            ),
            (
                {
                    "entity": {
                        "filter": {
                            "supported_features": ["light.LightEntityFeature.EFFECT"]
                        }
                    }
                },
                ".entity.filter can only ask for",
            ),
            (
                {"entity": {"filter": [TEMPERATURE["entity"]["filter"]] * 11}},
                ".entity.filter must have 1 to 10 filters",
            ),
            *(
                (
                    {"entity": {"filter": {key: wrong}}},
                    f".entity.filter.{key} must be a text of up to 64 characters",
                )
                for key in ("domain", "device_class", "unit_of_measurement")
                for wrong in (
                    None,
                    5,
                    "",
                    [],
                    [None],
                    ["door", " "],
                    ["door"] * 21,
                    "x" * 65,
                    ["x" * 65],
                )
            ),
        ],
    )
    async def test_a_selector_that_makes_no_sense_is_refused(
        self, hass: HomeAssistant, selector: Any, message: str
    ) -> None:
        slot = {**WEATHER_SLOT, "selector": selector}

        with pytest.raises(DashboardValidationError) as raised:
            prepare_new(with_slots([self.weather()], slot), here(hass))
        assert f"slots[0].selector{message}" in str(raised.value)

    async def test_a_selector_at_every_limit(self, hass: HomeAssistant) -> None:
        full = [{"domain": ["x" * 64] * 20}] * 9 + [{"domain": "weather"}]
        slot = {**WEATHER_SLOT, "selector": {"entity": {"filter": full}}}
        hass.states.async_set("weather.home", "sunny")
        hass.states.async_set("sensor.hall", "1")

        questions = prepare_new(with_slots([self.weather()], slot), here(hass))

        assert questions["entities"]["offers"] == [["weather.home"]]

    async def test_an_answer_fits_the_selector_and_the_sources(
        self, hass: HomeAssistant
    ) -> None:
        """The Inklet asks for batteries and the slot for sensors: both count."""
        for entity_id, device_class in (
            ("sensor.phone", "battery"),
            ("sensor.power", "power"),
            ("binary_sensor.door", "battery"),
        ):
            hass.states.async_set(entity_id, "1", {"device_class": device_class})
        slot = {
            "id": "batteries",
            "label": "Batteries",
            "fills": [{"item": "w", "source": "entities"}],
        }
        asks = {**slot, "selector": {"entity": {"filter": {"domain": "sensor"}}}}
        items = [widget_item("battery-overview")]

        def answer(entity_id: str, asked: dict[str, Any]) -> dict[str, Any]:
            choices = Choices(slots={"batteries": [entity_id]})
            return prepare_new(with_slots(items, asked), here(hass), choices)

        report = answer("sensor.phone", asks)["entities"]

        fits = [set(report["offers"][n]) for n in report["slots"][0]["fits"]]
        assert set.intersection(*fits) == {"sensor.phone"}
        for wrong in ("sensor.power", "binary_sensor.door"):
            with pytest.raises(DashboardFileError) as raised:
                answer(wrong, asks)
            assert raised.value.code == "entity_does_not_fit"
        # Without a selector of its own, the slot takes what the Inklet does.
        assert answer("binary_sensor.door", slot)

    async def test_a_source_of_a_slot_is_empty_in_the_file(
        self, hass: HomeAssistant
    ) -> None:
        item = self.weather(sources={"weather": [{"id": "weather.theirs"}]})

        with pytest.raises(DashboardValidationError, match="something in it"):
            prepare_new(with_slots([item], WEATHER_SLOT), here(hass))

    async def test_a_slot_of_a_widget_that_is_not_installed_is_not_asked(
        self, hass: HomeAssistant
    ) -> None:
        file = with_slots([widget_item("not-installed")], WEATHER_SLOT)

        result = prepare_new(file, here(hass))

        assert result["entities"]["slots"] == []
        assert result["report"]["missingWidgets"] == ["not-installed"]

    @pytest.mark.usefixtures("states")
    async def test_no_dashboard_and_no_export_has_a_slot(
        self, hass: HomeAssistant
    ) -> None:
        selector = {"entity": {"filter": {"domain": "weather"}}}
        file = with_slots([self.weather()], {**WEATHER_SLOT, "selector": selector})
        choices = Choices(slots={"weather": ["weather.home"]})

        design = prepare_new(file, here(hass), choices)["design"]
        stored = validate_dashboard(
            {"schemaVersion": 1, "language": "en", **design}, DEFAULT_REGISTRY
        )

        assert "slots" not in design
        assert "slots" not in stored
        assert "slots" not in export_file(stored)

    def test_version_1_has_no_slots(self) -> None:
        file = {**stored_file("version-1-advanced"), "slots": "anything"}

        installation = Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS)

        assert prepare_new(file, installation)["entities"]["slots"] == []


class TestLimits:
    """Nobody can judge a file with too many entities, so it is imported as it is."""

    def many_entities(self, count: int) -> list[dict[str, Any]]:
        return [
            templated(f"{{{{ states('sensor.n{index}') }}}}", f"t{index}")
            for index in range(count)
        ]

    def much_text(self) -> list[dict[str, Any]]:
        keys = ("value", "x", "y", "size", "visible")
        length = 2000
        items = []
        for index in range(MAX_TEMPLATE_TEXT // length // len(keys) + 1):
            item = text(f"t{index}")
            item["expressions"] = {
                key: f"{{{{ {index} }}}}{key}".ljust(length, "x") for key in keys
            }
            items.append(item)
        return items

    async def test_as_many_as_the_limit_are_asked(self, hass: HomeAssistant) -> None:
        file = with_items("version-2-advanced", self.many_entities(MAX_ENTITIES))

        found = prepare_new(file, here(hass))["entities"]

        assert len(found["entities"]) == MAX_ENTITIES
        assert not found["tooMany"]

    @pytest.mark.parametrize("read", [as_new, as_replacement])
    @pytest.mark.parametrize("too_much", ["entities", "text", "fields"])
    async def test_an_export_above_a_limit_is_imported_with_its_ids(
        self, hass: HomeAssistant, read: Import, too_much: str
    ) -> None:
        cards = [
            widget_item("sensor-card", item_id=f"c{index}", sources=source)
            for index in range(MAX_ENTITIES + 1)
            for source in [{"entities": [{"id": f"sensor.n{index}"}]}]
        ]
        items = {
            "entities": self.many_entities(MAX_ENTITIES + 1),
            "text": self.much_text(),
            "fields": cards,
        }[too_much]
        design = stored_file("version-2-advanced")["dashboard"]
        dashboard = validate_dashboard(
            {"schemaVersion": 1, "language": "en", **design, "items": items},
            DEFAULT_REGISTRY,
        )

        result = read(export_file(dashboard), hass, Choices())

        assert bindings(result["items"]) == bindings(dashboard["items"])
        assert result["entities"] == {
            "entities": [],
            "slots": [],
            "templates": [],
            "offers": [],
            "unclearWidgets": [],
            "tooMany": True,
        }

    async def test_no_more_is_read_than_the_limits(self, hass: HomeAssistant) -> None:
        entities = with_items("version-2-advanced", self.many_entities(250))
        texts = with_items("version-2-advanced", self.much_text())
        read = TemplateReader.read
        with patch.object(TemplateReader, "read", autospec=True, side_effect=read) as r:
            prepare_new(entities, here(hass))
            assert r.call_count == MAX_ENTITIES + 1
            r.reset_mock()
            prepare_new(texts, here(hass))
            length = sum(len(call.args[1]) for call in r.call_args_list)
            assert length <= MAX_TEMPLATE_TEXT

    async def test_slots_of_such_a_file_stay_empty(self, hass: HomeAssistant) -> None:
        hass.states.async_set("weather.home", "sunny")
        items = [*self.many_entities(MAX_ENTITIES + 1), widget_item("weather")]
        file = with_slots(items, WEATHER_SLOT)

        result = prepare_new(file, here(hass))

        assert result["entities"]["slots"] == []
        assert bindings(result["design"]["items"])["w"] == {"weather": []}
        for choices in (
            Choices(slots={"weather": ["weather.home"]}),
            Choices(entities={"sensor.n1": "weather.home"}),
        ):
            with pytest.raises(DashboardFileError) as raised:
                prepare_new(file, here(hass), choices)
            assert raised.value.code == "choice_not_in_file"


@pytest.mark.usefixtures("states")
class TestImport:
    """The choices go together with the others, and with what is drawn."""

    async def test_no_template_is_evaluated(self, hass: HomeAssistant) -> None:
        item = templated(HALL)
        choices = Choices(entities={"sensor.hall": "sensor.kitchen_power"})

        with patch.object(Template, "async_render_to_info") as render:
            prepare_new(with_items("version-2-advanced", [item]), here(hass), choices)
        render.assert_not_called()

    async def test_an_entity_of_an_image_that_is_left_out_can_be_chosen(
        self, hass: HomeAssistant
    ) -> None:
        address = "https://spy.example/?{{ states('sensor.hall') }}"
        item = image("i", address, "i")
        file = with_items("version-2-advanced", [item])
        choices = Choices(
            leave_out=frozenset({address_id(address)}),
            entities={"sensor.hall": "sensor.kitchen_power"},
        )

        assert prepare_new(file, here(hass), choices)["design"]["items"] == []

    async def test_equal_names_are_told_apart_by_what_leaves_them_out(
        self, hass: HomeAssistant
    ) -> None:
        address = "https://spy.example/?{{ states('sensor.hall') }}"
        photo, label = (
            image("i", address, "Label"),
            {**templated(HALL), "name": "Label"},
        )
        file = with_items("version-2-advanced", [photo, label])

        def read(choices: Choices) -> dict[str, Any]:
            return prepare_new(file, here(hass), choices)

        [question] = read(Choices())["entities"]["entities"]
        assert question["usedBy"] == [asked(photo, address), asked(label)]

        result = read(
            Choices(
                leave_out=frozenset({address_id(address)}),
                entities={"sensor.hall": "sensor.kitchen_power"},
            )
        )
        assert bindings(result["design"]["items"]) == {
            "t": "{{ states('sensor.kitchen_power') }}"
        }

    async def test_a_template_that_gets_too_long_imports_nothing(
        self, hass: HomeAssistant
    ) -> None:
        template = HALL.ljust(2048, "x")
        item = templated(template)
        choices = Choices(entities={"sensor.hall": "sensor.kitchen_temperature"})

        with pytest.raises(DashboardValidationError):
            prepare_new(with_items("version-2-advanced", [item]), here(hass), choices)

    async def test_the_first_picture_shows_the_chosen_entity(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        hass.states.async_set("sensor.kitchen_power", "87")
        item = templated(HALL)
        file = with_items("version-2-advanced", [item])

        response = await call(
            "read_dashboard_file",
            file=file,
            choices={"entities": {"sensor.hall": "sensor.kitchen_power"}},
        )

        design = response["result"]["design"]
        dashboard = validate_dashboard(
            {"schemaVersion": 1, "language": "en", **design}, DEFAULT_REGISTRY
        )
        rendered = await async_render_dashboard(hass, dashboard, for_device=False)
        assert rendered.compiled.elements[0]["value"] == "87"

    async def test_a_basic_dashboard_takes_entities_and_colors_together(
        self, call: Call
    ) -> None:
        file = stored_file("version-2-basic")
        asked = await call(
            "prepare_import", file=file, mode="basic", display=file_display(file)
        )
        [entity] = [
            entry["id"]
            for entry in asked["result"]["entities"]["entities"]
            if not entry["exists"]
        ][:1]

        response = await call(
            "prepare_import",
            file=file,
            mode="basic",
            display=file_display(file),
            choices={"entities": {entity: "sensor.kitchen_power"}},
        )

        content = json.dumps(response["result"]["content"])
        assert "sensor.kitchen_power" in content
        assert f'"{entity}"' not in content

    async def test_both_commands_refuse_a_choice_with_its_code(
        self, call: Call
    ) -> None:
        file = with_slots([widget_item("weather")], WEATHER_SLOT)
        choices = {"slots": {"weather": ["calendar.ola"]}}

        answers = [
            await call("read_dashboard_file", file=file, choices=choices),
            await call(
                "prepare_import",
                file=file,
                mode="advanced",
                display=DISPLAY,
                choices=choices,
            ),
        ]

        codes = [answer["error"]["code"] for answer in answers]
        assert codes == ["entity_does_not_fit"] * 2


def file_display(file: dict[str, Any]) -> dict[str, Any]:
    display: dict[str, Any] = file["dashboard"]["display"]
    return display


async def test_import_asks_to_check_the_device(hass: HomeAssistant) -> None:
    item = widget_item("device-card", sources={"device": [{"id": "old"}]})
    file = with_items("version-2-advanced", [item])
    result = prepare_new(file, here(hass, DEFAULT_REGISTRY))
    assert result["entities"]["unclearWidgets"] == ["device-card_1"]
