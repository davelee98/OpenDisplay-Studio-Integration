"""When a dashboard goes out of date: what Inklets and providers report about it."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any
from zoneinfo import ZoneInfo

import pytest
from homeassistant.exceptions import HomeAssistantError

from custom_components.opendisplay_studio.compiler import async_compile_dashboard
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.data_providers import IncompleteData
from custom_components.opendisplay_studio.sdk import (
    earliest,
    next_hour,
    next_midnight,
)
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    DEFAULT_REGISTRY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.countdown.target import (
    Target,
    find_target,
)
from scripts.widget_devkit.scenario import (
    catalog_sizes,
    context_for,
    draw,
    load_states,
    widget_folder,
)

from .test_example_widget import install as install_example
from .test_failing_inklets import draw as draw_dashboard
from .test_items import container, dashboard, text
from .test_send_dashboard import (
    UNCONFIRMED,
    add_display,
    design,
    send,
    uploads,
)
from .test_unchanged_pictures import UNCHANGED
from .test_widgets import (
    HELLO_MANIFEST,
    package,
    serve_calendars,
    texts,
    widget_item,
)

if TYPE_CHECKING:
    from collections.abc import Callable

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.compiler import CompiledDashboard
    from custom_components.opendisplay_studio.odl import WidgetContext

    type Install = Callable[..., None]

# A fixture of the action, which this file uses too.
__all__ = ["uploads"]

START = datetime.fromisoformat("2026-05-04T10:00:00+00:00")
IN_ONE_HOUR = START + timedelta(hours=1)
IN_TWO_HOURS = START + timedelta(hours=2)
READ_PAGE = "read_page"

PICKS = """
sources:
  - key: pages
    label: Pages
    selector: {{ text: {{}} }}
    required: {required}
    data: "{widget_id}:pages"
"""

HOME_DATA = """
homeData:
  home: "{widget_id}:pages"
"""

# Changes what it was given, as nothing stops a renderer from doing so.
RENDERER = """
import sys
from datetime import UTC, date, datetime, timedelta

from opendisplay_studio.sdk import earliest, next_midnight, text


def render(context):
    {render}
    for pages in context.data.values():
        for page in pages:
            page["until"] = None
    return [text("Hi", x=context.box.x, y=context.box.y)]


RENDERER = render
"""

RENDERER_HOOK = """

def next_change(context):
    {body}


NEXT_CHANGE = next_change
"""

PROVIDER = """
from opendisplay_studio.data_providers import DataProvider


class Pages(DataProvider):
    name = "pages"

    async def async_fetch(self, hass, source_id, params, language):
        return await hass.data["read_page"](source_id)

    def placeholder(self, source_id):
        return {{"until": "a placeholder is never asked"}}

    def next_change(self, source_id, value):
        {body}


