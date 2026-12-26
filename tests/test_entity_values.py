"""A text shows the value of an entity that is stored beside it, without a template."""

from __future__ import annotations

import asyncio
import json
from copy import deepcopy
from typing import TYPE_CHECKING, Any

import pytest
import yaml  # type: ignore[import-untyped]
from homeassistant.util.async_ import run_callback_threadsafe

from custom_components.opendisplay_studio import compiler
from custom_components.opendisplay_studio.color_mapping import recolored, used_colors
from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.dashboard_import import Choices
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.diagnostics import (
    async_get_config_entry_diagnostics,
)
from custom_components.opendisplay_studio.primitives import (
    DEFAULT_PRIMITIVES,
    PrimitiveDefinitionError,
    PrimitiveRegistry,
)
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from . import test_auto_refresh, test_diagnostics, test_paced_sends
from .test_automatic_layout import FLEX, Studio, automatic, draw, same
from .test_automatic_layout import opened as opened_picture
from .test_broken_dashboards import library, restart, store_records, stored
from .test_dashboard_yaml import refusal
from .test_display_margins import MARGINS
from .test_entity_choices import as_new, as_replacement
from .test_items import container, dashboard, text
from .test_send_dashboard import design
from .test_versions import go_back, save
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.compiler import CompiledDashboard

    from .test_auto_refresh import Kept

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

__all__ = ["draw"]

home = test_paced_sends.home
kept = test_auto_refresh.kept
entry = test_diagnostics.entry

type Item = dict[str, Any]

KITCHEN = "sensor.kitchen"
CELSIUS = {"unit_of_measurement": "°C"}
OLD = "The old text"
WRONG_DECIMALS = "must be auto or a whole number from 0 to 3"
NEW_KINDS = ("rules", "condition")


def binding(**changes: Any) -> Item:
    """Return a binding with all its keys, in the order in which they are stored."""
    whole = {
        "kind": "entity",
        "entity": KITCHEN,
        "decimals": "auto",
        "unit": "auto",
        "before": "",
        "after": "",
    }
    return whole | changes


def bound(item: Item | None = None, **changes: Any) -> Item:
    """Return a text, with an old literal, that shows an entity."""
    item = deepcopy(item or text())
    item["primitive"]["value"] = OLD
    return {**item, "name": "Kitchen", "bindings": {"value": binding(**changes)}}


def literal(value: str, item: Item | None = None) -> Item:
    item = deepcopy(item or text())
    item["primitive"]["value"] = value
    return {**item, "name": "Kitchen"}


def checked(items: list[Item], **fields: Any) -> dict[str, Any]:
    return validate_dashboard({**dashboard(items), **fields}, DEFAULT_REGISTRY)


def code(compiled: CompiledDashboard) -> list[Item]:
    elements: list[Item] = yaml.safe_load(compiled.yaml)
    return elements


def warned(compiled: CompiledDashboard) -> list[Item]:
    return [warning.as_dict() for warning in compiled.warnings]


@pytest.fixture(autouse=True)
def warm(hass: HomeAssistant) -> None:
    hass.states.async_set(KITCHEN, "21.5", CELSIUS)


