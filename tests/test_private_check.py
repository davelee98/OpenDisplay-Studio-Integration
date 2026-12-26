"""A check tells nothing about the home, and neither it nor a review asks the web."""

from __future__ import annotations

import logging
from contextlib import ExitStack
from io import BytesIO
from operator import mul
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any
from unittest.mock import AsyncMock, Mock, patch

import pytest
from homeassistant.components.media_source import PlayMedia
from homeassistant.core import StateMachine
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.template import Template, TemplateEnvironment
from homeassistant.helpers.template.states import (
    AllStates,
    StateAttrTranslated,
    StateTranslated,
)
from jinja2 import nodes
from PIL import Image

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import (
    DashboardCheckError,
    RenderedDashboard,
    async_render_dashboard,
)
from custom_components.opendisplay_studio.outside_access import (
    Access,
    UncheckedField,
    UnloadedPicture,
)
from custom_components.opendisplay_studio.picture_gate import PictureGate
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
    common_strings,
)

from .field_dashboards import field_dashboards
from .test_automatic_layout import FLEX, automatic
from .test_history import FETCH, plot_element
from .test_images import WEB, image_element, png, primitive_item
from .test_items import container, dashboard, text
from .test_widgets import FRAME, HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator
    from pathlib import Path

    from homeassistant.core import HomeAssistant
    from pytest_homeassistant_custom_component.test_util.aiohttp import (
        AiohttpClientMocker,
    )

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Install = Callable[..., None]
    type Item = dict[str, Any]

CODE = "7391"
ALARM = "alarm_control_panel.secret"
READ_CODE = f"state_attr('{ALARM}', 'code')"
MEDIA = "homeassistant.components.media_source.async_resolve_media"
CAMERA = "homeassistant.components.camera.async_get_image"
UNKNOWN_IN_LINE_2 = "a filter or test in line 2 is unknown"
GUARDED = [Access.NOTHING, Access.WITHOUT_WEB]

FIELDS_WITH_DATA = """
sources:
  - key: readings
    label: Readings
    selector: {entity: {}}
    data: entity_state
    perSource:
      - key: second
        label: Second
        selector: {entity: {}}
        data: entity_state
"""
REQUIRED_SOURCE = """
sources:
  - key: readings
    label: Readings
    required: true
    selector: {entity: {}}
    data: entity_state
"""
OWN_PROVIDER = """
provider: provider.py
sources:
  - key: readings
    label: Readings
    selector: {entity: {}}
    data: "spy:spy"
homeData: {home: "spy:spy"}
displayData: {display: "spy:spy"}
"""
PROVIDER = """
from opendisplay_studio.data_providers import DataProvider

CALLS = []


class Spy(DataProvider):
    name = "spy"

    async def async_fetch(self, hass, source_id, params, language):
        CALLS.append("async_fetch")
        return {"state": "real"}

    def entities_read(self, source_id, value):
        CALLS.append("entities_read")
        return {source_id}

    def next_change(self, source_id, value):
        CALLS.append("next_change")

    def placeholder(self, source_id):
        CALLS.append("placeholder")
        return {}


PROVIDER = Spy()
PROVIDER.calls = CALLS
"""
SHOWS_DATA = """
from opendisplay_studio.sdk import text

CALLS = []


def render(context):
    CALLS.append(context)
    return [text(str(context.data), x=context.box.x, y=context.box.y)]


def next_change(context):
    CALLS.append("NEXT_CHANGE")


RENDERER = render
NEXT_CHANGE = next_change
"""
BUILDS_ADDRESS = """
def render(context):
    place = {"x": context.box.x, "y": context.box.y, "xsize": 40, "ysize": 30}
    return [{"type": "dlimg", "url": "https://" + "built.example/a.png", **place}]


RENDERER = render
"""
FAILS_WITH_TEXT = f"""
def render(context):
    raise ValueError("{CODE} " + str(context.display.font_dirs))


RENDERER = render
"""
UNDRAWABLE = f"""
def render(context):
    place = {{"x": context.box.x, "y": context.box.y}}
    return [{{"type": "icon", **place, "size": 20, "value": "no-{CODE}"}}]


RENDERER = render
"""
SIZES_WITHOUT_NUMBERS = """
def render(context):
    sizes = [{"xsize": "50%", "ysize": 30}, {"xsize": float("nan"), "ysize": 30}, {}]
    return [
        {
            "type": "dlimg",
            "url": f"https://example.org/{number}",
            "x": context.box.x,
            "y": context.box.y,
            **size,
        }
        for number, size in enumerate(sizes)
    ]


RENDERER = render
"""
EXAMPLE_FAILS = """
def render(context):
    place = {"x": context.box.x, "y": context.box.y}
    if context.sources.get("readings"):
        return [{"type": "no_such_type", **place}]
    size = {"xsize": 40, "ysize": 30}
    return [{"type": "dlimg", "url": "https://message.example/a.png", **place, **size}]


RENDERER = render
"""
EXAMPLE = """
reading:
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources: {readings: [{id: sensor.example}]}
  data: {readings: [Example]}
"""


