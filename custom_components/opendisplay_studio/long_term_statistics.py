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
from functools import partial
from math import isfinite
from time import monotonic
from typing import TYPE_CHECKING, Any, Final, Literal, cast

from homeassistant.const import ATTR_UNIT_OF_MEASUREMENT
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN

if TYPE_CHECKING:
    from collections.abc import Callable, Mapping

    from homeassistant.core import HomeAssistant

type PeriodLength = Literal["hour", "day", "week", "month", "year"]
type StatisticKind = Literal["change", "max", "mean", "min", "state", "sum"]

# New statistics are written once an hour.
MAX_AGE_SECONDS: Final = 5 * 60
MAX_ENTRIES: Final = 64


@dataclass(frozen=True, slots=True)
class StatisticsPeriod:
    """One hour, or one day, week, month or year in Home Assistant's time zone."""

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


type ReportFailure = Callable[[BaseException], None]


@dataclass(frozen=True, slots=True)
class StatisticsQuery:
    """Which statistics to read: from the period of `start` until now."""

    entity_ids: frozenset[str]
    start: datetime
    period: PeriodLength
    kinds: frozenset[StatisticKind]


@dataclass(frozen=True, slots=True)
class _Request:
    """What an answer depends on."""

    query: StatisticsQuery
    # Home Assistant converts to the units of the states.
    state_units: frozenset[tuple[str, str | None]]
    time_zone: str


@dataclass(slots=True)
class _Reading:
    """A read that runs in the recorder."""

    future: asyncio.Future[Answer]
    # Who is told about a failure, once a caller has stopped waiting for the answer.
    report_failure: ReportFailure | None = None


class _Answers:
    """The reads that run now, and the latest answers for as long as they are recent."""

    def __init__(self) -> None:
        self._entries: OrderedDict[_Request, tuple[float, Answer]] = OrderedDict()
        self.running: dict[_Request, _Reading] = {}

    def finish(self, request: _Request, future: asyncio.Future[Answer]) -> None:
        """Forget a read that ended, and keep its answer; again it does nothing."""
        reading = self.running.get(request)
        if reading is None or reading.future is not future:
            return
        del self.running[request]
        if future.cancelled():
            return
        # Python logs an error that nobody asks for, so ask in any case.
        if (error := future.exception()) is not None:
            if reading.report_failure is not None:
                reading.report_failure(error)
            return
        # New statistics can appear at any hour, so an entity without is asked again.
        if len(answer := future.result()) == len(request.query.entity_ids):
            self.keep(request, answer)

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
    hass: HomeAssistant, query: StatisticsQuery, report_late_failure: ReportFailure
) -> Answer:
    """
    Return the statistics of a query by entity id.

    An entity without any is left out. Without a recorder there are none. A caller that
    stops waiting does not see a failure after that; `report_late_failure` gets it.
    """
    if "recorder" not in hass.config.components:
        return {}
    # Imported here: the recorder is an optional dependency of the integration.
    from homeassistant.components.recorder import get_instance  # noqa: PLC0415

    units = _state_units(hass, query.entity_ids)
    request = _Request(query, units, hass.config.time_zone)
    answers = hass.data.setdefault(ANSWERS, _Answers())
    if (kept := answers.read(request)) is not None:
        return kept
    # The recorder cannot stop a read and has few workers, which Home Assistant needs
    # too. So everyone who asks for the same waits for the one read that runs, also
    # when the render that started it gave up.
    reading = answers.running.get(request)
    if reading is None:
        future = asyncio.ensure_future(
            get_instance(hass).async_add_executor_job(_read, hass, request)
        )
        reading = answers.running[request] = _Reading(future)
        future.add_done_callback(partial(answers.finish, request))
    try:
        await asyncio.wait([reading.future])
    except asyncio.CancelledError:
        reading.report_failure = report_late_failure
        raise
    # The callback may come only after this.
    answers.finish(request, reading.future)
    return reading.future.result()


def _state_units(
    hass: HomeAssistant, entity_ids: frozenset[str]
) -> frozenset[tuple[str, str | None]]:
    states = {entity_id: hass.states.get(entity_id) for entity_id in entity_ids}
    return frozenset(
        (entity_id, state.attributes.get(ATTR_UNIT_OF_MEASUREMENT) if state else None)
        for entity_id, state in states.items()
    )


def _read(hass: HomeAssistant, request: _Request) -> Answer:
    """Read and reduce the rows; blocks, so it runs in the recorder's executor."""
    from homeassistant.components.recorder.statistics import (  # noqa: PLC0415
        get_display_unit,
        get_metadata,
        statistics_during_period,
    )

    query = request.query
    metadata = get_metadata(hass, statistic_ids=set(query.entity_ids))
    # Home Assistant changes the set of kinds it is given.
    rows = statistics_during_period(
        hass,
        query.start,
        None,
        set(query.entity_ids),
        query.period,
        None,
        set(query.kinds),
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
                _period(cast("Mapping[str, Any]", row), query.kinds)
                for row in entity_rows
            ),
        )
    # Home Assistant converts the values before their unit is asked for above. After a
    # change in between, the values of one unit would have the name of the other.
    if _state_units(hass, query.entity_ids) != request.state_units:
        message = "the unit changed while the statistics were read"
        raise HomeAssistantError(message)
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
