"""The action `opendisplay_studio.send_dashboard` sends Ready dashboards to displays."""

from __future__ import annotations

import asyncio
import contextlib
import gc
import json
from copy import deepcopy
from io import BytesIO
from traceback import format_exception
from types import SimpleNamespace
from typing import TYPE_CHECKING, Any, override

import pytest
import voluptuous as vol
from homeassistant.components.media_source import MediaSourceItem, Unresolvable
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import Context, CoreState, SupportsResponse
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.service import async_get_all_descriptions
from homeassistant.util.yaml import load_yaml_dict
from PIL import Image
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    MockModule,
    mock_integration,
    mock_platform,
)

from custom_components.opendisplay_studio import dashboards, sending
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.media_source import (
    OpenDisplayStudioMediaSource,
)
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.send_action import SERVICES_FILE
from custom_components.opendisplay_studio.validation import DashboardValidationError

from .test_devices import ColorScheme, add_device
from .test_items import dashboard as dashboard_with
from .test_items import text
from .test_rotation import SQUARE

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

LANDSCAPE = (800, 480)
PORTRAIT = (480, 800)
SMALL = (296, 128)
UNCONFIRMED = {"status": "unconfirmed"}
# What the display "Bad" is said to have done, and what aiohttp says about a download.
FAILED = 'Sending to the display "Bad" failed:'
SEE_LOG = "The log of Home Assistant says why"
NOT_SENT = f'The picture could not be sent to the display "Bad". {SEE_LOG}'
NOT_READ = (
    'OpenDisplay could not read the picture for the display "Bad" from Home '
    f"Assistant. {SEE_LOG}"
)
DOWNLOAD = (
    "401, message='Unauthorized', url='http://homeassistant.local:8123"
    "/api/opendisplay_studio/render/t0ken.png?authSig=t0ken'"
)


class Uploads:
    """
    Stands in for `opendisplay.upload_image` and keeps what each display got.

    With a `status` it answers as OpenDisplay from HACS does. Home Assistant's own
    integration has no answer.
    """

    def __init__(self, hass: HomeAssistant, status: str | None = None) -> None:
        self.status = status
        self.calls: list[ServiceCall] = []
        self.pictures: dict[str, bytes] = {}
        self.errors: dict[str, Exception] = {}
        hass.services.async_register(
            "opendisplay",
            "upload_image",
            self._upload,
            supports_response=(
                SupportsResponse.NONE if status is None else SupportsResponse.OPTIONAL
            ),
        )

    @property
    def displays(self) -> list[str]:
        return [call.data["device_id"] for call in self.calls]

    async def _upload(self, call: ServiceCall) -> ServiceResponse:
        self.calls.append(call)
        device_id = call.data["device_id"]
        if device_id in self.errors:
            raise self.errors[device_id]
        token = call.data["image"]["media_content_id"].rpartition("sent-")[2]
        self.pictures[device_id] = call.hass.data[DOMAIN].cache.get(token)
        return None if self.status is None else {"status": self.status}


@pytest.fixture
def uploads(hass: HomeAssistant, action: None) -> Uploads:
    return Uploads(hass)


@pytest.fixture
def renders(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """The names of the dashboards that were drawn to be sent."""
    drawn: list[str] = []
    draw = sending.async_render_for_displays

    async def count(hass: HomeAssistant, dashboard: Any, **options: Any) -> Any:
        drawn.append(dashboard["name"])
        return await draw(hass, dashboard, **options)

    monkeypatch.setattr(sending, "async_render_for_displays", count)
    return drawn


def add_display(
    hass: HomeAssistant,
    name: str,
    size: tuple[int, int] = LANDSCAPE,
    *,
    loaded: bool = True,
    turned_by: int = 0,
) -> str:
    """Add an OpenDisplay display and return its device ID."""
    display = (*size, ColorScheme.BWR) if loaded else None
    add_device(hass, name, display, rotation_enum=turned_by)
    entry = hass.config_entries.async_entry_for_domain_unique_id("opendisplay", name)
    assert entry is not None
    [device] = dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)
    return device.id


def design(name: str = "Hall view", **display: Any) -> dict[str, Any]:
    value = dashboard_with([deepcopy(SQUARE)])
    width, height = LANDSCAPE
    value["display"] |= {"width": width, "height": height, **display}
    return {**value, "name": name, "status": "ready"}


async def save(
    studio: OpenDisplayStudioData, name: str = "Hall view", **display: Any
) -> dict[str, Any]:
    return await studio.dashboards.async_create(design(name, **display))


async def send(
    hass: HomeAssistant,
    dashboard_id: str,
    *device_ids: str,
    force: bool = False,
    **options: Any,
) -> dict[str, Any]:
    """Call the action for an automation that keeps the response."""
    data: dict[str, Any] = {"dashboard_id": dashboard_id}
    if force:
        data["force"] = True
    if device_ids:
        data["device_id"] = list(device_ids)
    response = await hass.services.async_call(
        DOMAIN,
        "send_dashboard",
        data,
        blocking=True,
        return_response=True,
        **options,
    )
    assert response is not None
    return dict(response)


