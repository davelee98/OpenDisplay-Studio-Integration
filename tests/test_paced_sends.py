"""An automation never updates a display more often than its minimum interval."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from time import sleep
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.core import CoreState
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    mock_config_flow,
)

from custom_components.opendisplay_studio import pending_sends, sending
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery_news import async_watch_deliveries
from custom_components.opendisplay_studio.delivery_record import Delivery
from custom_components.opendisplay_studio.delivery_times import (
    DELIVERIES_KEY,
    DeliveryTimes,
)
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.sent_pictures import async_watch_other_senders

from .test_delivery_status import NoFlow, SleepingDisplays
from .test_items import text
from .test_orientation_card import SEND_CARD
from .test_send_dashboard import (
    SMALL,
    LatestWins,
    Uploads,
    add_display,
    design,
    entry_of,
    media_picture,
    send,
    upload_error,
)
from .test_unchanged_pictures import HacsLatestWins, HacsUploads, media, outside
from .work_of_a_moment import WorkOfAMoment

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

TEN = datetime(2026, 12, 24, 10, tzinfo=UTC)
LOST = "after the wait:"


def at(minute: float) -> datetime:
    return TEN + timedelta(minutes=minute)


def is_waiting(answer: dict[str, Any], device_id: str) -> datetime:
    """Return until when a display waits, as the action says."""
    result = answer["results"][device_id]
    assert result.keys() == {"status", "send_at"}
    assert result["status"] == "waiting"
    return datetime.fromisoformat(result["send_at"])


class Home:
    """A home at ten o'clock, whose dashboards show their own names."""

    def __init__(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        clock: FrozenDateTimeFactory,
    ) -> None:
        self.hass = hass
        self.studio = studio
        self.clock = clock
        self.hall = add_display(hass, "Hall")
        # The names of the dashboards that were drawn to be sent.
        self.drawn: list[str] = []
        self.held: dict[str, asyncio.Event] = {}
        self.begun: asyncio.Queue[str] = asyncio.Queue()
        self._work = WorkOfAMoment(hass)

    async def until(self, minute: float) -> None:
        """Let the timers run until a time after ten."""
        self.clock.move_to(at(minute))
        async_fire_time_changed(self.hass, at(minute))
        await self.settle()

    async def settle(self) -> None:
        await self.hass.async_block_till_done(wait_background_tasks=True)

    async def settle_beside_uploads(self) -> None:
        """Do all that can be done now, while uploads and drawings are held."""
        await self._work.wait()

    async def wait_for(self, is_so: Callable[[], object]) -> None:
        """Wait beside a send that hangs. The clock of the loop stands still."""
        # It is mostly so at once. A loaded machine may take a minute.
        for _ in range(6000):
            if is_so():
                return
            await self.hass.async_add_executor_job(sleep, 0.01)
        pytest.fail("It never happened")

    async def save(self, name: str, **display: Any) -> dict[str, Any]:
        value = design(name, **{"deviceId": self.hall, **display})
        value["items"].append(text(value=name))
        return await self.studio.dashboards.async_create(value)

    async def ask(
        self, dashboard: dict[str, Any], *device_ids: str, force: bool = False
    ) -> dict[str, Any]:
        """Send a dashboard as an automation does."""
        return await send(self.hass, dashboard["id"], *device_ids, force=force)

    async def drawing(self, name: str) -> None:
        self.drawn.append(name)
        self.begun.put_nowait(name)
        if name in self.held:
            await self.held[name].wait()


