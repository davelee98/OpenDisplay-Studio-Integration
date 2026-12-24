"""A source that fails or hangs never stops a picture, and old data takes its place."""

from __future__ import annotations

import asyncio
import logging
import sys
import threading
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any
from unittest.mock import AsyncMock, patch

import pytest
from homeassistant.core import ServiceCall, SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.loader import IntegrationNotFound
from homeassistant.util import dt as dt_util

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.const import DATA_TIMEOUT_SECONDS, DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.data_providers import IncompleteData
from custom_components.opendisplay_studio.data_providers.last_data import (
    LAST_DATA,
    MAX_ENTRIES,
    LastData,
)
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.widget_reload import async_reload_widgets
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)

from .test_history import FETCH, plot_element, record
from .test_items import dashboard, text
from .test_widgets import package, texts, widget_item

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable
    from pathlib import Path

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Read = Callable[[str, dict[str, Any], str], Awaitable[Any]]

LIMIT = "custom_components.opendisplay_studio.contained_reading.DATA_TIMEOUT_SECONDS"
READ_BOOK = "read_book"
START = datetime.fromisoformat("2026-05-04T10:00:00+00:00")

MANIFEST = """
api: 1
id: shelf
name: Shelf
version: 1.0.0
description: Reads books.
icon: mdi:book
provider: provider.py
layout:
  defaultSize: { width: 200, height: 100 }
  minSize: { width: 100, height: 50 }
sources:
  - key: books
    label: Books
    selector: { text: {} }
    data: "shelf:books"
options:
  - section: shelf
    fields:
      - key: kind
        label: Kind
        default: novel
        selector: { select: { options: [novel, poem] } }
data:
  "shelf:books":
    kind: "@options.kind"
"""

PROVIDER = """
from opendisplay_studio.data_providers import DataProvider


class Books(DataProvider):
    name = "books"

    async def async_fetch(self, hass, source_id, params, language):
        return await hass.data["read_book"](source_id, params, language)


PROVIDER = Books()
"""

# Draws the titles and the hour each was read, and then changes what it was given.
RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    drawn = []
    for book, old in zip(context.data["books"], context.old_data["books"]):
        drawn.append(book.get("title", "no title") + (f"@{old:%H:%M}" if old else ""))
        book["title"] = "changed"
        book.setdefault("tags", []).append("changed")
    oldest = context.old_data_from("books")
    if oldest:
        drawn.append(f"old since {oldest:%H:%M}")
    return [text(", ".join(drawn), x=context.box.x, y=context.box.y)]