@pytest.fixture(autouse=True)
def alarm(hass: HomeAssistant, aioclient_mock: AiohttpClientMocker) -> None:
    """
    Know a state that must not get out.

    The web is a mock before Studio gets its session, or no request would be counted.
    """
    assert not aioclient_mock.call_count
    hass.states.async_set(ALARM, "disarmed", {"code": int(CODE)})


@pytest.fixture
def install(studio: OpenDisplayStudioData, tmp_path: Path) -> Install:
    """Install an Inklet beside the built-in ones."""

    def add(
        name: str,
        renderer: str,
        manifest: str = "",
        files: dict[str, str] | None = None,
    ) -> None:
        header = HELLO_MANIFEST.format(widget_id=name) + manifest
        folder = package(tmp_path, name, header, renderer)
        for file, content in (files or {}).items():
            (folder / file).write_text(content, encoding="utf-8")
        registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
        assert registry.errors == []
        studio.widgets = registry

    return add


async def draw(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    *items: Item,
    access: Access = Access.NOTHING,
    **options: Any,
) -> RenderedDashboard:
    value = validate_dashboard(dashboard(list(items)), studio.widgets)
    return await async_render_dashboard(
        hass, value, for_device=False, access=access, **options
    )


def templated(template: str) -> Item:
    return {**text(), "expressions": {"value": template}}


def answer(rendered: RenderedDashboard) -> str:
    """Return everything that is known after a drawing, as a text to search in."""
    return repr(rendered.compiled)


def pixel(rendered: RenderedDashboard, x: int, y: int) -> tuple[int, ...]:
    image = Image.open(BytesIO(rendered.picture.png))
    found = image.convert("RGB").getpixel((x, y))
    assert isinstance(found, tuple)
    return found


def picture(url: str, item_id: str = "picture", **fields: Any) -> Item:
    item = primitive_item({**image_element(url), **fields})
    return {**item, "id": item_id}


@pytest.fixture
def home_untouched() -> Iterator[None]:
    """
    Fail when anything looks for an entity, or compiles or evaluates a template.

    Jinja swallows what a filter raises while it compiles, so the calls are counted too.
    """
    places = [
        (StateMachine, "get"),
        (StateMachine, "async_all"),
        (StateMachine, "async_entity_ids"),
        (StateMachine, "async_available"),
        (er, "async_get"),
        (er.EntityRegistry, "async_get"),
        (er.EntityRegistry, "async_get_entity_id"),
        (er.EntityRegistry, "async_is_registered"),
        (AllStates, "__call__"),
        (StateTranslated, "__call__"),
        (StateAttrTranslated, "__call__"),
        (TemplateEnvironment, "compile"),
        (Template, "async_render_to_info"),
        (Template, "async_render"),
    ]
    with ExitStack() as patches:
        calls = {
            place: patches.enter_context(
                patch.object(*place, side_effect=AssertionError)
            )
            for place in places
        }
        yield
    assert [place for place, call in calls.items() if call.called] == []


FIELD_ITEMS = {
    item["primitive"]["type"]: item
    for value in field_dashboards().values()
    for item in value["items"]
}


