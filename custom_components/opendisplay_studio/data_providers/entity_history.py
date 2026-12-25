"""An entity's current state and its numeric history, for widgets that draw a chart."""

from __future__ import annotations

from datetime import datetime, timedelta
from itertools import groupby
from math import ceil, isfinite
from operator import itemgetter
from typing import TYPE_CHECKING, Any, Final, override

from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.contained_reading import (
    ReadError,
    async_read_part,
    read_error,
)
from custom_components.opendisplay_studio.history import async_fetch_records
from custom_components.opendisplay_studio.long_term_statistics import (
    EntityStatistics,
    StatisticsPeriod,
    StatisticsQuery,
    async_read_statistics,
)
from custom_components.opendisplay_studio.sdk.charts import (
    HOURS,
    LONG_SPANS,
    SECONDS_PER_HOUR,
    BarWindow,
    bar_window,
    span_start,
)

from . import IncompleteData
from .entity_state import EntityStateProvider

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

DEFAULT_HOURS: Final = 24
MAX_POINTS: Final = 240
# The state classes of sensors that count up. The others have an average.
METER_CLASSES: Final = frozenset({"total", "total_increasing"})


def normalize_points(
    records: list[dict[str, str]], limit: int = MAX_POINTS
) -> list[dict[str, Any]]:
    """
    Return the numeric states as points, averaged down to at most `limit`.

    Non-numeric states (unavailable, unknown) are left out. A long history is cut
    into equal groups of neighbours, each becoming one point at the group's middle.
    """
    numeric: list[tuple[datetime, float]] = []
    for record in records:
        try:
            numeric.append(
                (datetime.fromisoformat(record["last_changed"]), float(record["state"]))
            )
        except ValueError:
            continue
    return _averages(numeric, limit)


