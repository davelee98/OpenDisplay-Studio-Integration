"""
State history for `plot` elements, read once from the recorder per compile.

The renderer asks a data provider for history while it draws. Fetching it before the
render lets a plot without data be left out with a warning, where the renderer would
fail the whole picture.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Final

from homeassistant.util import dt as dt_util

from .contained_reading import ReadError, async_read
from .item_failures import FailureLog
from .odl import one_line_time_format
from .render_warnings import RenderWarning, WarningCode

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

DEFAULT_DURATION: Final = 24 * 60 * 60
# Made-up values, evenly spread over the time of a plot.
EXAMPLE_VALUES: Final = (18, 21, 20, 24, 27, 23, 25, 19)


class RecordedHistory:
    """History already fetched: answers the renderer's `DataProvider` protocol."""

    def __init__(self, records: dict[str, list[dict[str, str]]]) -> None:
        """Keep the records, per entity, oldest first."""
        self._records = records

    async def get_history(
        self, entity_ids: list[str], start: datetime, end: datetime
    ) -> dict[str, list[dict[str, str]]]:
        """Return each entity's records from `start`, oldest first."""
        return {
            entity_id: _within(self._records[entity_id], start, end)
            for entity_id in entity_ids
            if entity_id in self._records
        }


def _within(
    records: list[dict[str, str]], start: datetime, end: datetime
) -> list[dict[str, str]]:
    """Keep the records inside the range; the state in force at `start` opens it."""
    inside = [
        record
        for record in records
        if start <= datetime.fromisoformat(record["last_changed"]) <= end
    ]
    before = [
        record
        for record in records
        if datetime.fromisoformat(record["last_changed"]) < start
    ]
    if before and (not inside or inside[0] is not before[-1]):
        opening = {**before[-1], "last_changed": start.isoformat()}
        return [opening, *inside]
    return inside


def _has_numbers(records: list[dict[str, str]]) -> bool:
    for record in records:
        try:
            float(record["state"])
        except ValueError:
            continue
        return True
    return False


def _with_one_line_labels(plot: dict[str, Any]) -> dict[str, Any]:
    """
    Return the plot with a space for each line break in the format of its times.

    The renderer cannot draw a time label with several lines and would fail the whole
    picture.
    """
    legend = plot.get("xlegend")
    if not isinstance(legend, dict) or not isinstance(legend.get("format"), str):
        return plot
    return {
        **plot,
        "xlegend": {**legend, "format": one_line_time_format(legend["format"])},
    }


def _series_entities(plot: dict[str, Any]) -> list[str]:
    return [series["entity"] for series in plot["data"]]


def plot_entities(elements: list[dict[str, Any]]) -> set[str]:
    """Return every entity in the plots among `elements`."""
    return {
        entity_id
        for element in elements
        if element.get("type") == "plot"
        for entity_id in _series_entities(element)
    }


async def async_prefetch_history(
    hass: HomeAssistant,
    elements: list[dict[str, Any]],
    warnings: list[RenderWarning],
    log: FailureLog | None = None,
) -> tuple[list[dict[str, Any]], RecordedHistory | None]:
    """
    Return `elements` without the plots that have nothing to draw, and the history.

    A plot is dropped, and reported, when the recorder is not running or holds no
    numeric state for any of its entities in the plot's time span. When the recorder
    fails or hangs, all plots are dropped with one warning.
    """
    plots = [element for element in elements if element.get("type") == "plot"]
    if not plots:
        return elements, None
    try:
        records = await async_read(lambda: _async_fetch(hass, plots))
    except ReadError as err:
        err.log(log or FailureLog(), ("history",), "read the history of a plot")
        warnings.append(
            RenderWarning(WarningCode.HISTORY_FAILED, details={"message": str(err)})
        )
        return [element for element in elements if element.get("type") != "plot"], None
    return _with_records(elements, records, warnings), RecordedHistory(records or {})


def _with_records(
    elements: list[dict[str, Any]],
    records: dict[str, list[dict[str, str]]] | None,
    warnings: list[RenderWarning],
) -> list[dict[str, Any]]:
    """Return `elements` without the plots that have no numbers in their records."""
    kept: list[dict[str, Any]] = []
    for element in elements:
        if element.get("type") != "plot":
            kept.append(element)
        elif records is None:
            warnings.append(RenderWarning(WarningCode.RECORDER_NOT_RUNNING))
        elif any(_has_numbers(records.get(e, [])) for e in _series_entities(element)):
            kept.append(_with_one_line_labels(element))
        else:
            entities = ", ".join(_series_entities(element))
            warnings.append(
                RenderWarning(WarningCode.HISTORY_EMPTY, details={"entities": entities})
            )
    return kept


def with_example_history(
    elements: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], RecordedHistory]:
    """Return `elements` and made-up values for their plots, without the recorder."""
    now = dt_util.utcnow()
    times: dict[str, dict[str, str]] = {}
    for element in elements:
        if element.get("type") != "plot":
            continue
        step = element.get("duration", DEFAULT_DURATION) / len(EXAMPLE_VALUES)
        for entity_id in _series_entities(element):
            for position, value in enumerate(reversed(EXAMPLE_VALUES)):
                moment = (now - timedelta(seconds=position * step)).isoformat()
                times.setdefault(entity_id, {})[moment] = str(value)
    records = {
        entity_id: [
            {"state": state, "last_changed": moment}
            for moment, state in sorted(values.items())
        ]
        for entity_id, values in times.items()
    }
    return _with_records(elements, records, []), RecordedHistory(records)


async def _async_fetch(
    hass: HomeAssistant, plots: list[dict[str, Any]]
) -> dict[str, list[dict[str, str]]] | None:
    """Read the longest span any plot asks for, for every entity the plots use."""
    seconds = max(plot.get("duration", DEFAULT_DURATION) for plot in plots)
    entities = sorted({e for plot in plots for e in _series_entities(plot)})
    return await async_fetch_records(hass, entities, seconds)


async def async_fetch_records(
    hass: HomeAssistant, entities: list[str], seconds: int
) -> dict[str, list[dict[str, str]]] | None:
    """Return the states of `entities` of the last `seconds`; None if no recorder."""
    if "recorder" not in hass.config.components:
        return None
    # Imported here: the recorder is an optional dependency of the integration.
    from homeassistant.components.recorder import (  # noqa: PLC0415
        get_instance,
        history,
    )

    end = dt_util.utcnow()
    states = await get_instance(hass).async_add_executor_job(
        history.get_significant_states,
        hass,
        end - timedelta(seconds=seconds),
        end,
        entities,
    )
    return {
        entity_id: [
            {"state": state.state, "last_changed": state.last_changed.isoformat()}
            for state in entity_states
            if not isinstance(state, dict)
        ]
        for entity_id, entity_states in states.items()
    }