@pytest.fixture
async def home(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    action: None,
    freezer: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> AsyncIterator[Home]:
    freezer.move_to(TEN)
    value = Home(hass, studio, freezer)
    monkeypatch.setattr(hass.loop, "run_in_executor", value._work.run_in_executor)
    draw = sending.async_render_for_displays

    async def noted(hass: HomeAssistant, stored: Any, **options: Any) -> Any:
        await value.drawing(stored["name"])
        return await draw(hass, stored, **options)

    monkeypatch.setattr(sending, "async_render_for_displays", noted)
    yield value
    for held in value.held.values():
        held.set()


@pytest.fixture
def call(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    hass_access_token: str,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
) -> Call:
    """Connect anew each time: Home Assistant ends a connection when the time jumps."""
    login = hass.auth.async_validate_access_token(hass_access_token)
    assert login

    async def send(command: str, **fields: Any) -> dict[str, Any]:
        client = await hass_ws_client(hass, hass.auth.async_create_access_token(login))
        await client.send_json_auto_id(
            {"type": f"opendisplay_studio/{command}", **fields}
        )
        return dict(await client.receive_json())

    return send


def shows(uploads: Uploads, home: Home) -> bytes:
    return uploads.pictures[home.hall]


async def by_hand(call: Call, dashboard: dict[str, Any]) -> dict[str, Any]:
    """Send as the button in the editor does."""
    answer = await call("send_to_device", dashboard=dashboard)
    assert answer["success"], answer
    result: dict[str, Any] = answer["result"]
    return result


class TestTheMinimumInterval:
    async def test_a_request_that_comes_too_early_goes_when_it_is_over(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.until(5)
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=home.hall, image=cat)
        await home.until(6)

        answer = await home.ask(y)

        assert is_waiting(answer, home.hall) == at(15)
        assert answer["next_change_at"] is None
        assert home.drawn == ["X"]
        await home.until(14.9)
        assert home.drawn == ["X"]
        await home.until(15)
        assert home.drawn == ["X", "Y"]
        assert shows(uploads, home) == await media_picture(hass, y["id"])

    async def test_a_delivery_by_hand_moves_it_and_only_the_last_one_is_sent(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        uploads = Uploads(hass)
        x, y, z = [await home.save(name) for name in "XYZ"]
        await home.ask(x)
        await home.until(6)
        assert is_waiting(await home.ask(x), home.hall) == at(15)
        await home.until(10)
        await by_hand(call, y)
        await home.until(12)
        assert is_waiting(await home.ask(x), home.hall) == at(25)
        assert is_waiting(await home.ask(z, force=True), home.hall) == at(25)

        await home.until(24.9)
        assert home.drawn == ["X", "Y"]
        await home.until(25)

        assert home.drawn == ["X", "Y", "Z"]
        assert shows(uploads, home) == await media_picture(hass, z["id"])
        await home.until(60)
        assert home.drawn == ["X", "Y", "Z"]

    @pytest.mark.parametrize(
        ("power", "minutes"),
        [("USB", 1), ("BATTERY", 15), ("SOLAR", 15), (None, 15), ("no enum", 15)],
    )
    async def test_it_depends_on_the_power_source_at_that_moment(
        self, hass: HomeAssistant, home: Home, power: str | None, minutes: int
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        config = entry_of(hass, home.hall).runtime_data.device_config
        mode = 7 if power == "no enum" else SimpleNamespace(name=power)
        config.power = SimpleNamespace(power_mode_enum=mode)

        assert is_waiting(await home.ask(x), home.hall) == at(minutes)

    async def test_each_display_waits_for_its_own_time_in_one_call(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        kitchen, office = add_display(hass, "Kitchen"), add_display(hass, "Office")
        config = entry_of(hass, kitchen).runtime_data.device_config
        config.power = SimpleNamespace(power_mode_enum=SimpleNamespace(name="USB"))
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x, home.hall, kitchen)

        answer = await home.ask(y, home.hall, kitchen, office)

        assert is_waiting(answer, home.hall) == at(15)
        assert is_waiting(answer, kitchen) == at(1)
        assert answer["results"][office] == {"status": "unconfirmed"}
        assert home.drawn == ["X", "Y"]
        await home.until(1)
        assert uploads.displays == [home.hall, kitchen, office, kitchen]
        await home.until(15)
        assert uploads.displays[4:] == [home.hall]

    async def test_a_display_that_fails_hides_nothing_that_waits(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        small = add_display(hass, "Small", SMALL)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)

        with pytest.raises(HomeAssistantError, match="Small"):
            await home.ask(y, home.hall, small)
        await home.until(15)

        assert shows(uploads, home) == await media_picture(hass, y["id"])


class TestWhatStartsTheInterval:
    """Only a picture that got there, or that OpenDisplay took without a word."""

    @pytest.mark.parametrize(
        ("status", "counts"),
        [
            (None, True),
            ("delivered", True),
            ("something new", True),
            ("queued", False),
            ("superseded", False),
        ],
    )
    async def test_an_answer_of_the_upload(
        self, hass: HomeAssistant, home: Home, status: str | None, *, counts: bool
    ) -> None:
        Uploads(hass, status)
        x = await home.save("X")
        await home.ask(x)

        answer = await home.ask(await home.save("Y"))

        assert (answer["results"][home.hall]["status"] == "waiting") is counts

    async def test_a_failure_does_not(self, hass: HomeAssistant, home: Home) -> None:
        uploads = Uploads(hass)
        uploads.errors[home.hall] = upload_error()
        x = await home.save("X")
        with pytest.raises(HomeAssistantError):
            await home.ask(x)
        uploads.errors.clear()

        assert (await home.ask(x))["results"][home.hall]["status"] == "unconfirmed"

    async def test_a_skipped_picture_does_not(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.until(20)

        assert (await home.ask(x))["results"] == {home.hall: {"status": "unchanged"}}
        answer = await home.ask(await home.save("Y"))

        assert answer["results"][home.hall]["status"] == "unconfirmed"

    async def test_the_card_of_the_editor_does(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        Uploads(hass)
        assert (await call(SEND_CARD, device_id=home.hall))["success"]

        assert is_waiting(await home.ask(await home.save("X")), home.hall) == at(15)

    @pytest.mark.parametrize("stand_in", [LatestWins, HacsLatestWins])
    async def test_an_upload_that_was_replaced_does_not(
        self, hass: HomeAssistant, home: Home, call: Call, stand_in: type[LatestWins]
    ) -> None:
        displays = stand_in(hass)
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.ask(x))
        await displays.next_start()
        second = hass.async_create_task(by_hand(call, y))
        await displays.next_start()
        await first
        assert home.studio.delivery_times.last(home.hall) is None
        displays.finish(home.hall)
        await second

        assert home.studio.delivery_times.last(home.hall) == TEN


class TestASleepingDisplay:
    @pytest.fixture
    async def displays(self, hass: HomeAssistant, home: Home) -> SleepingDisplays:
        stand_in = SleepingDisplays(hass, home.clock)
        stand_in.add_entities(home.hall)
        stand_in.asleep.add(home.hall)
        async_watch_other_senders(hass)
        async_watch_deliveries(hass)
        return stand_in

    async def test_its_interval_begins_when_the_picture_arrives(
        self, home: Home, displays: SleepingDisplays
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.until(30)
        displays.wake(home.hall)
        await home.until(32)

        assert is_waiting(await home.ask(y), home.hall) == at(45)

    async def test_a_picture_that_was_dropped_starts_none(
        self, home: Home, displays: SleepingDisplays
    ) -> None:
        await home.ask(await home.save("X"))
        displays.drop(home.hall)

        answer = await home.ask(await home.save("Y"))

        assert answer["results"][home.hall]["status"] == "queued"

    async def test_the_same_picture_is_handed_over_once(
        self, home: Home, displays: SleepingDisplays
    ) -> None:
        x, y = await home.save("X"), await home.save("Y")
        first = await home.ask(x)
        await home.until(5)

        again = await home.ask(x)

        assert first["results"][home.hall]["status"] == "queued"
        assert again["results"] == first["results"]
        assert displays.uploads == [home.hall]
        # `force` still sends, and so does another picture.
        await home.ask(x, force=True)
        await home.ask(y)
        assert displays.uploads == [home.hall] * 3

    async def test_a_picture_of_another_sender_brings_it_back(
        self, hass: HomeAssistant, home: Home, displays: SleepingDisplays
    ) -> None:
        x = await home.save("X")
        await home.ask(x)
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=home.hall, image=cat)

        await home.ask(x)

        assert displays.uploads == [home.hall] * 3


class TestAPersonsPictureForASleepingDisplay:
    """An automation does not replace it while OpenDisplay keeps it."""

    # OpenDisplay keeps it for a day, and its last news can be a minute late.
    END = 24 * 60 + 1

    @pytest.fixture
    async def displays(self, hass: HomeAssistant, home: Home) -> SleepingDisplays:
        stand_in = SleepingDisplays(hass, home.clock)
        stand_in.add_entities(home.hall)
        stand_in.asleep.add(home.hall)
        async_watch_other_senders(hass)
        async_watch_deliveries(hass)
        return stand_in

    async def queue(self, home: Home, call: Call, name: str = "X") -> dict[str, Any]:
        """Let a person send a dashboard to the sleeping display."""
        dashboard = await home.save(name)
        answer = await by_hand(call, dashboard)
        assert answer["delivery"]["status"] == "queued"
        return dashboard

    @pytest.mark.parametrize("force", [True, False])
    async def test_the_latest_request_goes_after_its_arrival_and_the_interval(
        self, home: Home, call: Call, displays: SleepingDisplays, *, force: bool
    ) -> None:
        x = await self.queue(home, call)
        y, z = await home.save("Y"), await home.save("Z")
        await home.until(5)
        for dashboard in (x, y, z):
            answer = await home.ask(dashboard, force=force)
            assert is_waiting(answer, home.hall) == at(self.END)
        await home.until(100)
        assert displays.uploads == [home.hall]

        displays.wake(home.hall)
        await home.until(114.9)
        assert home.drawn == ["X"]
        await home.until(115)

        assert home.drawn == ["X", "Z"]
        assert displays.uploads == [home.hall] * 2

    async def test_a_request_that_was_there_before_it_waits_too(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        displays.asleep.clear()
        await home.ask(await home.save("X"))
        assert is_waiting(await home.ask(await home.save("Y")), home.hall) == at(15)
        await home.until(5)
        displays.asleep.add(home.hall)
        await self.queue(home, call, "Z")

        await home.until(60)
        assert home.drawn == ["X", "Z"]
        displays.wake(home.hall)
        await home.until(75)

        assert home.drawn == ["X", "Z", "Y"]

    async def test_one_that_is_being_drawn_when_the_person_is_done_waits(
        self, hass: HomeAssistant, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        y = await home.save("Y")
        home.held["X"] = asyncio.Event()
        x = await home.save("X")
        person = hass.async_create_task(by_hand(call, x))
        assert await home.begun.get() == "X"
        await home.ask(y)
        home.held["X"].set()
        await person
        await home.settle()

        await home.until(60)

        assert home.drawn == ["X"]
        waiting = home.studio.pending_sends.get(home.hall)
        assert waiting is not None
        assert waiting.send_at == at(self.END)
        assert displays.uploads == [home.hall]

    @pytest.mark.parametrize("end", ["expired", "given up", "silent"])
    async def test_it_goes_at_once_if_the_picture_never_arrives(
        self, home: Home, call: Call, displays: SleepingDisplays, end: str
    ) -> None:
        await self.queue(home, call)
        await home.ask(await home.save("Y"))
        minute = {"expired": self.END - 1, "given up": 90, "silent": self.END}[end]
        await home.until(minute - 0.1)
        assert home.drawn == ["X"]

        home.clock.move_to(at(minute))
        if end == "silent":
            await home.until(minute)
        else:
            displays.drop(home.hall)
            await home.settle()

        assert home.drawn == ["X", "Y"]

    async def test_the_interval_of_the_delivery_before_it_still_counts(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        displays.asleep.clear()
        await home.ask(await home.save("W"))
        displays.asleep.add(home.hall)
        await self.queue(home, call)
        await home.ask(await home.save("Y"))
        await home.until(5)
        displays.drop(home.hall)

        await home.until(14.9)
        assert home.drawn == ["W", "X"]
        await home.until(15)
        assert home.drawn == ["W", "X", "Y"]

    @pytest.mark.parametrize("arrives", [True, False])
    @pytest.mark.parametrize("force", [True, False])
    async def test_the_same_dashboard_goes_out_only_if_it_never_arrives(  # noqa: PLR0913
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        displays: SleepingDisplays,
        *,
        force: bool,
        arrives: bool,
    ) -> None:
        """The automation came first, but its drawing took longer."""
        x = await home.save("X")
        live = {"value": "{{ states('sensor.temperature') }}"}
        x["items"].append({**text("live", value="?", y=200), "expressions": live})
        store = home.studio.dashboards
        x = (await store.async_update(x["id"], x)).dashboard
        hass.states.async_set("sensor.temperature", "20")
        held = home.held["X"] = asyncio.Event()
        asked = hass.async_create_task(home.ask(x, force=force))
        await home.begun.get()
        del home.held["X"]
        assert (await by_hand(call, x))["delivery"]["status"] == "queued"
        if not force:
            # Else both would be the same picture, and the automation would join it.
            hass.states.async_set("sensor.temperature", "21")
        held.set()

        assert is_waiting(await asked, home.hall) == at(self.END)
        await home.until(30)
        if arrives:
            displays.wake(home.hall)
        else:
            displays.drop(home.hall)
        await home.settle()
        await home.until(60)

        assert len(displays.uploads) == (1 if arrives else 2)
        assert home.studio.pending_sends.get(home.hall) is None

    async def test_one_that_failed_holds_nothing_back(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        displays.error = upload_error()
        x = await home.save("X")
        assert not (await call("send_to_device", dashboard=x))["success"]
        displays.error = None

        answer = await home.ask(await home.save("Y"))

        assert answer["results"][home.hall]["status"] == "queued"

    async def test_without_an_end_it_counts_as_accepted(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        """Nobody would tell when it arrives, so only the interval protects it."""
        displays.answer = {"status": "queued", "expires_at": None}
        await by_hand(call, await home.save("X"))
        y = await home.save("Y")

        assert is_waiting(await home.ask(y), home.hall) == at(15)
        await home.until(15)

        assert home.drawn == ["X", "Y"]

    async def test_a_person_replaces_it(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        await self.queue(home, call)
        await home.until(20)
        await self.queue(home, call, "Y")
        answer = await home.ask(await home.save("Z"))

        assert displays.uploads == [home.hall] * 2
        assert is_waiting(answer, home.hall) == at(20 + self.END)

    async def test_the_card_with_the_numbers_is_one_too(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        assert (await call(SEND_CARD, device_id=home.hall))["success"]

        answer = await home.ask(await home.save("X"))

        assert is_waiting(answer, home.hall) == at(self.END)
        assert displays.uploads == [home.hall]

    async def test_the_picture_of_an_automation_is_replaced_by_a_later_one(
        self, home: Home, displays: SleepingDisplays
    ) -> None:
        await home.ask(await home.save("X"))

        answer = await home.ask(await home.save("Y"))

        assert answer["results"][home.hall]["status"] == "queued"
        assert displays.uploads == [home.hall] * 2

    async def test_a_picture_from_outside_is_not_one_of_a_person(
        self, hass: HomeAssistant, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        await self.queue(home, call)
        await home.ask(await home.save("Y"))
        await home.until(5)
        cat = media("local/cat.png")
        await outside(hass, "upload_image", device_id=home.hall, image=cat)
        await home.settle()

        assert home.drawn == ["X", "Y"]
        assert displays.uploads == [home.hall] * 3

    async def test_another_display_does_not_wait(
        self, hass: HomeAssistant, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        displays.add_entities(kitchen)
        await self.queue(home, call)

        answer = await home.ask(await home.save("Y"), home.hall, kitchen)

        assert is_waiting(answer, home.hall) == at(self.END)
        assert answer["results"][kitchen] == {"status": "delivered"}
        assert displays.uploads == [home.hall, kitchen]

    @pytest.mark.parametrize("end", ["arrives", "expired", "silent", "replaced"])
    async def test_an_earlier_request_for_the_same_dashboard(
        self, home: Home, call: Call, displays: SleepingDisplays, end: str
    ) -> None:
        """It is superfluous only once the picture of the person got there."""
        displays.asleep.clear()
        await home.ask(await home.save("W"))
        x = await home.save("X")
        await home.until(1)
        await home.ask(x)
        await home.until(2)
        displays.asleep.add(home.hall)
        assert (await by_hand(call, x))["delivery"]["status"] == "queued"
        drawn = ["W", "X"]
        if end == "replaced":
            displays.asleep.clear()
            await by_hand(call, await home.save("Y"))
            displays.waiting.clear()
            displays.tell_waiting(home.hall)
            drawn.append("Y")
        elif end != "silent":
            await home.until(100)
            assert home.drawn == drawn
            (displays.wake if end == "arrives" else displays.drop)(home.hall)
        await home.until(self.END + 60)

        assert home.drawn == (drawn if end == "arrives" else [*drawn, "X"])

    async def test_a_request_after_that_of_the_person_stays(
        self, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        x = await self.queue(home, call)
        await home.ask(x, force=True)
        await home.until(10)
        displays.wake(home.hall)
        await home.until(25)

        assert displays.uploads == [home.hall] * 2

    @pytest.mark.parametrize("days", [2, -365])
    async def test_a_jump_of_the_clock_ends_no_wait(
        self, home: Home, call: Call, displays: SleepingDisplays, days: int
    ) -> None:
        """The timers of OpenDisplay do not follow the clock."""
        await self.queue(home, call)
        await home.ask(await home.save("Y"))
        moment = at(0) + timedelta(days=days)
        home.clock.move_to(moment)

        answer = await home.ask(await home.save("Z"))

        await home.settle()
        assert is_waiting(answer, home.hall) >= moment + timedelta(minutes=1)
        assert displays.uploads == [home.hall]
        displays.drop(home.hall)
        await home.settle()
        assert home.drawn == ["X", "Z"]

    async def test_a_reload_of_studio_forgets_nothing(
        self, hass: HomeAssistant, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        entry = MockConfigEntry(domain=DOMAIN, version=2)
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await self.queue(home, call)
        y = await home.save("Y")
        await home.ask(y)

        assert await hass.config_entries.async_unload(entry.entry_id)
        with pytest.raises(HomeAssistantError, match="Studio is not loaded"):
            await home.ask(y)
        assert await hass.config_entries.async_setup(entry.entry_id)

        waiting = home.studio.pending_sends.get(home.hall)
        assert waiting is not None
        assert waiting.dashboard_id == y["id"]
        assert is_waiting(await home.ask(y), home.hall) == at(self.END)
        assert displays.uploads == [home.hall]

    async def test_a_reload_of_open_display_does_not_lose_the_request(
        self, hass: HomeAssistant, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        """OpenDisplay drops the picture, and is not back in the same moment."""
        with mock_config_flow("opendisplay", NoFlow):
            await displays.load(home.hall)
            await self.queue(home, call)
            await home.ask(await home.save("Y"))
            await home.until(5)
            await hass.config_entries.async_reload(entry_of(hass, home.hall).entry_id)
            await home.settle()
            assert home.drawn == ["X"]

            await home.until(6)

        assert home.drawn == ["X", "Y"]
        assert displays.uploads == [home.hall] * 2

    async def test_nothing_shortens_the_time_for_that_reload(
        self, hass: HomeAssistant, home: Home, call: Call, displays: SleepingDisplays
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        with mock_config_flow("opendisplay", NoFlow):
            await displays.load(home.hall, kitchen)
            y, z = await home.save("Y"), await home.save("Z")
            await home.ask(z, kitchen)
            await home.ask(y, kitchen)
            await self.queue(home, call)
            await home.ask(z)
            await home.until(14.5)
            entry = entry_of(hass, home.hall)
            await hass.config_entries.async_unload(entry.entry_id)
            # The end of this send to the kitchen is a reason to look at the hall again.
            await home.until(15)
            assert displays.uploads == [kitchen, home.hall, kitchen]
            await hass.config_entries.async_setup(entry.entry_id)
            await home.until(15.4)
            assert displays.uploads == [kitchen, home.hall, kitchen]

            await home.until(15.5)

        assert displays.uploads == [kitchen, home.hall, kitchen, home.hall]
        assert home.drawn[-1] == "Z"


class TestTheOneThatWaits:
    async def test_force_stays_for_the_same_dashboard(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.ask(x, force=True)
        await home.ask(x)

        await home.until(15)

        assert uploads.displays == [home.hall] * 2

    async def test_force_is_not_passed_on_to_another_dashboard(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.ask(y, force=True)
        await home.ask(x)

        await home.until(15)

        assert home.drawn == ["X", "X"]
        assert uploads.displays == [home.hall]

    async def test_it_is_drawn_as_it_is_saved_then(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.ask(x)
        changed = {**x, "name": "Renamed", "items": [text(value="New")]}
        await home.studio.dashboards.async_update(x["id"], changed)

        await home.until(15)

        assert home.drawn == ["X", "Renamed"]
        assert shows(uploads, home) == await media_picture(hass, x["id"])

    @pytest.mark.parametrize(
        ("change", "reason"),
        [
            ("draft", "is a Draft"),
            ("deleted", "There is no dashboard"),
            ("size", "needs a picture of 800 x 480"),
            ("unloaded", "is not available"),
            ("undrawable", "no picture"),
        ],
    )
    async def test_one_that_cannot_be_sent_any_more_is_in_the_log(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
        change: str,
        reason: str,
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X", deviceId=None)
        await home.ask(x, home.hall)
        await home.ask(x, home.hall)
        dashboards = home.studio.dashboards
        if change == "deleted":
            await dashboards.async_delete(x["id"])
        elif change == "draft":
            await dashboards.async_update(x["id"], {**x, "status": "draft"})
        elif change == "size":
            display = {**x["display"], "width": 640, "height": 400}
            await dashboards.async_update(x["id"], {**x, "display": display})
        elif change == "unloaded":
            entry = entry_of(hass, home.hall)
            await hass.config_entries.async_unload(entry.entry_id)
        else:

            async def fail(*_arguments: Any, **_options: Any) -> Any:
                raise OdlRenderError("no picture")

            monkeypatch.setattr(sending, "async_render_for_displays", fail)

        await home.until(15)

        assert uploads.displays == [home.hall]
        [told] = [r.getMessage() for r in caplog.records if LOST in r.getMessage()]
        assert reason in told
        assert x["id"] in told
        assert '"Hall"' in told
        # It is not tried again.
        await home.until(60)
        assert caplog.text.count(LOST) == 1

    async def test_one_that_is_lost_is_in_the_log_without_addresses(
        self,
        hass: HomeAssistant,
        home: Home,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.ask(x)

        def fail(*_arguments: Any) -> None:
            raise ValueError("http://home.local/picture and AA:BB:CC:DD:EE:FF")

        monkeypatch.setattr(pending_sends, "check_display", fail)
        await home.until(15)

        [told] = [r for r in caplog.records if "was lost" in r.getMessage()]
        assert x["id"] in told.getMessage()
        assert '"Hall"' in told.getMessage()
        assert "ValueError" in caplog.text
        assert "home.local" not in caplog.text
        assert "AA:BB" not in caplog.text

    async def test_an_older_request_that_comes_late_passes_on_its_force(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.until(15)
        home.held["X"] = asyncio.Event()
        older = hass.async_create_task(home.ask(x, force=True))
        while home.drawn != ["X", "X"]:
            await home.begun.get()
        # A picture that had waited for the display arrives.
        arrived = Delivery(home.hall, "picture", 0, counts_from=at(15))
        home.studio.delivery_times.note(arrived, *[True])
        assert is_waiting(await home.ask(x), home.hall) == at(30)
        home.held["X"].set()

        assert (await older)["results"][home.hall]["status"] == "replaced"
        await home.until(30)

        assert uploads.displays == [home.hall] * 2

    async def test_a_newer_request_is_not_replaced_by_an_older_one(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        """The older one finds out late that it has to wait, after a slow upload."""
        kitchen = add_display(hass, "Kitchen")
        displays = LatestWins(hass)
        x, y = await home.save("X"), await home.save("Y")
        older = hass.async_create_task(home.ask(x, kitchen, home.hall))
        assert await displays.next_start() == kitchen
        # A picture that had waited for the display arrives.
        arrived = Delivery(home.hall, "picture", 0, counts_from=TEN)
        home.studio.delivery_times.note(arrived, *[True])
        assert is_waiting(await home.ask(y), home.hall) == at(15)
        displays.finish(kitchen)

        answer = await older
        displays.finish(home.hall)
        await home.until(15)

        assert answer["results"][home.hall] == {"status": "replaced"}
        assert home.drawn == ["X", "Y"]


class TestAPerson:
    async def test_a_send_goes_at_once_and_drops_the_same_dashboard(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.until(5)
        await home.ask(x, force=True)
        await home.until(6)

        await by_hand(call, x)
        assert uploads.displays == [home.hall] * 2
        await home.until(60)

        assert uploads.displays == [home.hall] * 2

    async def test_another_dashboard_leaves_what_waits(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        """It was asked for before the picture that it replaces, and still goes."""
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.until(6)
        await home.ask(x)
        await home.until(10)
        await by_hand(call, y)

        await home.until(25)

        assert uploads.displays == [home.hall] * 3
        assert shows(uploads, home) == await media_picture(hass, x["id"])

    async def test_a_send_that_fails_leaves_what_waits(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        await home.ask(x, force=True)
        uploads.errors[home.hall] = upload_error()
        assert not (await call("send_to_device", dashboard=x))["success"]
        uploads.errors.clear()

        await home.until(15)

        assert uploads.displays == [home.hall] * 3

    @pytest.mark.parametrize("stand_in", [LatestWins, HacsLatestWins])
    async def test_an_automation_does_not_overtake_a_slow_drawing(
        self, hass: HomeAssistant, home: Home, call: Call, stand_in: type[LatestWins]
    ) -> None:
        """What waits begins after the person, and its picture must not win for that."""
        displays = stand_in(hass)
        displays.finish(home.hall)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.ask(x, force=True)
        home.held["Y"] = asyncio.Event()
        await home.until(14)
        person = hass.async_create_task(by_hand(call, y))
        while await home.begun.get() != "Y":
            pass
        # A new request, and the end of the interval.
        await home.ask(x, force=True)
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))
        home.held["Y"].set()

        answer = await person
        assert not answer["isReplaced"]
        assert displays.arrived == [home.hall] * 2
        await home.until(29.9)
        assert displays.arrived == [home.hall] * 2
        await home.until(30)
        assert home.drawn == ["X", "Y", "X"]

    async def test_a_drawing_that_fails_lets_the_automation_go(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        uploads = Uploads(hass)
        x = await home.save("X")
        home.held["Y"] = asyncio.Event()
        draw = home.drawing

        async def drawing(name: str) -> None:
            await draw(name)
            if name == "Y":
                raise OdlRenderError("no picture")

        home.drawing = drawing  # type: ignore[method-assign]
        y = await home.save("Y")
        person = hass.async_create_task(call("send_to_device", dashboard=y))
        assert await home.begun.get() == "Y"
        assert is_waiting(await home.ask(x), home.hall) == at(15)
        home.held["Y"].set()

        assert not (await person)["success"]
        await home.settle()
        assert shows(uploads, home) == await media_picture(hass, x["id"])


class TestDuringAnUpload:
    async def test_an_automation_waits_for_its_end_and_the_interval(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        displays = LatestWins(hass)
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.ask(x))
        await displays.next_start()

        assert is_waiting(await home.ask(y), home.hall) == at(15)
        home.clock.move_to(at(2))
        displays.finish(home.hall)
        await first
        await home.until(16.9)
        assert home.drawn == ["X"]
        await home.until(17)

        assert home.drawn == ["X", "Y"]
        assert displays.arrived == [home.hall] * 2

    async def test_if_it_fails_the_next_one_goes_at_once(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        displays = LatestWins(hass)
        x, y = await home.save("X"), await home.save("Y")
        first = hass.async_create_task(home.ask(x))
        await displays.next_start()
        await home.ask(y)
        displays.error = upload_error()
        displays.finish(home.hall)
        with pytest.raises(HomeAssistantError):
            await first
        await home.settle()

        assert home.drawn == ["X", "Y"]
        assert displays.arrived == [home.hall]

    async def test_the_decision_is_made_again_after_drawing(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        """Both began while nothing was sent. The one that is ready first goes."""
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        home.held["Y"] = asyncio.Event()
        newer_begins = hass.async_create_task(home.ask(x))
        home.held["X"] = asyncio.Event()
        assert await home.begun.get() == "X"
        slow = hass.async_create_task(home.ask(y))
        assert await home.begun.get() == "Y"
        await newer_begins
        home.held["Y"].set()

        assert is_waiting(await slow, home.hall) == at(15)
        assert uploads.displays == [home.hall]
        await home.until(15)
        assert shows(uploads, home) == await media_picture(hass, y["id"])


class TestTheEnd:
    """A send that waits ends with Studio, and leaves no timer."""

    @pytest.fixture
    async def entry(self, hass: HomeAssistant, home: Home) -> MockConfigEntry:
        entry = MockConfigEntry(domain=DOMAIN, version=2)
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        assert not home.studio.pending_sends.is_closed
        return entry

    async def test_with_the_entry_and_again_a_while_later(
        self, hass: HomeAssistant, home: Home, entry: MockConfigEntry
    ) -> None:
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.ask(y)

        assert await hass.config_entries.async_unload(entry.entry_id)
        await home.until(5)
        with pytest.raises(HomeAssistantError, match="Studio is not loaded"):
            await home.ask(y)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await home.until(15)

        assert uploads.displays == [home.hall]
        await home.ask(y)
        assert is_waiting(await home.ask(x), home.hall) == at(30)

    async def test_the_error_says_that_home_assistant_stops(
        self, hass: HomeAssistant, home: Home, entry: MockConfigEntry
    ) -> None:
        Uploads(hass)
        x = await home.save("X")
        await home.ask(x)
        assert await hass.config_entries.async_unload(entry.entry_id)
        hass.set_state(CoreState.stopping)

        with pytest.raises(HomeAssistantError, match="Home Assistant"):
            await home.ask(x)
        hass.set_state(CoreState.running)

    async def test_while_it_is_drawn(
        self, hass: HomeAssistant, home: Home, entry: MockConfigEntry
    ) -> None:
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x)
        await home.ask(y)
        home.held["Y"] = asyncio.Event()
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))
        while await home.begun.get() != "Y":
            pass

        assert await hass.config_entries.async_unload(entry.entry_id)
        await home.settle()
        home.held["Y"].set()
        await home.until(60)

        assert uploads.displays == [home.hall]

    async def test_with_home_assistant(self, hass: HomeAssistant, home: Home) -> None:
        """The test itself fails if a timer is left."""
        uploads = Uploads(hass)
        await home.ask(await home.save("X"))
        await home.ask(await home.save("Y"))

        await hass.async_stop(force=True)

        assert uploads.displays == [home.hall]


class TestAfterARestart:
    async def times(self, hass: HomeAssistant) -> DeliveryTimes:
        times = DeliveryTimes(hass)
        await times.async_load()
        return times

    async def test_the_interval_goes_on(
        self, hass: HomeAssistant, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        Uploads(hass)
        await home.ask(await home.save("X"))
        await home.until(0.5)

        stored = hass_storage[DELIVERIES_KEY]["data"]
        [hall] = stored["displays"].values()
        assert hall["lastDeliveredAt"] == TEN.isoformat()
        assert (await self.times(hass)).last(home.hall) == TEN

    async def test_a_display_that_was_removed_is_forgotten(
        self, hass: HomeAssistant, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        Uploads(hass)
        kitchen = add_display(hass, "Kitchen")
        await home.ask(await home.save("X"), home.hall, kitchen)
        dr.async_get(hass).async_remove_device(kitchen)
        await home.until(0.5)

        assert [*hass_storage[DELIVERIES_KEY]["data"]["displays"]] == [home.hall]

    @pytest.mark.parametrize(
        "data",
        [
            [],
            {},
            {"displays": 1},
            {"displays": {"hall": 1}},
            {"displays": {"hall": {}}},
            {"displays": {"hall": {"lastDeliveredAt": "soon"}}},
            {"displays": {"hall": {"lastDeliveredAt": "2026-13-45T10:00:00+00:00"}}},
            {"displays": {"hall": {"lastDeliveredAt": "2026-12-24T10:00:00"}}},
        ],
    )
    async def test_what_cannot_be_read_was_never_delivered(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
        data: Any,
    ) -> None:
        good = {"kitchen": {"lastDeliveredAt": TEN.isoformat()}}
        if isinstance(data, dict) and isinstance(data.get("displays"), dict):
            data = {"displays": {**data["displays"], **good}}
        hass_storage[DELIVERIES_KEY] = {"version": 1, "data": data}

        times = await self.times(hass)

        assert times.last("hall") is None
        assert (times.last("kitchen") == TEN) is ("kitchen" in str(data))
        assert caplog.text.count("was last updated could be read") == 1
        assert "their last sends may be gone too" in caplog.text

    async def test_a_file_of_a_later_version(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        hass_storage[DELIVERIES_KEY] = {"version": 9, "data": {}}

        assert (await self.times(hass)).last("hall") is None
        assert "Could not read when displays were last updated" in caplog.text

    async def test_a_clock_that_went_back_a_year_costs_one_interval(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        uploads = Uploads(hass)
        await home.ask(await home.save("X"))
        a_year_ago = TEN - timedelta(days=365)
        home.clock.move_to(a_year_ago)

        answer = await home.ask(await home.save("Y"))

        assert is_waiting(answer, home.hall) == a_year_ago + timedelta(minutes=15)
        home.clock.move_to(a_year_ago + timedelta(minutes=15))
        async_fire_time_changed(hass, a_year_ago + timedelta(minutes=15))
        await home.settle()
        assert uploads.displays == [home.hall] * 2


@pytest.mark.parametrize("stand_in", [Uploads, HacsUploads], ids=["core", "hacs"])
class TestTheLatestRequestWins:
    async def test_one_in_the_moment_in_which_another_is_due(
        self, hass: HomeAssistant, home: Home, stand_in: type[Uploads]
    ) -> None:
        uploads = stand_in(hass)
        x, y, z = [await home.save(name) for name in "XYZ"]
        await home.ask(z)
        await home.ask(x)
        home.held["X"] = asyncio.Event()
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))

        await home.ask(y)
        home.held["X"].set()
        await home.settle()
        await home.until(30)

        assert shows(uploads, home) == await media_picture(hass, y["id"])

    @pytest.mark.parametrize("older_is_first", [True, False])
    async def test_one_whose_picture_is_there_drops_an_older_one(
        self,
        hass: HomeAssistant,
        home: Home,
        stand_in: type[Uploads],
        *,
        older_is_first: bool,
    ) -> None:
        """Z, X and Z again. The last one needs no upload, and still is the last."""
        uploads = stand_in(hass)
        x, z = await home.save("X"), await home.save("Z")
        gates = [asyncio.Event() for _ in range(3)]
        free = iter(gates)

        async def drawing(_name: str) -> None:
            if (gate := next(free, None)) is not None:
                await gate.wait()

        home.drawing = drawing  # type: ignore[method-assign]
        first, older, last = [
            hass.async_create_task(home.ask(dashboard)) for dashboard in (z, x, z)
        ]
        gates[0].set()
        await first
        ends = [(gates[1], older), (gates[2], last)]
        for gate, sender in ends if older_is_first else reversed(ends):
            gate.set()
            await sender

        assert (await last)["results"] == {home.hall: {"status": "unchanged"}}
        status = "waiting" if older_is_first else "replaced"
        assert (await older)["results"][home.hall]["status"] == status
        await home.until(60)
        assert uploads.displays == [home.hall]


class TestAnOlderRequestThatIsDrawnLate:
    """X is uploaded while Y waits. Z came last, but is drawn before Y."""

    async def begin(
        self, hass: HomeAssistant, home: Home
    ) -> list[asyncio.Task[dict[str, Any]]]:
        senders = []
        for name in "XYZ":
            home.held[name] = asyncio.Event()
            dashboard = await home.save(name)
            senders.append(hass.async_create_task(home.ask(dashboard)))
            assert await home.begun.get() == name
        return senders

    async def y_begins_again(self, home: Home, y: asyncio.Task[dict[str, Any]]) -> None:
        home.held["Y"].set()
        assert (await y)["results"][home.hall]["status"] == "waiting"
        home.held["Y"] = asyncio.Event()

    async def test_it_does_not_replace_what_waits_for_a_sleeping_display(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        async_watch_other_senders(hass)
        async_watch_deliveries(hass)
        displays = SleepingDisplays(hass, home.clock)
        displays.add_entities(home.hall)
        displays.asleep.add(home.hall)
        displays.gate = asyncio.Event()
        x, y, z = await self.begin(hass, home)
        home.held["X"].set()
        await displays.started.get()
        await self.y_begins_again(home, y)
        displays.gate.set()
        await x
        assert await home.begun.get() == "Y"
        home.held["Z"].set()
        assert (await z)["results"][home.hall]["status"] == "queued"

        home.held["Y"].set()
        await home.settle()
        await home.until(60)

        assert displays.uploads == [home.hall] * 2
        latest = home.studio.sent_pictures.latest(home.hall)
        assert latest is not None
        assert latest.dashboard_name == "Z"

    async def test_it_does_not_wait_for_the_next_interval(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        displays = LatestWins(hass)
        x, y, z = await self.begin(hass, home)
        home.held["X"].set()
        await displays.next_start()
        await self.y_begins_again(home, y)
        displays.error = upload_error()
        displays.finish(home.hall)
        with pytest.raises(HomeAssistantError):
            await x
        assert await home.begun.get() == "Y"
        displays.error = None
        home.held["Z"].set()
        await z

        home.held["Y"].set()
        await home.settle()
        await home.until(60)

        assert displays.arrived == [home.hall]
        assert home.drawn == ["X", "Y", "Z", "Y"]


STUCK = 'Sending to the display "Hall" did not end within 15 minutes'


async def test_a_newer_one_that_a_person_overtakes_goes_instead_of_an_older_one(
    hass: HomeAssistant, home: Home, call: Call
) -> None:
    """The older one waits already when the newer one has been drawn."""
    uploads = Uploads(hass)
    names = ("Older", "Newer", "Person")
    older, newer, person = [await home.save(name) for name in names]
    home.held = {name: asyncio.Event() for name in names}
    first = hass.async_create_task(home.ask(older))
    second = hass.async_create_task(home.ask(newer))
    third = hass.async_create_task(by_hand(call, person))
    drawn = {await home.begun.get() for _ in names}
    assert drawn == set(names)

    home.held["Older"].set()
    is_waiting(await first, home.hall)
    home.held["Person"].set()
    await third
    home.held["Newer"].set()
    assert is_waiting(await second, home.hall) == at(15)
    await home.until(15)
    await home.until(60)

    assert home.drawn[3:] == ["Newer"]
    assert len(uploads.displays) == 2


@pytest.mark.parametrize("older_is_there", [False, True])
async def test_the_newer_one_wins_after_a_person_who_failed(
    hass: HomeAssistant, home: Home, call: Call, *, older_is_there: bool
) -> None:
    """The older one waits for the person, and is drawn again at once."""
    uploads = Uploads(hass)
    names = ("Older", "Newer", "Person")
    older, newer, person = [await home.save(name) for name in names]
    home.held = {name: asyncio.Event() for name in names}
    first = hass.async_create_task(home.ask(older))
    second = hass.async_create_task(home.ask(newer))
    third = hass.async_create_task(call("send_to_device", dashboard=person))
    assert {await home.begun.get() for _ in names} == set(names)
    home.held["Older"].set()
    is_waiting(await first, home.hall)

    again = home.held["Older"] = asyncio.Event()
    uploads.errors[home.hall] = upload_error()
    home.held["Person"].set()
    assert not (await third)["success"]
    uploads.errors.clear()
    await home.wait_for(lambda: home.drawn[3:] == ["Older"])
    if older_is_there:
        again.set()
        latest = home.studio.sent_pictures.latest
        await home.wait_for(lambda: latest(home.hall).dashboard_id == older["id"])
    home.held["Newer"].set()
    is_waiting(await second, home.hall)
    again.set()
    for minute in (1, 16, 32):
        await home.until(minute)
        await home.settle()

    assert shows(uploads, home) == await media_picture(hass, newer["id"])


async def test_a_person_who_sent_the_same_dashboard_answers_for_an_automation(
    hass: HomeAssistant, home: Home, call: Call
) -> None:
    uploads = Uploads(hass)
    x = await home.save("X")
    held = home.held["X"] = asyncio.Event()
    asked = hass.async_create_task(home.ask(x, force=True))
    await home.begun.get()
    del home.held["X"]
    await by_hand(call, x)
    held.set()

    assert (await asked)["results"] == {home.hall: {"status": "replaced"}}
    await home.until(20)
    assert len(uploads.displays) == 1


async def test_the_same_dashboard_goes_out_after_a_person_who_failed(
    hass: HomeAssistant, home: Home, call: Call
) -> None:
    uploads = Uploads(hass)
    x = await home.save("X")
    held = home.held["X"] = asyncio.Event()
    asked = hass.async_create_task(home.ask(x))
    await home.begun.get()
    del home.held["X"]
    uploads.errors[home.hall] = upload_error()
    assert not (await call("send_to_device", dashboard=x))["success"]
    uploads.errors.clear()
    held.set()

    is_waiting(await asked, home.hall)
    await home.until(20)
    assert shows(uploads, home) == await media_picture(hass, x["id"])


@pytest.mark.parametrize("arrives", [True, False])
@pytest.mark.parametrize("ends_first", [True, False])
async def test_the_newer_one_wins_if_a_person_sends_it_too(
    hass: HomeAssistant, home: Home, call: Call, *, ends_first: bool, arrives: bool
) -> None:
    """The older one is never what stays, whether that person fails or not."""
    uploads = LatestWins(hass)
    older, newer = await home.save("Older"), await home.save("Newer")
    held = {name: asyncio.Event() for name in ("Older", "Newer")}
    home.held = dict(held)
    first = hass.async_create_task(home.ask(older))
    second = hass.async_create_task(home.ask(newer, force=True))
    await home.wait_for(lambda: len(home.drawn) == 2)
    del home.held["Newer"]
    person = hass.async_create_task(call("send_to_device", dashboard=newer))
    await home.wait_for(lambda: uploads.started)
    held["Older"].set()
    is_waiting(await first, home.hall)

    if not arrives:
        uploads.error = upload_error()
    if ends_first:
        uploads.finish_one(0)
        await person
    held["Newer"].set()
    status = (await second)["results"][home.hall]["status"]
    assert status == ("replaced" if ends_first and arrives else "waiting")
    uploads.finish(home.hall)
    assert (await person)["success"] is arrives
    for minute in (1, 17, 34, 60):
        await home.until(minute)

    if arrives:
        assert len(uploads.started) == 1
    latest = home.studio.sent_pictures.latest(home.hall)
    assert latest is not None
    assert latest.dashboard_id == newer["id"]


class TestASendThatNeverEnds:
    async def later(self, home: Home, minute: float) -> None:
        """Let time pass without waiting for the send that hangs."""
        home.clock.move_to(at(minute))
        async_fire_time_changed(home.hass, at(minute))

    @pytest.mark.parametrize("name", ["X", "Y"])
    async def test_an_upload_is_replaced_by_the_next_automation(
        self,
        hass: HomeAssistant,
        home: Home,
        caplog: pytest.LogCaptureFixture,
        name: str,
    ) -> None:
        displays = LatestWins(hass)
        dashboards = {key: await home.save(key) for key in "XY"}
        hangs = hass.async_create_task(home.ask(dashboards["X"]))
        await displays.next_start()
        await self.later(home, 14)
        answer = await home.ask(dashboards[name])
        assert answer["results"][home.hall]["status"] == "waiting"
        assert STUCK not in caplog.text

        assert len(displays.started) == 1
        await self.later(home, 15)
        assert await displays.next_start() == home.hall
        displays.finish(home.hall)
        await hangs
        await home.settle()

        assert displays.arrived == [home.hall]
        assert caplog.text.count(STUCK) == 1

    async def test_a_drawing_for_a_person(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        uploads = Uploads(hass)
        x, y = await home.save("X"), await home.save("Y")
        home.held["Y"] = asyncio.Event()
        person = hass.async_create_task(call("send_to_device", dashboard=y))
        assert await home.begun.get() == "Y"
        await self.later(home, 15)

        answer = await home.ask(x)

        assert answer["results"][home.hall]["status"] == "unconfirmed"
        assert uploads.displays == [home.hall]
        assert caplog.text.count(STUCK) == 1
        person.cancel()


class OneByOne(LatestWins):
    """Uploads that last again after the first ones."""

    def begin_again(self) -> None:
        self._finished.clear()


class TestSeveralThatWaited:
    async def due_together(
        self, hass: HomeAssistant, home: Home, displays: OneByOne
    ) -> list[str]:
        """Let sends to three displays come due in the same moment."""
        halls = [home.hall, *(add_display(hass, name) for name in ("B", "C"))]
        for device_id in halls:
            displays.finish(device_id)
        x, y = await home.save("X"), await home.save("Y")
        await home.ask(x, *halls)
        await home.ask(y, *halls)
        for _ in halls:
            await displays.next_start()
        displays.begin_again()
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))
        return halls

    async def test_they_go_one_after_the_other_and_a_person_at_once(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        displays = OneByOne(hass)
        halls = await self.due_together(hass, home, displays)
        z = await home.save("Z", deviceId=halls[2])

        assert await displays.next_start() == halls[0]
        person = hass.async_create_task(by_hand(call, z))
        assert await displays.next_start() == halls[2]
        displays.finish(halls[2])
        await person
        assert displays.started[3:] == [halls[0], halls[2]]
        displays.finish(halls[0])
        assert await displays.next_start() == halls[1]
        displays.finish(halls[1])
        await home.until(30)

        assert displays.started[3:] == [halls[0], halls[2], halls[1], halls[2]]

    async def test_one_that_hangs_holds_the_others_up_for_a_while(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        displays = OneByOne(hass)
        halls = await self.due_together(hass, home, displays)
        # They are due in the same moment, so any of them may be the first.
        hangs = await displays.next_start()
        others = [hall for hall in halls if hall != hangs]
        for hall in others:
            displays.finish(hall)

        for minute in (29, 30):
            assert len(displays.started) == 4
            home.clock.move_to(at(minute))
            async_fire_time_changed(hass, at(minute))
        begun = [await displays.next_start() for _ in others]
        assert sorted(begun) == sorted(others)
        displays.finish(hangs)
        await home.settle()

    async def test_one_that_was_given_up_ends_without_letting_two_go(
        self, hass: HomeAssistant, home: Home
    ) -> None:
        displays = OneByOne(hass)
        kitchen = add_display(hass, "Kitchen")
        displays.finish(home.hall)
        x, y, z = [await home.save(name) for name in "XYZ"]
        await home.ask(x)
        await home.ask(y)
        displays.begin_again()
        displays.finish(kitchen)
        assert await displays.next_start() == home.hall
        home.clock.move_to(at(15))
        async_fire_time_changed(hass, at(15))
        assert await displays.next_start() == home.hall
        home.clock.move_to(at(16))
        await home.ask(x, kitchen)
        assert await displays.next_start() == kitchen
        await home.ask(y, kitchen)
        await home.ask(z)

        # The upload of Z ends the one of Y, and holds up the kitchen in its place.
        home.clock.move_to(at(30))
        async_fire_time_changed(hass, at(30))
        assert await displays.next_start() == home.hall
        home.clock.move_to(at(31))
        async_fire_time_changed(hass, at(31))
        for _ in range(20):
            await asyncio.sleep(0)
        assert home.drawn == ["X", "Y", "X", "Z"]
        displays.finish(home.hall)
        assert await displays.next_start() == kitchen
        await home.settle()
