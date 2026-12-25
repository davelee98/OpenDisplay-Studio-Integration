"""Studio knows whether a picture arrived, waits for its display or was dropped."""

from __future__ import annotations

import asyncio
import gc
import weakref
from contextlib import suppress
from copy import deepcopy
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any, ClassVar
from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockModule,
    async_fire_time_changed,
    mock_config_flow,
    mock_integration,
    mock_platform,
)

from custom_components.opendisplay_studio import devices
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.sent_pictures import SentPictures

from .conftest import NoFlow
from .test_items import text
from .test_send_dashboard import Uploads, add_display, design, entry_of, send
from .test_send_dashboard import upload_error as upload_failed

if TYPE_CHECKING:
    from collections.abc import AsyncIterator, Callable, Coroutine

    from freezegun.api import FrozenDateTimeFactory
    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    type Client = Any

# Which picture goes out is tested here, and not when.
pytestmark = pytest.mark.usefixtures("unpaced")

NOW = datetime(2026, 12, 24, 18, 20, 0, 123457, tzinfo=UTC)
A_DAY = timedelta(hours=24)
DELIVERED = "opendisplay_content_delivered"
EXPIRED = "opendisplay_content_expired"


@dataclass
class Waiting:
    """A picture that OpenDisplay keeps for a sleeping display."""

    picture: bytes | str
    queued_at: float
    expires_at: float


def iso(epoch: float | None) -> str | None:
    return None if epoch is None else datetime.fromtimestamp(epoch, UTC).isoformat()


class SleepingDisplays:
    """
    Stands in for OpenDisplay from HACS, version 4.3, with displays that sleep.

    It keeps one picture for each of them. As that version does, it leaves an older
    picture there when a newer one gets through, and forgets it without a word when the
    entry is unloaded.
    """

    def __init__(self, hass: HomeAssistant, clock: FrozenDateTimeFactory) -> None:
        self.hass = hass
        self.clock = clock
        self.asleep: set[str] = set()
        self.waiting: dict[str, Waiting] = {}
        self.shown: dict[str, bytes | str] = {}
        self.uploads: list[str] = []
        self.error: Exception | None = None
        # Whether the image entity says something about the picture that waits.
        self.image_tells = True
        # Answers of another version.
        self.answer: ServiceResponse = None
        # An upload lasts until this is set.
        self.gate: asyncio.Event | None = None
        self.started: asyncio.Queue[str] = asyncio.Queue()
        self._tasks: dict[str, asyncio.Task[Any]] = {}
        hass.services.async_register(
            "opendisplay",
            "upload_image",
            self._upload,
            supports_response=SupportsResponse.OPTIONAL,
        )

    async def load(self, *device_ids: str) -> None:
        """Load the entries of displays, so that they can be loaded again."""
        entries = [entry_of(self.hass, device_id) for device_id in device_ids]
        kept = {entry.entry_id: entry.runtime_data.device_config for entry in entries}

        async def set_up(_hass: HomeAssistant, entry: Any) -> bool:
            entry.runtime_data = type("Runtime", (), {})()
            entry.runtime_data.device_config = kept[entry.entry_id]
            self.add_entities(self._device_of(entry))
            return True

        async def unload(_hass: HomeAssistant, entry: Any) -> bool:
            device_id = self._device_of(entry)
            self.waiting.pop(device_id, None)
            if task := self._tasks.get(device_id):
                task.cancel()
                with suppress(asyncio.CancelledError):
                    await task
            for kind in ("image", "binary_sensor"):
                if entity_id := self.entity(device_id, kind):
                    self.hass.states.async_set(entity_id, "unavailable")
            return True

        mock_integration(
            self.hass,
            MockModule(
                "opendisplay", async_setup_entry=set_up, async_unload_entry=unload
            ),
        )
        mock_platform(self.hass, "opendisplay.config_flow", None)
        for entry in entries:
            entry.mock_state(self.hass, ConfigEntryState.NOT_LOADED)
            assert await self.hass.config_entries.async_setup(entry.entry_id)

    def _device_of(self, entry: Any) -> str:
        registry = dr.async_get(self.hass)
        [device] = dr.async_entries_for_config_entry(registry, entry.entry_id)
        return device.id

    def add_entities(self, device_id: str) -> None:
        """Add the entities of a display, with the states that they have at first."""
        names = {"image": "display_content", "binary_sensor": "update_pending"}
        for kind, name in names.items():
            er.async_get(self.hass).async_get_or_create(
                kind,
                "opendisplay",
                f"AA:BB:CC-{device_id}-{name}",
                device_id=device_id,
                config_entry=entry_of(self.hass, device_id),
            )
        self.hass.states.async_set(self.entity(device_id, "image"), "unknown")
        self.tell_waiting(device_id)

    def entity(self, device_id: str, kind: str) -> str:
        entries = er.async_entries_for_device(er.async_get(self.hass), device_id)
        return next((e.entity_id for e in entries if e.domain == kind), "")

    def tell_waiting(self, device_id: str) -> None:
        """Update both entities with whether a picture waits."""
        slot = self.waiting.get(device_id)
        times = {
            "queued_at": iso(slot.queued_at if slot else None),
            "expires_at": iso(slot.expires_at if slot else None),
        }
        states = self.hass.states
        if image := states.get(self.entity(device_id, "image")):
            told = {"pending": bool(slot), "queued_at": times["queued_at"]}
            told = told if self.image_tells else {}
            states.async_set(image.entity_id, image.state, told)
        if sensor := self.entity(device_id, "binary_sensor"):
            states.async_set(sensor, "on" if slot else "off", times)

    def _tell_picture(self, device_id: str) -> None:
        """Update the time of the picture. What else the entity says stays."""
        if image := self.hass.states.get(self.entity(device_id, "image")):
            now = dt_util.utcnow().isoformat()
            self.hass.states.async_set(image.entity_id, now, image.attributes)

    def remove_entity(self, device_id: str, kind: str) -> None:
        """Take away an entity, as if the user had disabled it."""
        entity_id = self.entity(device_id, kind)
        er.async_get(self.hass).async_remove(entity_id)
        self.hass.states.async_remove(entity_id)

    def queue(self, device_id: str, picture: bytes | str) -> Waiting:
        now = dt_util.utcnow().timestamp()
        slot = Waiting(picture, now, now + A_DAY.total_seconds())
        self.waiting[device_id] = slot
        self._tell_picture(device_id)
        self.tell_waiting(device_id)
        return slot

    def wake(self, device_id: str, sent: Waiting | None = None) -> None:
        """
        Let a display wake up and get what waits for it.

        `sent` was on its way when a newer picture was queued. OpenDisplay 4.3 throws
        that newer one away.
        """
        self.asleep.discard(device_id)
        waiting = self.waiting.pop(device_id, None)
        slot = sent or waiting
        assert slot is not None
        self.shown[device_id] = slot.picture
        self._tell_picture(device_id)
        self.fire(DELIVERED, device_id, slot)
        self.tell_waiting(device_id)

    def drop(self, device_id: str) -> None:
        """Drop what waits, because the time is over or after five failures."""
        slot = self.waiting.pop(device_id)
        self.fire(EXPIRED, device_id, slot)
        self.tell_waiting(device_id)

    def fire(self, event: str, device_id: str, slot: Waiting) -> None:
        data = {"device_id": device_id, "queued_at": slot.queued_at, "attempts": 1}
        self.hass.bus.async_fire(event, data)

    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        device_id = call.data["device_id"]
        image = call.data["image"]["media_content_id"]
        token = image.rpartition("sent-")[2]
        picture = self.hass.data[DOMAIN].cache.get(token) or image
        self.uploads.append(device_id)
        task = asyncio.current_task()
        assert task is not None
        if previous := self._tasks.get(device_id):
            previous.cancel()
            await asyncio.wait([previous])
        self._tasks[device_id] = task
        self.started.put_nowait(device_id)
        try:
            if self.gate is not None:
                await self.gate.wait()
        except asyncio.CancelledError:
            return {"status": "superseded", "expires_at": None}
        finally:
            del self._tasks[device_id]
        if self.error is not None:
            raise self.error
        if self.answer is not None:
            return self.answer
        if device_id in self.asleep:
            slot = self.queue(device_id, picture)
            return {"status": "queued", "expires_at": iso(slot.expires_at)}
        self.shown[device_id] = picture
        self._tell_picture(device_id)
        return {"status": "delivered", "expires_at": None}


