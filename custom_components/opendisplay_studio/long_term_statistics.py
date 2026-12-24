"""
Home Assistant's long-term statistics, for spans longer than the recorder keeps states.

The recorder stores one row per hour and keeps them for good. Home Assistant reduces
them to days, weeks or months at each read, which takes a while for several years, so
the answers are kept for a few minutes.
"""

from __future__ import annotations

import asyncio
from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime
from math import isfinite
from time import monotonic
from typing import TYPE_CHECKING, Any, Final, Literal, cast

from homeassistant.const import ATTR_UNIT_OF_MEASUREMENT
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN

if TYPE_CHECKING:
    from collections.abc import Mapping

    from homeassistant.core import HomeAssistant

type PeriodLength = Literal["day", "week", "month"]
type StatisticKind = Literal["change", "max", "mean", "min", "state", "sum"]

# New statistics are written once an hour.
MAX_AGE_SECONDS: Final = 5 * 60
MAX_ENTRIES: Final = 64


@dataclass(frozen=True, slots=True)
class StatisticsPeriod:
    """One day, week or month in Home Assistant's time zone."""

    start: datetime
    end: datetime
    # Only the kinds that have a number in this period.
    values: Mapping[StatisticKind, float]


@dataclass(frozen=True, slots=True)
class EntityStatistics:
    """The periods of one entity that have statistics, oldest first."""

    # The unit of the values. It is not the one of the state when Home Assistant
    # cannot convert what it stored.
    unit: str | None
    periods: tuple[StatisticsPeriod, ...]


type Answer = dict[str, EntityStatistics]


@dataclass(frozen=True, slots=True)
class _Request:
    """What an answer depends on."""

    entity_ids: frozenset[str]
    start: datetime
    period: PeriodLength
    kinds: frozenset[StatisticKind]
    # Home Assistant converts to the units of the states.
    state_units: frozenset[tuple[str, str | None]]
    time_zone: str


class _Answers:
    """The latest answers, for as long as they are recent."""

    def __init__(self) -> None:
        self._entries: OrderedDict[_Request, tuple[float, Answer]] = OrderedDict()

    def keep(self, request: _Request, answer: Answer) -> None:
        self._entries.pop(request, None)
        self._entries[request] = (monotonic(), answer)
        while len(self._entries) > MAX_ENTRIES:
            self._entries.popitem(last=False)

    def read(self, request: _Request) -> Answer | None:
        entry = self._entries.get(request)
        if entry is None or monotonic() - entry[0] > MAX_AGE_SECONDS:
            return None
        return entry[1]


ANSWERS: HassKey[_Answers] = HassKey(f"{DOMAIN}_long_term_statistics")


async def async_read_statistics(
    hass: HomeAssistant,
    entity_ids: frozenset[str],
    start: datetime,
    period: PeriodLength,
    kinds: frozenset[StatisticKind],
) -> Answer:
    """
    Return the statistics from the period of `start` until now, by entity id.

    An entity without any is left out. Without a recorder there are none.
    """
    if "recorder" not in hass.config.components:
        return {}
    # Imported here: the recorder is an optional dependency of the integration.
    from homeassistant.components.recorder import get_instance  # noqa: PLC0415

    request = _Request(
        entity_ids,
        start,
        period,
        kinds,
        frozenset(
            (entity_id, _state_unit(hass, entity_id)) for entity_id in entity_ids
        ),
        hass.config.time_zone,
    )
    answers = hass.data.setdefault(ANSWERS, _Answers())
    if (kept := answers.read(request)) is not None:
        return kept
    reading = asyncio.ensure_future(
        get_instance(hass).async_add_executor_job(
            _read, hass, entity_ids, start, period, kinds
        )
    )

    def keep(finished: asyncio.Future[Answer]) -> None:
        if finished.cancelled() or finished.exception() is not None:
            return
        # New statistics can appear at any hour, so an entity without is asked again.
        if len(answer := finished.result()) == len(entity_ids):
            answers.keep(request, answer)

    try:
        await asyncio.shield(reading)
    except asyncio.CancelledError:
        # The recorder cannot stop a read. This one comes too late for its render, but
        # the next render gets the answer instead of starting again.
        reading.add_done_callback(keep)
        raise
    keep(reading)
    return reading.result()


def _state_unit(hass: HomeAssistant, entity_id: str) -> str | None:
    state = hass.states.get(entity_id)
    return None if state is None else state.attributes.get(ATTR_UNIT_OF_MEASUREMENT)


def _read(
    hass: HomeAssistant,
    entity_ids: frozenset[str],
    start: datetime,
    period: PeriodLength,
    kinds: frozenset[StatisticKind],
) -> Answer:
    """Read and reduce the rows; blocks, so it runs in the recorder's executor."""
    from homeassistant.components.recorder.statistics import (  # noqa: PLC0415
        get_display_unit,
        get_metadata,
        statistics_during_period,
    )

    metadata = get_metadata(hass, statistic_ids=set(entity_ids))
    # Home Assistant changes the set of kinds it is given.
    rows = statistics_during_period(
        hass, start, None, set(entity_ids), period, None, set(kinds)
    )
    answer: Answer = {}
    for entity_id, entity_rows in rows.items():
        if not entity_rows or entity_id not in metadata:
            continue
        _, stored = metadata[entity_id]
        answer[entity_id] = EntityStatistics(
            get_display_unit(
                hass, entity_id, stored["unit_class"], stored["unit_of_measurement"]
            ),
            tuple(
                _period(cast("Mapping[str, Any]", row), kinds) for row in entity_rows
            ),
        )
    return answer


def _period(
    row: Mapping[str, Any], kinds: frozenset[StatisticKind]
) -> StatisticsPeriod:
    values: dict[StatisticKind, float] = {}
    for kind in kinds:
        # A kind that the entity does not have is missing or None.
        value = row.get(kind)
        if value is not None and isfinite(value):
            values[kind] = value
    return StatisticsPeriod(
        dt_util.utc_from_timestamp(row["start"]),
        dt_util.utc_from_timestamp(row["end"]),
        values,
    )
