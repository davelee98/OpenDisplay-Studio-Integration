"""Only the editor draws simulated readings for a widget with no sources."""

from __future__ import annotations

import pytest
from homeassistant.components.media_source import MediaSourceItem, Unresolvable

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.const import DOMAIN, SENT_PREFIX
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.media_source import (
    OpenDisplayStudioMediaSource,
)
from custom_components.opendisplay_studio.widgets import (
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import is_awaiting_source
from custom_components.opendisplay_studio.widgets.options import option_defaults

from .test_items import container, dashboard
from .test_media_rotation import media_picture
from .test_widgets import HELLO_MANIFEST, package, widget_item

REQUIRED = sorted(
    widget_id
    for widget_id in DEFAULT_REGISTRY.widget_types
    if any(
        source["required"]
        for source in DEFAULT_REGISTRY.package(widget_id).manifest["sources"]
    )
)


@pytest.mark.parametrize("widget_id", REQUIRED)
@pytest.mark.parametrize("language", ["en", "de", "pl"])
async def test_examples_change_only_the_editor_picture(hass, widget_id, language):
    size = DEFAULT_REGISTRY.definition(widget_id)["layout"]["defaultSize"]
    item = widget_item(widget_id, frame={"x": 0, "y": 0, **size})
    value = validate_dashboard(
        {**dashboard([item]), "language": language}, DEFAULT_REGISTRY
    )
    real = await async_compile_dashboard(hass, value, DEFAULT_REGISTRY)
    editor = await async_compile_dashboard(hass, value, DEFAULT_REGISTRY, examples=True)
    assert list(editor.example_messages) == ["w"]
    assert editor.elements != real.elements
    assert editor.yaml == real.yaml
    assert editor.warnings == real.warnings
    assert not editor.dependencies.entities
    assert editor.item_bounds == real.item_bounds
    assert editor.example_messages["w"] == real.elements


async def test_agenda_preview_keeps_example_events_out_of_code_and_delivery(call, hass):
    value = validate_dashboard(
        dashboard(
            [widget_item("agenda", frame={"x": 0, "y": 0, "width": 500, "height": 300})]
        ),
        DEFAULT_REGISTRY,
    )
    response = await call("compose_preview", dashboard=value)
    preview = response["result"]
    assert preview["exampleItems"] == ["w"]
    assert "Swimming" not in preview["yaml"]
    assert preview["dependencies"]["entities"] == []
    editor = await async_render_dashboard(hass, value, for_device=False, examples=True)
    assert "Swimming" in str(editor.compiled.elements)
    assert "red" not in str(editor.compiled.elements)
    designed = await async_render_dashboard(hass, value, for_device=False)
    device = await async_render_dashboard(hass, value, for_device=True)
    assert designed.picture.png == device.picture.png != editor.picture.png
    assert not designed.compiled.example_messages


@pytest.mark.parametrize(
    "item",
    [
        widget_item("countdown"),
        widget_item("clock"),
        widget_item("sensor-card", sources={"entities": [{"id": "sensor.gone"}]}),
        {**widget_item("weather"), "hidden": True},
    ],
)
async def test_no_example_for_optional_picks_selected_entities_or_hidden_items(
    hass, item
):
    value = validate_dashboard(dashboard([item]), DEFAULT_REGISTRY)
    compiled = await async_compile_dashboard(
        hass, value, DEFAULT_REGISTRY, examples=True
    )
    assert not compiled.example_messages


SECOND_ONLY = {"entities": [], "secondary": [{"id": "sensor.b"}]}


async def test_a_card_with_only_its_second_line_still_shows_an_example(hass):
    hass.states.async_set("sensor.b", "8.4")
    item = widget_item("sensor-card", sources=SECOND_ONLY)
    value = validate_dashboard(dashboard([item]), DEFAULT_REGISTRY)

    compiled = await async_compile_dashboard(
        hass, value, DEFAULT_REGISTRY, examples=True
    )

    assert list(compiled.example_messages) == ["w"]


@pytest.mark.parametrize(
    ("picks", "waits"),
    [
        ({}, True),
        ({"first": ["a"], "second": []}, True),
        ({"first": [], "second": ["b"]}, True),
        ({"first": [], "second": [], "extra": ["c"]}, True),
        ({"first": ["a"], "second": ["b"]}, False),
        ({"first": ["a"], "second": ["b"], "extra": []}, False),
    ],
)
def test_a_widget_waits_until_every_source_that_it_needs_has_a_pick(picks, waits):
    sources = [
        {"key": "first", "required": True},
        {"key": "second", "required": True},
        {"key": "extra", "required": False},
    ]

    assert is_awaiting_source({"sources": sources}, picks) is waits


@pytest.fixture
def user_package(tmp_path):
    directory = package(
        tmp_path,
        "sample",
        HELLO_MANIFEST.format(widget_id="sample")
        + """
sources:
  - key: readings
    label: Readings
    required: true
    selector: {entity: {}}
    data: entity_state
""",
        """
from opendisplay_studio.sdk import text
def render(context):
    if not context.sources.get("readings"):
        return [text("Choose", x=context.box.x, y=context.box.y)]
    reading = context.data["readings"][0]
    if reading == "bad":
        raise ValueError("broken")
    if reading == "invalid":
        return [{"type": "no_such_type", "x": 30, "y": 30}]
    return [text(reading, x=context.box.x, y=context.box.y)]
RENDERER=render
""",
    )

    def load(states):
        (directory / "states.yml").write_text(states, encoding="utf-8")
        return WidgetRegistry.from_directories(tmp_path / "unused", tmp_path)

    return load


SAMPLE = """
reading:
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources: {readings: [{id: sensor.example}]}
  data: {readings: [Example]}
"""


@pytest.mark.parametrize(
    "bad",
    [
        "[",
        "[1]",
        "broken: {}",
        "broken: {sources: {},data: {}}",
        SAMPLE.replace("[Example]", "[]"),
    ],
)
async def test_broken_states_keep_the_user_package_and_message(hass, user_package, bad):
    registry = user_package(bad)
    assert not registry.errors
    value = validate_dashboard(dashboard([widget_item("sample")]), registry)
    compiled = await async_compile_dashboard(hass, value, registry, examples=True)
    assert compiled.elements[0]["value"] == "Choose"
    assert not compiled.example_messages
    assert not compiled.warnings


@pytest.mark.parametrize("as_designed", [False, True])
async def test_media_source_and_upload_use_the_actual_message(
    call, hass, studio, as_designed
):
    value = dashboard([widget_item("agenda")])
    value.update(id="hall", status="ready")
    value["display"].update(deviceId="test-device", mediaAsDesigned=as_designed)
    value = validate_dashboard(value, DEFAULT_REGISTRY)
    received = []

    async def upload(service):
        identifier = service.data["image"]["media_content_id"]
        token = identifier.rsplit("sent-", 1)[-1]
        media = await OpenDisplayStudioMediaSource(hass).async_resolve_media(
            MediaSourceItem(hass, DOMAIN, SENT_PREFIX + token, None)
        )
        assert media.url.endswith(f"{token}.png")
        received.append(studio.cache.get(token))

    hass.services.async_register("opendisplay", "upload_image", upload)
    expected = await async_render_dashboard(hass, value, for_device=True)
    assert (await call("send_to_device", dashboard=value))["success"]
    assert received == [expected.picture.png]
    assert await media_picture(hass, value) == expected.picture.png


async def test_device_cannot_request_an_example_even_by_mistake(hass, studio):
    value = validate_dashboard(dashboard([widget_item("agenda")]), DEFAULT_REGISTRY)
    rendered = await async_render_dashboard(hass, value, for_device=True, examples=True)
    assert not rendered.compiled.example_messages


@pytest.mark.parametrize(
    ("widget_id", "options"),
    [
        ("weather", {"forecastType": "hourly"}),
        ("calendar", {"view": "agenda"}),
        ("todo-list", {"showCompleted": True}),
    ],
)
async def test_provider_options_choose_matching_data_without_overriding_the_look(
    hass, widget_id, options
):
    size = DEFAULT_REGISTRY.definition(widget_id)["layout"]["defaultSize"]
    item = widget_item(
        widget_id,
        frame={"x": 0, "y": 0, **size},
        options={**options, "showFrame": False},
    )
    value = validate_dashboard(dashboard([item]), DEFAULT_REGISTRY)
    editor = await async_compile_dashboard(hass, value, DEFAULT_REGISTRY, examples=True)
    assert list(editor.example_messages) == ["w"]
    chosen = DEFAULT_REGISTRY.package(widget_id).examples.select(
        value["items"][0]["widget"]["options"]
    )
    assert options.items() <= chosen["options"].items()


@pytest.mark.parametrize("reading", ["bad", "invalid"])
async def test_broken_example_falls_back_to_the_message(
    hass, studio, user_package, reading
):
    studio.widgets = user_package(SAMPLE.replace("Example", reading))
    value = validate_dashboard(dashboard([widget_item("sample")]), studio.widgets)
    message = await async_render_dashboard(hass, value, for_device=False)
    example = await async_render_dashboard(hass, value, for_device=False, examples=True)
    assert message.picture.png == example.picture.png
    assert not example.compiled.example_messages
    assert not example.compiled.warnings


async def test_package_reload_replaces_cached_states(hass, user_package):
    original = user_package(SAMPLE)
    value = validate_dashboard(dashboard([widget_item("sample")]), original)

    async def reading(registry):
        result = await async_compile_dashboard(hass, value, registry, examples=True)
        return result.elements[0]["value"]

    assert await reading(original) == "Example"
    reloaded = user_package(SAMPLE.replace("Example", "Second"))
    assert await reading(original) == "Example"
    assert await reading(reloaded) == "Second"


async def test_editor_picture_is_not_a_sent_media_item(hass, studio, call):
    value = dashboard([widget_item("agenda")])
    result = (await call("compose_preview", dashboard=value))["result"]
    token = result["imageUrl"].rsplit("/", 1)[1].removesuffix(".png")
    assert result["exampleItems"] == ["w"]
    assert studio.cache.get(token)
    with pytest.raises(Unresolvable):
        await OpenDisplayStudioMediaSource(hass).async_resolve_media(
            MediaSourceItem(hass, DOMAIN, SENT_PREFIX + token, None)
        )


@pytest.fixture
def accept_uploads(hass):
    async def upload(service):
        pass

    hass.services.async_register("opendisplay", "upload_image", upload)


@pytest.mark.usefixtures("accept_uploads")
async def test_send_names_a_card_with_only_its_second_line(call):
    item = {**widget_item("sensor-card", sources=SECOND_ONLY), "name": "Balcony"}
    value = dashboard([item])
    value["display"]["deviceId"] = "test-device"

    response = await call("send_to_device", dashboard=value)

    assert response["result"]["sourcePrompts"] == ["Balcony"]


@pytest.mark.usefixtures("accept_uploads")
async def test_send_names_only_visible_source_prompts(call):
    value = dashboard(
        [
            {
                **widget_item("agenda", item_id="hidden"),
                "name": "Hidden",
                "expressions": {"visible": "{{ false }}"},
            },
            {
                **widget_item("agenda", item_id="failed"),
                "name": "Failed",
                "expressions": {"visible": "{{ 1/0 }}"},
            },
            {
                **widget_item("agenda", item_id="visible"),
                "name": "Visible",
                "expressions": {"visible": "{{ true }}"},
            },
            widget_item("clock", item_id="clock"),
        ]
    )
    value["display"]["deviceId"] = "test-device"
    response = await call("send_to_device", dashboard=value)
    assert response["success"], response
    assert response["result"]["sourcePrompts"] == ["Visible"]


@pytest.mark.usefixtures("accept_uploads")
async def test_send_reports_only_prompts_intersecting_the_display(call):
    def agenda(name, x, y=0):
        frame = {"x": x, "y": y, "width": 400, "height": 200}
        return {**widget_item("agenda", item_id=name, frame=frame), "name": name}

    value = dashboard(
        [
            agenda("visible", 0),
            agenda("outside", 900),
            agenda("above", 0, -200),
            agenda("left", -400),
            agenda("below", 0, 480),
            container(children=[agenda("edge", 700), agenda("partial", 600)]),
        ]
    )
    value["display"]["deviceId"] = "test-device"
    preview = (await call("compose_preview", dashboard=value))["result"]
    assert set(preview["exampleItems"]) == {
        "visible",
        "outside",
        "above",
        "left",
        "below",
        "edge",
        "partial",
    }
    response = await call("send_to_device", dashboard=value)
    assert response["result"]["sourcePrompts"] == ["visible", "partial"]


@pytest.mark.parametrize(
    ("options", "view"),
    [
        ({"view": "week", "firstDay": "sunday"}, "week"),
        # Weeks from the start of a month are also in the example of another view.
        ({"view": "week", "monthMode": "month"}, "week"),
        ({"view": "day", "monthMode": "month"}, "day"),
        ({"view": "weeks", "monthMode": "month"}, "weeks"),
        ({"view": "upcoming", "lookahead": 30}, "upcoming"),
    ],
)
def test_the_closest_example_of_a_calendar_has_its_view(options, view):
    package = DEFAULT_REGISTRY.package("calendar")
    defaults = option_defaults(package.manifest)

    example = package.examples.select({**defaults, **options})

    assert {**defaults, **example["options"]}["view"] == view
    assert example["language"] == "en"