@pytest.fixture(autouse=True)
def now(freezer: FrozenDateTimeFactory) -> FrozenDateTimeFactory:
    freezer.move_to(NOW)
    return freezer


@pytest.fixture
async def started(
    hass: HomeAssistant, enable_custom_integrations: None
) -> AsyncIterator[None]:
    """The whole integration, as after the start of Home Assistant."""
    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()
    with mock_config_flow("opendisplay", NoFlow):
        yield


@pytest.fixture
def hall(hass: HomeAssistant, started: None) -> str:
    return add_display(hass, "Hall")


@pytest.fixture
async def displays(
    hass: HomeAssistant, now: FrozenDateTimeFactory, hall: str
) -> AsyncIterator[SleepingDisplays]:
    stand_in = SleepingDisplays(hass, now)
    await stand_in.load(hall)
    yield stand_in
    # A test that fails must not leave an upload that never ends.
    if stand_in.gate is not None:
        stand_in.gate.set()


class Panel:
    """The connection of an open editor."""

    def __init__(self, client: Client) -> None:
        self.client = client

    async def call(self, command: str, **fields: Any) -> dict[str, Any]:
        message = {"type": f"opendisplay_studio/{command}", **fields}
        await self.client.send_json_auto_id(message)
        return dict(await self.client.receive_json())

    async def next(self) -> dict[str, Any]:
        """Return the next message of a subscription."""
        return dict((await self.client.receive_json())["event"])

    async def heard(self) -> list[dict[str, Any]]:
        """Return the messages that a subscription sent since."""
        await self.client.send_json_auto_id({"type": "ping"})
        messages = []
        while (message := await self.client.receive_json())["type"] == "event":
            messages.append(message["event"])
        return messages

    async def subscribe(self, device_id: str) -> int:
        """Subscribe to a display and return the number of the subscription."""
        answer = await self.call("subscribe_delivery", device_id=device_id)
        # Without this, the wait for the first message would never end.
        assert answer["success"], answer
        assert answer["result"] is None
        return int(answer["id"])

    async def unsubscribe(self, subscription: int) -> None:
        await self.client.send_json_auto_id(
            {"type": "unsubscribe_events", "subscription": subscription}
        )
        assert (await self.client.receive_json())["success"]

    async def state(self, device_id: str) -> dict[str, Any]:
        """Return what a page hears that is opened now."""
        subscription = await self.subscribe(device_id)
        state = await self.next()
        await self.unsubscribe(subscription)
        return state

    async def latest(self, device_id: str) -> tuple[Any, ...]:
        """Return the status of the newest upload, and why it was dropped."""
        latest = (await self.state(device_id))["latest"]
        return latest["status"], latest.get("reason")


@pytest.fixture
async def panel(
    started: None, hass_ws_client: Callable[..., Coroutine[Any, Any, Client]]
) -> Panel:
    return Panel(await hass_ws_client())