class TestWhatIsStored:
    def test_only_the_kind_and_the_entity_are_needed(self) -> None:
        short = {**text(), "bindings": {"value": {"entity": KITCHEN, "kind": "entity"}}}

        [item] = checked([short])["items"]

        assert json.dumps(item["bindings"]) == json.dumps({"value": binding()})

    def test_the_spaces_around_the_value_are_kept(self) -> None:
        parts = {"before": " Kitchen: ", "after": "  ", "unit": {"text": " K "}}

        [item] = checked([bound(**parts)])["items"]

        assert item["bindings"]["value"] == binding(**parts)
        assert item["primitive"]["value"] == OLD

    def test_what_is_stored_shares_nothing_with_what_came_in(self) -> None:
        raw = bound(unit={"text": "K"})

        [item] = checked([raw])["items"]
        item["bindings"]["value"]["unit"]["text"] = "changed"

        assert raw["bindings"]["value"]["unit"] == {"text": "K"}

    @pytest.mark.parametrize("bindings", [None, {}])
    def test_nothing_is_added_to_an_element_without_one(
        self, bindings: Item | None
    ) -> None:
        raw = text() if bindings is None else {**text(), "bindings": bindings}

        assert "bindings" not in checked([raw])["items"][0]

    @pytest.mark.parametrize("decimals", ["auto", 0, 1, 3])
    def test_every_number_of_decimals(self, decimals: str | int) -> None:
        [item] = checked([bound(decimals=decimals)])["items"]

        assert item["bindings"]["value"]["decimals"] == decimals

    @pytest.mark.parametrize(
        "unit", ["auto", "none", {"text": ""}, {"text": "x" * 100}]
    )
    def test_every_kind_of_unit(self, unit: Any) -> None:
        [item] = checked([bound(unit=unit)])["items"]

        assert item["bindings"]["value"]["unit"] == unit

    @pytest.mark.parametrize(
        ("changes", "message"),
        [
            (
                {"kind": "rules"},
                '.kind "rules" is not one this version of Studio knows',
            ),
            (
                {"kind": "condition"},
                '.kind "condition" is not one this version of Studio knows',
            ),
            ({"kind": None}, ".kind must be a string"),
            ({"entity": None}, ".entity must be a string"),
            (
                {"entity": "Kitchen"},
                ".entity must be an entity id such as sensor.temperature",
            ),
            (
                {"entity": "sensor." + "x" * 249},
                ".entity must contain 1-255 characters",
            ),
            *(
                (
                    {"decimals": wrong},
                    f".decimals {WRONG_DECIMALS}",
                )
                for wrong in (True, 1.5, "1", 4, -1, None, [])
            ),
            ({"unit": "°C"}, ".unit must be auto, none or an object with a text"),
            ({"unit": None}, ".unit must be auto, none or an object with a text"),
            ({"unit": {}}, ".unit.text must be a string"),
            ({"unit": {"text": "K", "size": 1}}, ".unit.size is not a field"),
            (
                {"unit": {"text": "x" * 101}},
                ".unit.text must contain at most 100 characters",
            ),
            ({"before": 5}, ".before must be a string"),
            ({"before": "x" * 101}, ".before must contain at most 100 characters"),
            ({"after": "x" * 101}, ".after must contain at most 100 characters"),
            ({"after": "a\0b"}, ".after must not contain a NUL character"),
            ({"color": "red"}, ".color is not a field"),
        ],
    )
    def test_what_is_wrong_is_named(self, changes: Item, message: str) -> None:
        with pytest.raises(DashboardValidationError) as raised:
            checked([bound(**changes)])

        assert str(raised.value) == f"Kitchen.bindings.value{message}"

    @pytest.mark.parametrize(
        ("bindings", "message"),
        [
            ([], " must be an object"),
            (None, " must be an object"),
            ({"value": "x"}, ".value must be an object"),
            ({"color": binding()}, ".color is not a field that can show an entity"),
            ({"visible": binding()}, ".visible is not a field that can show an entity"),
        ],
    )
    def test_a_wrong_map_or_field_is_named(self, bindings: Any, message: str) -> None:
        with pytest.raises(DashboardValidationError) as raised:
            checked([{**bound(), "bindings": bindings}])

        assert str(raised.value) == f"Kitchen.bindings{message}"

    def test_a_field_has_a_template_or_a_binding(self) -> None:
        both = {**bound(), "expressions": {"value": "{{ 1 }}"}}

        with pytest.raises(DashboardValidationError) as raised:
            checked([both])

        assert str(raised.value) == (
            "Kitchen.bindings.value: a field has a template or a binding, not both"
        )

    @pytest.mark.parametrize(
        "item",
        [
            widget_item("clock"),
            container(),
            text(type="multiline", delimiter="|"),
        ],
        ids=["widget", "container", "multiline"],
    )
    def test_only_a_text_can_have_one(self, item: Item) -> None:
        raw = {**item, "name": "Other", "bindings": {"value": binding()}}

        with pytest.raises(DashboardValidationError) as raised:
            checked([raw])

        assert str(raised.value) == (
            "Other.bindings.value is not a field that can show an entity"
        )

    def test_only_a_text_that_is_not_nested_can_be_marked(self, tmp_path: Path) -> None:
        assert {
            kind: keys
            for kind in DEFAULT_PRIMITIVES.types
            if (keys := DEFAULT_PRIMITIVES.keys_with_entity_value(kind))
        } == {"text": {"value"}}
        definition = DEFAULT_PRIMITIVES.definition("text")
        size = next(field for field in definition["fields"] if field["key"] == "size")
        size["entityValue"] = True
        (tmp_path / "text.yml").write_text(yaml.safe_dump(definition), "utf-8")

        with pytest.raises(PrimitiveDefinitionError, match=r"text\.yml\.size: only a"):
            PrimitiveRegistry.from_directory(tmp_path)


