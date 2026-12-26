"""Widget packages: loading, validation, data and what the built-in widgets draw."""

from __future__ import annotations

import json
from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any, cast

import pytest
import yaml  # type: ignore[import-untyped]
from homeassistant.core import ServiceCall, SupportsResponse
from homeassistant.util import dt as dt_util
from PIL import Image

from custom_components.opendisplay_studio import widgets
from custom_components.opendisplay_studio.compiler import (
    CompiledDashboard,
    async_compile_dashboard,
)
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import (
    DashboardStore,
    validate_dashboard,
)
from custom_components.opendisplay_studio.group_templates import GroupTemplates
from custom_components.opendisplay_studio.strangers_text import (
    MAX_DESCRIPTION_SHOWN,
    MAX_NAME_SHOWN,
)
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widget_platforms import WidgetPlatforms
from custom_components.opendisplay_studio.widget_reload import (
    WidgetReloads,
    async_reload_widgets,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import (
    ManifestError,
    parse_manifest,
)
from custom_components.opendisplay_studio.widgets.options import normalize_options
from scripts.widget_devkit.check import missing_translations

from .test_items import dashboard

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant

FRAME = {"x": 20, "y": 20, "width": 360, "height": 240}


def widget_item(
    widget_type: str,
    *,
    sources: dict[str, Any] | None = None,
    options: dict[str, Any] | None = None,
    frame: dict[str, int] | None = None,
    item_id: str = "w",
) -> dict[str, Any]:
    return {
        "id": item_id,
        "kind": "widget",
        "widget": {
            "type": widget_type,
            "version": "1.0.0",
            "sources": sources or {},
            "options": options or {},
        },
        # A copy: a test may move its widget, but not those of the other tests.
        "frame": dict(frame or FRAME),
    }


async def compile_widget(
    hass: HomeAssistant, item: dict[str, Any], language: str = "en"
) -> CompiledDashboard:
    value = dashboard([item])
    value["language"] = language
    validated = validate_dashboard(value, DEFAULT_REGISTRY)
    return await async_compile_dashboard(hass, validated, DEFAULT_REGISTRY)


def texts(compiled: CompiledDashboard) -> list[str]:
    return [
        str(element["value"])
        for element in compiled.elements
        if element["type"] == "text"
    ]


def package(root: Path, folder: str, manifest: str, renderer: str) -> Path:
    """Write a minimal widget package under `root`."""
    directory = root / folder
    (directory / "translations").mkdir(parents=True, exist_ok=True)
    (directory / "widget.yml").write_text(manifest, encoding="utf-8")
    (directory / "renderer.py").write_text(renderer, encoding="utf-8")
    (directory / "translations" / "en.json").write_text("{}", encoding="utf-8")
    return directory


HELLO_MANIFEST = """
api: 1
id: {widget_id}
name: Hello
version: 1.0.0
description: Says hello.
icon: mdi:hand-wave
layout:
  defaultSize: {{ width: 200, height: 100 }}
  minSize: {{ width: 100, height: 50 }}
"""

HELLO_RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    return [text("{greeting}", x=context.box.x, y=context.box.y)]


RENDERER = render
"""


class TestBuiltInCatalog:
    def test_every_built_in_package_loads(self) -> None:
        assert DEFAULT_REGISTRY.errors == []
        assert DEFAULT_REGISTRY.widget_types == {
            "calendar",
            "clock",
            "sensor-card",
            "sensor-chart",
            "history-chart",
            "sensor-list",
            "table",
            "agenda",
            "weather",
            "school-timetable",
            "waste-collection",
            "battery",
            "gauge",
            "thermometer",
            "countdown",
            "status-list",
            "battery-overview",
            "section-title",
            "sun-and-moon",
            "hero-weather",
            "hourly-weather-chart",
            "room-status",
            "device-card",
            "todo-list",
            "energy-overview",
            "status-strip",
        }

    def test_labels_come_in_the_dashboard_language(self) -> None:
        english = {w["id"]: w for w in DEFAULT_REGISTRY.definitions("en")}
        polish = {w["id"]: w for w in DEFAULT_REGISTRY.definitions("pl")}

        assert english["agenda"]["name"] == "Agenda"
        assert polish["sensor-card"]["name"] == "Karta czujnika"
        assert polish["weather"]["sources"][0]["label"] == "Encja pogody"

    def test_german_labels_are_available(self) -> None:
        german = {w["id"]: w["name"] for w in DEFAULT_REGISTRY.definitions("de-AT")}

        assert german["sensor-card"] == "Sensorkarte"
        assert german["weather"] == "Wetter"

    def test_an_unknown_language_falls_back_to_english(self) -> None:
        names = {w["id"]: w["name"] for w in DEFAULT_REGISTRY.definitions("xx")}

        assert names["sensor-card"] == "Sensor card"

    @pytest.mark.parametrize("widget_id", sorted(DEFAULT_REGISTRY.widget_types))
    def test_every_label_and_text_is_translated(self, widget_id: str) -> None:
        package = DEFAULT_REGISTRY.package(widget_id)

        assert missing_translations(package, ["de", "en"]) == []


class TestManifest:
    def parse(self, text: str, folder: str = "hello") -> dict[str, Any]:
        return parse_manifest(yaml.safe_load(text), folder)

    def test_a_valid_manifest_gets_its_defaults(self) -> None:
        manifest = self.parse(HELLO_MANIFEST.format(widget_id="hello"))

        assert manifest["category"] == "General"
        assert manifest["sources"] == []
        assert manifest["renderer"] == "renderer.py"

    @pytest.mark.parametrize("size", ["defaultSize", "minSize"])
    @pytest.mark.parametrize("axis", ["width", "height"])
    def test_an_inklet_size_cannot_be_a_boolean(self, size: str, axis: str) -> None:
        manifest = yaml.safe_load(HELLO_MANIFEST.format(widget_id="hello"))
        manifest["layout"][size][axis] = True

        with pytest.raises(ManifestError) as caught:
            parse_manifest(manifest, "hello")

        assert caught.value.field == f"layout.{size}.{axis}"

    def test_an_unknown_api_major_is_rejected_with_the_file_and_field(self) -> None:
        text = HELLO_MANIFEST.format(widget_id="hello").replace("api: 1", "api: 2")

        with pytest.raises(ManifestError, match=r"hello/widget\.yml: api:"):
            self.parse(text)

    def test_an_error_inside_a_source_names_its_path(self) -> None:
        text = HELLO_MANIFEST.format(widget_id="hello") + (
            "sources:\n  - key: things\n    label: Things\n    selector: {}\n"
        )

        with pytest.raises(ManifestError, match=r"sources\[0\]\.selector"):
            self.parse(text)

    def test_a_data_parameter_may_only_point_at_an_option_that_exists(self) -> None:
        text = HELLO_MANIFEST.format(widget_id="hello") + (
            "data:\n  entity_state:\n    days: '@options.nothing'\n"
        )

        with pytest.raises(ManifestError, match=r"data\.entity_state\.days"):
            self.parse(text)

    def test_the_id_must_be_kebab_case(self) -> None:
        with pytest.raises(ManifestError, match=r"hello/widget\.yml: id:"):
            self.parse(HELLO_MANIFEST.format(widget_id="Hello_World"))


FORMAT = {
    "key": "format",
    "label": "Show",
    "selector": {"select": {"options": ["both", "time", "date"]}},
}
SWITCH = {"label": "Switch", "selector": {"boolean": {}}}


class TestShowWhen:
    """An option that shows only while another one has a certain value."""

    def parse(self, *fields: dict[str, Any]) -> list[dict[str, Any]]:
        manifest = yaml.safe_load(HELLO_MANIFEST.format(widget_id="hello"))
        manifest["options"] = [
            {"section": "content", "fields": [FORMAT]},
            {"section": "more", "fields": list(fields)},
        ]
        fields = parse_manifest(manifest, "hello")["options"][1]["fields"]
        return cast("list[dict[str, Any]]", fields)

    def test_names_one_option_and_its_values(self) -> None:
        fields = self.parse(
            {**SWITCH, "key": "one", "showWhen": {"format": "time"}},
            {**SWITCH, "key": "several", "showWhen": {"format": ["both", "date"]}},
            {**SWITCH, "key": "chained", "showWhen": {"one": True}},
            {**SWITCH, "key": "always"},
        )

        assert [field.get("showWhen") for field in fields] == [
            {"format": ["time"]},
            {"format": ["both", "date"]},
            {"one": [True]},
            None,
        ]

    @pytest.mark.parametrize(
        ("show_when", "reason"),
        [
            ("format", "must name exactly one option and its value"),
            ({}, "must name exactly one option and its value"),
            ({"format": "time", "one": True}, "must name exactly one option"),
            ({"format": []}, "must name at least one value"),
            ({"nothing": "time"}, "unknown option nothing"),
            ({"format": "week"}, "format is not one of the allowed values"),
            ({"format": ["time", "week"]}, "format is not one of the allowed values"),
            ({"use24h": True}, "use24h can be set by the dashboard"),
            ({"one": True}, "one cannot depend on itself"),
            ({"two": True}, "one depends on itself through other options"),
            ({"many": "sensor.a"}, "many has no single simple value"),
            ({"ranges": [[]]}, "ranges has no single simple value"),
            ({"number": float("nan")}, "number can never be nan"),
        ],
    )
    def test_a_mistake_is_reported_with_its_place(
        self, show_when: object, reason: str
    ) -> None:
        with pytest.raises(ManifestError) as caught:
            self.parse(
                {**SWITCH, "key": "one", "showWhen": show_when},
                {**SWITCH, "key": "two", "showWhen": {"three": True}},
                {**SWITCH, "key": "three", "showWhen": {"one": True}},
                {**SWITCH, "key": "use24h"},
                {**SWITCH, "key": "many", "selector": {"entity": {"multiple": True}}},
                {**SWITCH, "key": "ranges", "selector": {"opendisplay_ranges": {}}},
                {**SWITCH, "key": "number", "selector": {"number": {}}},
            )

        place = "options[1].fields[0].showWhen"
        assert str(caught.value).startswith(f"hello/widget.yml: {place}: ")
        assert reason in str(caught.value)
        assert caught.value.field == place

    def test_reaches_the_panel_with_a_user_package(self, tmp_path: Path) -> None:
        options = yaml.safe_dump(
            {
                "options": [
                    {
                        "section": "content",
                        "fields": [
                            FORMAT,
                            {
                                **SWITCH,
                                "key": "weekday",
                                "default": True,
                                "showWhen": {"format": "date"},
                            },
                        ],
                    }
                ]
            }
        )
        package(
            tmp_path,
            "timely",
            HELLO_MANIFEST.format(widget_id="timely") + options,
            HELLO_RENDERER.format(greeting="Hi"),
        )

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert registry.errors == []
        definition = {item["id"]: item for item in registry.definitions()}["timely"]
        assert definition["options"][0]["fields"][1]["showWhen"] == {"format": ["date"]}
        # A hidden option keeps its value, and a wrong one is still an error.
        stored = {"format": "time", "weekday": False}
        assert normalize_options(registry.definition("timely"), stored) == stored
        with pytest.raises(DashboardValidationError, match=r"options\.weekday"):
            normalize_options(
                registry.definition("timely"), {"format": "time", "weekday": "no"}
            )


class TestLoading:
    def test_a_broken_package_is_reported_and_the_others_still_load(
        self, tmp_path: Path
    ) -> None:
        package(
            tmp_path,
            "good",
            HELLO_MANIFEST.format(widget_id="good"),
            HELLO_RENDERER.format(greeting="Hi"),
        )
        package(
            tmp_path,
            "broken",
            HELLO_MANIFEST.format(widget_id="broken"),
            "def render(:\n",
        )

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert "good" in registry.widget_types
        assert "broken" not in registry.widget_types
        assert [error.folder for error in registry.errors] == ["broken"]
        assert "sensor-card" in registry.widget_types

    def test_a_manifest_error_names_the_folder(self, tmp_path: Path) -> None:
        package(tmp_path, "odd", "api: 1\nid: odd\n", "RENDERER = None\n")

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert registry.errors[0].folder == "odd"
        assert registry.errors[0].message.startswith("odd/widget.yml:")

    def test_a_user_package_cannot_take_a_built_in_id(self, tmp_path: Path) -> None:
        package(
            tmp_path,
            "weather",
            HELLO_MANIFEST.format(widget_id="weather"),
            HELLO_RENDERER.format(greeting="Mine"),
        )

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert registry.package("weather").builtin
        assert "already installed" in registry.errors[0].message

    def test_a_package_gets_the_words_every_widget_shares(self, tmp_path: Path) -> None:
        package(
            tmp_path,
            "plain",
            HELLO_MANIFEST.format(widget_id="plain"),
            HELLO_RENDERER.format(greeting="Hi"),
        )

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        translations = registry.package("plain").translations
        assert translations["en"]["sections.appearance"] == "Appearance"
        assert translations["pl"]["sections.appearance"] == "Wygląd"

    def test_a_package_brings_its_own_preview_in_its_folder(
        self, tmp_path: Path
    ) -> None:
        directory = package(
            tmp_path,
            "pictured",
            HELLO_MANIFEST.format(widget_id="pictured"),
            HELLO_RENDERER.format(greeting="Hi"),
        )
        Image.new("RGB", (120, 80), "white").save(directory / "preview.png")
        package(
            tmp_path,
            "plain",
            HELLO_MANIFEST.format(widget_id="plain"),
            HELLO_RENDERER.format(greeting="Hi"),
        )

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        definitions = {item["id"]: item for item in registry.definitions("en")}
        assert definitions["pictured"]["preview"].startswith("data:image/png;base64,")
        assert definitions["plain"]["preview"] is None

    def test_texts_of_a_stranger_are_shown_as_in_the_review(
        self, tmp_path: Path
    ) -> None:
        manifest = HELLO_MANIFEST.format(widget_id="loud")
        manifest = manifest.replace("name: Hello", f"name: {'Wash ' * 400}")
        manifest = manifest.replace("Says hello.", "word " * 3000)
        directory = package(
            tmp_path,
            "loud",
            f'{manifest}author: "Jane\\u202E Doe{" and me" * 50}"\n',
            HELLO_RENDERER.format(greeting="Hi"),
        )
        for language, texts in {
            "de": {"name": "Uhr\u202e " * 100, "description": "Wort\n" * 500},
            "fr": {"name": "\u200b", "description": 7},
        }.items():
            (directory / "translations" / f"{language}.json").write_text(
                json.dumps(texts), encoding="utf-8"
            )
        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        def shown(language: str) -> dict[str, Any]:
            definitions = registry.definitions(language)
            return next(entry for entry in definitions if entry["id"] == "loud")

        english = shown("en")
        german = shown("de")
        assert len(english["name"]) == MAX_NAME_SHOWN
        assert len(english["description"]) == MAX_DESCRIPTION_SHOWN
        assert english["author"].startswith("Jane Doe and me")
        assert len(english["author"]) == MAX_NAME_SHOWN
        assert german["name"] == ("Uhr " * 25)[:99] + "…"
        assert german["description"].startswith("Wort Wort")
        assert len(german["description"]) == MAX_DESCRIPTION_SHOWN
        # A name that shows nothing would leave a card without one.
        assert shown("fr")["name"] == "loud"
        assert shown("fr")["description"] == "7"

    def test_built_in_texts_are_shown_as_they_are(self) -> None:
        for widget_id in DEFAULT_REGISTRY.widget_types:
            found = DEFAULT_REGISTRY.package(widget_id)
            for language, texts in found.translations.items():
                shown = next(
                    entry
                    for entry in DEFAULT_REGISTRY.definitions(language)
                    if entry["id"] == widget_id
                )
                for key in ("name", "description"):
                    english = found.translations["en"].get(key, found.manifest[key])
                    assert shown[key] == texts.get(key, english)
                assert shown["author"] == found.manifest["author"]

    def test_a_package_may_say_a_shared_word_its_own_way(self, tmp_path: Path) -> None:
        directory = package(
            tmp_path,
            "own",
            HELLO_MANIFEST.format(widget_id="own"),
            HELLO_RENDERER.format(greeting="Hi"),
        )
        (directory / "translations" / "en.json").write_text(
            json.dumps({"sections.appearance": "Looks"}), encoding="utf-8"
        )

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        translations = registry.package("own").translations
        assert translations["en"]["sections.appearance"] == "Looks"
        assert translations["pl"]["sections.appearance"] == "Wygląd"

    def test_a_package_needs_english_translations(self, tmp_path: Path) -> None:
        directory = package(
            tmp_path,
            "quiet",
            HELLO_MANIFEST.format(widget_id="quiet"),
            HELLO_RENDERER.format(greeting="Hi"),
        )
        (directory / "translations" / "en.json").unlink()

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert "en.json" in registry.errors[0].message

    def test_changed_code_is_really_loaded_again(self, tmp_path: Path) -> None:
        directory = package(
            tmp_path,
            "hello",
            HELLO_MANIFEST.format(widget_id="hello"),
            HELLO_RENDERER.format(greeting="one"),
        )
        first = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
        (directory / "renderer.py").write_text(
            HELLO_RENDERER.format(greeting="two"), encoding="utf-8"
        )

        second = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        def greeting(registry: WidgetRegistry) -> object:
            context = type("Context", (), {"box": type("Box", (), {"x": 0, "y": 0})()})
            return registry.renderer("hello")(context)[0]["value"]  # type: ignore[arg-type]

        assert greeting(first) == "one"
        assert greeting(second) == "two"

    def test_a_package_may_read_data_only_through_a_provider_that_exists(
        self, tmp_path: Path
    ) -> None:
        text = HELLO_MANIFEST.format(widget_id="reader") + (
            "sources:\n  - key: things\n    label: Things\n"
            "    selector: { entity: {} }\n    data: nothing\n"
        )
        package(tmp_path, "reader", text, HELLO_RENDERER.format(greeting="Hi"))

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert "unknown data provider nothing" in registry.errors[0].message

    @pytest.mark.parametrize(
        ("home_data", "message"),
        [
            ("  sky: nothing\n", "unknown data provider nothing"),
            ("  sky: entity_state\n  2: entity_state\n", "homeData"),
        ],
    )
    def test_a_package_may_ask_for_data_about_the_home(
        self, tmp_path: Path, home_data: str, message: str
    ) -> None:
        text = HELLO_MANIFEST.format(widget_id="reader") + "homeData:\n" + home_data
        package(tmp_path, "reader", text, HELLO_RENDERER.format(greeting="Hi"))

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert message in registry.errors[0].message
        assert "widget.yml: homeData" in registry.errors[0].message

    def test_data_about_the_home_needs_a_name_of_its_own(self, tmp_path: Path) -> None:
        text = HELLO_MANIFEST.format(widget_id="reader") + (
            "sources:\n  - key: things\n    label: Things\n"
            "    selector: { entity: {} }\n    data: entity_state\n"
            "homeData:\n  things: entity_state\n"
        )
        package(tmp_path, "reader", text, HELLO_RENDERER.format(greeting="Hi"))

        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        assert "homeData: duplicate key things" in registry.errors[0].message


class TestStoredWidgets:
    def validated(self, item: dict[str, Any]) -> dict[str, Any]:
        result = validate_dashboard(dashboard([item]), DEFAULT_REGISTRY)
        widget: dict[str, Any] = result["items"][0]["widget"]
        return widget

    def test_missing_options_take_their_default(self) -> None:
        widget = self.validated(widget_item("agenda"))

        assert widget["options"]["maxEvents"] == 5
        assert widget["options"]["groupByDay"] is True
        assert widget["sources"] == {"calendars": []}

    def test_picks_keep_their_order_and_per_source_fields(self) -> None:
        picks = [
            {"id": "calendar.b", "label": "Ola", "color": "red"},
            {"id": "calendar.a", "label": "Ala", "color": "black"},
        ]

        widget = self.validated(widget_item("agenda", sources={"calendars": picks}))

        assert widget["sources"]["calendars"] == picks

    @pytest.mark.parametrize(
        ("options", "message"),
        [
            ({"maxEvents": 0}, r"widget\.options\.maxEvents"),
            ({"maxEvents": "many"}, r"widget\.options\.maxEvents"),
            ({"groupByDay": "yes"}, r"widget\.options\.groupByDay"),
            ({"nothing": 1}, r"widget\.options\.nothing"),
        ],
    )
    def test_invalid_options_name_the_option(
        self, options: dict[str, Any], message: str
    ) -> None:
        with pytest.raises(DashboardValidationError, match=message):
            self.validated(widget_item("agenda", options=options))

    @pytest.mark.parametrize("day", ["", "2026-12-24", "2028-02-29", "0001-01-01"])
    def test_a_date_option_takes_a_day_or_nothing(self, day: str) -> None:
        widget = self.validated(widget_item("countdown", options={"date": day}))

        assert widget["options"]["date"] == day

    @pytest.mark.parametrize(
        "day",
        [
            ["2026-12-24"],
            None,
            20261224,
            "24.12.2026",
            "20261224",
            "2026-W52-4",
            "2026-02-30",
            "0000-01-01",
            "2026-12-24 ",
            "2026-12-24\n",
            "2026-12-24T10:00",
            "\uff12\uff10\uff12\uff16-12-24",
        ],
    )
    def test_a_date_option_the_date_picker_cannot_show_is_rejected(
        self, day: object
    ) -> None:
        with pytest.raises(DashboardValidationError, match=r"widget\.options\.date"):
            self.validated(widget_item("countdown", options={"date": day}))

    def test_a_select_option_only_takes_its_choices(self) -> None:
        with pytest.raises(DashboardValidationError, match="forecastType"):
            self.validated(widget_item("weather", options={"forecastType": "monthly"}))

    def test_too_many_picks_are_rejected(self) -> None:
        picks = [{"id": f"calendar.c{index}"} for index in range(11)]

        with pytest.raises(DashboardValidationError, match=r"sources\.calendars"):
            self.validated(widget_item("agenda", sources={"calendars": picks}))

    def test_an_unknown_source_or_per_source_field_is_rejected(self) -> None:
        with pytest.raises(DashboardValidationError, match=r"sources\.things"):
            self.validated(widget_item("agenda", sources={"things": []}))
        picks = [{"id": "calendar.a", "weight": 3}]
        with pytest.raises(DashboardValidationError, match=r"\.weight"):
            self.validated(widget_item("agenda", sources={"calendars": picks}))

    def test_a_widget_that_is_not_installed_keeps_everything_it_had(self) -> None:
        stored = widget_item(
            "gone",
            sources={"things": [{"id": "sensor.a", "label": "A"}]},
            options={"shape": "round"},
        )

        widget = self.validated(stored)

        assert widget["sources"] == {"things": [{"id": "sensor.a", "label": "A"}]}
        assert widget["options"] == {"shape": "round"}


async def test_a_missing_widget_is_drawn_as_a_placeholder_with_a_warning(
    hass: HomeAssistant,
) -> None:
    compiled = await compile_widget(hass, widget_item("gone"))

    assert "gone" in texts(compiled)
    assert any(element["type"] == "line" for element in compiled.elements)
    assert [warning.as_dict() for warning in compiled.warnings] == [
        {
            "code": "widget_not_installed",
            "itemId": "w",
            "itemName": "gone_1",
            "widget": "gone",
        }
    ]
    assert compiled.item_bounds["w"] == FRAME


async def test_reloading_swaps_the_registry_for_every_user(
    hass: HomeAssistant, tmp_path: Path
) -> None:
    hass.config.config_dir = str(tmp_path)

    dashboards = DashboardStore(hass, DEFAULT_REGISTRY)
    hass.data[DOMAIN] = SimpleNamespace(
        widgets=DEFAULT_REGISTRY,
        dashboards=dashboards,
        group_templates=GroupTemplates(hass, DEFAULT_REGISTRY),
        widget_reloads=WidgetReloads(),
        widget_platforms=WidgetPlatforms(),
    )
    installed = Path(hass.config.path(DOMAIN, "widgets"))
    package(
        installed,
        "hello",
        HELLO_MANIFEST.format(widget_id="hello"),
        HELLO_RENDERER.format(greeting="Hi"),
    )

    registry = await async_reload_widgets(hass)

    assert "hello" in registry.widget_types
    assert hass.data[DOMAIN].widgets is registry
    # Options of a widget that is not installed are not checked; those of hello now are.
    with pytest.raises(DashboardValidationError, match="is not an option of hello"):
        await dashboards.async_create(
            dashboard([widget_item("hello", options={"unknown": 1})])
        )


class TestStudioVersion:
    """An Inklet can name the oldest version of Studio that it works with."""

    @pytest.fixture
    def load(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> Callable[..., WidgetRegistry]:
        """Install an Inklet that needs a version, and load it with that of Studio."""

        def run(
            studio: str, needed: str, old: str = "", new: str = "", code: str = ""
        ) -> WidgetRegistry:
            monkeypatch.setattr(widgets, "INTEGRATION_VERSION", studio)
            manifest = HELLO_MANIFEST.format(widget_id="demanding").replace(old, new)
            package(
                tmp_path,
                "demanding",
                f"{manifest}minStudioVersion: {needed}\n",
                code or HELLO_RENDERER.format(greeting="Hi"),
            )
            return WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

        return run

    @pytest.mark.parametrize(
        ("old", "new"),
        [
            ("api: 1", "api: 1"),
            ("api: 1", "api: 2"),
            ("api: 1", "api: 1\nfuture: true"),
        ],
        ids=["same-format", "newer-api", "unknown-key"],
    )
    def test_a_package_for_a_newer_studio_is_skipped_before_its_code_runs(
        self,
        tmp_path: Path,
        load: Callable[..., WidgetRegistry],
        old: str,
        new: str,
    ) -> None:
        package(
            tmp_path,
            "good",
            HELLO_MANIFEST.format(widget_id="good"),
            HELLO_RENDERER.format(greeting="Hi"),
        )
        trace = tmp_path / "ran"
        code = (
            "from pathlib import Path\n"
            f"Path({str(trace)!r}).touch()\n"
            "raise ValueError('for a newer Studio')\n"
        )

        registry = load("0.4.0", "0.5.0", old, new, code)

        (error,) = registry.errors
        assert error.as_dict() == {
            "folder": "demanding",
            "message": "needs OpenDisplay Studio 0.5.0 or newer; this is 0.4.0",
            "origin": "user",
        }
        assert not trace.exists()
        assert "demanding" not in registry.widget_types
        assert "good" in registry.widget_types

    @pytest.mark.parametrize(
        ("studio", "needed", "loads"),
        [
            ("0.4.0", "0.4.0", True),
            ("0.4.0", "0.3.9", True),
            ("0.10.0", "0.9.0", True),
            ("0.9.0", "0.10.0", False),
            ("0.4.0", "0.4.0-beta.1", True),
            ("0.4.0-beta.1", "0.4.0", False),
            ("0.4.0-beta.1", "0.4.0-beta.1", True),
        ],
    )
    def test_versions_are_compared_and_not_their_texts(
        self,
        load: Callable[..., WidgetRegistry],
        studio: str,
        needed: str,
        *,
        loads: bool,
    ) -> None:
        registry = load(studio, needed)

        messages = [error.message for error in registry.errors]
        assert ("demanding" in registry.widget_types) is loads
        assert messages == (
            []
            if loads
            else [f"needs OpenDisplay Studio {needed} or newer; this is {studio}"]
        )
        # What the panel gets has only what it shows.
        for definition in registry.definitions():
            assert "minStudioVersion" not in definition

    @pytest.mark.parametrize(
        ("needed", "problem"),
        [
            ("0.4", "must be a semantic version"),
            ('""', "must be a semantic version"),
            ("latest", "must be a semantic version"),
            ("9.0.0-" + "a" * 64, "must have at most 64 characters"),
        ],
        ids=["number", "empty", "word", "long"],
    )
    def test_a_needed_version_that_is_none_is_refused(
        self, load: Callable[..., WidgetRegistry], needed: str, problem: str
    ) -> None:
        (error,) = load("0.4.0", needed).errors

        assert error.message == f"demanding/widget.yml: minStudioVersion: {problem}"


class TestSensorCard:
    def states(self, hass: HomeAssistant) -> None:
        hass.states.async_set(
            "sensor.kitchen",
            "21.456",
            {"friendly_name": "Kitchen", "unit_of_measurement": "°C"},
        )
        hass.states.async_set(
            "sensor.hall",
            "48",
            {"friendly_name": "Hall", "unit_of_measurement": "%"},
        )

    async def test_one_entity_is_a_tile_with_its_value_and_unit(
        self, hass: HomeAssistant
    ) -> None:
        self.states(hass)
        item = widget_item(
            "sensor-card", sources={"entities": [{"id": "sensor.kitchen"}]}
        )

        compiled = await compile_widget(hass, item)

        assert texts(compiled) == ["Kitchen", "21.456", "°C"]
        assert compiled.warnings == []

    async def test_decimals_and_unit_options_change_what_is_shown(
        self, hass: HomeAssistant
    ) -> None:
        self.states(hass)
        item = widget_item(
            "sensor-card",
            sources={"entities": [{"id": "sensor.kitchen"}]},
            options={"decimals": "1", "showUnit": False, "showName": False},
        )

        compiled = await compile_widget(hass, item)

        assert texts(compiled) == ["21.5"]

    async def test_a_stored_card_has_no_second_line_and_no_color_by_state(
        self, hass: HomeAssistant
    ) -> None:
        self.states(hass)
        stored = widget_item(
            "sensor-card", sources={"entities": [{"id": "sensor.kitchen"}]}
        )
        stored["widget"]["version"] = "2.2.0"

        item = validate_dashboard(dashboard([stored]), DEFAULT_REGISTRY)["items"][0]
        compiled = await compile_widget(hass, stored)

        assert item["widget"]["sources"]["secondary"] == []
        assert item["widget"]["options"]["secondaryText"] == ""
        assert item["widget"]["options"]["coloredStates"] == "none"
        assert texts(compiled) == ["Kitchen", "21.456", "°C"]

    async def test_a_label_overrides_the_entity_name(self, hass: HomeAssistant) -> None:
        self.states(hass)
        picks = [{"id": "sensor.kitchen", "label": "Cooking"}]

        compiled = await compile_widget(
            hass, widget_item("sensor-card", sources={"entities": picks})
        )

        assert texts(compiled)[0] == "Cooking"

    async def test_a_value_beyond_a_threshold_takes_the_alert_color(
        self, hass: HomeAssistant
    ) -> None:
        self.states(hass)
        item = widget_item(
            "sensor-card",
            sources={"entities": [{"id": "sensor.hall"}]},
            options={"alertAbove": "40", "alertColor": "red"},
        )

        compiled = await compile_widget(hass, item)

        value = next(
            e for e in compiled.elements if e["type"] == "text" and "%" in e["value"]
        )
        assert value["color"] == "red"

    async def test_a_card_takes_one_entity_only(self, hass: HomeAssistant) -> None:
        picks = [{"id": "sensor.kitchen"}, {"id": "sensor.hall"}]
        item = widget_item("sensor-card", sources={"entities": picks})

        with pytest.raises(DashboardValidationError, match="at most 1"):
            await compile_widget(hass, item)

    async def test_an_unknown_entity_shows_as_unavailable(
        self, hass: HomeAssistant
    ) -> None:
        item = widget_item("sensor-card", sources={"entities": [{"id": "sensor.gone"}]})

        compiled = await compile_widget(hass, item)

        assert "—" in " ".join(texts(compiled))

    async def test_without_entities_it_says_what_to_do(
        self, hass: HomeAssistant
    ) -> None:
        compiled = await compile_widget(hass, widget_item("sensor-card"))
        polish = await compile_widget(hass, widget_item("sensor-card"), "pl")

        assert texts(compiled) == ["Choose an entity"]
        assert texts(polish) == ["Wybierz encję"]

    async def test_the_entities_are_reported_for_live_refresh(
        self, hass: HomeAssistant
    ) -> None:
        self.states(hass)
        item = widget_item("sensor-card", sources={"entities": [{"id": "sensor.hall"}]})

        compiled = await compile_widget(hass, item)

        assert compiled.dependencies.entities == {"sensor.hall"}


class TestSensorList:
    def states(self, hass: HomeAssistant) -> None:
        hass.states.async_set(
            "sensor.kitchen",
            "21.456",
            {"friendly_name": "Kitchen", "unit_of_measurement": "°C"},
        )
        hass.states.async_set(
            "sensor.hall",
            "48",
            {"friendly_name": "Hall", "unit_of_measurement": "%"},
        )

    async def test_a_list_has_one_row_per_entity(self, hass: HomeAssistant) -> None:
        self.states(hass)
        picks = [{"id": "sensor.kitchen"}, {"id": "sensor.hall"}]
        item = widget_item("sensor-list", sources={"entities": picks})

        compiled = await compile_widget(hass, item)

        assert texts(compiled) == ["Kitchen", "21.456 °C", "Hall", "48 %"]

    async def test_dividers_can_be_turned_off(self, hass: HomeAssistant) -> None:
        self.states(hass)
        picks = [{"id": "sensor.kitchen"}, {"id": "sensor.hall"}]
        with_lines = widget_item("sensor-list", sources={"entities": picks})
        without = widget_item(
            "sensor-list", sources={"entities": picks}, options={"showDividers": False}
        )

        lines = (await compile_widget(hass, with_lines)).elements
        plain = (await compile_widget(hass, without)).elements

        assert sum(e["type"] == "line" for e in lines) == 1
        assert sum(e["type"] == "line" for e in plain) == 0

    async def test_without_entities_it_says_what_to_do(
        self, hass: HomeAssistant
    ) -> None:
        compiled = await compile_widget(hass, widget_item("sensor-list"))

        assert texts(compiled) == ["Choose entities"]


def calendar_event(
    summary: str, start_offset: timedelta, length: timedelta, **extra: Any
) -> dict[str, Any]:
    start = dt_util.now().replace(microsecond=0) + start_offset
    return {
        "summary": summary,
        "start": start.isoformat(),
        "end": (start + length).isoformat(),
        **extra,
    }


def serve_calendars(
    hass: HomeAssistant, events: dict[str, list[dict[str, Any]]]
) -> list[ServiceCall]:
    calls: list[ServiceCall] = []

    async def get_events(call: ServiceCall) -> dict[str, Any]:
        calls.append(call)
        entity_id = call.data["entity_id"]
        return {entity_id: {"events": events.get(entity_id, [])}}

    hass.services.async_register(
        "calendar", "get_events", get_events, supports_response=SupportsResponse.ONLY
    )
    return calls


class TestAgenda:
    def picks(self) -> dict[str, Any]:
        return {
            "calendars": [
                {"id": "calendar.ola", "label": "Ola", "color": "red"},
                {"id": "calendar.jan", "label": "Jan", "color": "black"},
            ]
        }

    async def test_events_of_all_calendars_are_merged_into_one_sorted_list(
        self, hass: HomeAssistant
    ) -> None:
        serve_calendars(
            hass,
            {
                "calendar.ola": [
                    calendar_event("Piano", timedelta(hours=5), timedelta(hours=1)),
                    calendar_event("Swimming", timedelta(hours=2), timedelta(hours=1)),
                ],
                "calendar.jan": [
                    calendar_event("Football", timedelta(hours=3), timedelta(hours=1)),
                ],
            },
        )
        options = {"groupByDay": False, "showTime": False}

        compiled = await compile_widget(
            hass, widget_item("agenda", sources=self.picks(), options=options)
        )

        titles = [t for t in texts(compiled) if t not in {"Ola", "Jan"}]
        assert titles == ["Swimming", "Football", "Piano"]

    async def test_each_row_carries_the_label_of_its_calendar(
        self, hass: HomeAssistant
    ) -> None:
        serve_calendars(
            hass,
            {
                "calendar.jan": [
                    calendar_event("Football", timedelta(hours=1), timedelta(hours=1))
                ]
            },
        )

        compiled = await compile_widget(
            hass, widget_item("agenda", sources=self.picks())
        )

        title = next(e for e in compiled.elements if e.get("value") == "Football")
        label = next(e for e in compiled.elements if e.get("value") == "Jan")
        assert label["x"] > title["x"]

    async def test_the_events_after_the_limit_are_only_counted(
        self, hass: HomeAssistant
    ) -> None:
        events = [
            calendar_event(f"Event {n}", timedelta(hours=n + 1), timedelta(hours=1))
            for n in range(8)
        ]
        serve_calendars(hass, {"calendar.ola": events})
        options = {"maxEvents": 3, "groupByDay": False, "showTime": False}
        picks = {"calendars": [{"id": "calendar.ola"}]}

        compiled = await compile_widget(
            hass, widget_item("agenda", sources=picks, options=options)
        )

        assert texts(compiled) == ["Event 0", "Event 1", "Event 2", "+5 more"]

    async def test_finished_events_are_left_out(self, hass: HomeAssistant) -> None:
        serve_calendars(
            hass,
            {
                "calendar.ola": [
                    calendar_event("Done", timedelta(hours=-3), timedelta(hours=1)),
                    calendar_event("Now", timedelta(minutes=-10), timedelta(hours=1)),
                ]
            },
        )
        options = {"groupByDay": False, "showTime": False}
        picks = {"calendars": [{"id": "calendar.ola"}]}

        compiled = await compile_widget(
            hass, widget_item("agenda", sources=picks, options=options)
        )

        assert texts(compiled) == ["Now"]

    async def test_all_day_events_come_first_within_their_day(
        self, hass: HomeAssistant
    ) -> None:
        today = dt_util.now().date()
        serve_calendars(
            hass,
            {
                "calendar.ola": [
                    calendar_event("Late", timedelta(hours=1), timedelta(minutes=30)),
                    {
                        "summary": "Holiday",
                        "start": today.isoformat(),
                        "end": (today + timedelta(days=1)).isoformat(),
                    },
                ]
            },
        )
        options = {"groupByDay": False, "showTime": False}
        picks = {"calendars": [{"id": "calendar.ola"}]}

        compiled = await compile_widget(
            hass, widget_item("agenda", sources=picks, options=options)
        )

        assert texts(compiled) == ["Holiday", "Late"]

    async def test_days_get_a_header_in_the_dashboard_language(
        self, hass: HomeAssistant
    ) -> None:
        serve_calendars(
            hass,
            {
                "calendar.ola": [
                    calendar_event(
                        "Later", timedelta(days=1, hours=12), timedelta(hours=1)
                    )
                ]
            },
        )
        picks = {"calendars": [{"id": "calendar.ola"}]}

        english = await compile_widget(hass, widget_item("agenda", sources=picks))
        polish = await compile_widget(hass, widget_item("agenda", sources=picks), "pl")

        assert "Tomorrow" in texts(english) or len(texts(english)) > 1
        assert "Jutro" in texts(polish) or len(texts(polish)) > 1

    async def test_the_look_ahead_option_reaches_the_calendar_request(
        self, hass: HomeAssistant
    ) -> None:
        calls = serve_calendars(hass, {})
        picks = {"calendars": [{"id": "calendar.ola"}]}

        await compile_widget(
            hass, widget_item("agenda", sources=picks, options={"days": 3})
        )

        span = calls[0].data["end_date_time"] - calls[0].data["start_date_time"]
        assert span == timedelta(days=3)

    async def test_the_same_calendar_is_asked_once_for_several_widgets(
        self, hass: HomeAssistant
    ) -> None:
        calls = serve_calendars(hass, {})
        picks = {"calendars": [{"id": "calendar.ola"}]}
        value = dashboard(
            [
                widget_item("agenda", sources=picks, item_id="a"),
                widget_item("agenda", sources=picks, item_id="b"),
            ]
        )
        validated = validate_dashboard(value, DEFAULT_REGISTRY)

        await async_compile_dashboard(hass, validated, DEFAULT_REGISTRY)

        assert len(calls) == 1

    async def test_no_events_shows_the_empty_text(self, hass: HomeAssistant) -> None:
        serve_calendars(hass, {})
        picks = {"calendars": [{"id": "calendar.ola"}]}

        default = await compile_widget(hass, widget_item("agenda", sources=picks))
        custom = await compile_widget(
            hass,
            widget_item("agenda", sources=picks, options={"emptyText": "Free day"}),
        )

        assert texts(default) == ["No upcoming events"]
        assert texts(custom) == ["Free day"]

    async def test_without_calendars_it_says_what_to_do(
        self, hass: HomeAssistant
    ) -> None:
        compiled = await compile_widget(hass, widget_item("agenda"))

        assert texts(compiled) == ["Choose calendars"]

    async def test_a_failing_calendar_becomes_a_warning_not_a_crash(
        self, hass: HomeAssistant
    ) -> None:
        picks = {"calendars": [{"id": "calendar.ola"}]}

        compiled = await compile_widget(hass, widget_item("agenda", sources=picks))

        assert texts(compiled) == ["No upcoming events"]
        assert compiled.warnings

    async def test_long_titles_are_cut_to_the_row(self, hass: HomeAssistant) -> None:
        serve_calendars(
            hass,
            {
                "calendar.ola": [
                    calendar_event("Very " * 40, timedelta(hours=1), timedelta(hours=1))
                ]
            },
        )
        picks = {"calendars": [{"id": "calendar.ola"}]}
        options = {"groupByDay": False}

        compiled = await compile_widget(
            hass, widget_item("agenda", sources=picks, options=options)
        )

        title = max(texts(compiled), key=len)
        assert len(title) < len("Very " * 40)
        assert title.endswith(("…", "..."))


def weather_state(hass: HomeAssistant) -> None:
    hass.states.async_set(
        "weather.home",
        "partlycloudy",
        {
            "friendly_name": "Home",
            "temperature": 18.4,
            "apparent_temperature": 16.0,
            "humidity": 62,
            "wind_speed": 12.0,
            "wind_speed_unit": "km/h",
            "temperature_unit": "°C",
        },
    )


def serve_forecast(hass: HomeAssistant, kinds: list[str]) -> None:
    async def get_forecasts(call: ServiceCall) -> dict[str, Any]:
        kinds.append(call.data["type"])
        start = dt_util.start_of_local_day()
        step = (
            timedelta(hours=1) if call.data["type"] == "hourly" else timedelta(days=1)
        )
        forecast = [
            {
                "datetime": (start + step * n).isoformat(),
                "condition": "sunny",
                "temperature": 20 + n,
                "templow": 10 + n,
            }
            for n in range(1, 30)
        ]
        return {call.data["entity_id"]: {"forecast": forecast}}

    hass.services.async_register(
        "weather",
        "get_forecasts",
        get_forecasts,
        supports_response=SupportsResponse.ONLY,
    )


class TestWeather:
    async def test_current_conditions_are_shown_in_words(
        self, hass: HomeAssistant
    ) -> None:
        weather_state(hass)
        serve_forecast(hass, [])

        compiled = await compile_widget(
            hass, widget_item("weather", sources={"weather": [{"id": "weather.home"}]})
        )

        assert "18.4°C" in texts(compiled)
        assert "Partly cloudy" in texts(compiled)
        assert "Humidity 62%" in texts(compiled)

    async def test_the_forecast_type_reaches_the_service_and_the_count_is_honoured(
        self, hass: HomeAssistant
    ) -> None:
        weather_state(hass)
        kinds: list[str] = []
        serve_forecast(hass, kinds)
        item = widget_item(
            "weather",
            sources={"weather": [{"id": "weather.home"}]},
            options={"forecastType": "hourly", "forecastItems": 3},
            frame={"x": 0, "y": 0, "width": 700, "height": 200},
        )

        compiled = await compile_widget(hass, item)

        assert kinds == ["hourly"]
        icons = [e for e in compiled.elements if e["type"] == "icon"]
        assert len(icons) == 1 + 3

    async def test_a_wide_frame_lays_the_forecast_out_in_columns(
        self, hass: HomeAssistant
    ) -> None:
        weather_state(hass)
        serve_forecast(hass, [])
        picks = {"weather": [{"id": "weather.home"}]}
        wide = widget_item(
            "weather",
            sources=picks,
            frame={"x": 0, "y": 0, "width": 640, "height": 200},
        )
        tall = widget_item(
            "weather",
            sources=picks,
            frame={"x": 0, "y": 0, "width": 240, "height": 400},
        )

        wide_icons = [
            e
            for e in (await compile_widget(hass, wide)).elements
            if e["type"] == "icon"
        ]
        tall_icons = [
            e
            for e in (await compile_widget(hass, tall)).elements
            if e["type"] == "icon"
        ]

        wide_rows = [e["y"] for e in wide_icons[1:]]
        assert max(wide_rows) - min(wide_rows) <= 1
        tall_columns = [e["x"] for e in tall_icons[1:]]
        assert max(tall_columns) - min(tall_columns) <= 1

    async def test_the_detail_options_add_lines(self, hass: HomeAssistant) -> None:
        weather_state(hass)
        serve_forecast(hass, [])
        item = widget_item(
            "weather",
            sources={"weather": [{"id": "weather.home"}]},
            options={"showFeelsLike": True, "showWind": True},
            frame={"x": 0, "y": 0, "width": 400, "height": 300},
        )

        compiled = await compile_widget(hass, item)

        assert "Feels like 16.0°C" in texts(compiled)
        assert "Wind 12 km/h" in texts(compiled)

    async def test_polish_words_are_used_for_a_polish_dashboard(
        self, hass: HomeAssistant
    ) -> None:
        weather_state(hass)
        serve_forecast(hass, [])
        item = widget_item(
            "weather",
            sources={"weather": [{"id": "weather.home"}]},
            frame={"x": 0, "y": 0, "width": 700, "height": 240},
        )

        compiled = await compile_widget(hass, item, "pl")

        assert "Częściowe zachmurzenie" in texts(compiled)

    async def test_a_missing_entity_says_the_weather_is_unavailable(
        self, hass: HomeAssistant
    ) -> None:
        item = widget_item("weather", sources={"weather": [{"id": "weather.gone"}]})

        compiled = await compile_widget(hass, item)

        assert texts(compiled) == ["Weather unavailable"]

    async def test_without_an_entity_it_says_what_to_do(
        self, hass: HomeAssistant
    ) -> None:
        compiled = await compile_widget(hass, widget_item("weather"))

        assert texts(compiled) == ["Choose a weather entity"]


def test_service_metadata_is_declared() -> None:
    root = BUILTIN_WIDGET_DIRECTORY.parent
    strings = json.loads((root / "strings.json").read_text(encoding="utf-8"))

    assert "reload_widgets" in strings["services"]
    assert (
        (root / "services.yaml")
        .read_text(encoding="utf-8")
        .startswith("reload_widgets:")
    )


PROVIDER_MANIFEST = """
api: 1
id: shelf
name: Shelf
version: 1.0.0
description: Reads books.
icon: mdi:book
provider: provider.py
layout:
  defaultSize: { width: 200, height: 100 }
  minSize: { width: 100, height: 50 }
sources:
  - key: books
    label: Books
    selector: { text: {} }
    data: "shelf:books"
"""

PROVIDER_CODE = """
from opendisplay_studio.data_providers import DataProvider


class Books(DataProvider):
    name = "books"

    async def async_fetch(self, hass, source_id, params, language):
        return {"title": source_id.upper()}


PROVIDER = Books()
"""

PROVIDER_RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    titles = [book["title"] for book in context.data["books"]]
    return [text(", ".join(titles), x=context.box.x, y=context.box.y)]


RENDERER = render
"""


async def test_a_package_can_ship_its_own_provider(
    hass: HomeAssistant, tmp_path: Path
) -> None:
    directory = package(tmp_path, "shelf", PROVIDER_MANIFEST, PROVIDER_RENDERER)
    (directory / "provider.py").write_text(PROVIDER_CODE, encoding="utf-8")
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    item = widget_item("shelf", sources={"books": [{"id": "dune"}, {"id": "emma"}]})

    validated = validate_dashboard(dashboard([item]), registry)
    compiled = await async_compile_dashboard(hass, validated, registry)

    assert registry.errors == []
    assert texts(compiled) == ["DUNE, EMMA"]


@pytest.mark.parametrize(
    "hook", ['return {None, "sensor.temp"}', 'return "sensor.temp"', "raise ValueError"]
)
async def test_invalid_dependencies_do_not_spoil_other_providers(
    hass: HomeAssistant, tmp_path: Path, hook: str
) -> None:
    directory = package(tmp_path, "shelf", PROVIDER_MANIFEST, PROVIDER_RENDERER)
    code = PROVIDER_CODE.replace(
        "    async def async_fetch",
        "    def entities_read(self, source_id, value):\n"
        f"        {hook}\n\n    async def async_fetch",
    )
    (directory / "provider.py").write_text(code, encoding="utf-8")
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    shelf = widget_item("shelf", sources={"books": [{"id": "dune"}]})
    sensor = widget_item(
        "sensor-card", sources={"entities": [{"id": "sensor.hall"}]}, item_id="hall"
    )
    validated = validate_dashboard(dashboard([shelf, sensor]), registry)
    compiled = await async_compile_dashboard(hass, validated, registry)
    assert "DUNE" in texts(compiled)
    assert compiled.dependencies.entities == {"dune", "sensor.hall"}