def _averages(
    numeric: list[tuple[datetime, float]], limit: int
) -> list[dict[str, Any]]:
    group = ceil(len(numeric) / limit) if numeric else 1
    points: list[dict[str, Any]] = []
    for start in range(0, len(numeric), group):
        chunk = numeric[start : start + group]
        middle = chunk[len(chunk) // 2][0]
        mean = sum(value for _, value in chunk) / len(chunk)
        points.append({"datetime": middle, "value": mean})
    return points


async def _points(
    hass: HomeAssistant, entity_id: str, hours: int
) -> list[dict[str, Any]]:
    records = await async_fetch_records(hass, [entity_id], hours * SECONDS_PER_HOUR)
    return normalize_points(records.get(entity_id, []) if records else [])


MAX_RUN_POINTS: Final = 480
type Sample = tuple[datetime, float, int]


def _thin(samples: list[Sample]) -> list[Sample]:
    """Keep both ends and both extremes of each of 120 equal time intervals."""
    if len(samples) <= MAX_RUN_POINTS:
        return samples
    start = samples[0][0]
    buckets = MAX_RUN_POINTS // 4
    seconds = max((samples[-1][0] - start).total_seconds(), 1)

    def interval(sample: Sample) -> int:
        return min(
            buckets - 1, int((sample[0] - start).total_seconds() * buckets / seconds)
        )

    kept: list[Sample] = []
    for _, group in groupby(samples, interval):
        chunk = list(group)
        indices = {
            0,
            len(chunk) - 1,
            min(range(len(chunk)), key=lambda i: chunk[i][1]),
            max(range(len(chunk)), key=lambda i: chunk[i][1]),
        }
        kept.extend(chunk[index] for index in sorted(indices))
    return kept


def _history(hass: HomeAssistant, entity_id: str, start: datetime) -> dict[str, Any]:
    """Read and reduce the recorder rows together, outside the event loop."""
    from homeassistant.components.recorder import history  # noqa: PLC0415

    records = history.get_significant_states(
        hass, start, dt_util.utcnow(), [entity_id], no_attributes=True
    )
    samples: list[Sample] = []
    numeric: list[tuple[datetime, float]] = []
    run = 0
    for state in records.get(entity_id, []):
        if isinstance(state, dict):
            continue
        moment = state.last_changed
        try:
            value = float(state.state)
        except ValueError:
            value = float("nan")
        if isfinite(value):
            numeric.append((moment, value))
            samples.append((moment, value, run))
        elif samples and samples[-1][2] == run:
            # The previous state lasted until the outage began.
            samples.append((moment, samples[-1][1], run))
            run += 1
    runs = [
        [{"datetime": moment, "value": value} for moment, value, _ in group]
        for _, group in groupby(_thin(samples), itemgetter(2))
    ]
    if samples and samples[-1][2] != run:
        runs.append([])
    return {"points": _averages(numeric, MAX_POINTS), "runs": runs}


async def _with_runs(
    hass: HomeAssistant, entity_id: str, start: datetime
) -> dict[str, Any]:
    if "recorder" not in hass.config.components:
        return {"points": [], "runs": []}
    from homeassistant.components.recorder import get_instance  # noqa: PLC0415

    return await get_instance(hass).async_add_executor_job(
        _history, hass, entity_id, start
    )


def _hours_ago(hours: int) -> datetime:
    return dt_util.utcnow() - timedelta(hours=hours)


async def _with_states(
    hass: HomeAssistant, entity_id: str, current: dict[str, Any], start: datetime
) -> dict[str, Any] | IncompleteData:
    """Add the recorded states since `start`."""
    history = await async_read_part(lambda: _with_runs(hass, entity_id, start))
    if isinstance(history, ReadError):
        return IncompleteData({**current, "points": [], "runs": []}, "runs", history)
    return {**current, **history}


# The newest hour is written just after it ends, so a younger gap is no outage.
OUTAGE_AFTER: Final = timedelta(hours=2)


def _runs_of_periods(
    periods: tuple[StatisticsPeriod, ...], now: datetime
) -> list[list[dict[str, Any]]]:
    """
    Return each period as a point at its start, with a new run after a gap.

    A sensor has a mean. A meter has none, and shows its reading at the end of the
    period instead.
    """
    kind: Final = "mean" if any("mean" in p.values for p in periods) else "state"
    runs: list[list[dict[str, Any]]] = []
    end = None
    for period in periods:
        value = period.values.get(kind)
        if value is None:
            continue
        if end != period.start:
            if end is not None:
                runs[-1].append({"datetime": end, "value": runs[-1][-1]["value"]})
            runs.append([])
        runs[-1].append({"datetime": period.start, "value": value})
        end = period.end
    if end is not None:
        runs[-1].append({"datetime": min(end, now), "value": runs[-1][-1]["value"]})
        if now - end > OUTAGE_AFTER:
            runs.append([])
    return runs


def _is_meter(hass: HomeAssistant, entity_id: str) -> bool:
    """Tell whether Home Assistant adds up what the entity counts."""
    # A sensor keeps its state class while it is unavailable.
    state = hass.states.get(entity_id)
    return state is not None and state.attributes.get("state_class") in METER_CLASSES


class EntityHistoryProvider(EntityStateProvider):
    """
    The state of an entity, plus its numeric history.

    It covers the last `hours` hours, or one of the long spans of the charts with the
    long-term statistics of Home Assistant. With `amounts` a meter has what it counted
    in each period instead, and the others begin where the bars of such a meter do.
    """

    name = "entity_history"

    @override
    async def async_fetch(
        self,
        hass: HomeAssistant,
        source_id: str,
        params: dict[str, Any],
        language: str,
    ) -> dict[str, Any] | IncompleteData:
        current = self.current(hass, source_id, language)
        span = params.get("span", HOURS)
        if span != HOURS and span not in LONG_SPANS:
            message = f"unknown span {span!r}"
            raise ValueError(message)
        hours = int(params.get("hours", DEFAULT_HOURS))
        window = None
        if params.get("amounts"):
            if current["missing"]:
                # Nobody knows any more whether it was a meter.
                return current
            window = bar_window(span, hours, dt_util.now())
            if _is_meter(hass, source_id):
                return await self._with_amounts(hass, source_id, current, window)
        if span != HOURS:
            start = window.start if window else span_start(span, dt_util.now())
            return await self._with_statistics(hass, source_id, current, span, start)
        if params.get("runs"):
            start = window.start if window else _hours_ago(hours)
            return await _with_states(hass, source_id, current, start)
        points = await async_read_part(lambda: _points(hass, source_id, hours))
        if isinstance(points, ReadError):
            return IncompleteData({**current, "points": []}, "points", points)
        return {**current, "points": points}

    async def _with_amounts(
        self,
        hass: HomeAssistant,
        source_id: str,
        current: dict[str, Any],
        window: BarWindow,
    ) -> dict[str, Any] | IncompleteData:
        """Add what a meter counted in each period of the bars."""
        query = StatisticsQuery(
            frozenset({source_id}), window.start, window.period, frozenset({"change"})
        )
        found = await self._read_statistics(hass, source_id, query)
        data = {**current, "state_unit": current["unit"], "points": []}
        if isinstance(found, ReadError):
            # Without `amounts`: an empty list says that there are no statistics.
            return IncompleteData(data, ("amounts", "runs", "unit"), found)
        data |= {"runs": [], "amounts": []}
        if source_id not in found:
            return data
        statistics = found[source_id]
        amounts = [
            {
                "start": period.start,
                "end": period.end,
                "value": period.values["change"],
            }
            for period in statistics.periods
            if "change" in period.values
        ]
        return {**data, "unit": statistics.unit or "", "amounts": amounts}

    async def _with_statistics(
        self,
        hass: HomeAssistant,
        source_id: str,
        current: dict[str, Any],
        span: str,
        start: datetime,
    ) -> dict[str, Any] | IncompleteData:
        """Add one value for each day, week or month of a long span."""
        if current["missing"]:
            # Home Assistant keeps the statistics of an entity that was removed.
            return current
        query = StatisticsQuery(
            frozenset({source_id}),
            start,
            LONG_SPANS[span].period,
            frozenset({"mean", "state"}),
        )
        found = await self._read_statistics(hass, source_id, query)
        # The values can have another unit than the state, so both are given.
        data = {**current, "state_unit": current["unit"], "points": []}
        if isinstance(found, ReadError):
            # Without `runs`: an empty list says that there are no statistics.
            return IncompleteData(data, ("runs", "unit"), found)
        if source_id not in found:
            return {**data, "runs": []}
        statistics = found[source_id]
        return {
            **data,
            "unit": statistics.unit or "",
            "runs": _runs_of_periods(statistics.periods, dt_util.now()),
        }

    async def _read_statistics(
        self, hass: HomeAssistant, source_id: str, query: StatisticsQuery
    ) -> dict[str, EntityStatistics] | ReadError:
        """Read in time for the rest, and log a failure that comes later."""

        def log_late_failure(error: BaseException) -> None:
            log = hass.data[DOMAIN].widgets.failure_log
            read_error(error).log_source(log, self.name, source_id)

        return await async_read_part(
            lambda: async_read_statistics(hass, query, log_late_failure)
        )

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {**super().placeholder(source_id), "points": []}
