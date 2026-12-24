"""The dashboards and the numbers of the performance test."""

from __future__ import annotations

from typing import Any

import pytest

from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY
from scripts.performance.__main__ import NAMES, summary, table
from scripts.performance.dashboards import dashboards_to_measure


def drawing(total: float) -> dict[str, float]:
    parts = {"data": 1, "compile": 2, "queue": 0, "draw": 3, "encode": 4, "other": 5}
    return {**parts, "total": total}


def process(cold: float, warm: list[float], peak: float) -> dict[str, Any]:
    return {
        "cold": drawing(cold),
        "warm": [drawing(total) for total in warm],
        "memory before": 300,
        "peak memory": peak,
    }


@pytest.mark.parametrize("name", NAMES)
def test_every_dashboard_to_measure_is_valid(name: str) -> None:
    dashboards = dashboards_to_measure()

    assert set(dashboards) == set(NAMES)
    assert validate_dashboard(dashboards[name], DEFAULT_REGISTRY)["items"]


def test_the_summary_keeps_the_first_drawing_apart_and_shows_the_noise() -> None:
    found = summary(
        [
            process(90, [10, 10, 11], 350),
            process(100, [12, 12, 40], 340),
            process(300, [11, 11, 11], 330),
        ]
    )

    assert found["cold"] == 100
    assert found["cold range"] == (90, 300)
    assert found["warm"] == 11
    assert found["warm range"] == (10, 12)
    assert 12 < found["warm p95"] < 40
    assert found["peak memory"] == 350


def test_the_table_has_a_row_for_each_dashboard() -> None:
    lines = table({"full/800x480": summary([process(90, [10, 10], 350)])}).splitlines()

    assert len(lines) == 3
    assert lines[2] == (
        "| `full/800x480` | 90.0 (90.0 to 90.0) | 10.0 (10.0 to 10.0) | 10.0 "
        "| 1.0 / 2.0 / 3.0 / 4.0 / 5.0 | 300 / 350 |"
    )