async def save(hass: HomeAssistant, name: str, device_id: str) -> str:
    """Save a dashboard that shows its own name, and return its ID."""
    value = design(name, deviceId=device_id)
    value["items"].append(text(value=name))
    stored = await hass.data[DOMAIN].dashboards.async_create(value)
    return str(stored["id"])


async def status(hass: HomeAssistant, dashboard_id: str, **options: Any) -> str:
    response = await send(hass, dashboard_id, **options)
    [result] = response["results"].values()
    return str(result["status"])


async def move(displays: SleepingDisplays, moment: datetime) -> None:
    """Let the timers run until a moment."""
    displays.clock.move_to(moment)
    async_fire_time_changed(displays.hass, moment)
    await displays.hass.async_block_till_done()


async def outside(hass: HomeAssistant, device_id: str) -> None:
    """Send a picture as an automation of the user does."""
    image = {"media_content_id": "media-source://local/cat.png"}
    await hass.services.async_call(
        "opendisplay",
        "upload_image",
        {"device_id": device_id, "image": image},
        blocking=True,
    )


class TestWhatTheActionAnswers:
    async def test_each_display_has_its_own_status(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        kitchen, office = add_display(hass, "Kitchen"), add_display(hass, "Office")
        await displays.load(kitchen, office)
        dashboard = await save(hass, "X", hall)
        await send(hass, dashboard, office)
        displays.asleep.add(kitchen)

        response = await send(hass, dashboard, hall, kitchen, office)

        assert response["results"] == {
            hall: {"status": "delivered"},
            kitchen: {"status": "queued", "expires_at": (NOW + A_DAY).isoformat()},
            office: {"status": "unchanged"},
        }

    async def test_it_says_what_was_known_when_each_display_answered(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        await displays.load(kitchen)
        displays.asleep.add(hall)
        dashboard = await save(hass, "X", hall)
        sender = hass.async_create_task(send(hass, dashboard, hall, kitchen))
        assert await displays.started.get() == hall
        displays.gate = asyncio.Event()
        assert await displays.started.get() == kitchen
        displays.wake(hall)
        displays.gate.set()

        response = await sender

        assert response["results"][hall]["status"] == "queued"
        assert response["results"][kitchen] == {"status": "delivered"}

    async def test_all_who_wait_for_one_upload_get_the_same_answer(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        """The picture may be replaced before the second one goes on."""
        displays.asleep.add(hall)
        displays.gate = asyncio.Event()
        x = await save(hass, "X", hall)
        first = hass.async_create_task(send(hass, x))
        await displays.started.get()
        waits = asyncio.Event()
        running = SentPictures.running

        def note_wait(self: SentPictures, *arguments: str) -> Any:
            waits.set()
            return running(self, *arguments)

        with patch.object(SentPictures, "running", note_wait):
            second = hass.async_create_task(send(hass, x))
            await waits.wait()

        def replace_it(delivery: Any, _: bool) -> None:  # noqa: FBT001
            if delivery.status == "queued":
                sent_pictures = hass.data[DOMAIN].sent_pictures
                sent_pictures.note_other_sender([hall])
                sent_pictures.settle(delivery, "dropped", reason="replaced")

        hass.data[DOMAIN].sent_pictures.async_listen(replace_it)
        displays.gate.set()

        answers = await asyncio.gather(first, second)
        assert [answer["results"][hall]["status"] for answer in answers] == [
            "queued",
            "queued",
        ]

    @pytest.mark.parametrize(
        "answer",
        [
            {"status": "superseded", "expires_at": None},
            {"status": "something new"},
            {},
            # Nobody could say when Studio has to stop waiting for news.
            {"status": "queued", "expires_at": None},
            {"status": "queued", "expires_at": "tomorrow"},
            {"status": "queued", "expires_at": "2026-12-25T18:20:00"},
        ],
    )
    async def test_an_answer_that_confirms_nothing(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        answer: dict[str, Any],
    ) -> None:
        displays.answer = answer

        response = await send(hass, await save(hass, "X", hall))

        assert response["results"] == {hall: {"status": "unconfirmed"}}
        assert await panel.latest(hall) == ("unconfirmed", None)

    async def test_home_assistants_own_integration_confirms_nothing(
        self, hass: HomeAssistant, hall: str, panel: Panel
    ) -> None:
        uploads = Uploads(hass)
        dashboard = await save(hass, "X", hall)

        assert await status(hass, dashboard) == "unconfirmed"
        assert await panel.latest(hall) == ("unconfirmed", None)
        assert await status(hass, dashboard) == "unchanged"
        assert uploads.displays == [hall]

    async def test_a_failure_stays_an_error(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        displays.error = upload_failed()

        with pytest.raises(HomeAssistantError, match='display "Hall" failed'):
            await send(hass, await save(hass, "X", hall))

        assert await panel.latest(hall) == ("failed", None)

    async def test_the_picture_of_a_failed_upload_is_not_kept(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        """The traceback of an error holds everything that was in use."""
        displays.error = upload_failed()
        kept = weakref.ref(displays.error)
        with pytest.raises(HomeAssistantError):
            await send(hass, await save(hass, "X", hall))
        displays.error = None
        await hass.async_block_till_done()
        gc.collect()

        assert hass.data[DOMAIN].sent_pictures.latest(hall).status == "failed"
        assert kept() is None


class TestAPictureThatWaits:
    @pytest.fixture
    async def x(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> str:
        """The dashboard whose picture waits for the hall."""
        displays.asleep.add(hall)
        dashboard = await save(hass, "X", hall)
        assert await status(hass, dashboard) == "queued"
        return dashboard

    async def test_it_arrives(
        self, displays: SleepingDisplays, hall: str, x: str, panel: Panel
    ) -> None:
        hass = displays.hass
        expires_at = (NOW + A_DAY).isoformat()
        upload = {
            "uploadId": 1,
            "dashboardId": x,
            "dashboardName": "X",
            "status": "queued",
            "expiresAt": expires_at,
        }
        assert await panel.state(hall) == {
            "latest": upload,
            "waiting": [upload],
            "ended": None,
        }

        later = NOW + timedelta(hours=3)
        displays.clock.move_to(later)
        displays.wake(hall)

        assert await panel.state(hall) == {
            "latest": {
                **upload,
                "status": "delivered",
                "settledAt": later.isoformat(),
            },
            "waiting": [],
            "ended": None,
        }
        assert hass.data[DOMAIN].sent_pictures.delivered_at(hall) == later
        assert await status(hass, x) == "unchanged"

    @pytest.mark.parametrize(
        ("after", "reason"),
        [
            (A_DAY, "expired"),
            # The clock of the system may be a little behind the timer of OpenDisplay.
            (A_DAY - timedelta(milliseconds=5), "expired"),
            (timedelta(hours=2), "not_delivered"),
        ],
    )
    @pytest.mark.usefixtures("x")
    async def test_it_is_dropped(
        self,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        after: timedelta,
        reason: str,
    ) -> None:
        displays.clock.move_to(NOW + after)
        displays.drop(hall)

        assert await panel.latest(hall) == ("dropped", reason)
        assert (await panel.state(hall))["waiting"] == []
        sent_pictures = displays.hass.data[DOMAIN].sent_pictures
        assert sent_pictures.delivered_at(hall) is None

    @pytest.mark.parametrize("moment", ["before", "while"])
    async def test_a_renamed_sensor(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        moment: str,
    ) -> None:
        """Home Assistant removes its state and adds it with the new name."""
        displays.asleep.add(hall)
        dashboard = await save(hass, "X", hall)
        if moment == "while":
            await send(hass, dashboard)
        old = displays.entity(hall, "binary_sensor")
        er.async_get(hass).async_update_entity(
            old, new_entity_id="binary_sensor.waits_for_me"
        )
        hass.states.async_remove(old)
        displays.tell_waiting(hall)
        if moment == "before":
            await send(hass, dashboard)
        assert await panel.latest(hall) == ("queued", None)

        displays.clock.tick(60)
        displays.queue(hall, "of another sender")
        assert await panel.latest(hall) == ("dropped", "replaced")

    async def test_without_the_entities_the_time_of_the_call_tells(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        for kind in ("binary_sensor", "image"):
            displays.remove_entity(hall, kind)
        displays.asleep.add(hall)
        displays.gate = asyncio.Event()
        dashboard = await save(hass, "X", hall)
        sender = hass.async_create_task(send(hass, dashboard))
        await displays.started.get()
        displays.clock.tick(20)
        displays.gate.set()
        await sender

        other = Waiting("other", (NOW - timedelta(hours=1)).timestamp(), 0)
        displays.fire(DELIVERED, hall, other)
        assert await panel.latest(hall) == ("queued", None)

        displays.wake(hall)
        assert await panel.latest(hall) == ("delivered", None)

    @pytest.mark.parametrize("tells", ["sensor", "image", "nothing"])
    async def test_a_picture_of_another_sender_queued_during_the_call(
        self, displays: SleepingDisplays, hall: str, panel: Panel, tells: str
    ) -> None:
        """If only the time of the call tells, its picture may be taken for Studio's."""
        hass = displays.hass
        if tells != "sensor":
            displays.remove_entity(hall, "binary_sensor")
        displays.image_tells = tells != "nothing"
        displays.tell_waiting(hall)
        displays.asleep.add(hall)
        displays.gate = asyncio.Event()
        dashboard = await save(hass, "X", hall)
        sender = hass.async_create_task(send(hass, dashboard))
        await displays.started.get()
        displays.clock.tick(10)
        other = displays.queue(hall, "other")
        displays.clock.tick(10)
        displays.gate.set()
        await sender

        displays.fire(DELIVERED, hall, other)

        believed = "delivered" if tells == "nothing" else "queued"
        assert await panel.latest(hall) == (believed, None)
        # Whatever Studio believes, it must not skip the picture.
        displays.gate = None
        assert await status(hass, dashboard) == "queued"

    async def test_the_sensor_shows_another_picture_than_the_answer(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        dashboard = await save(hass, "X", hall)
        displays.queue(hall, "other")
        later = (NOW + A_DAY + timedelta(seconds=1)).isoformat()
        displays.answer = {"status": "queued", "expires_at": later}
        await send(hass, dashboard)

        displays.wake(hall)

        displays.answer = None
        assert await status(hass, dashboard) == "delivered"

    async def test_without_an_image_entity_its_arrival_skips_nothing(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        """Nothing would tell of the next picture of another sender."""
        displays.remove_entity(hall, "image")
        displays.asleep.add(hall)
        dashboard = await save(hass, "X", hall)
        await send(hass, dashboard)

        displays.wake(hall)

        assert await panel.latest(hall) == ("delivered", None)
        assert await status(hass, dashboard) == "delivered"

    async def test_two_pictures_queued_within_a_millisecond(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        displays.asleep.add(hall)
        await send(hass, await save(hass, "X", hall))
        moment = displays.waiting[hall].queued_at - 0.0005

        displays.fire(DELIVERED, hall, Waiting("other", moment, 0))

        assert await panel.latest(hall) == ("queued", None)

    @pytest.mark.parametrize("event", [DELIVERED, EXPIRED])
    async def test_an_event_that_comes_before_the_answer(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        event: str,
    ) -> None:
        displays.gate = asyncio.Event()
        sender = hass.async_create_task(send(hass, await save(hass, "X", hall)))
        await displays.started.get()
        slot = Waiting("X", NOW.timestamp(), (NOW + A_DAY).timestamp())
        displays.fire(event, hall, slot)
        displays.answer = {"status": "queued", "expires_at": iso(slot.expires_at)}
        displays.gate.set()
        await sender

        assert await panel.latest(hall) == (
            ("delivered", None) if event == DELIVERED else ("dropped", "not_delivered")
        )

    @pytest.mark.parametrize(
        "data",
        [
            {},
            {"device_id": None, "queued_at": 1.0},
            {"device_id": "HALL"},
            {"device_id": "HALL", "queued_at": "now"},
            {"device_id": "HALL", "queued_at": 1e300},
            {"device_id": "unknown", "queued_at": NOW.timestamp()},
        ],
    )
    @pytest.mark.usefixtures("x")
    async def test_an_event_that_says_too_little_ends_nothing(
        self, hass: HomeAssistant, hall: str, panel: Panel, data: dict[str, Any]
    ) -> None:
        data = {key: hall if value == "HALL" else value for key, value in data.items()}

        hass.bus.async_fire(DELIVERED, data)

        assert await panel.latest(hall) == ("queued", None)

    @pytest.mark.usefixtures("x")
    async def test_no_news_after_the_time_is_over(
        self, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        await move(displays, NOW + A_DAY + timedelta(seconds=59))
        assert await panel.latest(hall) == ("queued", None)

        await move(displays, NOW + A_DAY + timedelta(seconds=62))
        assert await panel.latest(hall) == ("unconfirmed", None)
        assert (await panel.state(hall))["waiting"] == []

        # Too late: Studio has said that nobody can tell.
        displays.wake(hall)
        assert await panel.latest(hall) == ("unconfirmed", None)

    async def test_a_transfer_that_runs_as_the_time_is_over_can_still_arrive(
        self, displays: SleepingDisplays, hall: str, x: str, panel: Panel
    ) -> None:
        slot = displays.waiting[hall]
        displays.clock.move_to(NOW + A_DAY)
        displays.drop(hall)
        displays.clock.tick(30)
        displays.wake(hall, slot)

        assert await panel.latest(hall) == ("dropped", "expired")
        assert await status(displays.hass, x) == "delivered"

    async def test_a_failure_in_looking_after_it_disturbs_no_send(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        def fail(*_arguments: Any) -> None:
            raise ValueError("odd")

        hass.data[DOMAIN].sent_pictures.async_listen(fail)

        assert await status(hass, await save(hass, "X", hall)) == "delivered"
        assert "Could not tell of a sent picture" in caplog.text
        assert displays.uploads == [hall]


class TestSeveralPictures:
    async def pair(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> tuple[str, str]:
        """Two dashboards. The picture of the first waits."""
        x, y = await save(hass, "X", hall), await save(hass, "Y", hall)
        displays.asleep.add(hall)
        await send(hass, x)
        return x, y

    @pytest.mark.parametrize("tells", [True, False])
    async def test_a_newer_one_that_is_queued_takes_the_place(
        self, displays: SleepingDisplays, hall: str, panel: Panel, *, tells: bool
    ) -> None:
        hass = displays.hass
        ended = []
        hass.data[DOMAIN].sent_pictures.async_listen(
            lambda picture, _: ended.append((picture.dashboard_name, picture.reason))
        )
        if not tells:
            displays.remove_entity(hall, "binary_sensor")
            displays.image_tells = False
            displays.tell_waiting(hall)
        _x, y = await self.pair(hass, displays, hall)
        older = displays.waiting[hall]
        displays.clock.tick(60)

        assert await status(hass, y) == "queued"

        assert ("X", "replaced") in ended
        [waiting] = (await panel.state(hall))["waiting"]
        assert waiting["dashboardId"] == y

        displays.fire(EXPIRED, hall, older)
        assert await panel.latest(hall) == ("queued", None)
        displays.wake(hall)
        assert await panel.latest(hall) == ("delivered", None)
        # If no entity tells, the picture was found by the time of the call only.
        assert await status(hass, y) == ("unchanged" if tells else "delivered")

    async def test_a_newer_one_that_gets_through_leaves_it_waiting(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
    ) -> None:
        """OpenDisplay 4.3 then shows the old picture. Studio notices that."""
        x, y = await self.pair(hass, displays, hall)
        displays.asleep.clear()
        displays.clock.tick(60)

        assert await status(hass, y) == "delivered"
        state = await panel.state(hall)
        assert (state["latest"]["dashboardId"], state["latest"]["status"]) == (
            y,
            "delivered",
        )
        assert [upload["dashboardId"] for upload in state["waiting"]] == [x]
        # While it waits, no picture is skipped.
        assert await status(hass, y) == "delivered"

        displays.wake(hall)
        assert (await panel.state(hall))["waiting"] == []
        assert await status(hass, y) == "delivered"
        assert await status(hass, y) == "unchanged"
        assert await status(hass, x) == "delivered"

    @pytest.mark.parametrize("problem", ["superseded", "error"])
    async def test_a_newer_one_that_fails_leaves_it_waiting(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        problem: str,
    ) -> None:
        x, y = await self.pair(hass, displays, hall)
        if problem == "error":
            displays.error = upload_failed()
        else:
            displays.answer = {"status": problem, "expires_at": None}
        with suppress(HomeAssistantError):
            await send(hass, y)

        [waiting] = (await panel.state(hall))["waiting"]
        assert waiting["dashboardId"] == x

        # It is on the display now, but Y may have been there in between.
        displays.error = displays.answer = None
        displays.wake(hall)
        assert await status(hass, x) == "delivered"

    @pytest.mark.parametrize("end", ["arrived", "expired", "replaced", "lost"])
    async def test_the_page_hears_how_the_older_one_ended(
        self, displays: SleepingDisplays, hall: str, panel: Panel, end: str
    ) -> None:
        """The newest picture is another one by then, so `latest` cannot say it."""
        hass = displays.hass
        x, y = await self.pair(hass, displays, hall)
        displays.asleep.clear()
        displays.clock.tick(60)
        await send(hass, y)
        await panel.subscribe(hall)
        assert (await panel.next())["ended"] is None

        if end == "arrived":
            displays.wake(hall)
        elif end == "expired":
            displays.clock.move_to(NOW + A_DAY)
            displays.drop(hall)
        elif end == "replaced":
            displays.queue(hall, "of another sender")
        else:
            entry = entry_of(hass, hall)
            await hass.config_entries.async_unload(entry.entry_id)

        [message] = await panel.heard()
        ended = message["ended"]
        assert (ended["dashboardId"], ended["status"], ended.get("reason")) == (
            (x, "delivered", None) if end == "arrived" else (x, "dropped", end)
        )
        assert message["latest"]["dashboardId"] == y
        assert message["waiting"] == []

    async def test_one_of_two_uploads_at_once_is_queued_and_arrives_first(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        """The other can still fail halfway, and leave anything on the display."""
        x = await save(hass, "X", hall)
        sent_pictures = hass.data[DOMAIN].sent_pictures
        other = sent_pictures.start(hall, "other", "", devices.Drawing(b"", "", {}), 0)
        displays.asleep.add(hall)
        await send(hass, x)

        displays.wake(hall)
        assert await status(hass, x) == "delivered"
        other.error = upload_failed()
        sent_pictures.finish(other, ("some time",), has_arrived=False)

        assert await status(hass, x) == "delivered"
        assert await status(hass, x) == "unchanged"

    async def test_the_picture_before_it_goes_out_again(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
    ) -> None:
        """X is shown and Y waits. A repeat of X must replace Y."""
        x, y = await save(hass, "X", hall), await save(hass, "Y", hall)
        await send(hass, x)
        displays.asleep.add(hall)
        await send(hass, y)

        assert await status(hass, x) == "queued"
        displays.clock.tick(1)
        assert await status(hass, x) == "queued"
        displays.drop(hall)
        displays.asleep.clear()
        assert await status(hass, x) == "delivered"
        assert await status(hass, x) == "unchanged"

    async def test_one_is_being_sent_while_another_takes_the_place(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
    ) -> None:
        """Until Y has its answer, the picture that waits now may be Y itself."""
        x, y = await self.pair(hass, displays, hall)
        displays.asleep.clear()
        displays.gate = asyncio.Event()
        displays.started = asyncio.Queue()
        sender = hass.async_create_task(send(hass, y))
        await displays.started.get()
        displays.clock.tick(5)
        displays.queue(hall, "of another sender")
        [waiting] = (await panel.state(hall))["waiting"]
        assert waiting["dashboardId"] == x

        displays.gate.set()
        await sender

        assert (await panel.state(hall))["waiting"] == []


class TestAnotherSender:
    @pytest.fixture
    async def x(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> str:
        displays.asleep.add(hall)
        dashboard = await save(hass, "X", hall)
        await send(hass, dashboard)
        return dashboard

    @pytest.mark.usefixtures("x")
    async def test_its_picture_takes_the_place(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
    ) -> None:
        displays.clock.tick(1)
        await outside(hass, hall)

        assert await panel.latest(hall) == ("dropped", "replaced")
        displays.wake(hall)
        assert await panel.latest(hall) == ("dropped", "replaced")

    async def test_its_picture_gets_through_and_that_of_studio_later(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        x: str,
        panel: Panel,
    ) -> None:
        displays.asleep.clear()
        displays.clock.tick(1)
        await outside(hass, hall)
        assert await panel.latest(hall) == ("queued", None)

        displays.wake(hall)
        assert await panel.latest(hall) == ("delivered", None)
        # Studio cannot know that nothing came after it.
        assert await status(hass, x) == "delivered"

    @pytest.mark.parametrize("arrives", [True, False])
    async def test_its_waiting_picture_ends_no_upload(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        *,
        arrives: bool,
    ) -> None:
        displays.asleep.add(hall)
        await outside(hass, hall)
        displays.asleep.clear()
        # Only the waiting picture matters then, and no longer the call itself.
        displays.clock.tick(timedelta(minutes=5))
        x = await save(hass, "X", hall)
        # While any picture waits, no picture is skipped.
        assert await status(hass, x) == "delivered"
        assert await status(hass, x) == "delivered"
        assert await panel.latest(hall) == ("delivered", None)

        (displays.wake if arrives else displays.drop)(hall)

        assert await panel.latest(hall) == ("delivered", None)
        assert await status(hass, x) == "delivered"
        assert await status(hass, x) == "unchanged"

    @pytest.mark.parametrize("has_sensor", [True, False])
    @pytest.mark.parametrize("studio_first", [True, False])
    async def test_a_picture_queued_while_another_is_on_its_way(
        self,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        *,
        studio_first: bool,
        has_sensor: bool,
    ) -> None:
        """OpenDisplay 4.3 throws the newer one away without a word."""
        hass = displays.hass
        if not has_sensor:
            displays.remove_entity(hall, "binary_sensor")
        displays.asleep.add(hall)
        x = await save(hass, "X", hall)
        await (send(hass, x) if studio_first else outside(hass, hall))
        on_its_way = displays.waiting[hall]
        displays.clock.tick(5)
        await (outside(hass, hall) if studio_first else send(hass, x))

        displays.wake(hall, on_its_way)

        reason = "replaced" if studio_first else "lost"
        assert await panel.latest(hall) == ("dropped", reason)
        assert await status(hass, x) == "delivered"

    @pytest.mark.parametrize(("minutes", "expected"), [(4, "queued"), (5, "unchanged")])
    async def test_a_slow_call_may_land_after_a_waiting_picture(
        self, displays: SleepingDisplays, hall: str, minutes: int, expected: str
    ) -> None:
        """It began before the picture of Studio, and its end may never be told."""
        hass = displays.hass
        hass.services.async_register("opendisplay", "drawcustom", lambda _call: None)
        await hass.services.async_call("opendisplay", "drawcustom", {"device_id": hall})
        displays.asleep.add(hall)
        x = await save(hass, "X", hall)
        await send(hass, x)
        displays.clock.tick(timedelta(minutes=minutes))
        displays.wake(hall)
        displays.asleep.add(hall)

        assert await status(hass, x) == expected

    async def test_an_unknown_picture_that_arrives_makes_the_display_uncertain(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        """Only the event tells, for example of a picture that Studio gave up."""
        x = await save(hass, "X", hall)
        await send(hass, x)
        long_ago = Waiting("other", 1.0, 2.0)

        displays.fire(EXPIRED, hall, long_ago)
        assert await status(hass, x) == "unchanged"
        displays.fire(DELIVERED, hall, long_ago)
        assert await status(hass, x) == "delivered"

    async def test_an_unknown_picture_that_arrives_during_an_upload(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        x = await save(hass, "X", hall)
        displays.gate = asyncio.Event()
        sender = hass.async_create_task(send(hass, x))
        await displays.started.get()
        displays.fire(DELIVERED, hall, Waiting("other", 1.0, 2.0))
        displays.gate.set()
        await sender

        assert await status(hass, x) == "delivered"
        assert await status(hass, x) == "unchanged"


class TestOpenDisplayForgets:
    @pytest.fixture(autouse=True)
    async def x(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str
    ) -> None:
        displays.asleep.add(hall)
        await send(hass, await save(hass, "X", hall))

    @pytest.mark.parametrize("change", ["async_unload", "async_reload", "async_remove"])
    @pytest.mark.parametrize("has_entities", [True, False])
    async def test_the_display_is_unloaded(
        self,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        change: str,
        *,
        has_entities: bool,
    ) -> None:
        hass = displays.hass
        if not has_entities:
            displays.remove_entity(hall, "binary_sensor")
            displays.remove_entity(hall, "image")

        await getattr(hass.config_entries, change)(entry_of(hass, hall).entry_id)

        assert await panel.latest(hall) == ("dropped", "lost")
        assert (await panel.state(hall))["waiting"] == []

    @pytest.mark.parametrize("state", ["off", "unavailable"])
    async def test_the_sensor_says_that_nothing_waits(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
        state: str,
    ) -> None:
        hass.states.async_set(displays.entity(hall, "binary_sensor"), state)

        assert await panel.latest(hall) == ("dropped", "lost")

    @pytest.mark.usefixtures("displays")
    async def test_the_device_alone_is_removed(
        self, hass: HomeAssistant, hall: str, panel: Panel
    ) -> None:
        """Nothing of OpenDisplay tells, and here no entity changes either."""
        dr.async_get(hass).async_remove_device(hall)

        assert await panel.latest(hall) == ("dropped", "lost")

    async def test_another_entry_changes(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        await displays.load(kitchen)
        await hass.config_entries.async_unload(entry_of(hass, kitchen).entry_id)

        assert await panel.latest(hall) == ("queued", None)


async def test_a_display_that_is_loaded_again_during_the_call(
    hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
) -> None:
    """The upload fails, and the page hears the same as whoever sent it."""
    displays.gate = asyncio.Event()
    sender = hass.async_create_task(send(hass, await save(hass, "X", hall)))
    await displays.started.get()
    await hass.config_entries.async_reload(entry_of(hass, hall).entry_id)

    with pytest.raises(HomeAssistantError, match="reloaded"):
        await sender
    assert await panel.latest(hall) == ("failed", None)


async def test_a_new_start_knows_nothing_and_no_file_is_written(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    displays: SleepingDisplays,
    hall: str,
    panel: Panel,
) -> None:
    displays.asleep.add(hall)
    dashboard = await save(hass, "X", hall)
    stored = deepcopy(hass_storage)
    await send(hass, dashboard)
    await hass.async_block_till_done()
    assert hass_storage == stored

    hass.data[DOMAIN].sent_pictures = SentPictures()

    assert await panel.state(hall) == {"latest": None, "waiting": [], "ended": None}


async def test_nothing_is_left_once_a_picture_has_arrived(
    hass: HomeAssistant,
    displays: SleepingDisplays,
    hall: str,
) -> None:
    heard = []
    displays.asleep.add(hall)
    await send(hass, await save(hass, "X", hall))
    [upload] = hass.data[DOMAIN].sent_pictures.waiting(hall)
    stopped = []

    def recorded(name: str) -> Callable[[], None]:
        stop = getattr(upload, name)

        def record() -> None:
            stop()
            stopped.append(name)

        return record

    upload.cancel_timer = recorded("cancel_timer")
    upload.stop_tracking = recorded("stop_tracking")
    displays.wake(hall)
    assert stopped == ["cancel_timer", "stop_tracking"]
    assert upload.loaded is None

    hass.data[DOMAIN].sent_pictures.async_listen(lambda *told: heard.append(told))
    hass.states.async_set(displays.entity(hall, "binary_sensor"), "unavailable")
    await move(displays, NOW + 2 * A_DAY)

    assert not heard
    assert upload.status == "delivered"


async def test_whoever_sends_a_card_learns_what_became_of_it(
    hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
) -> None:
    displays.asleep.add(hall)

    upload = await devices.async_send_to_device(hass, hall, b"card")

    assert upload.status == "queued"
    [waiting] = (await panel.state(hall))["waiting"]
    assert (waiting["dashboardId"], waiting["dashboardName"]) == ("", "")
    displays.wake(hall)
    assert upload.status == "delivered"


class TestThePanel:
    async def test_the_answer_to_a_send_has_the_status(
        self, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        displays.asleep.add(hall)

        response = await panel.call("send_to_device", dashboard=design(deviceId=hall))

        assert response["result"] == {
            "sourcePrompts": [],
            "delivery": {
                "uploadId": 1,
                "dashboardId": "",
                "dashboardName": "Hall view",
                "status": "queued",
                "expiresAt": (NOW + A_DAY).isoformat(),
            },
            "isReplaced": False,
        }

    async def test_an_open_page_hears_of_each_change(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        hall: str,
        panel: Panel,
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        await displays.load(kitchen)
        x, y = await save(hass, "X", hall), await save(hass, "Y", hall)
        await panel.subscribe(hall)
        nothing = {"latest": None, "waiting": [], "ended": None}
        assert await panel.next() == nothing
        # Nothing about another display comes here.
        await devices.async_send_to_device(hass, kitchen, b"card")

        displays.asleep.add(hall)
        await send(hass, x)
        displays.clock.tick(1)
        await send(hass, y)
        displays.wake(hall)

        heard = []
        for state in await panel.heard():
            latest = state["latest"]
            waiting = [upload["dashboardName"] for upload in state["waiting"]]
            ended = state["ended"] and state["ended"]["dashboardName"]
            heard.append((latest["dashboardName"], latest["status"], waiting, ended))
        assert heard == [
            ("X", "sending", [], None),
            ("X", "queued", ["X"], None),
            ("Y", "sending", ["X"], None),
            ("Y", "queued", ["Y"], "X"),
            ("Y", "delivered", [], "Y"),
        ]

    async def test_a_page_that_is_closed_hears_nothing_more(
        self, hass: HomeAssistant, displays: SleepingDisplays, hall: str, panel: Panel
    ) -> None:
        subscription = await panel.subscribe(hall)
        await panel.next()
        await panel.unsubscribe(subscription)

        await send(hass, await save(hass, "X", hall))

        # The next message answers the next command.
        assert (await panel.call("list_devices"))["success"]
        assert displays.uploads == [hall]

    @pytest.mark.usefixtures("started")
    async def test_only_administrators_may_listen(
        self,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
        hass_read_only_access_token: str,
        hall: str,
    ) -> None:
        panel = Panel(await hass_ws_client(access_token=hass_read_only_access_token))

        answer = await panel.call("subscribe_delivery", device_id=hall)

        assert answer["error"]["code"] == "unauthorized"


class TestAPictureOfNoDashboard:
    """The card of `send_orientation_card` is told like any other picture."""

    CARD = "send_orientation_card"
    NO_DASHBOARD: ClassVar = {"dashboardId": "", "dashboardName": ""}

    @pytest.mark.parametrize("arrives", [True, False])
    async def test_the_panel_hears_that_it_waits_and_how_that_ends(
        self,
        hass: HomeAssistant,
        displays: SleepingDisplays,
        panel: Panel,
        hall: str,
        *,
        arrives: bool,
    ) -> None:
        displays.asleep.add(hall)
        assert (await panel.call(self.CARD, device_id=hall))["success"]
        await panel.subscribe(hall)
        state = await panel.next()

        assert (
            state["latest"].items()
            >= {
                **self.NO_DASHBOARD,
                "status": "queued",
                "expiresAt": (NOW + A_DAY).isoformat(),
            }.items()
        )
        assert state["waiting"] == [state["latest"]]

        if arrives:
            displays.wake(hall)
            told = {"status": "delivered"}
        else:
            displays.drop(hall)
            told = {"status": "dropped", "reason": "not_delivered"}
        await hass.async_block_till_done()
        ended = (await panel.heard())[-1]

        assert ended["ended"].items() >= {**self.NO_DASHBOARD, **told}.items()
        assert ended["ended"] == ended["latest"]
        assert ended["waiting"] == []

    async def test_one_that_arrives_at_once_is_the_latest(
        self, displays: SleepingDisplays, panel: Panel, hall: str
    ) -> None:
        assert (await panel.call(self.CARD, device_id=hall))["success"]

        state = await panel.state(hall)

        assert displays.uploads == [hall]
        expected = {**self.NO_DASHBOARD, "status": "delivered"}
        assert state["latest"].items() >= expected.items()
        assert state["waiting"] == []

    async def test_a_dashboard_that_waited_goes_out_again_after_it(
        self, hass: HomeAssistant, displays: SleepingDisplays, panel: Panel, hall: str
    ) -> None:
        displays.asleep.add(hall)
        dashboard = await save(hass, "X", hall)
        assert await status(hass, dashboard) == "queued"

        assert (await panel.call(self.CARD, device_id=hall))["success"]
        [card] = (await panel.state(hall))["waiting"]
        assert card.items() >= self.NO_DASHBOARD.items()

        assert await status(hass, dashboard) == "queued"
        [waiting] = (await panel.state(hall))["waiting"]
        assert waiting["dashboardId"] == dashboard
        assert displays.uploads == [hall] * 3
