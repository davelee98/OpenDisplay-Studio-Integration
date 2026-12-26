"""A manifest of a stranger cannot keep Studio busy with work that repeats itself."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
import yaml

from custom_components.opendisplay_studio.widgets import manifest as manifest_module
from custom_components.opendisplay_studio.widgets.manifest import (
    ManifestError,
    parse_manifest,
)

from .uploaded_packages import MANIFEST

if TYPE_CHECKING:
    from collections.abc import Iterator


class CountedChoices(list[Any]):
    """The choices of a select, which count how often they are gone through."""

    rounds = 0

    def __iter__(self) -> Iterator[Any]:
        self.rounds += 1
        return super().__iter__()


def option(key: str, selector: dict[str, Any], **more: Any) -> dict[str, Any]:
    return {"key": key, "label": key, "selector": selector, **more}


def manifest_with(options: list[dict[str, Any]], **more: Any) -> dict[str, Any]:
    raw = yaml.safe_load(MANIFEST)
    return {**raw, "options": [{"section": "A", "fields": options}], **more}


def test_the_choices_of_a_select_are_gone_through_once() -> None:
    choices = CountedChoices(["a", "b"])
    options = [
        option("mode", {"select": {"options": choices}}),
        *(
            option(f"field{number}", {"text": {}}, showWhen={"mode": ["a", "b"] * 50})
            for number in range(50)
        ),
    ]

    parse_manifest(manifest_with(options), "folder")

    assert choices.rounds == 1


def test_a_field_of_a_pick_is_looked_up_once_for_many_parameters() -> None:
    field = {"key": "zone", "label": "Zone", "selector": {"text": {}}}
    source = {**field, "key": "rooms", "data": "entity_state", "perSource": [field]}
    data = {"entity_state": {f"p{number}": "@pick.zone" for number in range(100)}}
    look_up = manifest_module._pick_problem

    with patch.object(manifest_module, "_pick_problem", side_effect=look_up) as asked:
        parse_manifest(manifest_with([], sources=[source], data=data), "folder")

    assert asked.call_count == 1


@pytest.mark.parametrize("choice", [1, 1.0, True, "1", {"value": 1, "label": "One"}])
@pytest.mark.parametrize("value", [1, 1.0, True, "1", "1.0", "True", None, ["1"]])
def test_a_choice_is_compared_as_the_text_that_is_stored(
    choice: Any, value: Any
) -> None:
    options = [
        option("mode", {"select": {"options": [choice]}}),
        option("field", {"text": {}}, showWhen={"mode": [value]}),
    ]
    text = str(choice["value"] if isinstance(choice, dict) else choice)

    if value == text:
        assert parse_manifest(manifest_with(options), "folder")
    else:
        with pytest.raises(ManifestError, match="not one of the allowed values"):
            parse_manifest(manifest_with(options), "folder")
