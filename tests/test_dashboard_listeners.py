"""Several parts of Studio can hear when the saved dashboards change."""

from __future__ import annotations

from typing import TYPE_CHECKING

from .test_send_dashboard import save

if TYPE_CHECKING:
    import pytest

    from custom_components.opendisplay_studio import OpenDisplayStudioData


async def test_each_listener_hears_until_it_stops(
    studio: OpenDisplayStudioData,
) -> None:
    heard: list[str] = []
    stop_one = studio.dashboards.notify_on_change(lambda: heard.append("one"))
    stop_two = studio.dashboards.notify_on_change(lambda: heard.append("two"))

    await save(studio)
    assert heard == ["one", "two"]
    stop_one()
    studio.dashboards.revalidate(studio.widgets)
    assert heard == ["one", "two", "two"]
    stop_two()
    await save(studio)
    assert heard == ["one", "two", "two"]


async def test_one_that_fails_disturbs_neither_a_save_nor_the_others(
    studio: OpenDisplayStudioData, caplog: pytest.LogCaptureFixture
) -> None:
    heard: list[str] = []

    def fail() -> None:
        raise ValueError("odd reason")

    studio.dashboards.notify_on_change(fail)
    studio.dashboards.notify_on_change(lambda: heard.append("two"))

    dashboard = await save(studio)

    assert studio.dashboards.get(dashboard["id"]) == dashboard
    assert heard == ["two"]
    assert "odd reason" in caplog.text