RENDERER = render
"""


class Books:
    """The source of the test Inklet: what it does can change between renders."""

    def __init__(self, registry: WidgetRegistry) -> None:
        """Return a title for every book until told otherwise."""
        self.registry = registry
        self.read: Read = self.titles

    async def answer(self, source_id: str, params: Any, language: str) -> Any:
        return await self.read(source_id, params, language)

    async def titles(self, source_id: str, params: Any, language: str) -> Any:
        return {"title": f"{source_id} {params['kind']} {language}", "tags": []}

    def fail(self, error: BaseException) -> None:
        async def read(*_: Any) -> Any:
            raise error

        self.read = read

    def hang(self) -> None:
        async def read(*_: Any) -> Any:
            await asyncio.Event().wait()

        self.read = read


@pytest.fixture
def books(hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path) -> Books:
    """Install an Inklet with a provider that the test controls."""
    directory = package(tmp_path, "shelf", MANIFEST, RENDERER)
    (directory / "provider.py").write_text(PROVIDER, encoding="utf-8")
    registry = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)
    assert registry.errors == []
    studio.widgets = registry
    result = Books(registry)
    hass.data[READ_BOOK] = result.answer
    return result


@pytest.fixture
def clock(freezer: FrozenDateTimeFactory) -> FrozenDateTimeFactory:
    """Stop the clock. Time limits stop with it, so hanging sources cannot use this."""
    freezer.move_to(START)
    return freezer


def shelf(*ids: str, kind: str = "novel") -> dict[str, Any]:
    picks = [{"id": name} for name in ids or ("dune",)]
    return widget_item("shelf", sources={"books": picks}, options={"kind": kind})


async def compiled(
    hass: HomeAssistant, *items: dict[str, Any], language: str = "en"
) -> Any:
    registry = hass.data[DOMAIN].widgets
    value = {**dashboard(list(items)), "language": language}
    return await async_compile_dashboard(
        hass, validate_dashboard(value, registry), registry
    )


async def drawn(
    hass: HomeAssistant, *items: dict[str, Any], language: str = "en"
) -> tuple[list[str], list[dict[str, Any]]]:
    """Return the texts of a picture and its warnings."""
    result = await compiled(hass, *items, language=language)
    return texts(result), [warning.as_dict() for warning in result.warnings]


def local(moment: datetime) -> str:
    return f"{dt_util.as_local(moment):%H:%M}"


def logged_errors(caplog: pytest.LogCaptureFixture) -> list[logging.LogRecord]:
    return [entry for entry in caplog.records if entry.levelno >= logging.ERROR]


class UnreadableError(Exception):
    """An error whose text cannot be read."""

    def __str__(self) -> str:
        """Fail."""
        raise RuntimeError


class TestAFailingSource:
    @pytest.mark.parametrize(
        ("error", "message"),
        [
            (RuntimeError("broken"), "RuntimeError: broken"),
            (IntegrationNotFound("sun"), "IntegrationNotFound: Integration 'sun' "),
            (SystemExit(3), "SystemExit: 3"),
            (TimeoutError(), "TimeoutError"),
            (asyncio.CancelledError(), "CancelledError"),
            (UnreadableError(), "UnreadableError"),
        ],
    )
    async def test_gets_the_placeholder_and_the_rest_is_drawn(
        self,
        hass: HomeAssistant,
        books: Books,
        caplog: pytest.LogCaptureFixture,
        error: BaseException,
        message: str,
    ) -> None:
        books.fail(error)

        lines, warnings = await drawn(hass, shelf(), text("a", value="a"))

        assert lines == ["no title", "a"]
        (warning,) = warnings
        assert warning.pop("message").startswith(message)
        assert warning == {"code": "source_failed", "source": "dune"}
        (entry,) = logged_errors(caplog)
        assert entry.exc_info is not None
        assert entry.exc_info[1] is error

    @pytest.mark.parametrize(
        ("error", "message"),
        [
            (HomeAssistantError("not found"), "not found"),
            (KeyError("events"), "'events'"),
            (ValueError("no date"), "no date"),
            (HomeAssistantError(), "HomeAssistantError"),
        ],
    )
    async def test_an_expected_error_is_not_logged(
        self,
        hass: HomeAssistant,
        books: Books,
        caplog: pytest.LogCaptureFixture,
        error: Exception,
        message: str,
    ) -> None:
        books.fail(error)

        _, warnings = await drawn(hass, shelf())

        assert [warning["message"] for warning in warnings] == [message]
        assert logged_errors(caplog) == []

    async def test_the_same_failure_is_logged_once(
        self, hass: HomeAssistant, books: Books, caplog: pytest.LogCaptureFixture
    ) -> None:
        books.fail(RuntimeError("broken"))

        for _ in range(3):
            await drawn(hass, shelf())

        assert len(logged_errors(caplog)) == 1

    async def test_a_placeholder_that_fails_too_is_replaced(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        books.fail(RuntimeError("broken"))
        provider = books.registry.providers["shelf:books"]

        with patch.object(provider, "placeholder", side_effect=SystemExit):
            lines, warnings = await drawn(hass, shelf())

        assert lines == ["no title"]
        assert len(warnings) == 1

    async def test_warnings_are_in_the_order_of_the_sources(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        async def read(source_id: str, *_: Any) -> Any:
            if source_id == "a":
                await asyncio.sleep(0.01)
            raise ValueError(source_id)

        books.read = read

        _, warnings = await drawn(hass, shelf("c", "a", "b"))

        assert [warning["source"] for warning in warnings] == ["a", "b", "c"]

    async def test_a_mistake_in_a_built_in_provider_is_contained(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        async def get_events(_call: ServiceCall) -> dict[str, Any]:
            return {"calendar.family": {"events": [{"start": 5, "end": 6}]}}

        hass.services.async_register(
            "calendar",
            "get_events",
            get_events,
            supports_response=SupportsResponse.ONLY,
        )
        hass.states.async_set("calendar.family", "off")
        item = widget_item(
            "calendar", sources={"calendars": [{"id": "calendar.family"}]}
        )
        provider = books.registry.providers["calendar:events"]
        module = sys.modules[type(provider).__module__]

        with patch.object(module, "timedelta", side_effect=TypeError("no number")):
            lines, warnings = await drawn(hass, item, text("a", value="a"))

        assert "a" in lines
        assert [warning["message"] for warning in warnings] == ["TypeError: no number"]


@pytest.mark.usefixtures("clock")
class TestOldData:
    async def test_takes_the_place_of_a_source_that_fails(
        self, hass: HomeAssistant, books: Books, clock: FrozenDateTimeFactory
    ) -> None:
        assert await drawn(hass, shelf()) == (["dune novel en"], [])
        books.fail(HomeAssistantError("offline"))
        clock.tick(720)

        lines, warnings = await drawn(hass, shelf())

        start = local(START)
        assert lines == [f"dune novel en@{start}, old since {start}"]
        assert warnings == [
            {
                "code": "source_failed",
                "source": "dune",
                "message": "offline",
                "age": 720,
            }
        ]

    async def test_goes_away_when_the_source_works_again(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))
        await drawn(hass, shelf())
        books.read = books.titles

        assert await drawn(hass, shelf()) == (["dune novel en"], [])

    async def test_the_oldest_of_several_sources_is_told(
        self, hass: HomeAssistant, books: Books, clock: FrozenDateTimeFactory
    ) -> None:
        await drawn(hass, shelf("dune"))
        clock.tick(3600)
        await drawn(hass, shelf("emma"))
        failing = {"dune", "emma"}

        async def read(source_id: str, params: Any, language: str) -> Any:
            if source_id in failing:
                raise HomeAssistantError
            return await books.titles(source_id, params, language)

        books.read = read

        lines, _ = await drawn(hass, shelf("emma", "ulysses", "dune"))

        first, second = local(START), local(START + timedelta(hours=1))
        (line,) = lines
        assert line.split(", ") == [
            f"emma novel en@{second}",
            "ulysses novel en",
            f"dune novel en@{first}",
            f"old since {first}",
        ]

    @pytest.mark.parametrize(
        ("changed", "language"), [({"kind": "poem"}, "en"), ({}, "de")]
    )
    async def test_belongs_to_one_request(
        self,
        hass: HomeAssistant,
        books: Books,
        changed: dict[str, str],
        language: str,
    ) -> None:
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))

        lines, (warning,) = await drawn(hass, shelf(**changed), language=language)

        assert lines == ["no title"]
        assert "age" not in warning

    async def test_is_not_changed_by_the_inklet_that_draws_it(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))

        first = await drawn(hass, shelf())
        second = await drawn(hass, shelf())

        assert first == second
        assert "changed" not in first[0][0]

    async def test_is_shown_for_a_day_at_most(
        self, hass: HomeAssistant, books: Books, clock: FrozenDateTimeFactory
    ) -> None:
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))

        clock.tick(timedelta(hours=24))
        lines, _ = await drawn(hass, shelf())
        clock.tick(1)
        later, (warning,) = await drawn(hass, shelf())

        assert lines[0].startswith("dune novel en@")
        assert later == ["no title"]
        assert "age" not in warning

    async def test_is_never_from_the_future(
        self, hass: HomeAssistant, books: Books, clock: FrozenDateTimeFactory
    ) -> None:
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))
        clock.move_to(START - timedelta(hours=1))

        _, (warning,) = await drawn(hass, shelf())

        assert warning["age"] == 0

    async def test_a_source_that_was_missing_leaves_none(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        async def read(source_id: str, *_: Any) -> Any:
            return {"id": source_id, "missing": True}

        books.read = read
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))

        _, (warning,) = await drawn(hass, shelf())

        assert "age" not in warning

    async def test_an_entity_that_was_removed_has_none(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        hass.states.async_set("sensor.book", "1")
        await drawn(hass, shelf("sensor.book"))
        hass.states.async_remove("sensor.book")
        books.fail(HomeAssistantError("offline"))

        lines, (warning,) = await drawn(hass, shelf("sensor.book"))

        assert lines == ["no title"]
        assert "age" not in warning

    async def test_data_that_cannot_be_copied_is_drawn_and_not_kept(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        async def read(*_: Any) -> Any:
            return {"title": "dune", "lock": threading.Lock()}

        books.read = read
        assert await drawn(hass, shelf()) == (["dune"], [])
        books.fail(HomeAssistantError("offline"))

        lines, _ = await drawn(hass, shelf())

        assert lines == ["no title"]

    async def test_the_part_that_could_be_read_is_fresh(
        self, hass: HomeAssistant, books: Books, clock: FrozenDateTimeFactory
    ) -> None:
        async def whole(*_: Any) -> Any:
            return {"title": "old", "tags": ["a", "b"]}

        async def part(*_: Any) -> Any:
            return IncompleteData(
                {"title": "new", "tags": []}, "tags", HomeAssistantError("offline")
            )

        books.read = part
        without, (warning,) = await drawn(hass, shelf())
        assert without == ["new"]
        assert "age" not in warning
        books.read = whole
        await drawn(hass, shelf())
        books.read = part
        clock.tick(60)

        lines, (warning,) = await drawn(hass, shelf())

        start = local(START)
        assert lines == [f"new@{start}, old since {start}"]
        assert warning["age"] == 60

    async def test_is_emptied_when_the_inklets_are_loaded_again(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        registry = books.registry
        await drawn(hass, shelf())
        books.fail(HomeAssistantError("offline"))

        await async_reload_widgets(hass)
        hass.data[DOMAIN].widgets = registry
        lines, _ = await drawn(hass, shelf())

        assert lines == ["no title"]

    def test_only_the_latest_requests_are_kept(self) -> None:
        kept = LastData()
        keys = [("books", str(number), (), "en") for number in range(MAX_ENTRIES + 1)]
        for key in keys[:-1]:
            kept.keep(key, {"title": key[1]})
        assert kept.read(keys[0]) is not None

        kept.keep(keys[-1], {"title": "last"})

        assert kept.read(keys[0]) is not None
        assert kept.read(keys[1]) is None
        assert kept.read(keys[-1]) is not None

    async def test_a_render_that_outlives_a_reload_leaves_nothing(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        started, resume = asyncio.Event(), asyncio.Event()

        async def read(source_id: str, params: Any, language: str) -> Any:
            started.set()
            await resume.wait()
            return await books.titles(source_id, params, language)

        books.read = read
        rendering = hass.async_create_task(compiled(hass, shelf()))
        await started.wait()
        await async_reload_widgets(hass)
        resume.set()
        await rendering

        assert LAST_DATA not in hass.data


class TestAHangingSource:
    def test_has_ten_seconds(self) -> None:
        assert DATA_TIMEOUT_SECONDS == 10

    async def test_counts_as_failed_and_two_take_as_long_as_one(
        self, hass: HomeAssistant, books: Books, caplog: pytest.LogCaptureFixture
    ) -> None:
        books.hang()
        loop = asyncio.get_running_loop()
        started = loop.time()

        with patch(LIMIT, 0.2):
            lines, warnings = await drawn(hass, shelf("a", "b"), text("a", value="a"))

        assert loop.time() - started < 0.4
        assert lines == ["no title, no title", "a"]
        assert [warning["message"] for warning in warnings] == [
            "no answer within 0.2 s"
        ] * 2
        assert logged_errors(caplog) == []

    async def test_is_replaced_by_old_data(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        await drawn(hass, shelf())
        books.hang()

        with patch(LIMIT, 0.01):
            lines, (warning,) = await drawn(hass, shelf())

        assert lines[0].startswith("dune novel en@")
        assert warning["age"] == 0

    async def test_a_render_that_is_cancelled_stops(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        books.hang()
        rendering = asyncio.create_task(compiled(hass, shelf()))
        await asyncio.sleep(0.05)

        rendering.cancel()

        with pytest.raises(asyncio.CancelledError):
            await rendering


def plot(item_id: str = "plot") -> dict[str, Any]:
    return {"id": item_id, "kind": "primitive", "primitive": plot_element()}


class TestTheHistoryOfAPlot:
    async def test_of_a_recorder_that_works_is_drawn(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        del studio
        history = {"sensor.temperature": [record(50, "18"), record(5, "25")]}

        with patch(FETCH, AsyncMock(return_value=history)):
            result = await compiled(hass, plot(), text("a", value="a"))

        assert [element["type"] for element in result.elements] == ["plot", "text"]
        assert result.warnings == []

    @pytest.mark.parametrize(
        ("error", "message"),
        [
            (RuntimeError("locked"), "RuntimeError: locked"),
            (HomeAssistantError("starting"), "starting"),
        ],
    )
    async def test_that_cannot_be_read_leaves_the_plots_out(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        caplog: pytest.LogCaptureFixture,
        error: Exception,
        message: str,
    ) -> None:
        value = dashboard([plot(), plot("second"), text("a", value="a")])
        checked = validate_dashboard(value, studio.widgets)

        with patch(FETCH, AsyncMock(side_effect=error)):
            for _ in range(2):
                rendered = await async_render_dashboard(hass, checked, for_device=True)

        kinds = [element["type"] for element in rendered.compiled.elements]
        assert kinds == ["text"]
        assert [warning.as_dict() for warning in rendered.compiled.warnings] == [
            {"code": "history_failed", "message": message}
        ]
        assert len(logged_errors(caplog)) == isinstance(error, RuntimeError)

    async def test_that_hangs_leaves_the_plots_out(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        del studio

        async def hang(*_: Any) -> None:
            await asyncio.Event().wait()

        with patch(FETCH, hang), patch(LIMIT, 0.01):
            result = await compiled(hass, plot(), text("a", value="a"))

        assert [element["type"] for element in result.elements] == ["text"]
        assert [warning.as_dict() for warning in result.warnings] == [
            {"code": "history_failed", "message": "no answer within 0.01 s"}
        ]


DAILY, HOURLY = 1, 2
HERO = widget_item("hero-weather", sources={"weather": [{"id": "weather.home"}]})


class TestAnOptionalForecast:
    """Hero weather and the hourly chart can do without the forecast."""

    @staticmethod
    def weather(
        hass: HomeAssistant, temperature: float | None, features: int = DAILY
    ) -> None:
        state = "unavailable" if temperature is None else "sunny"
        attributes = {} if temperature is None else {"temperature": temperature}
        hass.states.async_set(
            "weather.home", state, {**attributes, "supported_features": features}
        )

    @staticmethod
    def forecasts(hass: HomeAssistant, answer: Any) -> None:
        async def get_forecasts(_call: ServiceCall) -> dict[str, Any]:
            if isinstance(answer, BaseException):
                raise answer
            if answer is None:
                await asyncio.Event().wait()
            return {"weather.home": {"forecast": [answer]}}

        hass.services.async_register(
            "weather",
            "get_forecasts",
            get_forecasts,
            supports_response=SupportsResponse.ONLY,
        )

    @staticmethod
    def today() -> dict[str, Any]:
        return {
            "datetime": dt_util.now().isoformat(),
            "condition": "sunny",
            "temperature": 23,
            "templow": 9,
        }

    async def test_that_the_entity_does_not_offer_is_no_failure(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        del books
        self.weather(hass, 18, features=HOURLY)
        self.forecasts(hass, HomeAssistantError("does not support 'daily' forecast"))

        lines, warnings = await drawn(hass, HERO)

        assert lines[0] == "18°"
        assert warnings == []

    @pytest.mark.parametrize(
        ("failure", "message"),
        [
            (HomeAssistantError("offline"), "offline"),
            (RuntimeError("offline"), "RuntimeError: offline"),
            (None, "no answer within 0.01 s"),
        ],
    )
    async def test_that_cannot_be_read_keeps_the_temperature_of_now(
        self,
        hass: HomeAssistant,
        books: Books,
        failure: Exception | None,
        message: str,
    ) -> None:
        del books
        self.weather(hass, 18)
        self.forecasts(hass, failure)
        limit = (
            "custom_components.opendisplay_studio.data_providers.weather_forecast"
            ".OPTIONAL_FORECAST_SECONDS"
        )

        with patch(limit, 0.01):
            alone, (warning,) = await drawn(hass, HERO)
        assert alone[0] == "18°"
        assert "23°" not in alone
        assert warning == {
            "code": "source_failed",
            "source": "weather.home",
            "message": message,
        }

        self.forecasts(hass, self.today())
        await drawn(hass, HERO)
        self.weather(hass, 19)
        self.forecasts(hass, failure)
        with patch(limit, 0.01):
            lines, (warning,) = await drawn(hass, HERO)

        assert lines[0] == "19°"
        assert "23°" in lines
        assert warning["age"] == 0

    async def test_of_an_unavailable_entity_is_old_as_a_whole(
        self, hass: HomeAssistant, books: Books
    ) -> None:
        del books
        self.weather(hass, 18)
        self.forecasts(hass, self.today())
        fresh, _ = await drawn(hass, HERO)
        self.weather(hass, None)
        self.forecasts(hass, HomeAssistantError("no entity"))

        lines, (warning,) = await drawn(hass, HERO)

        assert lines == fresh
        assert warning["age"] == 0