async def media_picture(hass: HomeAssistant, dashboard_id: str) -> bytes:
    media = await OpenDisplayStudioMediaSource(hass).async_resolve_media(
        MediaSourceItem(hass, DOMAIN, dashboard_id, None)
    )
    token = media.url.rpartition("/")[2].removesuffix(".png")
    png: bytes = hass.data[DOMAIN].cache.get(token)
    return png


class TestWhereItGoes:
    async def test_without_a_choice_the_dashboards_own_display_gets_it(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        hall = add_display(hass, "Hall")
        add_display(hass, "Kitchen")
        dashboard = await save(studio, deviceId=hall)

        response = await send(hass, dashboard["id"])

        assert uploads.displays == [hall]
        assert uploads.calls[0].data["rotation"] == 0
        assert response["results"] == {hall: UNCONFIRMED}

    async def test_chosen_displays_replace_the_own_one_and_get_one_drawing(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        renders: list[str],
        call: Call,
    ) -> None:
        hall, kitchen, office = (
            add_display(hass, name) for name in ("Hall", "Kitchen", "Office")
        )
        dashboard = await save(studio, deviceId=hall)

        response = await send(hass, dashboard["id"], office, kitchen, office)

        assert uploads.displays == [office, kitchen]
        assert renders == ["Hall view"]
        assert response["results"] == {office: UNCONFIRMED, kitchen: UNCONFIRMED}
        assert (await call("send_to_device", dashboard=dashboard))["success"]
        assert uploads.pictures[office] == uploads.pictures[kitchen]
        assert uploads.pictures[office] == uploads.pictures[hall]
        assert uploads.pictures[office] == await media_picture(hass, dashboard["id"])

    async def test_one_display_needs_no_list_and_no_response_variable(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        dashboard = await save(studio)

        response = await hass.services.async_call(
            DOMAIN,
            "send_dashboard",
            {"dashboard_id": dashboard["id"], "device_id": kitchen},
            blocking=True,
        )

        assert response is None
        assert uploads.displays == [kitchen]

    @pytest.mark.parametrize("as_designed", [False, True])
    @pytest.mark.parametrize("rotation", [0, 90, 180, 270])
    async def test_a_turned_dashboard_fits_by_the_size_it_is_sent_in(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        *,
        rotation: int,
        as_designed: bool,
    ) -> None:
        hall = add_display(hass, "Hall")
        # A portrait panel whose own configuration turns it by a quarter.
        turned = add_display(hass, "Turned", PORTRAIT, turned_by=90)
        width, height = PORTRAIT if rotation in (90, 270) else LANDSCAPE
        dashboard = await save(
            studio,
            width=width,
            height=height,
            rotation=rotation,
            mediaAsDesigned=as_designed,
        )

        await send(hass, dashboard["id"], hall, turned)

        assert uploads.displays == [hall, turned]
        with Image.open(BytesIO(uploads.pictures[hall])) as picture:
            assert picture.size == LANDSCAPE
        plain = await save(studio, width=width, height=height, rotation=rotation)
        assert uploads.pictures[hall] == await media_picture(hass, plain["id"])

    @pytest.mark.usefixtures("unpaced")
    async def test_the_own_display_gets_it_whatever_its_size(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        hall = add_display(hass, "Hall", SMALL)
        dashboard = await save(studio, deviceId=hall)

        await send(hass, dashboard["id"])
        await send(hass, dashboard["id"], hall, force=True)

        assert uploads.displays == [hall, hall]


async def test_other_settings_are_for_the_editor_until_they_are_saved(
    hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads, call: Call
) -> None:
    hall, desk = add_display(hass, "Hall"), add_display(hass, "Desk", SMALL)
    dashboard = await save(studio, deviceId=hall)
    width, height = SMALL
    display = {
        **dashboard["display"],
        "deviceId": desk,
        "width": width,
        "height": height,
    }
    fitted = await call("change_display", dashboard=dashboard, display=display)
    unsaved = {**dashboard, "display": display, **fitted["result"]["content"]}

    assert (await call("preview_sending", dashboard=unsaved))["success"]
    assert (await call("send_to_device", dashboard=unsaved))["success"]
    await send(hass, dashboard["id"])

    assert uploads.displays == [desk, hall]
    for device_id, size in ((desk, SMALL), (hall, LANDSCAPE)):
        with Image.open(BytesIO(uploads.pictures[device_id])) as picture:
            assert picture.size == size


class TestWhoCallsIt:
    async def test_a_user_who_is_no_admin_may_and_the_upload_names_the_cause(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        hass_read_only_user: Any,
    ) -> None:
        hall = add_display(hass, "Hall")
        dashboard = await save(studio, deviceId=hall)
        context = Context(user_id=hass_read_only_user.id)

        await send(hass, dashboard["id"], context=context)

        assert uploads.calls[0].context is context


class TestWrongRequests:
    async def refusal(self, hass: HomeAssistant, *arguments: str) -> str:
        with pytest.raises(ServiceValidationError) as caught:
            await send(hass, *arguments)
        assert caught.value.translation_domain == DOMAIN
        return str(caught.value)

    async def test_an_unknown_dashboard(
        self, hass: HomeAssistant, uploads: Uploads, renders: list[str]
    ) -> None:
        assert "no dashboard with the ID gone" in await self.refusal(hass, "gone")
        assert not uploads.calls
        assert not renders

    async def test_a_name_is_no_id(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        await save(studio)

        assert "no dashboard with the ID" in await self.refusal(hass, "Hall view")
        assert not uploads.calls

    async def test_a_draft_which_the_editor_may_send(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        renders: list[str],
        call: Call,
    ) -> None:
        hall = add_display(hass, "Hall")
        draft = await studio.dashboards.async_create(
            {**design(deviceId=hall), "status": "draft"}
        )

        message = await self.refusal(hass, draft["id"])

        assert '"Hall view" is a Draft' in message
        assert not renders
        assert not uploads.calls
        assert (await call("send_to_device", dashboard=draft))["success"]
        assert uploads.displays == [hall]
        assert studio.dashboards.get(draft["id"]) == draft

    async def test_a_broken_dashboard(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        renders: list[str],
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        dashboard = await save(studio)
        break_dashboard(studio, monkeypatch)

        assert "This dashboard is broken" in await self.refusal(hass, dashboard["id"])
        assert not uploads.calls
        assert not renders

    async def test_no_display_at_all(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        renders: list[str],
    ) -> None:
        dashboard = await save(studio)

        message = await self.refusal(hass, dashboard["id"])

        assert '"Hall view" is not made for a display' in message
        assert not uploads.calls
        assert not renders

    async def test_an_empty_list_never_means_the_own_display(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        renders: list[str],
    ) -> None:
        dashboard = await save(studio, deviceId=add_display(hass, "Hall"))

        with pytest.raises(ServiceValidationError, match="list of displays is empty"):
            await hass.services.async_call(
                DOMAIN,
                "send_dashboard",
                {"dashboard_id": dashboard["id"], "device_id": []},
                blocking=True,
            )

        assert not uploads.calls
        assert not renders

    async def test_a_field_the_action_does_not_have(
        self, hass: HomeAssistant, uploads: Uploads
    ) -> None:
        with pytest.raises(vol.Invalid):
            await hass.services.async_call(
                DOMAIN, "send_dashboard", {"dashboard": "x"}, blocking=True
            )
        assert not uploads.calls


def break_dashboard(
    studio: OpenDisplayStudioData, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Reload the Inklets as after an update that no longer takes the dashboards."""

    def refuse(*_args: Any) -> None:
        raise DashboardValidationError("an option is gone")

    monkeypatch.setattr(dashboards, "validate_dashboard", refuse)
    studio.dashboards.revalidate(studio.widgets)


class TestADisplayWithAProblem:
    @pytest.mark.parametrize(
        "case",
        [
            ("unknown", "no OpenDisplay display with the ID nowhere"),
            ("unloaded", '"Bad" is not available'),
            ("size", '"Bad" needs a picture of 296 x 128 pixels'),
            ("other", "no OpenDisplay display with the ID"),
        ],
    )
    async def test_before_drawing(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        renders: list[str],
        case: tuple[str, str],
    ) -> None:
        problem, message = case
        hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
        if problem == "unknown":
            bad = "nowhere"
        elif problem == "other":
            bad = device_of_another_integration(hass)
        else:
            size = SMALL if problem == "size" else LANDSCAPE
            bad = add_display(hass, "Bad", size, loaded=problem != "unloaded")
        dashboard = await save(studio)

        with pytest.raises(ServiceValidationError, match=message):
            await send(hass, dashboard["id"], bad)
        assert not renders
        assert not uploads.calls

        with pytest.raises(HomeAssistantError, match=message) as caught:
            await send(hass, dashboard["id"], hall, bad, kitchen)
        assert renders == ["Hall view"]
        assert uploads.displays == [hall, kitchen]
        assert "Kitchen" not in str(caught.value)

    async def test_an_upload_that_fails_stops_no_other(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        hall, bad, kitchen = (
            add_display(hass, name) for name in ("Hall", "Bad", "Kitchen")
        )
        uploads.errors[bad] = upload_error()
        dashboard = await save(studio)

        with pytest.raises(HomeAssistantError, match='display "Bad"') as caught:
            await send(hass, dashboard["id"], hall, bad, kitchen)

        assert "Hall" not in str(caught.value)
        assert set(uploads.pictures) == {hall, kitchen}

    @pytest.mark.parametrize(
        "case",
        [
            ("core", f"{FAILED} Failed to upload image to the display", None),
            ("hacs", f"{FAILED} Failed to upload to the display: BLE timeout", None),
            ("hacs with address", NOT_SENT, "401, message='Unauthorized'"),
            ("download", NOT_READ, "401, message='Unauthorized'"),
            ("not translated", NOT_SENT, "odd reason"),
            ("not translated, with address", NOT_SENT, "401, message='Unauthorized'"),
            ("unexpected", NOT_SENT, "ValueError: odd reason"),
        ],
    )
    async def test_action_and_editor_say_the_same_about_an_upload_error(
        self,
        hass: HomeAssistant,
        uploads: Uploads,
        call: Call,
        caplog: pytest.LogCaptureFixture,
        case: tuple[str, str, str | None],
    ) -> None:
        error, said, logged = case
        bad, kitchen = add_display(hass, "Bad"), add_display(hass, "Kitchen")
        uploads.errors[bad] = upload_errors()[error]
        dashboard = await save(hass.data[DOMAIN], deviceId=bad)

        with pytest.raises(HomeAssistantError) as alone:
            await send(hass, dashboard["id"])
        with pytest.raises(HomeAssistantError) as several:
            await send(hass, dashboard["id"], bad, kitchen)
        response = await call("send_to_device", dashboard=dashboard)

        assert str(alone.value) == said
        assert str(several.value).splitlines()[1:] == [said]
        assert response["error"]["code"] == "send_failed"
        assert response["error"]["message"] == said
        assert set(uploads.pictures) == {kitchen}
        assert "t0ken" not in everything_said(alone.value, several.value)
        assert "t0ken" not in str(response)
        assert "t0ken" not in caplog.text
        if logged is not None:
            assert logged in caplog.text
            assert logged not in everything_said(alone.value, several.value)

    async def test_the_bluetooth_address_of_a_display_stays_private(
        self,
        hass: HomeAssistant,
        uploads: Uploads,
        call: Call,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        bad = add_display(hass, "Bad")
        uploads.errors[bad] = HomeAssistantError(
            translation_domain="opendisplay",
            translation_key="device_not_found",
            translation_placeholders={
                "address": "C4:DE:E2:01:02:aF",
                "reason": "/org/bluez/hci0/dev_C4_DE_E2_01_02_AF is out of range",
            },
        )
        dashboard = await save(hass.data[DOMAIN], deviceId=bad)

        with pytest.raises(HomeAssistantError, match="is out of range") as caught:
            await send(hass, dashboard["id"])
        response = await call("send_to_device", dashboard=dashboard)
        uploads.errors[bad] = ValueError("no C4:DE:E2:01:02:AF")
        await call("send_to_device", dashboard=dashboard)

        assert "no <address>" in caplog.text
        said = f"{caught.value} {response} {caplog.text}"
        assert "01:02" not in said
        assert "01_02" not in said

    async def test_a_display_is_named_even_if_its_name_is_in_the_error(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        # "Failed" and "display" are words of the error itself.
        failed, display = add_display(hass, "Failed"), add_display(hass, "display")
        uploads.errors = {failed: upload_error(), display: upload_error()}
        dashboard = await save(studio)

        with pytest.raises(HomeAssistantError) as caught:
            await send(hass, dashboard["id"], failed, display)

        assert str(caught.value).splitlines()[1:] == [
            FAILED.replace("Bad", name) + " Failed to upload image to the display"
            for name in ("Failed", "display")
        ]

    async def test_every_failed_display_is_named_in_the_order_of_the_call(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, uploads: Uploads
    ) -> None:
        bad, small = add_display(hass, "Bad"), add_display(hass, "Small", SMALL)
        uploads.errors[bad] = upload_error()
        dashboard = await save(studio)

        with pytest.raises(HomeAssistantError) as caught:
            await send(hass, dashboard["id"], bad, small, "nowhere")

        reasons = str(caught.value).splitlines()[1:]
        assert reasons == [
            f"{FAILED} Failed to upload image to the display",
            (
                'The display "Small" needs a picture of 296 x 128 pixels, but the '
                'dashboard "Hall view" gives one of 800 x 480'
            ),
            "There is no OpenDisplay display with the ID nowhere",
        ]

    async def test_a_dashboard_that_cannot_be_drawn_is_not_sent(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        uploads: Uploads,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        async def fail(*_args: Any, **_options: Any) -> None:
            raise OdlRenderError("no picture")

        monkeypatch.setattr(sending, "async_render_for_displays", fail)
        dashboard = await save(studio, deviceId=add_display(hass, "Hall"))

        with pytest.raises(HomeAssistantError, match="could not generate this screen"):
            await send(hass, dashboard["id"])

        assert not uploads.calls


@pytest.mark.parametrize(
    ("said", "kept"),
    [
        ("no C4:DE:E2:01:02:aF", "no <address>"),
        ("C4:DE:E2:01:02:AF: timed out", "<address>: timed out"),
        ("node:C4:DE:E2:01:02:AF", "node:<address>"),
        ("id-C4:DE:E2:01:02:AF-1", "id-<address>-1"),
        ("C4-DE-E2-01-02-AF", "<address>"),
        (r"\nC4:DE:E2:01:02:AF\n", r"\n<address>\n"),
        ("dev_C4_DE_E2_01_02_AF_char", "dev_<address>_char"),
        ("/hci0/dev_C4_DE_E2_01_02_AF/service", "/hci0/dev_<address>/service"),
        # A longer row of pairs, a digest, an ID and a time are something else.
        *(
            (text, text)
            for text in (
                "C4:DE:E2:01:02:AF:10",
                "01:C4:DE:E2:01:02:AF:10",
                "0C4:DE:E2:01:02:AF",
                "v0C4:DE:E2:01:02:AF",
                "C4:DE:E2:01:02:AF0",
                "C4:DE-E2:01-02:AF",
                "2026-12-24_18-20-30-11",
                "8dc727a9-7206-4fd3-9345-ff8ed7fa903b",
            )
        ),
    ],
)
def test_only_whole_bluetooth_addresses_are_taken_out(said: str, kept: str) -> None:
    assert sending.without_addresses(ValueError(said)) == kept


def stopped(display: str) -> str:
    return (
        f'Home Assistant stopped before the picture was sent to the display "{display}"'
    )


def upload_error() -> HomeAssistantError:
    """Return an error that OpenDisplay translates itself."""
    return HomeAssistantError(
        translation_domain="opendisplay", translation_key="upload_error"
    )


def download_error() -> HomeAssistantError:
    """Return the error of OpenDisplay that repeats the signed address."""
    error = HomeAssistantError(
        translation_domain="opendisplay",
        translation_key="media_download_error",
        translation_placeholders={"error": DOWNLOAD},
    )
    error.__cause__ = OSError(DOWNLOAD)
    return error


class HacsUploadError(HomeAssistantError):
    """The error of OpenDisplay from HACS, whose English text has a detail."""

    def __init__(self, detail: str) -> None:
        super().__init__(
            translation_domain="opendisplay",
            translation_key="upload_error",
            translation_placeholders={"error": detail},
        )
        self._detail = detail

    @override
    def __str__(self) -> str:
        return f"Failed to upload to the display: {self._detail}"


def upload_errors() -> dict[str, Exception]:
    return {
        "core": upload_error(),
        "hacs": HacsUploadError("BLE timeout"),
        "hacs with address": HacsUploadError(DOWNLOAD),
        "download": download_error(),
        "not translated": HomeAssistantError("odd reason"),
        "not translated, with address": HomeAssistantError(DOWNLOAD),
        "unexpected": ValueError("odd reason"),
    }


def everything_said(*errors: HomeAssistantError) -> str:
    """Return all that Home Assistant can show or log of these errors."""
    return "".join(
        f"{error} {error.translation_placeholders} {''.join(format_exception(error))}"
        for error in errors
    )


@pytest.mark.usefixtures("action")
@pytest.mark.parametrize(
    ("way", "error"),
    [
        ("preview_sending", OdlRenderError),
        ("preview_sending", ValueError),
        ("compose_preview", OdlRenderError),
        ("compose_preview", ValueError),
        ("send_to_device", OdlRenderError),
        ("action", OdlRenderError),
        ("media source", OdlRenderError),
    ],
)
async def test_a_picture_that_cannot_be_drawn_keeps_the_address_secret(  # noqa: PLR0913
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    call: Call,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    *,
    way: str,
    error: type[Exception],
) -> None:
    """The editor, the action and the Media Source report it in ways of their own."""

    async def fail(**_options: Any) -> None:
        raise error(DOWNLOAD) from OSError(DOWNLOAD)

    dashboard = await save(studio, deviceId=add_display(hass, "Hall"))
    monkeypatch.setattr(studio.renderer, "async_render", fail)

    if way == "action":
        with pytest.raises(HomeAssistantError) as caught:
            await send(hass, dashboard["id"])
        said = str(caught.value)
    elif way == "media source":
        with pytest.raises(Unresolvable) as unresolvable:
            await media_picture(hass, dashboard["id"])
        said = str(unresolvable.value)
    else:
        said = (await call(way, dashboard=dashboard))["error"]["message"]
        assert "401, message='Unauthorized'" in said

    assert "t0ken" not in said + caplog.text
    # An administrator finds the reason in the log, except for a refused send.
    if way != "send_to_device":
        assert "401, message='Unauthorized'" in caplog.text


def device_of_another_integration(hass: HomeAssistant) -> str:
    """Return the ID of a device that is no display."""
    entry = MockConfigEntry(domain="sun", title="Sun")
    entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id, identifiers={("sun", "sun")}, name="Sun"
    )
    return device.id


def stored_by_studio(storage: dict[str, Any]) -> dict[str, Any]:
    """Leave out the files of Home Assistant, which it writes when it likes."""
    return {key: value for key, value in storage.items() if key.startswith(DOMAIN)}


@pytest.mark.usefixtures("unpaced")
async def test_the_action_sends_what_is_saved_and_the_editor_its_working_copy(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    studio: OpenDisplayStudioData,
    uploads: Uploads,
    call: Call,
) -> None:
    hall = add_display(hass, "Hall")
    dashboard = await save(studio, deviceId=hall)
    before = deepcopy(stored_by_studio(hass_storage))
    unsaved = {**dashboard, "items": [*dashboard["items"], text(value="Unsaved")]}

    assert (await call("send_to_device", dashboard=unsaved))["success"]
    from_editor = uploads.pictures[hall]
    await send(hass, dashboard["id"])

    assert uploads.pictures[hall] != from_editor
    assert uploads.pictures[hall] == await media_picture(hass, dashboard["id"])
    assert stored_by_studio(hass_storage) == before


def entry_of(hass: HomeAssistant, device_id: str) -> Any:
    registry = dr.async_get(hass)
    [entry] = [
        entry
        for entry in hass.config_entries.async_entries("opendisplay")
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id)
        if device.id == device_id
    ]
    return entry


class LatestWins:
    """
    Cancels the task of an older upload and waits for it, as OpenDisplay does.

    Like OpenDisplay, it notes a new upload only after the older one has ended. Two that
    replace the same upload do not see each other and run side by side.

    An upload lasts until `finish` lets all of its display end, or `finish_one` the one
    that began at that place. `swallows` tells whether it returns when it is cancelled,
    as OpenDisplay does, or ends as cancelled.
    """

    supports_response = SupportsResponse.NONE

    def __init__(self, hass: HomeAssistant, *, swallows: bool = True) -> None:
        self._swallows = swallows
        # Lets an upload end by itself while its entry is unloaded.
        self.unload_waits = False
        # Raised once, by the next upload that ends.
        self.error: Exception | None = None
        # Called once, by the next upload that ends, just before others hear of it.
        self.when_one_ends: Callable[[], object] | None = None
        self.started: list[str] = []
        self._starts: asyncio.Queue[str] = asyncio.Queue()
        self.arrived: list[str] = []
        self._finished: set[str] = set()
        self._ends: list[asyncio.Event] = []
        self._tasks: dict[str, asyncio.Task[Any]] = {}
        hass.services.async_register(
            "opendisplay",
            "upload_image",
            self._upload,
            supports_response=self.supports_response,
        )

    def finish(self, device_id: str) -> None:
        self._finished.add(device_id)
        for started, end in zip(self.started, self._ends, strict=True):
            if started == device_id:
                end.set()

    def finish_one(self, place: int) -> None:
        self._ends[place].set()

    def cancel(self, device_id: str) -> None:
        self._tasks[device_id].cancel()

    async def next_start(self) -> str:
        """Wait until an upload begins and return its display."""
        # A loaded machine may take long.
        async with asyncio.timeout(60):
            return await self._starts.get()

    async def load(self, hass: HomeAssistant, *device_ids: str) -> None:
        """Load the entries of displays; unloading one cancels its upload."""

        async def set_up(_hass: HomeAssistant, entry: Any) -> bool:
            entry.runtime_data = SimpleNamespace(device_config=configurations[entry])
            return True

        async def unload(hass: HomeAssistant, entry: Any) -> bool:
            [device] = dr.async_entries_for_config_entry(
                dr.async_get(hass), entry.entry_id
            )
            task = self._tasks.get(device.id)
            if task is not None and not task.done():
                if self.unload_waits:
                    self.finish(device.id)
                else:
                    task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task
            return True

        mock_integration(
            hass,
            MockModule(
                "opendisplay", async_setup_entry=set_up, async_unload_entry=unload
            ),
        )
        mock_platform(hass, "opendisplay.config_flow", None)
        entries = [entry_of(hass, device_id) for device_id in device_ids]
        configurations = {entry: entry.runtime_data.device_config for entry in entries}
        for entry in entries:
            entry.mock_state(hass, ConfigEntryState.NOT_LOADED)
            assert await hass.config_entries.async_setup(entry.entry_id)

    async def _upload(self, call: ServiceCall) -> Any:
        """Return whether the picture arrived. Only the version from HACS tells."""
        device_id = call.data["device_id"]
        task = asyncio.current_task()
        assert task is not None
        previous = self._tasks.get(device_id)
        if previous is not None and not previous.done():
            previous.cancel()
            await asyncio.wait({previous})
        self._tasks[device_id] = task
        end = asyncio.Event()
        if device_id in self._finished:
            end.set()
        self.started.append(device_id)
        self._ends.append(end)
        self._starts.put_nowait(device_id)
        try:
            await end.wait()
        except asyncio.CancelledError:
            if self._swallows:
                return False
            raise
        finally:
            if self._tasks.get(device_id) is task:
                del self._tasks[device_id]
        if self.when_one_ends is not None:
            asyncio.get_running_loop().call_soon(self.when_one_ends)
            self.when_one_ends = None
        error, self.error = self.error, None
        if error is not None:
            raise error
        self.arrived.append(device_id)
        return True


@pytest.mark.parametrize("swallows", [True, False])
@pytest.mark.usefixtures("loadable")
async def test_a_newer_upload_does_not_wait_for_the_other_displays(
    hass: HomeAssistant, studio: OpenDisplayStudioData, *, swallows: bool
) -> None:
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    dashboard = await save(studio)
    displays = LatestWins(hass, swallows=swallows)
    await displays.load(hass, hall, kitchen)
    first = hass.async_create_task(send(hass, dashboard["id"], hall, kitchen))
    assert await displays.next_start() == hall

    newer = hass.async_create_task(
        hass.services.async_call(
            "opendisplay", "upload_image", {"device_id": hall}, blocking=True
        )
    )
    try:
        # The newer upload and the one to the second display, in either order.
        next_two = {await displays.next_start(), await displays.next_start()}
        assert next_two == {hall, kitchen}
        displays.finish(hall)
        await newer
        assert not first.done()
    finally:
        displays.finish(hall)
        displays.finish(kitchen)
    response = await first
    assert displays.arrived == [hall, kitchen]
    assert response["results"] == {hall: UNCONFIRMED, kitchen: UNCONFIRMED}


@pytest.mark.parametrize("swallows", [True, False])
@pytest.mark.parametrize("change", ["async_unload", "async_reload"])
@pytest.mark.usefixtures("loadable")
async def test_an_upload_that_an_unload_stops_has_failed(
    hass: HomeAssistant, studio: OpenDisplayStudioData, change: str, *, swallows: bool
) -> None:
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    dashboard = await save(studio)
    displays = LatestWins(hass, swallows=swallows)
    await displays.load(hass, hall, kitchen)
    displays.finish(kitchen)
    sender = hass.async_create_task(send(hass, dashboard["id"], hall, kitchen))
    assert await displays.next_start() == hall

    entry = entry_of(hass, hall)
    before = entry.runtime_data

    assert await getattr(hass.config_entries, change)(entry.entry_id)

    if change == "async_reload":
        assert entry.state is ConfigEntryState.LOADED
        assert entry.runtime_data is not before
    else:
        assert entry.state is ConfigEntryState.NOT_LOADED
    with pytest.raises(HomeAssistantError, match=r'reloaded.*display "Hall"') as caught:
        await sender
    assert "Kitchen" not in str(caught.value)
    assert displays.arrived == [kitchen]


@pytest.mark.usefixtures("loadable")
async def test_the_editor_hears_of_a_stopped_upload_too(
    hass: HomeAssistant, call: Call
) -> None:
    hall = add_display(hass, "Hall")
    displays = LatestWins(hass)
    await displays.load(hass, hall)
    sender = hass.async_create_task(
        call("send_to_device", dashboard=design(deviceId=hall))
    )
    assert await displays.next_start() == hall

    entry = entry_of(hass, hall)
    before = entry.runtime_data
    assert await hass.config_entries.async_reload(entry.entry_id)

    assert entry.state is ConfigEntryState.LOADED
    assert entry.runtime_data is not before
    response = await sender
    assert response["error"]["code"] == "send_failed"
    assert "reloaded" in response["error"]["message"]


@pytest.mark.usefixtures("loadable")
async def test_an_upload_that_ends_by_itself_during_an_unload_has_not_failed(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall = add_display(hass, "Hall")
    dashboard = await save(studio)
    displays = LatestWins(hass)
    displays.unload_waits = True
    await displays.load(hass, hall)
    sender = hass.async_create_task(send(hass, dashboard["id"], hall))
    assert await displays.next_start() == hall

    assert await hass.config_entries.async_reload(entry_of(hass, hall).entry_id)

    assert (await sender)["results"] == {hall: UNCONFIRMED}
    assert displays.arrived == [hall]


@pytest.mark.usefixtures("action")
async def test_a_stopped_automation_starts_no_further_display(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    dashboard = await save(studio)
    displays = LatestWins(hass)
    sender = hass.async_create_task(send(hass, dashboard["id"], hall, kitchen))
    assert await displays.next_start() == hall

    sender.cancel()
    displays.finish(hall)
    displays.finish(kitchen)
    with pytest.raises(asyncio.CancelledError):
        await sender
    await hass.async_block_till_done()

    assert displays.started == [hall]
    assert displays.arrived == [hall]


@pytest.mark.parametrize("state", [CoreState.stopping, CoreState.final_write])
@pytest.mark.usefixtures("loadable")
async def test_no_further_upload_starts_while_home_assistant_stops(
    hass: HomeAssistant, studio: OpenDisplayStudioData, state: CoreState
) -> None:
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    dashboard = await save(studio)
    displays = LatestWins(hass)
    await displays.load(hass, hall, kitchen)
    displays.finish(kitchen)
    sender = hass.async_create_task(send(hass, dashboard["id"], hall, kitchen))
    assert await displays.next_start() == hall

    hass.set_state(state)
    try:
        displays.cancel(hall)
        with pytest.raises(HomeAssistantError) as caught:
            await sender
    finally:
        hass.set_state(CoreState.running)

    assert str(caught.value).splitlines()[1:] == [stopped("Hall"), stopped("Kitchen")]
    assert displays.started == [hall]


@pytest.mark.usefixtures("loadable")
async def test_the_shutdown_of_home_assistant_starts_no_further_upload(
    hass: HomeAssistant, studio: OpenDisplayStudioData
) -> None:
    hall, kitchen = add_display(hass, "Hall"), add_display(hass, "Kitchen")
    dashboard = await save(studio)
    displays = LatestWins(hass)
    await displays.load(hass, hall, kitchen)
    displays.finish(kitchen)
    # Home Assistant does not know this task, so it cancels the upload alone.
    sender = asyncio.create_task(send(hass, dashboard["id"], hall, kitchen))
    assert await displays.next_start() == hall

    await hass.async_stop(force=True)

    with pytest.raises(HomeAssistantError) as caught:
        await sender
    assert str(caught.value).splitlines()[1:] == [stopped("Hall"), stopped("Kitchen")]
    assert displays.started == [hall]


@pytest.mark.usefixtures("action")
async def test_an_upload_that_fails_after_the_stop_keeps_the_address_secret(
    hass: HomeAssistant,
    studio: OpenDisplayStudioData,
    caplog: pytest.LogCaptureFixture,
) -> None:
    dashboard = await save(studio, deviceId=add_display(hass, "Hall"))
    displays = LatestWins(hass)
    displays.error = download_error()
    sender = hass.async_create_task(send(hass, dashboard["id"]))
    hall = await displays.next_start()

    sender.cancel()
    with pytest.raises(asyncio.CancelledError):
        await sender
    displays.finish(hall)
    await hass.async_block_till_done()
    # Python reports the error of a task that nobody asked for when the task is gone.
    del sender
    gc.collect()

    assert "never retrieved" not in caplog.text
    assert "t0ken" not in caplog.text
    assert "401, message='Unauthorized'" in caplog.text


@pytest.mark.usefixtures("action")
class TestTheListOfDashboards:
    """The automation editor offers the Ready dashboards by name."""

    async def offered(self, hass: HomeAssistant) -> list[tuple[str, str]]:
        descriptions = await async_get_all_descriptions(hass)
        picker = descriptions[DOMAIN]["send_dashboard"]["fields"]["dashboard_id"]
        options = picker["selector"]["select"]["options"]
        return [(option["value"], option["label"]) for option in options]

    async def test_it_follows_what_is_saved(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        store = studio.dashboards
        assert await self.offered(hass) == []

        saved = await save(studio)
        dashboard_id = saved["id"]
        assert await self.offered(hass) == [(dashboard_id, "Hall view")]

        saved = (await store.async_update(dashboard_id, {**saved, "name": "New"}))[0]
        assert await self.offered(hass) == [(dashboard_id, "New")]

        saved = (await store.async_update(dashboard_id, {**saved, "status": "draft"}))[
            0
        ]
        assert await self.offered(hass) == []

        await store.async_update(dashboard_id, {**saved, "status": "ready"})
        assert await self.offered(hass) == [(dashboard_id, "New")]

        await store.async_delete(dashboard_id)
        assert await self.offered(hass) == []

    async def test_a_dashboard_that_breaks_leaves_it(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        await save(studio)

        break_dashboard(studio, monkeypatch)

        assert await self.offered(hass) == []

    async def test_open_pages_hear_only_of_changes_to_the_list(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData
    ) -> None:
        await hass.async_block_till_done()
        registered: list[str] = []
        hass.bus.async_listen(
            "service_registered", lambda event: registered.append(event.data["service"])
        )

        ready = await save(studio)
        await hass.async_block_till_done()
        assert registered == ["send_dashboard"]

        await studio.dashboards.async_create({**design("Secret"), "status": "draft"})
        await studio.dashboards.async_update(
            ready["id"], {**ready, "items": [text(value="New content")]}
        )
        await hass.async_block_till_done()
        assert registered == ["send_dashboard"]

    async def test_the_rest_of_the_description_is_as_declared(
        self, hass: HomeAssistant
    ) -> None:
        described = (await async_get_all_descriptions(hass))[DOMAIN]["send_dashboard"]
        declared = load_yaml_dict(str(SERVICES_FILE))["send_dashboard"]

        assert described["fields"]["device_id"] == declared["fields"]["device_id"]
        assert described["fields"]["dashboard_id"]["required"]
        assert described["response"] == {"optional": True}


def test_every_language_explains_the_actions_and_their_errors() -> None:
    folder = SERVICES_FILE.parent
    declared = load_yaml_dict(str(SERVICES_FILE))
    files = [folder / "strings.json", *(folder / "translations").glob("*.json")]
    texts = [json.loads(file.read_text(encoding="utf-8")) for file in files]

    assert {file.stem for file in files} == {"strings", "en", "de", "pl"}
    assert texts[0] == json.loads((folder / "translations/en.json").read_text("utf-8"))
    for translated in texts:
        assert translated["exceptions"].keys() == texts[0]["exceptions"].keys()
        services = translated["services"]
        assert services.keys() == declared.keys()
        for name, service in services.items():
            fields = (declared[name] or {}).get("fields", {})
            assert service.get("fields", {}).keys() == fields.keys()
