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
    StatisticsPeriod,
    StatisticsQuery,
    async_read_statistics,
)
from custom_components.opendisplay_studio.sdk.charts import (
    HOURS,
    LONG_SPANS,
    span_start,
)

from . import IncompleteData
from .entity_state import EntityStateProvider

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

DEFAULT_HOURS: Final = 24
MAX_POINTS: Final = 240
SECONDS_PER_HOUR: Final = 3600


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


def _history(hass: HomeAssistant, entity_id: str, hours: int) -> dict[str, Any]:
    """Read and reduce the recorder rows together, outside the event loop."""
    from homeassistant.components.recorder import history  # noqa: PLC0415

    end = dt_util.utcnow()
    records = history.get_significant_states(
        hass, end - timedelta(hours=hours), end, [entity_id], no_attributes=True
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


async def _with_runs(hass: HomeAssistant, entity_id: str, hours: int) -> dict[str, Any]:
    if "recorder" not in hass.config.components:
        return {"points": [], "runs": []}
    from homeassistant.components.recorder import get_instance  # noqa: PLC0415

    return await get_instance(hass).async_add_executor_job(
        _history, hass, entity_id, hours
    )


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


class EntityHistoryProvider(EntityStateProvider):
    """
    The state of an entity, plus its numeric history.

    It covers the last `hours` hours, or one of the long spans of the charts with the
    long-term statistics of Home Assistant.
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
        if (span := params.get("span", HOURS)) != HOURS:
            return await self._with_statistics(hass, source_id, current, span)
        hours = int(params.get("hours", DEFAULT_HOURS))
        if params.get("runs"):
            history = await async_read_part(lambda: _with_runs(hass, source_id, hours))
            if isinstance(history, ReadError):
                return IncompleteData(
                    {**current, "points": [], "runs": []}, "runs", history
                )
            return {**current, **history}
        points = await async_read_part(lambda: _points(hass, source_id, hours))
        if isinstance(points, ReadError):
            return IncompleteData({**current, "points": []}, "points", points)
        return {**current, "points": points}

    async def _with_statistics(
        self, hass: HomeAssistant, source_id: str, current: dict[str, Any], span: str
    ) -> dict[str, Any] | IncompleteData:
        """Add one value for each day, week or month of a long span."""
        if span not in LONG_SPANS:
            message = f"unknown span {span!r}"
            raise ValueError(message)
        if current["missing"]:
            # Home Assistant keeps the statistics of an entity that was removed.
            return current
        now = dt_util.now()

        def log_late_failure(error: BaseException) -> None:
            log = hass.data[DOMAIN].widgets.failure_log
            read_error(error).log_source(log, self.name, source_id)

        query = StatisticsQuery(
            frozenset({source_id}),
            span_start(span, now),
            LONG_SPANS[span].period,
            frozenset({"mean", "state"}),
        )
        found = await async_read_part(
            lambda: async_read_statistics(hass, query, log_late_failure)
        )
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
            "runs": _runs_of_periods(statistics.periods, now),
        }

    @override
    def placeholder(self, source_id: str) -> dict[str, Any]:
        return {**super().placeholder(source_id), "points": []}
