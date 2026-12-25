"""The command `send_to_displays` sends the open dashboard to the chosen displays."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from typing import TYPE_CHECKING, Any, override

import pytest
from homeassistant.core import Context
from homeassistant.util import dt as dt_util
from PIL import ImageChops

from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.sending import (
    SendRequest,
    async_send_dashboard,
)

from .test_display_margins import black_dashboard, hide
from .test_preview_sending import as_picture
from .test_send_dashboard import SMALL, Uploads, add_display, design, save, send
from .test_send_dashboard import upload_error as upload_failed
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]


class MixedUploads(Uploads):
    """Stands in for OpenDisplay from HACS with displays that answer differently."""

    def __init__(self, hass: HomeAssistant) -> None:
        super().__init__(hass, "delivered")
        self.answers: dict[str, ServiceResponse] = {}
        # An upload to one of these lasts until its event is set.
        self.held: dict[str, asyncio.Event] = {}
        self._begun: asyncio.Queue[str] = asyncio.Queue()

    async def next_begun(self) -> str:
        return await asyncio.wait_for(self._begun.get(), 5)

    @override
    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        device_id = call.data["device_id"]
        answer = await super()._upload(call)
        self._begun.put_nowait(device_id)
        if device_id in self.held:
            await self.held[device_id].wait()
        return self.answers.get(device_id, answer)


@pytest.fixture
def uploads(hass: HomeAssistant, action: None) -> Uploads:
    return Uploads(hass)


def results_of(response: dict[str, Any]) -> dict[str, Any]:
    """Return the result of each display by its ID, in the order of the answer."""
    assert response["success"], response
    return {result["deviceId"]: result for result in response["result"]["results"]}


def statuses_of(response: dict[str, Any]) -> dict[str, str]:
    return {
        device_id: result["delivery"]["status"]
        for device_id, result in results_of(response).items()
    }


@pytest.mark.parametrize("status", [None, "delivered"])
@pytest.mark.usefixtures("action")
async def test_an_unsaved_draft_goes_to_each_display_with_one_drawing(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    renders: list[str],
    call: Call,
    status: str | None,
) -> None:
    uploads = Uploads(hass, status)
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    stored = await save(studio, deviceId=hall)
    draft = {**stored, "name": "Not saved", "status": "draft"}

    response = await call(
        "send_to_displays", dashboard=draft, device_ids=[kitchen, hall, kitchen]
    )

    shown = status or "unconfirmed"
    assert statuses_of(response) == {kitchen: shown, hall: shown}
    assert list(results_of(response)) == [kitchen, hall]
    for result in results_of(response).values():
        assert result["isReplaced"] is False
        assert "error" not in result
        assert result["delivery"]["dashboardId"] == stored["id"]
        assert result["delivery"]["dashboardName"] == "Not saved"
    assert response["result"]["sourcePrompts"] == []
    assert uploads.displays == [kitchen, hall]
    assert uploads.pictures[kitchen] == uploads.pictures[hall]
    assert renders == ["Not saved"]
    assert studio.dashboards.list() == [stored]


async def test_it_goes_out_again_and_the_log_names_the_person(
    hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads, call: Call
) -> None:
    """The dashboard needs no display of its own."""
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    dashboard = design()

    for _ in range(2):
        await call("send_to_displays", dashboard=dashboard, device_ids=[hall, kitchen])

    assert uploads.displays == [hall, kitchen] * 2
    for device_id in (hall, kitchen):
        [latest, *_] = studio.send_log.sends(device_id)
        assert latest.cause.kind == "person"


async def test_displays_that_cannot_get_it_do_not_stop_the_others(
    hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads, call: Call
) -> None:
    hall = add_display(hass, "Hall")
    small = add_display(hass, "Small", SMALL)
    away = add_display(hass, "Away", loaded=False)
    chosen = [small, away, "gone", hall]

    response = await call("send_to_displays", dashboard=design(), device_ids=chosen)

    results = results_of(response)
    assert list(results) == chosen
    assert uploads.displays == [hall]
    assert results[hall]["delivery"]["status"] == "unconfirmed"
    assert "296 x 128" in results[small]["error"]
    assert "Away" in results[away]["error"]
    assert "gone" in results["gone"]["error"]
    assert "delivery" not in results[small]
    [refused] = studio.send_log.sends(small)
    assert (refused.cause.kind, refused.reason) == ("person", "display_size")


@pytest.mark.parametrize("failing", [1, 2])
async def test_it_asks_for_sources_only_where_the_picture_got(
    hass: HomeAssistant, uploads: Uploads, call: Call, failing: int
) -> None:
    displays = [add_display(hass, "Hall"), add_display(hass, "Kitchen")]
    for device_id in displays[:failing]:
        uploads.errors[device_id] = upload_failed()
    agenda = {**widget_item("agenda"), "name": "Family"}
    dashboard = {**design(), "items": [agenda]}

    response = await call("send_to_displays", dashboard=dashboard, device_ids=displays)

    assert len(results_of(response)) == 2
    asked = response["result"]["sourcePrompts"]
    assert asked == ([] if failing == 2 else ["Family"])


async def test_nothing_is_drawn_when_no_display_can_get_it(
    hass: HomeAssistant, uploads: Uploads, renders: list[str], call: Call
) -> None:
    small = add_display(hass, "Small", SMALL)

    response = await call("send_to_displays", dashboard=design(), device_ids=[small])

    assert "error" in results_of(response)[small]
    assert response["result"]["sourcePrompts"] == []
    assert (uploads.displays, renders) == ([], [])


async def test_the_own_display_gets_it_whatever_its_size(
    hass: HomeAssistant, uploads: Uploads, call: Call
) -> None:
    small, hall = add_display(hass, "Small", SMALL), add_display(hass, "Hall")

    response = await call(
        "send_to_displays", dashboard=design(deviceId=small), device_ids=[small, hall]
    )

    assert uploads.displays == [small, hall]
    assert set(statuses_of(response).values()) == {"unconfirmed"}


@pytest.mark.usefixtures("action")
async def test_every_display_has_its_own_result(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
) -> None:
    uploads = MixedUploads(hass)
    names = ("Awake", "Asleep", "Silent", "Broken", "Taken")
    awake, asleep, silent, broken, taken = [add_display(hass, name) for name in names]
    until = (dt_util.utcnow() + timedelta(hours=24)).isoformat()
    uploads.answers[asleep] = {"status": "queued", "expires_at": until}
    uploads.answers[silent] = {}
    uploads.errors[broken] = upload_failed()
    uploads.held[awake] = asyncio.Event()

    sending = hass.async_create_task(
        call(
            "send_to_displays",
            dashboard=design(),
            device_ids=[awake, asleep, silent, broken, taken],
        )
    )
    assert await uploads.next_begun() == awake
    # Somebody else sends to one that has not got its picture yet.
    other = SendRequest("person", force=True, context=Context())
    await async_send_dashboard(hass, await save(studio, "Other"), [taken], other)
    uploads.held[awake].set()
    results = results_of(await sending)

    assert results[awake]["delivery"]["status"] == "delivered"
    assert results[asleep]["delivery"]["status"] == "queued"
    assert results[asleep]["delivery"]["expiresAt"] == until
    assert results[silent]["delivery"]["status"] == "unconfirmed"
    assert "Broken" in results[broken]["error"]
    assert results[taken]["isReplaced"] is True
    assert results[taken]["delivery"]["dashboardName"] == "Other"
    assert uploads.displays.count(taken) == 1


@pytest.mark.parametrize("rotation", [0, 90])
async def test_each_display_gets_the_picture_beside_its_own_frame(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    uploads: Uploads,
    call: Call,
    rotation: int,
) -> None:
    linked, plain, framed = (
        add_display(hass, name) for name in ("Hall", "Plain", "Framed")
    )
    await hide(studio, linked, top=60)
    await hide(studio, framed, left=80)
    dashboard = black_dashboard(rotation, deviceId=linked)

    await call("send_to_displays", dashboard=dashboard, device_ids=[plain, framed])

    def black_part(device_id: str) -> tuple[int, int, int, int] | None:
        return ImageChops.invert(as_picture(uploads.pictures[device_id])).getbbox()

    assert uploads.displays == [plain, framed]
    assert black_part(plain) == (0, 0, 800, 480)
    # The free 720 pixels of the width hold it 432 pixels high, in the middle.
    assert black_part(framed) == (80, 24, 800, 456)


@pytest.mark.usefixtures("action")
async def test_an_automation_waits_until_the_last_display_has_it(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call
) -> None:
    uploads = MixedUploads(hass)
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    other = await save(studio, "Other")
    uploads.held[hall] = asyncio.Event()
    sending = hass.async_create_task(
        call("send_to_displays", dashboard=design(), device_ids=[hall, kitchen])
    )
    assert await uploads.next_begun() == hall

    answer = await send(hass, other["id"], kitchen)
    uploads.held[hall].set()

    assert answer["results"][kitchen]["status"] == "waiting"
    assert set(statuses_of(await sending).values()) == {"delivered"}
    assert uploads.displays[:2] == [hall, kitchen]


@pytest.mark.parametrize("minutes", [None, 60])
@pytest.mark.usefixtures("action")
async def test_a_paused_display_gets_what_a_person_sends_like_the_others(
    hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call, minutes: int | None
) -> None:
    uploads = Uploads(hass, "delivered")
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    stored = await save(studio)
    await studio.pauses.async_pause(hall, "Hall", minutes)
    pause = studio.pauses.current(hall)

    response = await call(
        "send_to_displays", dashboard=stored, device_ids=[hall, kitchen]
    )

    assert statuses_of(response) == {hall: "delivered", kitchen: "delivered"}
    assert uploads.displays == [hall, kitchen]
    for device_id in (hall, kitchen):
        [logged] = studio.send_log.sends(device_id)
        assert (logged.cause.kind, logged.result) == ("person", "delivered")
    # The pause goes on, so an automation still gets nothing to the display.
    assert pause is not None
    assert studio.pauses.current(hall) == pause
    answer = await send(hass, stored["id"], hall)
    assert answer["results"][hall]["status"] == "paused"
    assert uploads.displays == [hall, kitchen]


async def test_a_dashboard_that_cannot_be_sent_at_all_is_an_error(
    hass: HomeAssistant,
    uploads: Uploads,
    call: Call,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    hall = add_display(hass, "Hall")

    async def fail(*_: Any, **__: Any) -> None:
        raise OdlRenderError("See https://example.com/secret")

    invalid = {**design(), "items": "none"}
    answers = [
        await call("send_to_displays", dashboard=invalid, device_ids=[hall]),
        await call("send_to_displays", dashboard=design(), device_ids=[]),
    ]
    monkeypatch.setattr(
        "custom_components.opendisplay_studio.sending.async_render_for_displays", fail
    )
    answers.append(
        await call("send_to_displays", dashboard=design(), device_ids=[hall])
    )

    codes = [answer["error"]["code"] for answer in answers]
    assert codes == ["invalid_dashboard", "invalid_format", "render_failed"]
    assert "example.com" not in answers[-1]["error"]["message"]
    assert uploads.displays == []


async def test_only_an_admin_may(
    hass: HomeAssistant,
    uploads: Uploads,
    hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    hass_read_only_access_token: str,
) -> None:
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id(
        {
            "type": "opendisplay_studio/send_to_displays",
            "dashboard": design(),
            "device_ids": [add_display(hass, "Hall")],
        }
    )

    assert (await client.receive_json())["error"]["code"] == "unauthorized"
    assert uploads.displays == []