PROVIDER = Pages()
"""


@pytest.fixture(autouse=True)
async def clock(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> FrozenDateTimeFactory:
    await hass.config.async_set_time_zone("Europe/Warsaw")
    freezer.move_to(START)
    return freezer


@pytest.fixture
def install(studio: OpenDisplayStudioData, tmp_path: Path) -> Install:
    """Install an Inklet whose hooks have the given bodies."""

    def add(  # noqa: PLR0913 - the parts of a package
        widget_id: str = "news",
        *,
        renderer: str | None = None,
        provider: str | None = None,
        home: bool = False,
        required: bool = False,
        render: str = "pass",
    ) -> None:
        manifest = HELLO_MANIFEST.format(widget_id=widget_id)
        code = RENDERER.format(render=render)
        if renderer is not None:
            code += RENDERER_HOOK.format(body=renderer)
        if provider is not None:
            manifest += "provider: provider.py\n"
            if home:
                manifest += HOME_DATA.format(widget_id=widget_id)
            if required or not home:
                needed = str(required).lower()
                manifest += PICKS.format(widget_id=widget_id, required=needed)
        folder = package(tmp_path, widget_id, manifest, code)
        if provider is not None:
            (folder / "provider.py").write_text(
                PROVIDER.format(body=provider), encoding="utf-8"
            )
        studio.widgets = WidgetRegistry.from_directories(
            BUILTIN_WIDGET_DIRECTORY, tmp_path
        )
        assert studio.widgets.errors == []

    return add


@pytest.fixture
def pages(hass: HomeAssistant) -> dict[str, Any]:
    """What the provider returns or raises, by source; the home has an empty name."""
    answers: dict[str, Any] = {}

    async def read(source_id: str) -> Any:
        answer = answers[source_id]
        if isinstance(answer, BaseException):
            raise answer
        return answer if isinstance(answer, IncompleteData) else dict(answer)

    hass.data[READ_PAGE] = read
    return answers


def picks(*ids: str) -> dict[str, Any]:
    return {"pages": [{"id": name} for name in ids]}


async def compiled(
    hass: HomeAssistant, *items: dict[str, Any], **options: Any
) -> CompiledDashboard:
    registry = hass.data[DOMAIN].widgets
    checked = validate_dashboard(dashboard(list(items)), registry)
    return await async_compile_dashboard(hass, checked, registry, **options)


async def next_change(hass: HomeAssistant, *items: dict[str, Any]) -> datetime | None:
    return (await compiled(hass, *items)).next_change_at


def failures(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [
        record.getMessage()
        for record in caplog.records
        if "Could not get the next change" in record.getMessage()
        and record.levelname == "ERROR"
    ]


class TestWhoReports:
    async def test_a_renderer_does(self, hass: HomeAssistant, install: Install) -> None:
        install(renderer="return context.now + timedelta(hours=1)")

        assert await next_change(hass, widget_item("news")) == IN_ONE_HOUR

    async def test_a_provider_does_for_the_value_that_it_returned(
        self, hass: HomeAssistant, install: Install, pages: dict[str, Any]
    ) -> None:
        install(provider="return value['until']")
        pages["a"] = {"until": IN_TWO_HOURS}
        pages["b"] = {"until": IN_ONE_HOUR}

        item = widget_item("news", sources=picks("a", "b"))

        assert await next_change(hass, item) == IN_ONE_HOUR

    async def test_a_provider_of_data_about_the_home_does(
        self, hass: HomeAssistant, install: Install, pages: dict[str, Any]
    ) -> None:
        install(provider="return value['until']", home=True)
        pages[""] = {"until": IN_ONE_HOUR}

        assert await next_change(hass, widget_item("news")) == IN_ONE_HOUR

    @pytest.mark.parametrize(
        ("renderer_hours", "provider_hours"), [(1, 2), (2, 1), (1, None), (None, 1)]
    )
    async def test_the_earlier_one_of_both_counts(
        self,
        hass: HomeAssistant,
        install: Install,
        pages: dict[str, Any],
        renderer_hours: int | None,
        provider_hours: int | None,
    ) -> None:
        def body(hours: int | None) -> str:
            if hours is None:
                return "return None"
            return f"return datetime(2026, 5, 4, 10 + {hours}, tzinfo=UTC)"

        install(renderer=body(renderer_hours), provider="return value['until']")
        pages["a"] = {
            "until": START + timedelta(hours=provider_hours) if provider_hours else None
        }

        item = widget_item("news", sources=picks("a"))

        assert await next_change(hass, item) == IN_ONE_HOUR

    async def test_the_earliest_one_of_all_inklets_counts(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install("late", renderer="return context.now + timedelta(hours=2)")
        install("early", renderer="return context.now + timedelta(hours=1)")
        items = [widget_item(name, item_id=name) for name in ("late", "early")]

        assert await next_change(hass, *items) == IN_ONE_HOUR

    async def test_nobody_has_to(self, hass: HomeAssistant, install: Install) -> None:
        install()

        result = await compiled(hass, widget_item("news"), text())

        assert result.next_change_at is None

    async def test_an_older_package_still_works(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, tmp_path: Path
    ) -> None:
        studio.widgets = install_example(tmp_path)

        result = await compiled(hass, widget_item("hello-world"))

        assert studio.widgets.errors == []
        assert result.next_change_at is None
        assert result.warnings == []

    @pytest.mark.usefixtures("studio")
    async def test_a_template_that_reads_the_clock_does_not(
        self, hass: HomeAssistant
    ) -> None:
        clock = {**text(), "expressions": {"value": "{{ now().minute }}"}}

        result = await compiled(hass, clock)

        assert result.dependencies.uses_time
        assert result.next_change_at is None


class TestWhatCounts:
    @pytest.mark.parametrize(
        "body",
        [
            "return context.now - timedelta(seconds=1)",
            "return context.now",
            "return context.now.astimezone(UTC)",
        ],
    )
    async def test_a_time_that_has_passed_does_not_and_is_no_mistake(
        self,
        hass: HomeAssistant,
        install: Install,
        caplog: pytest.LogCaptureFixture,
        body: str,
    ) -> None:
        install("bad", renderer=body)
        install("good", renderer="return context.now + timedelta(hours=1)")
        items = [widget_item(name, item_id=name) for name in ("bad", "good")]

        assert await next_change(hass, *items) == IN_ONE_HOUR
        assert failures(caplog) == []

    @pytest.mark.parametrize(
        ("body", "message"),
        [
            (
                "return context.now.replace(tzinfo=None) + timedelta(hours=9)",
                "ValueError: a next change needs a time zone",
            ),
            ("return '2027-01-01T00:00:00+00:00'", "TypeError: a next change must be"),
            ("return date(2027, 1, 1)", "must be a datetime, not "),
            ("return 0", "must be a datetime, not int"),
            ("return datetime.max.replace(tzinfo=UTC)", "OverflowError"),
            # A valid time in UTC that Home Assistant's zone has no date for.
            ("return datetime(9999, 12, 31, 23, 30, tzinfo=UTC)", "OverflowError"),
            (
                "return earliest(context, [datetime(2027, 1, 1)])",
                "ValueError: a next change needs a time zone",
            ),
            ("raise KeyError('until')", "KeyError: 'until'"),
            ("sys.exit(3)", "SystemExit: 3"),
            ("raise StopIteration", "StopIteration"),
        ],
    )
    async def test_a_wrong_answer_does_not_and_is_logged_once(
        self,
        hass: HomeAssistant,
        install: Install,
        caplog: pytest.LogCaptureFixture,
        body: str,
        message: str,
    ) -> None:
        """The Inklet is drawn, and nothing in the editor tells of a wrong time."""
        install("bad", renderer=body)
        install("good", renderer="return context.now + timedelta(hours=1)")
        items = [widget_item(name, item_id=name) for name in ("bad", "good")]

        for _ in range(2):
            result = await compiled(hass, *items)

            assert texts(result) == ["Hi", "Hi"]
            assert result.warnings == []
            assert result.next_change_at == IN_ONE_HOUR
        (logged,) = failures(caplog)
        assert "bad (item bad of dashboard" in logged
        assert message in logged

    @pytest.mark.parametrize("body", ["return 'soon'", "raise SystemExit"])
    async def test_a_wrong_answer_of_a_provider_does_not_and_is_logged_once(
        self,
        hass: HomeAssistant,
        install: Install,
        pages: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        body: str,
    ) -> None:
        install(provider=body, renderer="return context.now.replace(hour=13)")
        pages["a"] = {"until": None}
        item = widget_item("news", sources=picks("a"))

        for _ in range(2):
            result = await compiled(hass, item)

            assert result.warnings == []
            assert result.next_change_at == IN_ONE_HOUR
        (logged,) = failures(caplog)
        assert "next change of a from news:pages" in logged

    @pytest.mark.parametrize("hook", ["renderer", "provider"])
    async def test_an_error_that_cannot_be_looked_at_does_not_stop_the_picture(
        self,
        hass: HomeAssistant,
        install: Install,
        pages: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        hook: str,
    ) -> None:
        hidden = "property(lambda error: error.missing)"
        body = f"raise type('Hidden', (Exception,), {{'__traceback__': {hidden}}})"
        install(**{"provider": "return None", hook: body})
        pages["a"] = {}

        result = await compiled(hass, widget_item("news", sources=picks("a")))

        assert texts(result) == ["Hi"]
        (logged,) = failures(caplog)
        assert "Hidden" in logged

    async def test_a_part_of_a_second_is_rounded_up(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install(renderer="return context.now + timedelta(microseconds=1)")

        assert await next_change(hass, widget_item("news")) == START + timedelta(
            seconds=1
        )

    async def test_what_passed_before_the_start_is_not_rounded_into_the_future(
        self, hass: HomeAssistant, install: Install, clock: FrozenDateTimeFactory
    ) -> None:
        clock.move_to(START + timedelta(microseconds=2))
        install(renderer="return context.now - timedelta(microseconds=1)")

        assert await next_change(hass, widget_item("news")) is None

    async def test_data_that_goes_out_of_date_while_it_is_read_does(
        self,
        hass: HomeAssistant,
        install: Install,
        clock: FrozenDateTimeFactory,
    ) -> None:
        async def read(_: str) -> Any:
            clock.move_to(START + timedelta(seconds=5))
            return {"until": START + timedelta(seconds=2)}

        hass.data[READ_PAGE] = read
        install(provider="return value['until']")

        assert await next_change(
            hass, widget_item("news", sources=picks("a"))
        ) == START + timedelta(seconds=2)

    async def test_two_times_in_the_hour_that_comes_twice_are_in_order(
        self, hass: HomeAssistant, install: Install, clock: FrozenDateTimeFactory
    ) -> None:
        """02:30 of summer time is before 02:10 of winter time."""
        clock.move_to("2026-10-25T00:00:00+00:00")
        install(
            "winter", renderer="return context.now.replace(hour=2, minute=10, fold=1)"
        )
        install(
            "summer", renderer="return context.now.replace(hour=2, minute=30, fold=0)"
        )
        items = [widget_item(name, item_id=name) for name in ("winter", "summer")]

        assert await next_change(hass, *items) == datetime(
            2026, 10, 25, 0, 30, tzinfo=UTC
        )


HOOK = "return context.now + timedelta(hours=1)"
FAR_AWAY = {"x": -200, "y": 20, "width": 200, "height": 100}


class TestInkletsThatDoNotCount:
    async def test_hidden_ones(self, hass: HomeAssistant, install: Install) -> None:
        install(renderer=HOOK)
        item = widget_item("news")
        hidden = {**item, "id": "h", "expressions": {"visible": "{{ false }}"}}
        in_hidden = {**container([{**item, "id": "c"}]), "id": "box"}
        in_hidden["expressions"] = {"visible": "{{ false }}"}

        assert await next_change(hass, hidden, in_hidden) is None

    async def test_those_beside_the_display(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install(renderer=HOOK)
        partly = {**FAR_AWAY, "x": -199}

        assert await next_change(hass, widget_item("news", frame=FAR_AWAY)) is None
        assert await next_change(hass, widget_item("news", frame=partly)) == IN_ONE_HOUR

    async def test_those_that_fail(
        self, hass: HomeAssistant, install: Install, pages: dict[str, Any]
    ) -> None:
        install(renderer=HOOK, provider="return value['until']", render="sys.exit(3)")
        pages["a"] = {"until": IN_ONE_HOUR}

        result = await compiled(hass, widget_item("news", sources=picks("a")))

        assert [warning.code for warning in result.warnings] == ["widget_failed"]
        assert result.next_change_at is None

    @pytest.mark.parametrize(
        "drawn",
        [
            "[]",
            "[text('Hi', x=0, y=0)]",
            "[{'type': 'dlimg', 'url': 'no.png', 'x': 9, 'xsize': 9, 'ysize': 9}]",
            "[{'type': 'plot', 'data': [{'entity': 'sensor.a'}], 'duration': 60}]",
        ],
        ids=["nothing", "outside its frame", "no picture", "no history"],
    )
    async def test_those_that_leave_nothing_in_the_picture(
        self,
        hass: HomeAssistant,
        install: Install,
        pages: dict[str, Any],
        drawn: str,
    ) -> None:
        install(
            renderer=HOOK, provider="return value['until']", render=f"return {drawn}"
        )
        pages["a"] = {"until": IN_ONE_HOUR}

        result = await compiled(hass, widget_item("news", sources=picks("a")))

        assert result.elements == []
        assert result.next_change_at is None

    async def test_those_that_the_renderer_of_odl_rejects(
        self, hass: HomeAssistant, install: Install
    ) -> None:
        install(
            renderer=HOOK,
            render="return [{'type': 'icon', 'value': 'no-such-icon', 'x': 30, "
            "'y': 30, 'size': 20}]",
        )

        rendered = await draw_dashboard(hass, dashboard([widget_item("news")]))

        codes = [warning.code for warning in rendered.compiled.warnings]
        assert codes == ["widget_failed"]
        assert rendered.compiled.next_change_at is None

    @pytest.mark.usefixtures("studio")
    async def test_those_that_are_not_installed(self, hass: HomeAssistant) -> None:
        assert await next_change(hass, widget_item("not-here")) is None

    async def test_those_that_wait_for_a_source(
        self,
        hass: HomeAssistant,
        install: Install,
        pages: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """Their hook is not called, and what they know of the home does not count."""
        install(
            renderer="return context.data['pages'][0]['until']",
            provider="return value['until']",
            home=True,
            required=True,
        )
        pages[""] = pages["a"] = {"until": IN_ONE_HOUR}

        assert await next_change(hass, widget_item("news")) is None
        assert failures(caplog) == []
        chosen = widget_item("news", sources=picks("a"))
        assert await next_change(hass, chosen) == IN_ONE_HOUR

    @pytest.mark.usefixtures("studio")
    async def test_those_that_show_an_example(self, hass: HomeAssistant) -> None:
        result = await compiled(hass, widget_item("room-status"), examples=True)

        assert result.example_messages.keys() == {"w"}
        assert result.next_change_at is None


class TestSourcesThatFail:
    @pytest.fixture
    async def item(
        self, hass: HomeAssistant, install: Install, pages: dict[str, Any]
    ) -> dict[str, Any]:
        """An Inklet whose source answered once."""
        install(provider="return value['until']")
        pages["a"] = {"until": IN_ONE_HOUR}
        item = widget_item("news", sources=picks("a"))
        await compiled(hass, item)
        pages["a"] = HomeAssistantError("asleep")
        return item

    async def test_old_data_still_goes_out_of_date(
        self, hass: HomeAssistant, item: dict[str, Any]
    ) -> None:
        assert await next_change(hass, item) == IN_ONE_HOUR

    async def test_old_data_whose_time_has_passed_reports_nothing(
        self,
        hass: HomeAssistant,
        item: dict[str, Any],
        clock: FrozenDateTimeFactory,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        clock.move_to(IN_ONE_HOUR)

        assert await next_change(hass, item) is None
        assert failures(caplog) == []

    @pytest.mark.parametrize(
        "answer",
        [
            HomeAssistantError("asleep"),
            IncompleteData({}, "until", HomeAssistantError("asleep"), is_required=True),
            {"missing": True},
        ],
        ids=["failed", "without its main part", "missing"],
    )
    async def test_a_placeholder_is_not_asked(
        self,
        hass: HomeAssistant,
        install: Install,
        pages: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        answer: Any,
    ) -> None:
        install(provider="return value['until']")
        pages["a"] = answer

        assert await next_change(hass, widget_item("news", sources=picks("a"))) is None
        assert failures(caplog) == []

    async def test_fresh_data_without_a_part_is_asked(
        self, hass: HomeAssistant, install: Install, pages: dict[str, Any]
    ) -> None:
        install(provider="return value['until']")
        error = HomeAssistantError("asleep")
        pages["a"] = IncompleteData({"until": IN_ONE_HOUR}, "title", error)

        item = widget_item("news", sources=picks("a"))

        assert await next_change(hass, item) == IN_ONE_HOUR

    async def test_inklets_that_share_a_request_ask_once(
        self, hass: HomeAssistant, install: Install, pages: dict[str, Any]
    ) -> None:
        asked: list[str] = []
        install(provider="return value['ask'](source_id)")

        def ask(source_id: str) -> datetime:
            asked.append(source_id)
            return IN_ONE_HOUR

        pages["a"] = {"ask": ask}
        items = [
            widget_item("news", sources=picks("a"), item_id=item_id)
            for item_id in ("one", "two")
        ]

        assert await next_change(hass, *items) == IN_ONE_HOUR
        assert asked == ["a"]


@pytest.mark.parametrize("value", ["5", "'soon'", "None"])
def test_an_export_that_is_no_function_is_a_load_error(
    tmp_path: Path, value: str
) -> None:
    code = RENDERER.format(render="pass") + f"\nNEXT_CHANGE = {value}\n"
    package(tmp_path, "news", HELLO_MANIFEST.format(widget_id="news"), code)

    registry = WidgetRegistry.from_directories(Path("/nonexistent"), tmp_path)

    (error,) = registry.errors
    assert error.message == "renderer.py: NEXT_CHANGE must be a function"


class TestTheSdk:
    @pytest.fixture
    def at(self) -> Callable[[str, str], WidgetContext]:
        """A context at a moment, given in UTC, in a zone."""

        def make(moment: str, zone: str) -> WidgetContext:
            state = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, "clock"))
            context = context_for(
                DEFAULT_REGISTRY, "clock", next(iter(state.values())), (100, 100)
            )
            now = datetime.fromisoformat(f"{moment}+00:00")
            return replace(context, now=now.astimezone(ZoneInfo(zone)))

        return make

    @pytest.mark.parametrize(
        ("zone", "moment", "midnight"),
        [
            ("Europe/Warsaw", "2026-05-04T10:00", "2026-05-04T22:00"),
            # Days of 23 and of 25 hours.
            ("Europe/Warsaw", "2026-03-28T23:00", "2026-03-29T22:00"),
            ("Europe/Warsaw", "2026-10-24T22:00", "2026-10-25T23:00"),
            # The clock goes from 23:59 to 01:00, and in autumn 23:00 comes twice.
            ("America/Santiago", "2026-09-06T03:30", "2026-09-06T04:00"),
            ("America/Santiago", "2026-04-05T02:30", "2026-04-05T04:00"),
            ("America/Santiago", "2026-04-05T03:30", "2026-04-05T04:00"),
            ("Asia/Kathmandu", "2026-05-04T18:14", "2026-05-04T18:15"),
        ],
    )
    def test_next_midnight(
        self, at: Any, zone: str, moment: str, midnight: str
    ) -> None:
        found = next_midnight(at(moment, zone))

        assert found.isoformat() == f"{midnight}:00+00:00"

    @pytest.mark.parametrize(
        ("zone", "moment", "hour"),
        [
            ("Europe/Warsaw", "2026-05-04T10:00", "2026-05-04T11:00"),
            ("Europe/Warsaw", "2026-05-04T10:59:59.5", "2026-05-04T11:00"),
            # 02:30 comes twice, and the hour from 02:00 to 03:00 does not come at all.
            ("Europe/Warsaw", "2026-10-25T00:30", "2026-10-25T01:00"),
            ("Europe/Warsaw", "2026-10-25T01:30", "2026-10-25T02:00"),
            ("Europe/Warsaw", "2026-03-29T00:30", "2026-03-29T01:00"),
            ("Asia/Kathmandu", "2026-05-04T10:00", "2026-05-04T10:15"),
            ("Asia/Kathmandu", "2026-05-04T10:15", "2026-05-04T11:15"),
            # The clock goes from 02:00 back to 01:30, and from 02:00 on to 02:30.
            ("Australia/Lord_Howe", "2026-04-04T14:45", "2026-04-04T15:30"),
            ("Australia/Lord_Howe", "2026-10-03T15:15", "2026-10-03T16:00"),
        ],
    )
    def test_next_hour(self, at: Any, zone: str, moment: str, hour: str) -> None:
        assert next_hour(at(moment, zone)).isoformat() == f"{hour}:00+00:00"

    def test_earliest(self, at: Any) -> None:
        context = at("2026-10-25T00:20", "Europe/Warsaw")
        summer = context.now.replace(minute=30)
        winter = context.now.replace(minute=10, fold=1)

        found = earliest(context, [winter, None, summer, context.now])

        assert found == summer.astimezone(UTC)
        assert earliest(context, iter([winter])) == winter.astimezone(UTC)
        assert earliest(context, [context.now, None]) is None
        assert earliest(context, []) is None


# The states in which the reported time is midnight, but the picture stays the same. The
# next day comes into the range of an empty calendar, and may have an event. The others
# do not highlight today, show next week, or have no due date that is near.
NO_DIFFERENCE = {
    "agenda": {"empty"},
    "calendar": {"empty", "week-all-day"},
    "room-status": {"nothing-planned"},
    "countdown": {"nothing-planned"},
    "school-timetable": {"empty", "weekend"},
    "todo-list": {"with-completed"},
}
UNKNOWN = {
    "agenda": {"missing-sources"},
    "calendar": {"missing-sources"},
    "clock": {"only-time"},
    "countdown": {"missing-sources"},
    "hero-weather": {"missing-sources", "no-forecast", "unavailable"},
    "hourly-weather-chart": {"missing-sources", "no-hourly-forecast", "unavailable"},
    "room-status": {"unavailable", "missing-sources"},
    "school-timetable": {"missing-sources"},
    "todo-list": {"missing-sources", "nothing-to-do", "unavailable"},
    "waste-collection": {"missing-sources"},
    "weather": {"missing-sources"},
}
# The time of drawing does not count as going out of date, so it is left out.
WITHOUT_TIME_OF_DRAWING = {
    "calendar": {"showNow": False},
    "clock": {"format": "date"},
    "school-timetable": {"showFooter": False},
}


def state_context(widget_id: str, state_id: str) -> WidgetContext:
    states = load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_id))
    size = catalog_sizes(DEFAULT_REGISTRY, widget_id)["default"]
    return context_for(DEFAULT_REGISTRY, widget_id, states[state_id], size)


def reported(context: WidgetContext, widget_id: str) -> datetime | None:
    hook = DEFAULT_REGISTRY.package(widget_id).next_change
    assert hook is not None
    return hook(context)


@pytest.mark.parametrize(
    ("widget_id", "state_id"),
    [
        (widget_id, state_id)
        for widget_id in UNKNOWN
        for state_id in load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_id))
    ],
)
async def test_a_built_in_looks_the_same_until_the_time_it_reports(
    widget_id: str, state_id: str
) -> None:
    context = state_context(widget_id, state_id)
    moment = reported(context, widget_id)
    if state_id in UNKNOWN[widget_id]:
        assert moment is None
        return
    assert moment is not None

    options = {**context.options, **WITHOUT_TIME_OF_DRAWING.get(widget_id, {})}

    async def picture(now: datetime) -> bytes:
        local = now.astimezone(context.now.tzinfo)
        renderer = DEFAULT_REGISTRY.renderer(widget_id)
        image, _ = await draw(replace(context, now=local, options=options), renderer)
        pixels: bytes = image.tobytes()
        return pixels

    before = await picture(moment - timedelta(seconds=1))
    after = await picture(moment)

    assert before == await picture(context.now)
    assert (before == after) is (state_id in NO_DIFFERENCE.get(widget_id, set()))


def test_the_built_ins_that_depend_on_the_time_report_it() -> None:
    """Sun and moon does so with its provider."""
    reporting = {
        widget_id
        for widget_id in DEFAULT_REGISTRY.widget_types
        if DEFAULT_REGISTRY.package(widget_id).next_change is not None
    }

    assert reporting == UNKNOWN.keys()


def event(title: str, start: str, end: str) -> dict[str, Any]:
    return {
        "summary": title,
        "start": datetime.fromisoformat(f"2026-05-{start}+02:00"),
        "end": datetime.fromisoformat(f"2026-05-{end}+02:00"),
        "all_day": False,
        "location": "",
        "description": "",
    }


def with_events(
    widget_id: str, *events: dict[str, Any], now: str = "04T12:00", **options: Any
) -> WidgetContext:
    state = {"room-status": "free", "countdown": "calendar"}[widget_id]
    context = state_context(widget_id, state)
    calendar = {**context.data["calendar"][0], "events": list(events)}
    return replace(
        context,
        now=datetime.fromisoformat(f"2026-05-{now}+02:00"),
        options={**context.options, **options},
        data={"calendar": [calendar]},
    )


def may(moment: str) -> datetime:
    return datetime.fromisoformat(f"2026-05-{moment}+02:00")


class TestRoomStatus:
    OVERLAPPING = (
        event("Review", "04T11:00", "04T14:00"),
        event("Call", "04T12:30", "04T13:00"),
        event("Hidden", "04T14:00", "04T15:00"),
    )

    @pytest.mark.parametrize(
        ("now", "change"),
        [
            ("04T12:00", "04T12:30"),
            ("04T12:30", "04T13:00"),
            ("04T13:00", "04T14:00"),
            ("04T14:00", "04T15:00"),
        ],
    )
    def test_a_title_follows_the_events_of_the_busy_time(
        self, now: str, change: str
    ) -> None:
        context = with_events(
            "room-status", *self.OVERLAPPING, now=now, showTitles=True
        )

        assert reported(context, "room-status") == may(change)

    def test_without_titles_only_the_end_of_the_busy_time_shows(self) -> None:
        context = with_events("room-status", *self.OVERLAPPING)

        assert reported(context, "room-status") == may("04T15:00")

    def test_events_that_the_user_leaves_out_do_not_count(self) -> None:
        context = with_events("room-status", *self.OVERLAPPING, ignore="Hidden")

        assert reported(context, "room-status") == may("04T14:00")

    @pytest.mark.parametrize("day", ["05", "09"])
    def test_a_day_is_written_until_midnight(self, day: str) -> None:
        later = event("Review", f"{day}T10:00", f"{day}T11:00")

        context = with_events("room-status", later)

        assert reported(context, "room-status") == may("05T00:00")


class TestCountdown:
    def test_another_event_of_today_takes_the_place_of_one_that_ends(
        self,
    ) -> None:
        context = with_events(
            "countdown",
            event("Lunch", "04T11:30", "04T12:30"),
            event("Tea", "04T15:00", "04T16:00"),
        )

        assert reported(context, "countdown") == may("04T12:30")
        late = replace(context, now=may("04T12:30"))
        assert reported(late, "countdown") == may("04T16:00")
        evening = replace(context, now=may("04T16:00"))
        assert reported(evening, "countdown") == may("05T00:00")

    def test_an_event_ends_when_it_says_so_in_the_hour_that_comes_twice(self) -> None:
        """At 02:40 of summer time, an event until 02:30 of winter time still runs."""
        zone = ZoneInfo("Europe/Warsaw")
        now = datetime(2026, 10, 25, 2, 40, tzinfo=zone)
        end = datetime(2026, 10, 25, 2, 30, tzinfo=zone, fold=1)
        night = {**event("Night", "04T00:00", "04T00:00"), "end": end}
        night["start"] = datetime(2026, 10, 25, 1, 0, tzinfo=zone)
        ball = {**night, "summary": "Ball", "end": now.replace(hour=5)}
        ball["start"] = now.replace(hour=4)
        context = replace(with_events("countdown", night, ball), now=now)

        assert reported(context, "countdown") == end.astimezone(UTC)

    def test_the_event_that_begins_first_counts_in_the_hour_that_comes_twice(
        self,
    ) -> None:
        """02:40 of summer time is before 02:10 of winter time."""
        zone = ZoneInfo("Europe/Warsaw")
        now = datetime(2026, 10, 25, 1, 0, tzinfo=zone)
        end = now.replace(hour=4)
        summer = {**event("Summer", "04T00:00", "04T00:00"), "end": end}
        summer["start"] = now.replace(hour=2, minute=40)
        winter = {**summer, "summary": "Winter", "end": now.replace(hour=5)}
        winter["start"] = now.replace(hour=2, minute=10, fold=1)
        context = replace(with_events("countdown", winter, summer), now=now)

        target = find_target(context)

        assert isinstance(target, Target)
        assert target.title == "Summer"
        assert reported(context, "countdown") == end


class TestSunAndMoon:
    @pytest.mark.usefixtures("studio")
    async def test_the_sun_of_the_day_is_shown_until_midnight(
        self, hass: HomeAssistant, clock: Any
    ) -> None:
        """The day has 25 hours, and at midnight the data is read again."""
        await hass.config.async_update(latitude=52.23, longitude=21.01)
        item = widget_item("sun-and-moon", options={"show": "sun"})
        midnight = datetime.fromisoformat("2026-10-26T00:00:00+01:00")
        clock.move_to("2026-10-25T00:30:00+02:00")

        first = await compiled(hass, item)
        clock.move_to(midnight - timedelta(seconds=1))
        last = await compiled(hass, item)
        clock.move_to(midnight)
        after = await compiled(hass, item)

        assert first.next_change_at == last.next_change_at == midnight
        assert first.elements == last.elements != after.elements
        assert after.next_change_at == midnight + timedelta(days=1)

    @pytest.mark.usefixtures("studio")
    async def test_a_home_without_a_place_has_a_moon(self, hass: HomeAssistant) -> None:
        await hass.config.async_update(latitude=0, longitude=0)

        assert await next_change(hass, widget_item("sun-and-moon")) == may("05T00:00")


class TestTheAction:
    async def answer(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, *items: Any
    ) -> dict[str, Any]:
        hall, kitchen = (add_display(hass, name) for name in ("Hall", "Kitchen"))
        value = {**design(deviceId=hall), "items": list(items)}
        saved = await studio.dashboards.async_create(value)

        response = await send(hass, saved["id"], hall, kitchen)

        assert response.pop("results") == {hall: UNCONFIRMED, kitchen: UNCONFIRMED}
        return response

    @pytest.mark.usefixtures("uploads")
    async def test_the_answer_has_one_time_for_all_displays(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, clock: Any
    ) -> None:
        clock.move_to("2026-12-24T13:00:00.4+01:00")
        start, end = "2026-12-24T14:00:00.2+00:00", "2026-12-24T15:00:00+00:00"
        serve_calendars(
            hass, {"calendar.hall": [{"summary": "Tea", "start": start, "end": end}]}
        )
        item = widget_item(
            "room-status", sources={"calendar": [{"id": "calendar.hall"}]}
        )

        answer = await self.answer(hass, studio, item)

        assert answer == {"next_change_at": "2026-12-24T15:00:01+01:00"}

    @pytest.mark.usefixtures("uploads")
    async def test_the_key_is_there_when_nobody_knows(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        assert await self.answer(hass, studio, text()) == {"next_change_at": None}

    @pytest.mark.usefixtures("clock", "uploads", "unpaced")
    async def test_the_time_is_there_for_skipped_displays_too(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        hall, kitchen = (add_display(hass, name) for name in ("Hall", "Kitchen"))
        value = {**design(), "items": [widget_item("sun-and-moon")]}
        dashboard_id = (await studio.dashboards.async_create(value))["id"]

        first = await send(hass, dashboard_id, hall)
        one_skipped = await send(hass, dashboard_id, hall, kitchen)
        all_skipped = await send(hass, dashboard_id, hall, kitchen)

        assert first["next_change_at"] is not None
        assert one_skipped == {
            "results": {hall: UNCHANGED, kitchen: UNCONFIRMED},
            "next_change_at": first["next_change_at"],
        }
        assert all_skipped == {
            "results": {hall: UNCHANGED, kitchen: UNCHANGED},
            "next_change_at": first["next_change_at"],
        }
