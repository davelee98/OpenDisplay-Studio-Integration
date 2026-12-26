"""The starter dashboards suit every display they are offered for, and hold no home."""

from __future__ import annotations

import json
import re
import shutil
from collections import Counter
from copy import deepcopy
from datetime import timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any, ClassVar

import pytest
from homeassistant.core import SupportsResponse

from custom_components.opendisplay_studio.const import SENT_PREFIX
from custom_components.opendisplay_studio.dashboard_import import (
    Choices,
    Installation,
    prepare_new,
)
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    async_render_dashboard,
    preview_margin,
)
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.source_slots import MAX_LABEL_LENGTH
from custom_components.opendisplay_studio.starters import (
    STARTER_DIRECTORY,
    load_starters,
    shipped_starters,
    starters_for,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from scripts.widget_devkit.scenario import context_for, render_with_warnings

from .test_entity_choices import here
from .test_media_rotation import media_picture
from .test_output_matches_preview import picture, same_picture
from .test_widgets import calendar_event, serve_calendars, serve_forecast, weather_state

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Size = tuple[int, int]

LANGUAGES = ("en", "de", "pl")
PALETTES = ("bw", "spectra6")
INDEX = json.loads((STARTER_DIRECTORY / "index.json").read_text("utf-8"))
STARTER_IDS = [entry["id"] for entry in INDEX]


def english_texts(entry: dict[str, Any]) -> dict[str, Any]:
    """Return the texts of a starter as a translation has them."""
    file = json.loads((STARTER_DIRECTORY / f"{entry['id']}.json").read_text("utf-8"))
    items = file["dashboard"]["items"]
    titles = {
        item["id"]: item["widget"]["options"]["text"]
        for item in items
        if "text" in item["widget"].get("options", {})
    }
    return {
        "name": file["dashboard"]["name"],
        "description": entry["description"],
        "items": {item["id"]: item["name"] for item in items},
        "slots": {slot["id"]: slot["label"] for slot in file["slots"]},
        **({"texts": titles} if titles else {}),
    }


ENGLISH = {entry["id"]: english_texts(entry) for entry in INDEX}
# What the file of each language holds.
TRANSLATED = {
    language: json.loads(
        (STARTER_DIRECTORY / "translations" / f"{language}.json").read_text("utf-8")
    )
    for language in ("de", "pl")
}
# What is shown. Polish may lack a starter, which is in English then.
TEXTS = {
    "en": ENGLISH,
    "de": TRANSLATED["de"],
    "pl": ENGLISH | TRANSLATED["pl"],
}

# `frontend-src/src/display-profiles.test.ts` keeps these the sizes of the displays the
# editor knows.
PREDEFINED: list[Size] = [
    (width, height)
    for width, height in json.loads(
        (Path(__file__).parent / "fixtures" / "display_sizes.json").read_text()
    )
]
# Small tags the editor has no profile for.
OTHER_TAGS: list[Size] = [(296, 128), (250, 122)]
SIZES = sorted(
    {
        size
        for width, height in [*PREDEFINED, *OTHER_TAGS]
        for size in ((width, height), (height, width))
    }
)

SMALL = {"door-sign", "bins"}
MEDIUM = {*SMALL, "my-day", "weather", "climate"}
LARGE = {*MEDIUM, "family"}
OFFERS: dict[Size, set[str]] = {
    (122, 250): set(),
    (128, 296): set(),
    (152, 522): set(),
    # The names and readings of Climate at home do not fit in 272 pixels.
    (272, 792): SMALL,
    (300, 400): {*SMALL, "climate"},
    (400, 300): MEDIUM,
    (792, 272): MEDIUM,
    (480, 648): LARGE,
    (480, 800): LARGE,
    (640, 960): LARGE,
    (648, 480): LARGE,
    (672, 960): LARGE,
    (768, 960): LARGE,
    (800, 480): {*LARGE, "home", "house-check"},
    (960, 640): LARGE,
    (960, 672): LARGE,
    (960, 768): LARGE,
    (1200, 1600): LARGE,
    (1600, 1200): LARGE,
}


def offers(size: Size, language: str = "en", palette: str = "bw") -> dict[str, Any]:
    """Return what the panel gets for a display, by the id of the starter."""
    width, height = size
    display = {"width": width, "height": height, "palette": palette, "padding": 0}
    found = starters_for(
        shipped_starters(DEFAULT_REGISTRY), display, language, DEFAULT_REGISTRY
    )
    return {starter["id"]: starter for starter in found}


def size_of(starter_id: str) -> Size:
    """Return a display that a starter is offered for."""
    return (296, 160) if starter_id in SMALL else (800, 480)


def file_of(starter_id: str, **offered: Any) -> dict[str, Any]:
    file: dict[str, Any] = offers(size_of(starter_id), **offered)[starter_id]["file"]
    return file


def design_of(file: dict[str, Any], installation: Installation | None = None) -> Any:
    """Return the design a file without any choice becomes."""
    return prepare_new(
        file,
        installation
        or Installation(DEFAULT_REGISTRY, DEFAULT_PRIMITIVES, BUNDLED_FONTS),
    )["design"]


def created(
    hass: HomeAssistant,
    starter_id: str,
    slots: dict[str, list[str]],
    rotation: int = 0,
) -> dict[str, Any]:
    """Return the ready dashboard a starter becomes with these answers."""
    result = prepare_new(file_of(starter_id), here(hass), Choices(slots=slots))
    value = {
        "schemaVersion": 1,
        "id": "hall",
        "status": "ready",
        **result["design"],
    }
    value["display"] |= {"rotation": rotation, "deviceId": "test-device"}
    return validate_dashboard(value, DEFAULT_REGISTRY)


class TestFiles:
    """Each file is a complete dashboard that any Studio can also import."""

    def test_there_are_enough_in_both_modes(self) -> None:
        modes = Counter(file_of(one)["dashboard"]["mode"] for one in STARTER_IDS)

        assert modes == {"basic": 6, "advanced": 2}

    def test_every_file_is_listed(self) -> None:
        files = {path.stem for path in STARTER_DIRECTORY.glob("*.json")} - {"index"}

        assert files == set(STARTER_IDS)
        assert [
            one.starter_id for one in shipped_starters(DEFAULT_REGISTRY)
        ] == STARTER_IDS

    @pytest.mark.parametrize("starter_id", STARTER_IDS)
    def test_only_built_in_inklets_with_every_required_source_asked_for_once(
        self, starter_id: str
    ) -> None:
        file = json.loads((STARTER_DIRECTORY / f"{starter_id}.json").read_text())
        items = design_of(file)["items"]
        required = Counter(
            (item["id"], source["key"])
            for item in items
            for source in DEFAULT_REGISTRY.definition(item["widget"]["type"])["sources"]
            if source["required"]
        )

        # The default registry has only the Inklets of Studio.
        types = {item["widget"]["type"] for item in items}
        assert types <= set(DEFAULT_REGISTRY.widget_types)
        filled = Counter(
            (fill["item"], fill["source"])
            for slot in file["slots"]
            for fill in slot["fills"]
        )
        assert filled == required

    @pytest.mark.parametrize("starter_id", STARTER_IDS)
    def test_nothing_of_a_home_and_no_version_of_an_inklet(
        self, starter_id: str
    ) -> None:
        raw = (STARTER_DIRECTORY / f"{starter_id}.json").read_text("utf-8")
        file = json.loads(raw)

        for part in ("deviceId", "://", "{{", "{%", "expressions", "/local/"):
            assert part not in raw
        # An entity is `domain.name`; no text of a file has a dot inside a word.
        assert not re.search(r"\w\.\w", raw)
        for item in file["dashboard"]["items"]:
            assert item["widget"].keys() <= {"type", "options"}

    @pytest.mark.parametrize("starter_id", STARTER_IDS)
    async def test_only_colors_that_every_display_has(
        self, hass: HomeAssistant, starter_id: str
    ) -> None:
        raw = (STARTER_DIRECTORY / f"{starter_id}.json").read_text("utf-8")
        named = re.compile(r'"(red|yellow|blue|green|orange|gr[ae]y\w*|#\w+)"')

        assert not named.search(raw)
        design = created(hass, starter_id, {})
        for item in design["items"]:
            assert not named.search(json.dumps(item))


class TestSensorChart:
    """The chart shows readings, not technical facts a beginner does not know."""

    @pytest.mark.parametrize("starter_id", ["climate", "house-check"])
    def test_the_chart_has_no_chip_no_entity_id_and_no_time_of_the_last_change(
        self, starter_id: str
    ) -> None:
        items = design_of(file_of(starter_id))["items"]
        chart = next(one for one in items if one["widget"]["type"] == "sensor-chart")

        off = {"showChip": False, "showEntityId": False, "showUpdated": False}
        assert chart["widget"]["options"].items() >= off.items()


class TestTexts:
    """A starter is complete in every language Studio has."""

    # The same word in the other language.
    SAME_AS_ENGLISH: ClassVar = {"de": {"Agenda"}, "pl": {"Agenda"}}

    def flat(self, texts: dict[str, Any]) -> dict[tuple[str, ...], str]:
        found = {}

        def collect(part: Any, path: tuple[str, ...]) -> None:
            if isinstance(part, str):
                found[path] = part
                return
            for key, value in part.items():
                collect(value, (*path, key))

        collect(texts, ())
        return found

    def test_german_has_every_starter(self) -> None:
        assert TRANSLATED["de"].keys() == ENGLISH.keys()

    @pytest.mark.parametrize("language", ["de", "pl"])
    def test_a_translated_starter_has_every_text_and_nothing_in_english(
        self, language: str
    ) -> None:
        translated = TRANSLATED[language]
        english = self.flat({one: ENGLISH[one] for one in translated})
        own = self.flat(translated)

        assert own.keys() == english.keys()
        same = {text for path, text in own.items() if text == english[path]}
        assert same <= self.SAME_AS_ENGLISH[language]

    @pytest.mark.parametrize("language", LANGUAGES)
    @pytest.mark.parametrize("starter_id", STARTER_IDS)
    def test_the_texts_of_a_language_are_in_its_file(
        self, starter_id: str, language: str
    ) -> None:
        offer = offers(size_of(starter_id), language)[starter_id]
        texts = TEXTS[language][starter_id]

        design = design_of(offer["file"])

        assert (offer["name"], offer["description"]) == (
            texts["name"],
            texts["description"],
        )
        assert design["name"] == texts["name"]
        assert design["language"] == language
        assert {one["id"]: one["name"] for one in design["items"]} == texts["items"]
        assert all(len(one) <= MAX_LABEL_LENGTH for one in texts["slots"].values())


class TestOffers:
    """A starter is offered only where every Inklet has the room it needs."""

    @pytest.mark.parametrize("size", SIZES, ids=lambda size: f"{size[0]}x{size[1]}")
    def test_what_fits_a_display(self, size: Size) -> None:
        assert set(offers(size)) == OFFERS.get(size, SMALL)

    def test_every_predefined_display_has_one_the_usual_way_up(self) -> None:
        assert all(offers(size) for size in PREDEFINED)

    @pytest.mark.parametrize(
        ("starter_id", "smallest"),
        [
            ("family", (328, 303)),
            ("door-sign", (160, 80)),
            ("bins", (160, 96)),
            ("my-day", (327, 255)),
            # Its Inklets would fit in a width of 248; the index asks for more.
            ("climate", (300, 255)),
        ],
    )
    def test_not_one_pixel_below_its_smallest_display(
        self, starter_id: str, smallest: Size
    ) -> None:
        width, height = smallest

        assert starter_id in offers(smallest)
        assert starter_id not in offers((width, height - 1))
        assert starter_id not in offers((width - 1, height))

    @pytest.mark.parametrize("size", [(799, 480), (801, 480), (800, 481), (480, 800)])
    def test_an_advanced_one_only_for_its_own_size(self, size: Size) -> None:
        assert not {"home", "house-check"} & offers(size).keys()

    def test_a_padding_takes_room_too(self) -> None:
        display = {"width": 160, "height": 96, "palette": "bw", "padding": 4}

        assert not starters_for(
            shipped_starters(DEFAULT_REGISTRY), display, "en", DEFAULT_REGISTRY
        )

    @pytest.mark.parametrize("palette", PALETTES)
    def test_the_file_is_for_the_display_that_asked(self, palette: str) -> None:
        display = {"width": 648, "height": 480, "palette": palette, "padding": 6}

        found = starters_for(
            shipped_starters(DEFAULT_REGISTRY), display, "en", DEFAULT_REGISTRY
        )

        assert found
        for starter in found:
            design = design_of(starter["file"])
            assert design["display"].items() >= display.items()


def example_for(widget_type: str, options: dict[str, Any], language: str) -> Any:
    """Return the example data of an Inklet, in the language when it has some."""
    examples = DEFAULT_REGISTRY.package(widget_type).examples
    own = [one for one in examples.candidates if one["language"] == language]
    longest = max(own, key=lambda one: len(str(one["data"])), default=None)
    state = examples.select(options) if language == "en" or not longest else longest
    return {**state, "language": language, "options": options}


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("starter_id", STARTER_IDS)
def test_everything_fits_on_every_display_it_is_offered_for(
    starter_id: str, language: str
) -> None:
    problems = []
    drawn = 0
    for size in SIZES:
        for palette in PALETTES:
            offer = offers(size, language, palette).get(starter_id)
            if offer is None:
                continue
            for item in design_of(offer["file"])["items"]:
                widget_type = item["widget"]["type"]
                frame = item["frame"]
                state = example_for(widget_type, item["widget"]["options"], language)
                elements, warnings = render_with_warnings(
                    context_for(
                        DEFAULT_REGISTRY,
                        widget_type,
                        state,
                        (frame["width"], frame["height"]),
                        palette,
                    ),
                    DEFAULT_REGISTRY.renderer(widget_type),
                    widget_type,
                    DEFAULT_REGISTRY.definition(widget_type)["layout"]["minSize"],
                )
                assert elements
                drawn += 1
                problems += [(size, palette, item["name"], one) for one in warnings]

    assert drawn
    assert not problems


def furnish(hass: HomeAssistant) -> dict[str, list[str]]:
    """Set up one entity for every slot and return the answers, by slot."""
    weather_state(hass)
    serve_forecast(hass, [])
    calendars = [f"calendar.{name}" for name in ("family", "bins", "room")]
    for entity_id in calendars:
        hass.states.async_set(entity_id, "off", {"friendly_name": entity_id})
    event = calendar_event("Paper", timedelta(hours=-1), timedelta(hours=30))
    serve_calendars(hass, {one: [event] for one in calendars})

    async def get_items(call: ServiceCall) -> dict[str, Any]:
        entries = [{"summary": "Milk", "uid": "1", "status": "needs_action"}]
        return {one: {"items": entries} for one in call.data["entity_id"]}

    hass.services.async_register(
        "todo", "get_items", get_items, supports_response=SupportsResponse.ONLY
    )
    hass.states.async_set("todo.shopping", "1")
    for name, device_class, unit in (
        ("outdoor", "temperature", "°C"),
        ("indoor", "temperature", "°C"),
        ("damp", "humidity", "%"),
        ("phone", "battery", "%"),
        ("power", "power", "W"),
    ):
        attributes = {"device_class": device_class, "unit_of_measurement": unit}
        hass.states.async_set(f"sensor.{name}", "18.5", attributes)
    hass.states.async_set("light.hall", "on")
    hass.states.async_set("binary_sensor.door", "on", {"device_class": "door"})
    hass.states.async_set("binary_sensor.rain", "on", {"device_class": "moisture"})
    return {
        "weather": ["weather.home"],
        "calendars": ["calendar.family"],
        "calendar": ["calendar.room"],
        "bins": ["calendar.bins"],
        "lists": ["todo.shopping"],
        "outdoor-temperature": ["sensor.outdoor"],
        "indoor-temperature": ["sensor.indoor"],
        "indoor-humidity": ["sensor.damp"],
        "batteries": ["sensor.phone"],
        "states": ["light.hall", "binary_sensor.door"],
        "sensors": ["sensor.power"],
    }


@pytest.fixture
def answers(hass: HomeAssistant) -> dict[str, list[str]]:
    """The entity of a home for every slot."""
    return furnish(hass)


def answered(starter_id: str, answers: dict[str, list[str]]) -> dict[str, list[str]]:
    return {slot["id"]: answers[slot["id"]] for slot in file_of(starter_id)["slots"]}


@pytest.fixture
def received(hass: HomeAssistant, studio: OpenDisplayStudioData) -> list[bytes]:
    """The pictures that displays get."""
    pictures: list[bytes] = []

    async def upload(service: ServiceCall) -> None:
        token = service.data["image"]["media_content_id"].rsplit(SENT_PREFIX, 1)[-1]
        sent = studio.cache.get(token)
        assert sent is not None
        pictures.append(sent)

    hass.services.async_register("opendisplay", "upload_image", upload)
    return pictures


@pytest.fixture
def filled(
    hass: HomeAssistant,
    answers: dict[str, list[str]],
    starter_id: str,
    rotation: int,
) -> dict[str, Any]:
    """A dashboard with an entity in every slot; the test names both parameters."""
    return created(hass, starter_id, answered(starter_id, answers), rotation)


class TestCreating:
    """The slots of a starter are filled as those of any other file."""

    @pytest.mark.parametrize("rotation", [0, 90, 180, 270])
    @pytest.mark.parametrize("starter_id", STARTER_IDS)
    async def test_editor_media_source_and_sent_picture_are_the_same(
        self,
        hass: HomeAssistant,
        call: Call,
        received: list[bytes],
        filled: dict[str, Any],
    ) -> None:
        value = filled

        editor = await async_render_dashboard(
            hass, value, for_device=False, examples=True, with_margin=True
        )
        response = await call("send_to_device", dashboard=value)
        media = await media_picture(hass, value)

        assert response["success"], response
        assert not response["result"]["sourcePrompts"]
        assert not editor.compiled.example_messages
        assert not editor.compiled.warnings
        assert received == [media]
        margin = preview_margin(value["display"])
        width, height = value["display"]["width"], value["display"]["height"]
        shown = picture(editor.picture.png).crop(
            (margin, margin, margin + width, margin + height)
        )
        rotation = value["display"]["rotation"]
        assert same_picture(shown, picture(media).rotate(rotation, expand=True))

    @pytest.mark.usefixtures("studio")
    async def test_one_answer_fills_both_weather_inklets(
        self, hass: HomeAssistant, answers: dict[str, list[str]]
    ) -> None:
        kinds: list[str] = []
        serve_forecast(hass, kinds)

        questions = prepare_new(file_of("weather"), here(hass))["entities"]
        value = created(hass, "weather", {"weather": answers["weather"]})
        await async_render_dashboard(hass, value, for_device=True)

        assert [slot["usedBy"] for slot in questions["slots"]] == [
            ["Weather today", "Next hours"]
        ]
        assert [
            item["widget"]["sources"]
            for item in value["items"]
            if item["widget"]["sources"]
        ] == [{"weather": [{"id": "weather.home"}]}] * 2
        assert sorted(kinds) == ["daily", "hourly"]

    @pytest.mark.parametrize(
        ("starter_id", "slot", "chosen"),
        [
            ("house-check", "batteries", "sensor.outdoor"),
            ("weather", "weather", "calendar.family"),
            ("climate", "outdoor-temperature", "sensor.power"),
            ("climate", "indoor-temperature", "sensor.damp"),
            ("climate", "indoor-humidity", "sensor.indoor"),
            ("house-check", "states", "binary_sensor.rain"),
            ("house-check", "sensors", "light.hall"),
        ],
    )
    @pytest.mark.usefixtures("answers")
    async def test_an_entity_of_the_wrong_kind_is_not_offered_and_refused(
        self, call: Call, starter_id: str, slot: str, chosen: str
    ) -> None:
        file = file_of(starter_id)

        report = await call("read_dashboard_file", file=file)
        refused = await call(
            "read_dashboard_file", file=file, choices={"slots": {slot: [chosen]}}
        )

        assert chosen not in offered_for(report["result"], slot)
        assert refused["error"]["code"] == "entity_does_not_fit"
        assert (await call("bootstrap"))["result"]["dashboards"] == []

    @pytest.mark.parametrize("starter_id", STARTER_IDS)
    async def test_what_the_labels_ask_for_is_offered(
        self,
        call: Call,
        answers: dict[str, list[str]],
        starter_id: str,
    ) -> None:
        report = await call("read_dashboard_file", file=file_of(starter_id))

        for slot, chosen in answered(starter_id, answers).items():
            assert set(chosen) <= offered_for(report["result"], slot)

    async def test_a_skipped_calendar_says_so_on_the_display(
        self,
        hass: HomeAssistant,
        call: Call,
        received: list[bytes],
        answers: dict[str, list[str]],
    ) -> None:
        value = created(hass, "my-day", {"weather": answers["weather"]})

        preview = await call("compose_preview", dashboard=value)
        response = await call("send_to_device", dashboard=value)
        media = await media_picture(hass, value)
        rendered = await async_render_dashboard(hass, value, for_device=True)

        agenda = next(item for item in value["items"] if item["id"] == "agenda")
        assert not agenda["widget"]["sources"].get("calendars")
        assert preview["result"]["exampleItems"] == ["agenda"]
        assert response["result"]["sourcePrompts"] == ["Agenda"]
        assert "Choose calendars" in json.dumps(rendered.compiled.elements)
        assert received == [media] == [rendered.picture.png]


def offered_for(report: dict[str, Any], slot_id: str) -> set[str]:
    """Return the entities the import lets the user pick for a slot."""
    slots = {slot["id"]: slot for slot in report["entities"]["slots"]}
    offered = [set(report["entities"]["offers"][n]) for n in slots[slot_id]["fits"]]
    assert offered, "every entity is offered"
    return set.intersection(*offered)


class TestLoading:
    """One broken file of ours must not take the others away."""

    DISPLAY: ClassVar[dict[str, Any]] = {
        "width": 800,
        "height": 480,
        "palette": "bw",
        "padding": 0,
    }

    @pytest.fixture
    def folder(self, tmp_path: Path) -> Path:
        return Path(shutil.copytree(STARTER_DIRECTORY, tmp_path / "starters"))

    def offered(
        self,
        folder: Path,
        language: str = "en",
        registry: WidgetRegistry = DEFAULT_REGISTRY,
    ) -> dict[str, dict[str, Any]]:
        starters = load_starters(folder, registry)
        found = starters_for(starters, self.DISPLAY, language, registry)
        return {one["id"]: one for one in found}

    @pytest.mark.parametrize(
        "content",
        [None, "[", "[]", '{"format": "other"}', '{"format": 1, "version": 2}'],
    )
    def test_a_broken_starter_is_logged_and_left_out(
        self, folder: Path, caplog: pytest.LogCaptureFixture, content: str | None
    ) -> None:
        path = folder / "bins.json"
        if content is None:
            path.unlink()
        else:
            path.write_text(content)

        found = list(self.offered(folder))

        assert found == [one for one in STARTER_IDS if one != "bins"]
        assert caplog.text.count("Cannot read the starter bins") == 1

    @pytest.mark.parametrize(
        ("place", "wrong"),
        [
            (("dashboard", "items", 0, "region"), "nowhere"),
            (("dashboard", "items", 0, "widget"), {}),
            (("dashboard", "layout", "regions"), []),
            (("dashboard", "display", "palette"), "cmyk"),
            (("slots", 0, "fills", 0, "source"), "nothing"),
            (("slots", 0, "selector"), {"entity": {}}),
        ],
    )
    def test_a_starter_that_no_import_would_take_is_left_out(
        self,
        folder: Path,
        caplog: pytest.LogCaptureFixture,
        place: tuple[Any, ...],
        wrong: Any,
    ) -> None:
        file = json.loads((folder / "bins.json").read_text())
        part = file
        for key in place[:-1]:
            part = part[key]
        part[place[-1]] = wrong
        (folder / "bins.json").write_text(json.dumps(file))

        assert list(self.offered(folder)) == [
            one for one in STARTER_IDS if one != "bins"
        ]
        assert caplog.text.count("Cannot read the starter bins") == 1

    def test_a_layout_without_a_gap_has_the_usual_one(self, folder: Path) -> None:
        file = json.loads((folder / "my-day.json").read_text())
        del file["dashboard"]["layout"]["gap"]
        (folder / "my-day.json").write_text(json.dumps(file))

        assert list(self.offered(folder)) == STARTER_IDS

    def test_a_split_without_room_on_a_display_only_keeps_its_starter_back(
        self, folder: Path
    ) -> None:
        file = json.loads((folder / "my-day.json").read_text())
        dashboard = file["dashboard"]
        dashboard["display"] |= {"width": 4096, "height": 4096}
        whole = dashboard["layout"]["regions"][0]["id"]
        narrow = {"region": whole, "newRegion": "narrow", "direction": "columns"}
        dashboard["layout"]["splits"] = [{**narrow, "sizes": [2000, 1]}]
        (folder / "my-day.json").write_text(json.dumps(file))

        assert list(self.offered(folder)) == [
            one for one in STARTER_IDS if one != "my-day"
        ]

    @pytest.mark.parametrize("content", ["[", "[]", "null", None])
    def test_a_broken_language_falls_back_to_english(
        self, folder: Path, caplog: pytest.LogCaptureFixture, content: str | None
    ) -> None:
        path = folder / "translations" / "de.json"
        if content is None:
            path.write_bytes(b"\xff")
        else:
            path.write_text(content)

        starters = load_starters(folder, DEFAULT_REGISTRY)

        for language, texts in (("de", "en"), ("pl", "pl")):
            found = starters_for(starters, self.DISPLAY, language, DEFAULT_REGISTRY)
            assert [one["name"] for one in found] == [
                TEXTS[texts][starter_id]["name"] for starter_id in STARTER_IDS
            ]
        assert caplog.text.count("Cannot read") == 1

    def test_a_starter_without_polish_texts_is_in_english(
        self, folder: Path, caplog: pytest.LogCaptureFixture
    ) -> None:
        texts = deepcopy(TRANSLATED["pl"])
        del texts["bins"]
        (folder / "translations" / "pl.json").write_text(json.dumps(texts))

        polish = self.offered(folder, "pl")

        assert polish["bins"]["name"] == ENGLISH["bins"]["name"]
        assert polish["my-day"]["name"] == TEXTS["pl"]["my-day"]["name"]
        assert "Cannot read" not in caplog.text

    @pytest.mark.parametrize(
        ("place", "wrong"),
        [(("slots",), {}), (("name",), 5), (("slots", "bins"), "x" * 101)],
    )
    def test_a_broken_text_leaves_only_its_starter_in_english(
        self,
        folder: Path,
        caplog: pytest.LogCaptureFixture,
        place: tuple[str, ...],
        wrong: Any,
    ) -> None:
        texts = deepcopy(TEXTS["de"])
        part = texts["bins"]
        for key in place[:-1]:
            part = part[key]
        part[place[-1]] = wrong
        (folder / "translations" / "de.json").write_text(json.dumps(texts))

        german = self.offered(folder, "de")

        assert german["bins"]["name"] == TEXTS["en"]["bins"]["name"]
        assert german["my-day"]["name"] == TEXTS["de"]["my-day"]["name"]
        assert caplog.text.count("Cannot read") == 1

    @pytest.mark.parametrize(
        "entry",
        [
            "bins",
            None,
            {},
            {"id": "bins"},
            {"id": 5, "icon": "mdi:home", "description": "Bins"},
            {"id": "bins", "icon": "mdi:home", "description": ""},
            {**INDEX[0], "minSize": 5},
            {**INDEX[0], "minSize": {"width": "300"}},
            {**INDEX[0], "minSize": {"depth": 300}},
        ],
    )
    def test_a_broken_entry_of_the_index_is_left_out(
        self, folder: Path, caplog: pytest.LogCaptureFixture, entry: Any
    ) -> None:
        (folder / "index.json").write_text(json.dumps([entry, *INDEX[1:]]))

        assert list(self.offered(folder)) == STARTER_IDS[1:]
        assert caplog.text.count("Cannot read the starter") == 1

    @pytest.mark.parametrize("content", [None, b"no picture"])
    def test_a_starter_without_its_picture_is_still_offered(
        self, folder: Path, content: bytes | None
    ) -> None:
        path = folder / "pictures" / "bins.png"
        if content is None:
            path.unlink()
        else:
            path.write_bytes(content)

        found = self.offered(folder)

        assert list(found) == STARTER_IDS
        assert found["bins"]["picture"] is None
        assert found["my-day"]["picture"]

    @pytest.mark.parametrize("content", ["[", "{}"])
    def test_a_broken_index_leaves_no_starter(
        self, folder: Path, caplog: pytest.LogCaptureFixture, content: str
    ) -> None:
        (folder / "index.json").write_text(content)

        assert not self.offered(folder)
        assert "Cannot read" in caplog.text

    @pytest.mark.parametrize("broken", ["sensor_chart", "agenda"])
    @pytest.mark.parametrize("stand_in", [False, True])
    def test_only_with_the_inklets_of_studio(
        self, folder: Path, tmp_path: Path, broken: str, *, stand_in: bool
    ) -> None:
        """A package of the user can have the id of one of ours that is broken."""
        ours = shutil.copytree(BUILTIN_WIDGET_DIRECTORY, tmp_path / "ours")
        theirs = tmp_path / "theirs"
        theirs.mkdir()
        shutil.move(ours / broken, theirs if stand_in else tmp_path / "gone")
        registry = WidgetRegistry.from_directories(ours, theirs)
        widget_type = broken.replace("_", "-")
        assert (widget_type in registry.widget_types) is stand_in

        found = self.offered(folder, registry=registry)

        with_it = {
            "sensor_chart": {"climate", "house-check"},
            "agenda": {"my-day", "home"},
        }
        assert found.keys() == set(STARTER_IDS) - with_it[broken]


class TestCommand:
    """The panel asks which starters fit a display."""

    DISPLAY: ClassVar[dict[str, Any]] = {
        "width": 800,
        "height": 480,
        "padding": 0,
        "palette": "bwry",
    }

    async def test_the_starters_for_a_display(self, call: Call) -> None:
        response = await call("list_starters", **self.DISPLAY)

        starters = response["result"]["starters"]
        assert [one["id"] for one in starters] == STARTER_IDS
        first = starters[0]
        file = first.pop("file")
        assert first.pop("picture").startswith("data:image/png;base64,")
        assert first == {
            "id": "my-day",
            "icon": "mdi:calendar-today",
            "name": TEXTS["en"]["my-day"]["name"],
            "description": TEXTS["en"]["my-day"]["description"],
            "mode": "basic",
        }
        read = await call("read_dashboard_file", file=file)
        assert read["result"]["design"]["display"].items() >= self.DISPLAY.items()

    @pytest.mark.parametrize(
        ("language", "texts"), [("de-AT", "de"), ("pl", "pl"), ("fr", "en")]
    )
    async def test_the_nearest_language(
        self, call: Call, language: str, texts: str
    ) -> None:
        response = await call("list_starters", **self.DISPLAY, language=language)

        for starter in response["result"]["starters"]:
            assert starter["name"] == TEXTS[texts][starter["id"]]["name"]
            assert starter["file"]["dashboard"]["language"] == language
            read = await call("read_dashboard_file", file=starter["file"])
            assert read["success"], read

    @pytest.mark.parametrize(
        "wrong",
        [
            {"width": 63},
            {"height": 4097},
            {"padding": -1},
            {"padding": True},
            {"padding": 240},
            {"palette": "cmyk"},
            {"language": ""},
            {"language": "de_AT"},
            {"language": "english"},
            {"language": 5},
        ],
    )
    async def test_a_display_that_does_not_exist_is_refused(
        self, call: Call, wrong: dict[str, Any]
    ) -> None:
        response = await call("list_starters", **{**self.DISPLAY, **wrong})

        assert response["error"]["code"] == "invalid_format"

    @pytest.mark.parametrize("size", [(64, 64), (800, 480), (4096, 64), (4096, 4096)])
    @pytest.mark.parametrize("padding", [0, 8, 31, 239])
    @pytest.mark.parametrize("language", ["en", "de-AT", "DE", "zh-Hant-TW"])
    async def test_every_offer_can_be_imported(
        self, call: Call, size: Size, padding: int, language: str
    ) -> None:
        display = {"width": size[0], "height": size[1], "palette": "bw"}

        response = await call(
            "list_starters", **display, padding=padding, language=language
        )

        if padding * 2 >= min(size):
            assert response["error"]["code"] == "invalid_format"
            return
        for starter in response["result"]["starters"]:
            read = await call("read_dashboard_file", file=starter["file"])
            assert read["success"], read

    @pytest.mark.usefixtures("studio")
    async def test_only_an_administrator_may_ask(
        self,
        hass: HomeAssistant,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
        hass_read_only_access_token: str,
    ) -> None:
        client = await hass_ws_client(hass, hass_read_only_access_token)

        await client.send_json_auto_id(
            {"type": "opendisplay_studio/list_starters", **self.DISPLAY}
        )

        assert (await client.receive_json())["error"]["code"] == "unauthorized"