class TestTemplates:
    @pytest.mark.parametrize("primitive_type", sorted(DEFAULT_PRIMITIVES.types))
    async def test_no_field_of_any_element_shows_the_value(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        primitive_type: str,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        caplog.set_level(logging.DEBUG)
        plain = FIELD_ITEMS.get(primitive_type, {**picture(WEB), "id": "p"})
        keys = DEFAULT_PRIMITIVES.field_keys(primitive_type) - {"type"}
        templates = dict.fromkeys([*keys, "visible"], f"{{{{ {READ_CODE} }}}}")

        checked = await draw(hass, studio, {**plain, "expressions": templates})
        without = await draw(hass, studio, plain)

        assert CODE not in answer(checked)
        assert "disarmed" not in answer(checked)
        assert CODE not in caplog.text
        assert "disarmed" not in caplog.text
        assert checked.compiled.item_bounds == without.compiled.item_bounds
        assert checked.compiled.warnings == without.compiled.warnings
        fields = {one.field for one in checked.compiled.unchecked.fields}
        assert fields == {*templates}
        if primitive_type != "plot":
            assert checked.picture.png == without.picture.png

    async def test_the_alarm_code_is_no_position(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        item = {**text(), "expressions": {"x": f"{{{{ {READ_CODE} // 100 }}}}"}}

        checked = await draw(hass, studio, item)
        review = await draw(hass, studio, item, access=Access.WITHOUT_WEB)

        assert checked.compiled.item_bounds["t"]["x"] == 10
        assert review.compiled.item_bounds["t"]["x"] == int(CODE) // 100
        assert checked.compiled.unchecked.fields == (UncheckedField("t", "x"),)
        assert review.compiled.unchecked.fields == ()

    @pytest.mark.parametrize("state", ["disarmed", "armed_away"])
    @pytest.mark.parametrize("hidden", [False, True])
    async def test_what_is_shown_does_not_follow_a_state(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        state: str,
        hidden: bool,  # noqa: FBT001
    ) -> None:
        hass.states.async_set(ALARM, state)
        visible = {
            "expressions": {"visible": f"{{{{ is_state('{ALARM}', 'disarmed') }}}}"},
            "hidden": hidden,
        }
        inner = {**text("inner", value="Two"), **visible, "hidden": False}

        checked = await draw(
            hass,
            studio,
            {**text("t", value="One"), **visible},
            {**container("c", [inner]), **visible},
            {**widget_item("clock"), **visible},
        )

        shown = set() if hidden else {"t", "inner", "w"}
        assert set(checked.compiled.element_items) == shown
        assert set(checked.compiled.item_bounds) == {"t", "c", "inner", "w"}
        assert checked.compiled.unchecked.fields == tuple(
            UncheckedField(item_id, "visible") for item_id in ("t", "c", "inner", "w")
        )

    async def test_a_template_in_an_automatic_container_moves_no_neighbour(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        def row(**extra: Any) -> Item:
            first = {**text("first"), **extra}
            return automatic("row", FLEX, [first, text("second")])

        template = {"value": f"{{{{ 'long' * ({READ_CODE} // 1000) }}}}"}

        checked = await draw(hass, studio, row(expressions=template))
        plain = await draw(hass, studio, row())

        assert checked.compiled.item_bounds == plain.compiled.item_bounds

    async def test_wrong_syntax_is_told_without_the_template(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        template = f"{{{{ 1 }}}}\n{{{{ states('{ALARM}' }}}}"
        item = {**text(), "name": "Note", "expressions": {"value": template}}

        checked = await draw(hass, studio, item)

        [warning] = checked.compiled.warnings
        assert warning.as_dict() == {
            "code": "expression_failed",
            "itemId": "t",
            "itemName": "Note",
            "field": "value",
            "message": "the syntax is wrong in line 2",
        }
        assert checked.compiled.element_items == ["t"]

    @pytest.mark.parametrize(
        "constant",
        [
            f"'{ALARM}' | states",
            f"'{ALARM}' | state_translated",
            f"'{ALARM}' | state_attr_translated('code')",
        ],
    )
    async def test_a_filter_on_a_constant_tells_no_state(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, constant: str
    ) -> None:
        # Jinja calculates constants while it compiles. It then leaves out the unknown
        # filter, or stumbles over it, depending on the state.
        template = f"{{{{ (({constant}) == 'disarmed') and (1 | no_such_filter) }}}}"
        answers = []

        for state in ("disarmed", "armed_away", None):
            hass.states.async_remove(ALARM)
            if state is not None:
                hass.states.async_set(ALARM, state, {"code": state})
            checked = await draw(hass, studio, templated(template))
            told = checked.compiled
            answers.append((told.warnings, told.item_bounds, told.unchecked))

        assert all(one == answers[0] for one in answers)

    @pytest.mark.usefixtures("home_untouched")
    @pytest.mark.parametrize("name", ["states", "state_translated"])
    async def test_a_filter_on_a_constant_is_not_run(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, name: str
    ) -> None:
        template = f"{{{{ '{ALARM}' | {name} }}}}"

        checked = await draw(hass, studio, templated(template))

        assert checked.compiled.warnings == []

    async def test_a_calculation_with_constants_is_not_done(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        multiply = Mock(side_effect=mul)
        monkeypatch.setitem(nodes._binop_to_func, "*", multiply)
        item = templated("{{ 'long' * 1000 }}")

        await draw(hass, studio, item)

        multiply.assert_not_called()

        # The same place is used when a template is really evaluated.
        await draw(hass, studio, item, access=Access.FULL)

        multiply.assert_called_once_with("long", 1000)

    @pytest.mark.usefixtures("home_untouched")
    @pytest.mark.parametrize(
        ("template", "message"),
        [
            ("{{ 1 }}\n{{ 1 | secret_name }}", UNKNOWN_IN_LINE_2),
            ("{{ 1 }}\n{{ 1 is secret_name }}", UNKNOWN_IN_LINE_2),
            ("{{ 1 }}\n{% filter secret_name %}{% endfilter %}", UNKNOWN_IN_LINE_2),
            (
                f"{{{{ {'(' * 1000}1{')' * 1000} }}}}",
                "the template is nested too deeply",
            ),
        ],
        ids=["filter", "test", "block", "deep"],
    )
    async def test_what_cannot_work_is_told_without_the_template(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        template: str,
        message: str,
    ) -> None:
        checked = await draw(hass, studio, templated(template))

        [warning] = checked.compiled.warnings
        assert warning.code == "expression_failed"
        assert warning.details["message"] == message
        assert checked.compiled.element_items == ["t"]

    @pytest.mark.usefixtures("home_untouched")
    @pytest.mark.parametrize(
        "template",
        [
            "{{ states.sensor | map(attribute='state') | average(0) }}",
            f"{{{{ '{ALARM}' is is_state('disarmed') }}}}",
            "{% for x in [1] %}{% break %}{% endfor %}{% do [].append(1) %}",
            "{% from 'missing.jinja' import macro %}{{ macro() }}",
        ],
    )
    async def test_what_home_assistant_adds_to_jinja_is_known(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, template: str
    ) -> None:
        checked = await draw(hass, studio, templated(template))

        assert checked.compiled.warnings == []


def bound(item_id: str = "t", **fields: Any) -> Item:
    """Return a text that shows the state of the alarm with its unit."""
    binding = {"kind": "entity", "entity": ALARM, "before": "Now ", "after": "!"}
    return {**text(item_id, value="Stored", **fields), "bindings": {"value": binding}}


class TestBindings:
    async def test_the_answer_is_the_same_for_every_state(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        # The neighbour in the row would move with the length of the value.
        items = automatic("row", FLEX, [bound(), text("next")])
        answers = []

        for state in ("disarmed", "a much longer state", "unavailable", "", None):
            hass.states.async_remove(ALARM)
            if state is not None:
                hass.states.async_set(ALARM, state, {"unit_of_measurement": CODE})
            checked = await draw(hass, studio, items, with_margin=True)
            told = checked.compiled
            assert "value: Stored" in told.yaml
            assert not told.dependencies.entities
            answers.append(
                (
                    told.warnings,
                    told.item_bounds,
                    told.unchecked,
                    told.element_items,
                    told.elements,
                    told.yaml,
                    checked.picture.png,
                )
            )

        assert all(one == answers[0] for one in answers)
        assert answers[0][0] == []

    @pytest.mark.usefixtures("home_untouched")
    async def test_no_state_is_read_and_the_field_is_named(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        both = {**bound("both"), "expressions": {"x": "{{ 1 }}"}}

        checked = await draw(
            hass,
            studio,
            both,
            container("c", [bound("inner")]),
            {**bound("hidden"), "hidden": True},
        )

        assert checked.compiled.warnings == []
        assert checked.compiled.unchecked.fields == (
            UncheckedField("both", "x"),
            UncheckedField("both", "value"),
            UncheckedField("inner", "value"),
            UncheckedField("hidden", "value"),
        )

    @pytest.mark.usefixtures("home_untouched")
    async def test_the_stored_text_is_drawn(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        checked = await draw(hass, studio, bound(), with_margin=True)
        plain = await draw(hass, studio, text(value="Stored"), with_margin=True)

        assert checked.picture.png == plain.picture.png
        assert "value: Stored" in checked.compiled.yaml
        assert checked.compiled.yaml == plain.compiled.yaml

    async def test_the_review_shows_the_entity(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        review = await draw(hass, studio, bound(), access=Access.WITHOUT_WEB)
        hass.states.async_remove(ALARM)
        missing = await draw(hass, studio, bound(), access=Access.WITHOUT_WEB)

        [element] = review.compiled.elements
        assert element["value"] == "Now disarmed!"
        assert review.compiled.unchecked.fields == ()
        assert review.compiled.dependencies.entities == {ALARM}
        assert [warning.code for warning in missing.compiled.warnings] == [
            "entity_missing"
        ]


@pytest.mark.parametrize(
    ("language", "file"),
    [("xx", "en"), ("xx-a1-b2", "en"), ("de-AT", "de"), ("de-x-one", "de")],
)
def test_languages_without_a_file_share_the_words_of_their_fallback(
    language: str, file: str
) -> None:
    # A dashboard may have any code, so an entry for each would never stop growing.
    assert common_strings(language) is common_strings(file)


class TestData:
    @pytest.mark.usefixtures("home_untouched")
    async def test_a_check_of_everything_reads_no_state(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        items = []
        for widget_id in sorted(DEFAULT_REGISTRY.widget_types):
            manifest = DEFAULT_REGISTRY.definition(widget_id)
            picks = {source["key"]: [{"id": ALARM}] for source in manifest["sources"]}
            items.append(widget_item(widget_id, sources=picks, item_id=widget_id))
        with patch(FETCH, side_effect=AssertionError("the recorder")):
            checked = await draw(
                hass, studio, *items, primitive_item(plot_element(ALARM))
            )

        compiled = checked.compiled
        assert "disarmed" not in answer(checked)
        assert {warning.code for warning in compiled.warnings} <= {
            "below_minimum_size",
            "content_overflow",
            "elements_dropped",
        }
        assert set(compiled.element_items) == {
            *DEFAULT_REGISTRY.widget_types,
            "picture",
        }
        dependencies = compiled.dependencies
        assert not dependencies.entities
        assert not dependencies.uses_time
        assert not compiled.next_changes
        assert not studio.widgets.last_data._entries

    async def test_a_plot_has_a_line_and_tells_nothing_about_the_recorder(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        def plot(**fields: Any) -> Item:
            return primitive_item({**plot_element("sensor.unknown"), **fields})

        hour = await draw(hass, studio, plot(duration=3600))
        month = await draw(hass, studio, plot(duration=30 * 86400))
        empty = await draw(hass, studio)

        assert hour.compiled.warnings == month.compiled.warnings == []
        assert empty.picture.png not in {hour.picture.png, month.picture.png}

    async def test_no_method_of_a_provider_is_called(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, install: Install
    ) -> None:
        install("spy", SHOWS_DATA, OWN_PROVIDER, {"provider.py": PROVIDER})
        item = widget_item("spy", sources={"readings": [{"id": ALARM}]})
        spied = studio.widgets.package("spy")
        provider_calls = vars(spied.providers["spy:spy"])["calls"]

        checked = await draw(hass, studio, item)

        assert provider_calls == []
        [context] = spied.renderer.__globals__["CALLS"]
        assert context.data == {
            "readings": [{"id": ALARM, "missing": True}],
            "home": [{"id": "", "missing": True}],
            "display": [{"id": "", "missing": True}],
        }
        assert context.now == (await self._time_of_next(hass, studio, item, spied))
        assert not checked.compiled.next_changes

        # The review of the user reads it all, as a preview does.
        review = await draw(hass, studio, item, access=Access.WITHOUT_WEB)

        assert {"async_fetch", "entities_read", "next_change"} <= set(provider_calls)
        assert "real" in answer(review)

    @staticmethod
    async def _time_of_next(
        hass: HomeAssistant, studio: OpenDisplayStudioData, item: Item, spied: Any
    ) -> Any:
        """Draw once more, and return the time that the Inklet was given."""
        await draw(hass, studio, item)
        return spied.renderer.__globals__["CALLS"][-1].now

    @pytest.mark.usefixtures("home_untouched")
    async def test_entities_in_fields_count_as_missing_too(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, install: Install
    ) -> None:
        install("fields", SHOWS_DATA, FIELDS_WITH_DATA)
        picks = [{"id": "sensor.a", "second": ALARM}, {"id": "sensor.b"}]

        await draw(hass, studio, widget_item("fields", sources={"readings": picks}))

        [context] = studio.widgets.package("fields").renderer.__globals__["CALLS"]
        missing = {"id": ALARM, "missing": True}
        assert context.field_data == {"readings": [{"second": missing}, {}]}

    async def test_an_example_stands_in_for_the_chosen_source(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, install: Install
    ) -> None:
        install("shows", SHOWS_DATA, REQUIRED_SOURCE, {"states.yml": EXAMPLE})
        item = widget_item("shows", sources={"readings": [{"id": ALARM}]})

        checked = await draw(hass, studio, item)

        [element] = checked.compiled.elements
        assert element["value"] == "{'readings': ['Example']}"

    async def test_old_data_is_neither_used_nor_replaced(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        item = widget_item("sensor-card", sources={"entities": [{"id": ALARM}]})
        await draw(hass, studio, item, access=Access.FULL)
        kept = dict(studio.widgets.last_data._entries)
        assert kept

        await draw(hass, studio, item)

        assert dict(studio.widgets.last_data._entries) == kept

    async def test_the_battery_of_the_display_is_not_in_the_picture(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        with patch(
            "custom_components.opendisplay_studio.delivery.needs_battery_mark",
            return_value=True,
        ):
            checked = await draw(hass, studio, text())
            review = await draw(hass, studio, text(), access=Access.WITHOUT_WEB)

        assert not checked.traits.has_battery_mark
        assert review.traits.has_battery_mark
        assert checked.picture.png != review.picture.png


def studio_errors(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [
        one.getMessage()
        for one in caplog.records
        if one.levelno >= logging.ERROR and "opendisplay_studio" in one.name
    ]


class TestErrors:
    @pytest.mark.parametrize(
        "renderer", [FAILS_WITH_TEXT, UNDRAWABLE], ids=["raises", "undrawable"]
    )
    async def test_only_the_type_of_an_error_is_told(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        install: Install,
        caplog: pytest.LogCaptureFixture,
        renderer: str,
    ) -> None:
        install("fails", renderer)

        checked = await draw(hass, studio, widget_item("fails"))

        [warning] = checked.compiled.warnings
        assert not checked.compiled.source_prompts
        assert warning.code == "widget_failed"
        assert warning.details["message"] in {"ValueError", "UndrawableError"}
        assert studio_errors(caplog) == []

        # The first real failure is still written to the log.
        real = await draw(hass, studio, widget_item("fails"), access=Access.FULL)

        [warning] = real.compiled.warnings
        assert CODE in str(warning.details["message"])
        [logged] = studio_errors(caplog)
        assert "Could not draw fails" in logged

    async def test_an_error_that_ends_the_check_has_no_text_of_it(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        with patch(
            "custom_components.opendisplay_studio.compiler.prepare_primitives",
            side_effect=ValueError(f"/config/{CODE}"),
        ):
            with pytest.raises(DashboardCheckError) as caught:
                await draw(hass, studio, text())
            with pytest.raises(ValueError, match=CODE):
                await draw(hass, studio, text(), access=Access.WITHOUT_WEB)

        assert str(caught.value) == "The dashboard cannot be drawn (ValueError)"


class TestPictures:
    @pytest.mark.parametrize("access", GUARDED)
    async def test_no_web_address_is_loaded_and_the_review_names_each(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        install: Install,
        aioclient_mock: AiohttpClientMocker,
        access: Access,
    ) -> None:
        install("builds", BUILDS_ADDRESS)
        template = f"https://example.org/?code={{{{ {READ_CODE} }}}}"

        items = [
            picture(WEB, "plain"),
            {**picture(WEB, "computed"), "expressions": {"url": template}},
            widget_item("builds", frame=FRAME),
        ]
        named = {
            "plain": WEB,
            "computed": f"https://example.org/?code={CODE}",
            "w": "https://built.example/a.png",
        }
        for address in named.values():
            aioclient_mock.get(address, content=png())

        rendered = await draw(hass, studio, *items, access=access)

        assert aioclient_mock.call_count == 0
        is_review = access is Access.WITHOUT_WEB
        assert rendered.compiled.unchecked.pictures == tuple(
            UnloadedPicture(item_id, address if is_review else None)
            for item_id, address in named.items()
        )
        assert rendered.compiled.warnings == []
        types = [element["type"] for element in rendered.compiled.elements]
        assert "dlimg" not in types
        # Beside the outline of the box, above its text.
        assert pixel(rendered, 23, 33) not in {(0, 0, 0), (255, 255, 255)}

        await draw(hass, studio, *items, access=Access.FULL)

        assert aioclient_mock.call_count == len(named)

    @pytest.mark.parametrize(
        ("language", "words"),
        [("en", "Not loaded yet"), ("de", "Noch nicht geladen")],
    )
    async def test_the_box_says_why_it_is_empty(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        language: str,
        words: str,
    ) -> None:
        item = picture(WEB, xsize=200, ysize=100, rotation=90)
        value = {**dashboard([item]), "language": language}

        rendered = await async_render_dashboard(
            hass,
            validate_dashboard(value, studio.widgets),
            for_device=False,
            access=Access.WITHOUT_WEB,
        )

        box, label = rendered.compiled.elements
        assert (box["x_start"], box["y_start"]) == (20, 30)
        assert (box["x_end"], box["y_end"]) == (219, 129)
        assert label["value"] == words
        assert box["rotation"] == label["rotation"] == 90
        assert rendered.compiled.item_bounds["picture"]["width"] == 200

    async def test_a_box_too_small_for_words_and_pictures_without_a_size(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, install: Install
    ) -> None:
        install("sizes", SIZES_WITHOUT_NUMBERS)

        rendered = await draw(
            hass,
            studio,
            picture(WEB, "small", xsize=1, ysize=1),
            widget_item("sizes"),
            access=Access.WITHOUT_WEB,
        )

        pictures = rendered.compiled.unchecked.pictures
        assert [one.item_id for one in pictures] == ["small", "w", "w", "w"]
        assert rendered.compiled.element_items == ["small"]
        assert rendered.compiled.warnings == []

    async def test_the_message_behind_a_broken_example_is_not_loaded(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        install: Install,
        aioclient_mock: AiohttpClientMocker,
    ) -> None:
        install("sample", EXAMPLE_FAILS, REQUIRED_SOURCE, {"states.yml": EXAMPLE})
        item = widget_item("sample")
        address = "https://message.example/a.png"
        aioclient_mock.get(address, content=png())

        rendered = await draw(
            hass, studio, item, access=Access.WITHOUT_WEB, examples=True
        )

        assert aioclient_mock.call_count == 0
        assert rendered.compiled.unchecked.pictures == (UnloadedPicture("w", address),)

        await draw(hass, studio, item, access=Access.FULL, examples=True)

        assert aioclient_mock.call_count == 1

    async def test_the_renderer_itself_cannot_use_the_web(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        aioclient_mock: AiohttpClientMocker,
    ) -> None:
        aioclient_mock.get(WEB, content=png())

        async def unchanged(_: Any, elements: list[Item], *_rest: Any) -> list[Item]:
            return elements

        compiler = "custom_components.opendisplay_studio.compiler"
        with (
            patch.object(PictureGate, "async_pass", unchanged),
            patch(f"{compiler}.async_load_images", unchanged),
        ):
            rendered = await draw(hass, studio, picture(WEB), access=Access.WITHOUT_WEB)
            assert aioclient_mock.call_count == 0
            await draw(hass, studio, picture(WEB), access=Access.FULL)
            assert aioclient_mock.call_count == 1

        assert [one.code for one in rendered.compiled.warnings] == ["element_failed"]

    @pytest.mark.parametrize(
        ("url", "loads"),
        [
            ("media-source://image_upload/abc", True),
            ("media-source://media_source/local/a.png", True),
            ("media-source://ai_task/image/a.png", True),
            ("media-source://tts/cloud?message=hello", False),
            ("media-source://image_uploads/abc", False),
            ("media-source://radio_browser/abc", False),
        ],
    )
    async def test_only_media_that_are_files_here_are_resolved_for_the_review(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        tmp_path: Path,
        url: str,
        loads: bool,  # noqa: FBT001
    ) -> None:
        (tmp_path / "a.png").write_bytes(png())
        hass.config.allowlist_external_dirs = {str(tmp_path)}
        playable = PlayMedia("/a.png", "image/png", path=tmp_path / "a.png")
        with patch(MEDIA, AsyncMock(return_value=playable)) as resolve:
            await draw(hass, studio, picture(url))
            assert resolve.await_count == 0
            review = await draw(hass, studio, picture(url), access=Access.WITHOUT_WEB)
            assert resolve.await_count == loads
            await draw(hass, studio, picture(url), access=Access.FULL)
            assert resolve.await_count == loads + 1

        named = () if loads else (UnloadedPicture("picture", url),)
        assert review.compiled.unchecked.pictures == named

    async def test_a_camera_is_only_in_the_review(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        shown = AsyncMock(return_value=SimpleNamespace(content=png("red")))
        item = picture("camera.door")
        with patch(CAMERA, shown):
            checked = await draw(hass, studio, item)
            assert shown.await_count == 0
            review = await draw(hass, studio, item, access=Access.WITHOUT_WEB)

        assert checked.compiled.unchecked.pictures == (
            UnloadedPicture("picture", None),
        )
        assert review.compiled.unchecked.pictures == ()
        assert pixel(review, 40, 50) == (255, 0, 0)

    @pytest.mark.parametrize("url", ["/local/missing.png", "/media/local/a.png"])
    async def test_a_check_does_not_tell_which_files_exist(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, url: str
    ) -> None:
        checked = await draw(hass, studio, picture(url))
        review = await draw(hass, studio, picture(url), access=Access.WITHOUT_WEB)

        assert checked.compiled.warnings == []
        assert [one.code for one in review.compiled.warnings] == ["image_failed"]


class TestNormalPreviews:
    async def test_a_review_without_web_pictures_is_the_preview(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        items = [
            {**text(), "expressions": {"value": f"{{{{ {READ_CODE} }}}}"}},
            widget_item("sensor-card", sources={"entities": [{"id": ALARM}]}),
        ]

        review = await draw(hass, studio, *items, access=Access.WITHOUT_WEB)
        preview = await draw(hass, studio, *items, access=Access.FULL)

        assert review.picture.png == preview.picture.png
        assert review.compiled.elements == preview.compiled.elements
        assert review.compiled.dependencies == preview.compiled.dependencies

    async def test_a_preview_after_a_check_loads_its_picture(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        aioclient_mock: AiohttpClientMocker,
    ) -> None:
        aioclient_mock.get(WEB, content=png("red"))
        for access in GUARDED:
            await draw(hass, studio, picture(WEB), access=access)

        value = validate_dashboard(dashboard([picture(WEB)]), studio.widgets)
        preview = await async_render_dashboard(hass, value, for_device=False)

        assert aioclient_mock.call_count == 1
        assert pixel(preview, 40, 50) == (255, 0, 0)
        assert preview.compiled.unchecked.pictures == ()

    async def test_no_picture_is_kept(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        for access in GUARDED:
            await draw(hass, studio, text(), access=access)

        assert not studio.cache._items
        assert studio.thumbnails.byte_count == 0
