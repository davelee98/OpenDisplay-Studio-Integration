"""Simulated state files shared by the devkit and the editor."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime
from functools import cached_property
from pathlib import Path
from typing import Any

import yaml  # type: ignore[import-untyped]

from custom_components.opendisplay_studio.data_providers.resolver import provider_params
from custom_components.opendisplay_studio.widgets.manifest import fields_with_data
from custom_components.opendisplay_studio.widgets.options import option_defaults

LOGGER = logging.getLogger(__name__)
STATES_FILE = "states.yml"
DATETIME_KEYS = {"now", "start", "end", "datetime", "due"}
# When something goes out of date, or was drawn. Older packages can have any other text
# here.
LENIENT_DATETIME_KEYS = {"until", "drawn_at"}


def load_states(folder: Path) -> dict[str, dict[str, Any]]:
    """Read `states.yml`: state id → state, timestamps still as text."""
    path = folder / STATES_FILE
    if not path.is_file():
        return {}
    states: dict[str, dict[str, Any]] = yaml.safe_load(path.read_text(encoding="utf-8"))
    return states or {}


def _moment(text: str) -> datetime | str:
    """Return the time in a text, or the text when it is no time with a zone."""
    try:
        moment = datetime.fromisoformat(text)
    except ValueError:
        return text
    return text if moment.tzinfo is None else moment


def _with_datetime(key: Any, value: Any) -> Any:
    if isinstance(value, str) and key in DATETIME_KEYS:
        return datetime.fromisoformat(value)
    if isinstance(value, str) and key in LENIENT_DATETIME_KEYS:
        return _moment(value)
    return with_datetimes(value)


def with_datetimes(value: Any) -> Any:
    """Turn the ISO timestamps of a state into the datetimes providers return."""
    if isinstance(value, dict):
        return {key: _with_datetime(key, item) for key, item in value.items()}
    if isinstance(value, list):
        return [with_datetimes(item) for item in value]
    return value


type State = dict[str, Any]


def field_data_of(state: State, manifest: State) -> dict[str, list[State]]:
    """Return the data of the entities in the fields of each pick, all of them."""
    given = state.get("field_data", {})
    found: dict[str, list[State]] = {}
    for source in manifest["sources"]:
        key = source["key"]
        fields = fields_with_data(source)
        if not fields:
            continue
        picks = state["sources"].get(key, [])
        found[key] = given.get(key, [{} for _ in picks])
        named = [{field for field in fields if pick.get(field)} for pick in picks]
        if [set(values) for values in found[key]] != named:
            message = f"field_data.{key} must have the data of every field of each pick"
            raise ValueError(message)
    return found


def _filled(state: State, manifest: State) -> bool:
    """Use only complete scenarios. Never fetch data for an example pick."""
    if not isinstance(state["now"], datetime):
        raise TypeError("missing time")
    if not isinstance(state["language"], str) or not isinstance(state["options"], dict):
        raise TypeError("invalid state settings")
    sources, data = state["sources"], state["data"]
    if not isinstance(sources, dict) or not isinstance(data, dict):
        raise TypeError("missing sources or data")
    for source in manifest["sources"]:
        key = source["key"]
        picks = sources[key] if source["required"] else sources.get(key, [])
        if not isinstance(picks, list) or any(
            not isinstance(pick.get("id"), str) for pick in picks
        ):
            raise ValueError("invalid picks")
        if source["required"] and not picks:
            return False
        if (
            picks
            and source.get("data")
            and (not isinstance(data[key], list) or len(data[key]) != len(picks))
        ):
            raise ValueError("unmatched data")
    field_data_of(state, manifest)
    return True


@dataclass
class ExampleStates:
    """Read examples only on first use, in the worker that draws the widget."""

    directory: Path
    manifest: State

    @cached_property
    def candidates(self) -> list[State]:
        """Keep the parsed states for this package until the next reload."""
        try:
            states = {
                name: with_datetimes(state)
                for name, state in load_states(self.directory).items()
            }
            return [state for state in states.values() if _filled(state, self.manifest)]
        except Exception as error:  # noqa: BLE001 - optional user files can contain anything
            LOGGER.warning(
                "Cannot read examples for %s: %s",
                self.directory.name,
                type(error).__name__,
            )
            return []

    def select(self, options: State) -> State | None:
        """
        Prefer the most matching provider inputs, then English, then file order.

        Among as many matches, an input that the manifest names earlier counts more.
        """
        if not self.candidates:
            return None
        defaults = option_defaults(self.manifest)

        def parameters(values: State) -> State:
            return {
                f"{name}.{key}": value
                for name in self.manifest["data"]
                for key, value in provider_params(self.manifest, name, values).items()
            }

        wanted = parameters(options)

        def rank(state: State) -> tuple[int, list[bool], bool]:
            given = parameters({**defaults, **state["options"]})
            different = [given[key] != value for key, value in wanted.items()]
            return sum(different), different, state["language"] != "en"

        return min(self.candidates, key=rank)