PLACES: dict[str, Callable[[Item], list[Item]]] = {
    "display": lambda item: [item],
    "container": lambda item: [container("c", [item])],
    "automatic": lambda item: [automatic("c", FLEX, [item])],
}
LOOKS: dict[str, Item] = {
    "plain": {},
    "wrapped": {"max_width": 90},
    "cut": {"max_width": 90, "truncate": True},
    "anchored": {"anchor": "mm", "x": 200, "y": 100},
}


class TestWhatIsDrawn:
    """It looks like the same text typed by hand."""

    @staticmethod
    async def assert_like_literal(
        studio: Studio, shown: list[Item], typed: list[Item]
    ) -> None:
        now, wanted = await studio.compiled(shown), await studio.compiled(typed)
        assert now.item_bounds == wanted.item_bounds
        assert now.yaml == wanted.yaml
        assert now.elements == wanted.elements
        assert same(await studio.picture(shown), await studio.picture(typed))

    @pytest.mark.parametrize("place", PLACES)
    @pytest.mark.parametrize("look", LOOKS)
    async def test_the_pixels_the_place_and_the_code(
        self, draw: Studio, place: str, look: str
    ) -> None:
        item = text(**LOOKS[look])
        value = "Kitchen now: 21.5 °C inside"

        await self.assert_like_literal(
            draw,
            PLACES[place](bound(item, before="Kitchen now: ", after=" inside")),
            PLACES[place](literal(value, item)),
        )

    async def test_a_turned_text(self, draw: Studio) -> None:
        item = text(rotation=30, x=200, y=200)

        await self.assert_like_literal(draw, [bound(item)], [literal("21.5 °C", item)])

    @pytest.mark.usefixtures("action")
    async def test_on_a_display_with_a_margin(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        pictures = []
        for item in (bound(), literal("21.5 °C")):
            value = design("X")
            value["display"]["margins"] = MARGINS
            value["items"] = [item]
            rendered = await async_render_dashboard(
                hass,
                validate_dashboard(value, studio.widgets),
                for_device=False,
                with_margin=True,
            )
            pictures.append(opened_picture(rendered.picture.png))

        assert same(*pictures)

    @pytest.mark.parametrize(
        ("language", "number", "word"),
        [
            ("en", "21.5 °C", "On"),
            ("de", "21,5 °C", "An"),
            ("pl", "21,5 °C", "Włączony"),
        ],
    )
    async def test_the_language_is_that_of_the_dashboard(
        self, hass: HomeAssistant, language: str, number: str, word: str
    ) -> None:
        hass.states.async_set("switch.fan", "on")
        items = [bound(), bound(text("w"), entity="switch.fan") | {"name": "Fan"}]

        compiled = await compiler.async_compile_dashboard(
            hass, checked(items, language=language), DEFAULT_REGISTRY
        )

        assert [element["value"] for element in compiled.elements] == [number, word]

    @pytest.mark.parametrize(
        ("state", "attributes", "changes", "shown"),
        [
            ("21.456789", CELSIUS, {}, "21.456789 °C"),
            ("21.456789", CELSIUS, {"decimals": 1}, "21.5 °C"),
            ("21.456789", CELSIUS, {"decimals": 0, "unit": "none"}, "21"),
            ("21", CELSIUS, {"unit": {"text": "deg"}}, "21 deg"),
            ("21", CELSIUS, {"unit": {"text": ""}}, "21"),
            ("21", {}, {}, "21"),
            ("-0.04", {}, {"decimals": 1}, "-0.0"),
            ("nan", {}, {"decimals": 1}, "nan"),
            ("inf", {}, {"decimals": 1}, "inf"),
            ("7e1234567", {}, {"decimals": 1}, "7e1234567"),
            ("Cycling", {}, {"decimals": 1}, "Cycling"),
            ("low", CELSIUS, {}, "low °C"),
            ("", CELSIUS, {}, ""),
            ("a\nb", {}, {}, "a\nb"),
            ("x" * 255, {}, {}, "x" * 255),
            ("unavailable", CELSIUS, {}, "—"),
            ("unknown", CELSIUS, {}, "—"),
            ("[red]", {}, {}, "[red]"),
            ("{{ 1 }}", {}, {}, "{{ 1 }}"),
        ],
    )
    async def test_every_kind_of_state(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        draw: Studio,
        state: str,
        attributes: Item,
        changes: Item,
        shown: str,
    ) -> None:
        hass.states.async_set(KITCHEN, state, attributes)

        compiled = await draw.compiled([bound(before="< ", after=" >", **changes)])

        [element] = compiled.elements
        assert element["value"] == f"< {shown} >"
        assert code(compiled)[0]["value"] == f"< {shown} >"
        assert compiled.warnings == []

    async def test_nothing_is_drawn_when_all_is_empty(
        self, hass: HomeAssistant, draw: Studio
    ) -> None:
        hass.states.async_set(KITCHEN, "")

        for place in PLACES.values():
            for look in LOOKS.values():
                picture = await draw.picture(place(bound(text(**look))))
                assert same(picture, await draw.picture([]))

    async def test_the_longest_text(self, hass: HomeAssistant, draw: Studio) -> None:
        hass.states.async_set(KITCHEN, "m" * 255)
        parts = {"before": "b" * 100, "after": "a" * 100, "unit": {"text": "u" * 100}}

        for place in PLACES.values():
            compiled = await draw.compiled(place(bound(**parts)))
            # It hangs out, as a text typed by hand does.
            assert {one.code for one in compiled.warnings} <= {"content_overflow"}
            [element] = [one for one in compiled.elements if one["type"] == "text"]
            assert len(element["value"]) == 556

    async def test_colors_in_a_state_are_drawn_as_from_a_template(
        self, hass: HomeAssistant, draw: Studio
    ) -> None:
        hass.states.async_set(KITCHEN, "[red]hot[/red]")
        item = text(parse_colors=True)
        template = "{{ states('sensor.kitchen') }}"

        now = await draw.picture([bound(item)], palette="bwr")

        templated = {**item, "expressions": {"value": template}}
        assert same(now, await draw.picture([templated], palette="bwr"))
        assert not same(now, await draw.picture([bound()], palette="bwr"))

    async def test_a_dashboard_without_one_needs_no_home_assistant(self) -> None:
        compiled = await compiler.async_compile_dashboard(
            None,  # type: ignore[arg-type]
            checked([container("c", [text()])]),
            DEFAULT_REGISTRY,
        )

        assert compiled.elements[0]["value"] == "Hi"

    async def test_a_template_of_another_field_works_beside_it(
        self, draw: Studio
    ) -> None:
        item = {**bound(), "expressions": {"x": "{{ 3 * 5 }}"}}

        compiled = await draw.compiled([item])

        [element] = compiled.elements
        assert (element["x"], element["value"]) == (15, "21.5 °C")
        [written] = code(compiled)
        assert (written["x"], written["value"]) == ("{{ 3 * 5 }}", "21.5 °C")


class TestAnEntityThatIsMissing:
    async def test_shows_a_dash_and_warns(
        self, hass: HomeAssistant, draw: Studio
    ) -> None:
        hass.states.async_remove(KITCHEN)

        compiled = await draw.compiled([bound(before="Now: ", after=".")])

        assert compiled.elements[0]["value"] == "Now: —."
        assert warned(compiled) == [
            {
                "code": "entity_missing",
                "itemId": "t",
                "itemName": "Kitchen",
                "field": "value",
                "entity": KITCHEN,
            }
        ]
        # So the text comes when the entity does.
        assert compiled.dependencies.entities == {KITCHEN}

    @pytest.mark.parametrize("look", LOOKS)
    async def test_looks_like_a_dash(
        self, hass: HomeAssistant, draw: Studio, look: str
    ) -> None:
        hass.states.async_remove(KITCHEN)
        item = text(**LOOKS[look])

        now = await draw.picture([bound(item)])

        assert same(now, await draw.picture([literal("—", item)]))


def visible(item: Item, template: str) -> Item:
    return {**item, "expressions": {"visible": template}}


class TestWhatIsHidden:
    """Nobody sees it, so its entity must not wake a display."""

    @pytest.mark.parametrize(
        "items",
        [
            [{**bound(), "hidden": True}],
            [container("c", [bound()], hidden=True)],
            [visible(bound(), "{{ false }}")],
            [visible(container("c", [bound()]), "{{ false }}")],
            [container("a", [visible(container("c", [bound()]), "{{ false }}")])],
        ],
        ids=["by hand", "container", "template", "container template", "nested"],
    )
    @pytest.mark.parametrize("exists", [True, False])
    async def test_has_no_entity_and_no_warning(
        self, hass: HomeAssistant, draw: Studio, items: list[Item], *, exists: bool
    ) -> None:
        if not exists:
            hass.states.async_remove(KITCHEN)

        compiled = await draw.compiled(items)

        assert compiled.elements == []
        assert compiled.warnings == []
        assert compiled.dependencies.entities == set()

    @pytest.mark.parametrize("place", ["display", "container"])
    async def test_the_code_of_one_hidden_by_a_template_has_the_text_of_now(
        self, draw: Studio, place: str
    ) -> None:
        hidden = visible(bound(), "{{ false }}")

        compiled = await draw.compiled(PLACES[place](hidden))

        [element] = code(compiled)
        assert (element["value"], element["visible"]) == ("21.5 °C", "{{ false }}")

    async def test_the_code_leaves_it_out_in_an_automatic_container(
        self, draw: Studio
    ) -> None:
        """A hidden element has no place in a layout, so there is nothing to write."""
        hidden = visible(bound(), "{{ false }}")

        compiled = await draw.compiled(PLACES["automatic"](hidden))

        assert code(compiled) == []

    async def test_a_template_decides_when_the_entity_counts(
        self, hass: HomeAssistant, draw: Studio
    ) -> None:
        item = visible(bound(), "{{ is_state('switch.fan', 'on') }}")
        hass.states.async_set("switch.fan", "off")
        assert (await draw.compiled([item])).dependencies.entities == {"switch.fan"}

        hass.states.async_set("switch.fan", "on")

        entities = (await draw.compiled([item])).dependencies.entities
        assert entities == {"switch.fan", KITCHEN}


async def test_the_state_is_read_once_for_layout_picture_and_code(
    hass: HomeAssistant, draw: Studio, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A change while it is drawn changes no part of this picture."""
    arrange = compiler.arrange

    def changed_meanwhile(*arguments: Any) -> Any:
        run_callback_threadsafe(
            hass.loop, hass.states.async_set, KITCHEN, "a much longer text"
        ).result()
        return arrange(*arguments)

    items = [automatic("c", FLEX, [bound(), literal("End", text("end"))])]
    items[0]["children"][1]["name"] = "End"
    before = await draw.compiled(items)
    monkeypatch.setattr(compiler, "arrange", changed_meanwhile)

    during = await draw.compiled(items)

    assert hass.states.get(KITCHEN).state == "a much longer text"  # type: ignore[union-attr]
    assert (during.elements, during.yaml) == (before.elements, before.yaml)
    assert during.item_bounds == before.item_bounds


class TestUpdates:
    async def test_the_preview_tells_the_panel_the_entity(self, call: Call) -> None:
        response = await call("compose_preview", dashboard=checked([bound()]))

        assert response["result"]["dependencies"]["entities"] == [KITCHEN]

    @staticmethod
    async def shown(kept: Kept) -> None:
        value = design("X", deviceId=kept.home.hall)
        value["items"] = [bound(entity=test_auto_refresh.TEMPERATURE)]
        await kept.show(await kept.studio.dashboards.async_create(value))

    async def test_a_changed_state_gives_a_new_picture(self, kept: Kept) -> None:
        uploads = test_auto_refresh.Uploads(kept.hass)
        await self.shown(kept)
        assert len(uploads.displays) == 1

        kept.measure(25)
        await kept.until(5)

        assert len(uploads.displays) == 2

    async def test_an_entity_that_was_missing_too(self, kept: Kept) -> None:
        uploads = test_auto_refresh.Uploads(kept.hass)
        kept.hass.states.async_remove(test_auto_refresh.TEMPERATURE)
        await self.shown(kept)
        assert len(uploads.displays) == 1

        kept.measure(25)
        await kept.until(5)

        assert len(uploads.displays) == 2

    async def test_a_change_while_it_is_drawn(self, kept: Kept) -> None:
        test_auto_refresh.Uploads(kept.hass)
        kept.home.held["X"] = asyncio.Event()
        value = design("X", deviceId=kept.home.hall)
        value["items"] = [bound(entity=test_auto_refresh.TEMPERATURE)]
        saved = await kept.studio.dashboards.async_create(value)
        await kept.studio.schedules.async_change(
            kept.home.hall, "Hall", {"dashboardId": saved["id"]}
        )
        now = test_auto_refresh.at(0.2)
        kept.home.clock.move_to(now)
        test_auto_refresh.async_fire_time_changed(kept.hass, now)
        await kept.home.begun.get()

        kept.measure(21)
        kept.home.held["X"].set()
        await kept.until(1)
        await kept.until(16)

        assert kept.drawn == ["X", "X"]


class TestItSurvives:
    """What is stored and copied is the entity, and never a value of it."""

    WHOLE = binding(before="Now: ", decimals=1, unit={"text": "K"})

    def item(self) -> Item:
        return bound(before="Now: ", decimals=1, unit={"text": "K"})

    async def test_a_restart(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any]
    ) -> None:
        response = await call("create_dashboard", dashboard=dashboard([self.item()]))
        assert response["success"], response
        await hass.async_block_till_done()
        await restart(hass)

        [opened] = (await call("bootstrap"))["result"]["dashboards"]

        [item] = opened["items"]
        assert item["bindings"] == {"value": self.WHOLE}
        assert item["primitive"]["value"] == OLD
        [record] = storage["opendisplay_studio.dashboards"]["data"]["dashboards"]
        assert "21" not in json.dumps(record["items"][0]["primitive"])
        assert record["items"][0]["bindings"] == {"value": self.WHOLE}

    async def test_the_yaml_of_the_open_dashboard(self, call: Call) -> None:
        file = export_file(checked([self.item()]))
        written = yaml.safe_load(yaml.safe_dump(file, sort_keys=False))

        response = await call("read_dashboard_file", file=written, mode="advanced")

        [item] = response["result"]["design"]["items"]
        assert item["bindings"] == {"value": self.WHOLE}

    @pytest.mark.parametrize(
        ("bindings", "message"),
        [
            (
                {"value": {**WHOLE, "decimals": 1.5}},
                f".value.decimals {WRONG_DECIMALS}",
            ),
            ({"value": {**WHOLE, "colour": "red"}}, ".value.colour is not a field"),
            ({"value": {**WHOLE, "kind": "rules"}}, '.value.kind "rules" is not one'),
            ([], " must be an object"),
        ],
    )
    async def test_a_mistake_in_the_yaml_is_refused(
        self, call: Call, bindings: Any, message: str
    ) -> None:
        file = export_file(checked([self.item()]))
        file["dashboard"]["items"][0]["bindings"] = bindings

        assert f"Kitchen.bindings{message}" in await refusal(call, file)

    async def test_an_empty_map_and_missing_keys_in_the_yaml(self, call: Call) -> None:
        short = {"kind": "entity", "entity": KITCHEN}
        for bindings, stored_form in (({}, None), ({"value": short}, binding())):
            file = export_file(checked([text()]))
            file["dashboard"]["items"][0]["bindings"] = bindings

            response = await call("read_dashboard_file", file=file, mode="advanced")

            [item] = response["result"]["design"]["items"]
            assert item.get("bindings", {}).get("value") == stored_form

    async def test_a_group_a_template_of_it_and_inserting_that(
        self, call: Call
    ) -> None:
        [group] = checked([container("g", [self.item()], grouped=True)])["items"]
        display = checked([])["display"]
        exported = await call("export_group", group=group, display=display)
        file = exported["result"]["file"]

        saved = await call("save_group_template", name="Weather", file=file)
        template_id = saved["result"]["template"]["id"]
        found = await call("get_group_template", template_id=template_id)

        inserted = await call("prepare_group", file=file, display=display)

        for result in (file, found["result"], inserted["result"]):
            assert self.WHOLE in every_binding(result)

    async def test_going_back_to_an_earlier_version(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any]
    ) -> None:
        record = validate_dashboard(stored("kitchen", [self.item()]), DEFAULT_REGISTRY)
        store_records(storage, record)
        await restart(hass)
        [opened] = (await call("bootstrap"))["result"]["dashboards"]
        changed = await save(call, opened, items=[])

        drawn = await call(
            "preview_version", dashboard_id="kitchen", version=opened["updatedAt"]
        )
        response = await go_back(call, changed, opened["updatedAt"])

        assert drawn["success"]
        [item] = response["result"]["dashboard"]["items"]
        assert item["bindings"] == {"value": self.WHOLE}

    async def test_a_container_that_becomes_absolute(
        self, call: Call, draw: Studio
    ) -> None:
        box = automatic("c", FLEX, [self.item(), literal("End", text("end"))])
        box["children"][1]["name"] = "End"

        response = await call(
            "free_container", dashboard=dashboard([box]), container_id="c"
        )

        freed = response["result"]["container"]
        assert response["result"]["changed"] == []
        assert freed["children"][0]["bindings"] == {"value": self.WHOLE}
        assert freed["children"][0]["primitive"]["value"] == OLD
        del freed["layoutRules"]
        assert same(await draw.picture([box]), await draw.picture([freed]))

    @pytest.mark.parametrize("kind", NEW_KINDS)
    async def test_a_dashboard_of_a_newer_studio_waits_as_it_is(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any], kind: str
    ) -> None:
        newer = stored("hall", [{**text(), "bindings": {"value": {"kind": kind}}}])
        store_records(storage, newer, stored("kitchen", [text()]))
        await restart(hass)

        kitchens, [broken] = await library(call)
        assert kitchens == ["Kitchen"]
        assert f'bindings.value.kind "{kind}" is not one' in broken["error"]
        await call("create_dashboard", dashboard=dashboard([text()]))
        await hass.async_block_till_done()
        records = storage["opendisplay_studio.dashboards"]["data"]["dashboards"]
        assert newer in records


def every_binding(value: object) -> list[Item]:
    """Return the bindings anywhere in a file."""
    if isinstance(value, list):
        return [found for entry in value for found in every_binding(entry)]
    if not isinstance(value, dict):
        return []
    own = list(value.get("bindings", {}).values())
    return own + [found for entry in value.values() for found in every_binding(entry)]


class TestImport:
    @staticmethod
    def two() -> dict[str, Any]:
        hall = bound(text("h"), entity="sensor.hall") | {"name": "Hall"}
        return export_file(checked([bound(), container("c", [hall])]))

    @staticmethod
    def entities(items: list[Item]) -> list[str]:
        return [found["entity"] for found in every_binding(items)]

    @pytest.mark.parametrize("read", [as_new, as_replacement])
    async def test_each_entity_is_asked_for_and_two_can_change_places(
        self, hass: HomeAssistant, read: Any
    ) -> None:
        asked = read(self.two(), hass, Choices())
        swapped = {KITCHEN: "sensor.hall", "sensor.hall": KITCHEN}
        hass.states.async_set("sensor.hall", "1")

        changed = read(self.two(), hass, Choices(entities=swapped))

        questions = asked["entities"]["entities"]
        assert {question["id"] for question in questions} == set(swapped)
        users = [user["name"] for one in questions for user in one["usedBy"]]
        assert sorted(users) == ["Hall", "Kitchen"]
        assert self.entities(asked["items"]) == [KITCHEN, "sensor.hall"]
        assert self.entities(changed["items"]) == ["sensor.hall", KITCHEN]

    @pytest.mark.parametrize(
        ("before", "after", "colors", "wanted"),
        [
            ("[red]", "[/red]", ["red"], ("[black]", "[/black]")),
            ("[red]a[/red] ", "", ["red"], ("[black]a[/black] ", "")),
            ("a [red", "]", [], ("a [red", "]")),
            ("", " [red]b[/red]", ["red"], ("", " [black]b[/black]")),
        ],
    )
    def test_colors_around_the_value_are_mapped(
        self, before: str, after: str, colors: list[str], wanted: tuple[str, str]
    ) -> None:
        item = bound(text(parse_colors=True), before=before, after=after)
        item["primitive"]["value"] = "[blue]Old[/blue]"
        items = checked([item])["items"]
        definitions = (DEFAULT_REGISTRY, DEFAULT_PRIMITIVES)

        [changed] = recolored(items, {"red": "black"}, *definitions)

        assert set(used_colors(items, *definitions)) - {"black", "white"} == set(colors)
        value = changed["bindings"]["value"]
        assert (value["before"], value["after"]) == wanted
        assert changed["primitive"]["value"] == "[blue]Old[/blue]"

    @pytest.mark.parametrize(
        ("before", "after", "target", "wanted"),
        [
            # The longer name fits exactly.
            ("x" * 93 + "[red]", "[/red]", "black", ("x" * 93 + "[black]", "[/black]")),
            ("x" * 95 + "[red]", "[/red]", "black", ("x" * 95 + "[b]", "[/b]")),
            ("[red]", "[/red]" + "x" * 94, "white", ("[w]", "[/w]" + "x" * 94)),
            ("x" * 95 + "[red]", "[/red]", "#555555", None),
            ("x" * 97 + "[r]", "[/r]", "black", ("x" * 97 + "[b]", "[/b]")),
            # No name of blue is as short, so the color stays as it is written.
            ("x" * 97 + "[r]", "[/r]", "blue", None),
        ],
    )
    def test_a_color_with_a_longer_name_never_makes_a_part_too_long(
        self, before: str, after: str, target: str, wanted: tuple[str, str] | None
    ) -> None:
        item = bound(text(parse_colors=True), before=before, after=after)
        items = checked([item])["items"]

        changed = recolored(
            items, {"red": target}, DEFAULT_REGISTRY, DEFAULT_PRIMITIVES
        )

        [stored_item] = checked(changed)["items"]
        value = stored_item["bindings"]["value"]
        assert (value["before"], value["after"]) == (wanted or (before, after))

    async def test_a_display_without_the_color_takes_a_long_text(
        self, call: Call
    ) -> None:
        parts = {"before": "x" * 95 + "[red]", "after": "[/red]"}
        design_here = checked([bound(text(parse_colors=True), **parts)])

        response = await call(
            "change_display",
            dashboard=design_here,
            display=design_here["display"],
            colorMap={"red": "black"},
        )

        assert response["success"], response
        [item] = response["result"]["content"]["items"]
        assert item["bindings"]["value"]["before"] == "x" * 95 + "[b]"

    def test_brackets_that_are_shown_are_no_colors(self) -> None:
        items = checked([bound(before="[red]", after="[/red]")])["items"]

        result = recolored(
            items, {"red": "black"}, DEFAULT_REGISTRY, DEFAULT_PRIMITIVES
        )

        assert result == items


@pytest.mark.parametrize(
    ("bindings", "shown"),
    [
        ({"value": binding(before="Secret")}, {"bindings": ["value"]}),
        (
            {"value": binding(), "secret": 1, "color": {}},
            {"bindings": ["value"], "unknownBindings": 2},
        ),
        (["secret"], {}),
        (5, {}),
        (None, {}),
    ],
)
async def test_a_problem_report_names_only_the_field(
    hass: HomeAssistant,
    entry: ConfigEntry,
    storage: dict[str, Any],
    bindings: Any,
    shown: Item,
) -> None:
    await test_diagnostics.load(
        hass, storage, stored("hall", [{**text(), "bindings": bindings}])
    )

    report = await async_get_config_entry_diagnostics(hass, entry)

    [outline] = [
        *report["dashboards"]["list"],
        *report["brokenDashboards"]["list"],
    ]
    [item] = outline["items"]
    found = {key: item[key] for key in item if key.lower().endswith("bindings")}
    assert found == shown
    assert "unknownItemKeys" not in item
    assert "ecret" not in json.dumps(item)
    assert KITCHEN not in json.dumps(item)
