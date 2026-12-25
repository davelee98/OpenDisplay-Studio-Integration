"""A dashboard says how OpenDisplay dithers its picture and refreshes the display."""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
import voluptuous as vol
import yaml
from homeassistant import components
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.service import async_set_service_schema
from homeassistant.util.yaml import load_yaml_dict

from custom_components.opendisplay_studio import devices, upload_settings
from custom_components.opendisplay_studio.const import (
    DITHER_MODES,
    DOMAIN,
    LOGGER,
    REFRESH_MODES,
)
from custom_components.opendisplay_studio.dashboard_files import export_file
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.sent_pictures import (
    async_watch_other_senders,
)
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widgets import DEFAULT_REGISTRY

from .test_dashboard_file_versions import created, replacing, stored_file
from .test_send_dashboard import (
    UNCONFIRMED,
    Uploads,
    add_display,
    design,
    media_picture,
    save,
    send,
)

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine, Sequence

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

TYPES = Path(__file__).parents[1] / "frontend-src" / "src" / "types.ts"
# What the installed Home Assistant says about its own OpenDisplay integration.
CORE_FILE = Path(components.__path__[0]) / "opendisplay" / "services.yaml"
UNCHANGED = {"status": "unchanged"}
BOTH = {"ditherMode": "atkinson", "refreshMode": "fast"}
# What both OpenDisplay integrations offer; only the one from HACS has the others.
OFFERED_BY_ALL = [
    *({"ditherMode": mode} for mode in DITHER_MODES if mode != "dizzy"),
    *({"refreshMode": mode} for mode in REFRESH_MODES if mode != "partial"),
    BOTH,
]
EVERYTHING = {"ditherMode": [*DITHER_MODES], "refreshMode": [*REFRESH_MODES]}
ONLY_IN_HACS = [{"ditherMode": "dizzy"}, {"refreshMode": "partial"}]
WRONG = ["", "Burkes", "default", None, 1, True, ["burkes"], {}]


def select(options: Sequence[Any]) -> dict[str, Any]:
    return {"required": False, "selector": {"select": {"options": [*options]}}}


# The part of `services.yaml` of OpenDisplay from HACS that Studio reads.
HACS_FIELDS: dict[str, Any] = {
    "device_id": {"required": True, "selector": {"device": {}}},
    "additional_fields": {
        "collapsed": True,
        "fields": {
            "rotation": {"selector": {"number": {"min": 0, "max": 270}}},
            "dither_mode": select(DITHER_MODES),
            "refresh_mode": select(REFRESH_MODES),
            "drive_mode": {"selector": {"text": None}},
        },
    },
}


def offer(hass: HomeAssistant, fields: dict[str, Any]) -> None:
    """Describe the action in place of the file of the installed integration."""
    async_set_service_schema(hass, "opendisplay", "upload_image", {"fields": fields})


def passed_on(uploads: Uploads) -> list[dict[str, Any]]:
    """Return what each upload said besides the display and the picture."""
    return [
        {
            key: value
            for key, value in upload.data.items()
            if key not in ("device_id", "image")
        }
        for upload in uploads.calls
    ]


def as_action_data(display: dict[str, str]) -> dict[str, str]:
    names = {"ditherMode": "dither_mode", "refreshMode": "refresh_mode"}
    return {names[key]: value for key, value in display.items()}


@pytest.fixture
def core(hass: HomeAssistant, action: None) -> Uploads:
    """Home Assistant's own OpenDisplay."""
    uploads = Uploads(hass)
    description: Any = load_yaml_dict(str(CORE_FILE))["upload_image"]
    offer(hass, description["fields"])
    return uploads


@pytest.fixture
def hacs(hass: HomeAssistant, action: None) -> Uploads:
    """OpenDisplay from HACS."""
    uploads = Uploads(hass, "delivered")
    offer(hass, HACS_FIELDS)
    return uploads


@pytest.fixture
def hall(hass: HomeAssistant) -> str:
    return add_display(hass, "Hall")


class TestTheSettingOfADashboard:
    @pytest.mark.parametrize("settings", [*OFFERED_BY_ALL, *ONLY_IN_HACS])
    def test_every_value_is_kept(self, settings: dict[str, str]) -> None:
        validated = validate_dashboard(design(**settings), DEFAULT_REGISTRY)

        assert settings.items() <= validated["display"].items()
        assert validate_dashboard(validated, DEFAULT_REGISTRY) == validated

    @pytest.mark.parametrize("key", ["ditherMode", "refreshMode"])
    @pytest.mark.parametrize("value", WRONG)
    def test_any_other_value_is_refused_by_name(self, key: str, value: object) -> None:
        with pytest.raises(DashboardValidationError) as caught:
            validate_dashboard(design(**{key: value}), DEFAULT_REGISTRY)

        assert str(caught.value).startswith(f"display.{key} must be one of ")
        assert "burkes, " in str(caught.value) or "fast, " in str(caught.value)

    def test_a_dashboard_without_them_does_not_get_them(self) -> None:
        validated = validate_dashboard(design(), DEFAULT_REGISTRY)

        assert validated["display"].keys().isdisjoint(BOTH)
        assert validated["schemaVersion"] == 1

    def test_the_panel_has_the_same_values(self) -> None:
        source = TYPES.read_text("utf-8")
        for name, modes in (
            ("DitherMode", DITHER_MODES),
            ("RefreshMode", REFRESH_MODES),
        ):
            union = re.search(rf"export type {name} =([^;]+);", source)
            assert union is not None, name
            assert re.findall(r'"([^"]+)"', union[1]) == list(modes)


class TestFiles:
    @pytest.mark.parametrize("as_yaml", [False, True])
    @pytest.mark.parametrize("mode", ["advanced", "basic"])
    @pytest.mark.parametrize(
        "settings", [BOTH, {"ditherMode": "none"}, {"refreshMode": "partial"}]
    )
    def test_a_new_dashboard_gets_those_of_the_file(
        self, settings: dict[str, str], mode: str, *, as_yaml: bool
    ) -> None:
        dashboard = created(stored_file(f"version-2-{mode}"))
        plain = export_file(dashboard)
        dashboard["display"] |= settings
        exported = export_file(dashboard)
        text = yaml.safe_dump(exported) if as_yaml else json.dumps(exported)

        imported = created(yaml.safe_load(text) if as_yaml else json.loads(text))

        assert plain["dashboard"]["display"].keys().isdisjoint(BOTH)
        assert settings.items() <= imported["display"].items()
        assert imported == dashboard

    def test_an_open_dashboard_keeps_its_own(self) -> None:
        dashboard = created(stored_file("version-2-advanced"))
        dashboard["display"] |= BOTH

        content = replacing(export_file(dashboard), "advanced")["content"]

        assert "display" not in content

    async def test_another_display_can_be_chosen_with_them(self, call: Call) -> None:
        plain = validate_dashboard(design(), DEFAULT_REGISTRY)
        answers = []
        for settings in ({}, BOTH):
            old = {**plain, "display": {**plain["display"], **settings}}
            display = {**old["display"], "width": 296, "height": 128}
            answers.append(await call("change_display", dashboard=old, display=display))
            content = answers[-1]["result"]["content"]
            value = validate_dashboard(
                {**old, "display": display, **content}, DEFAULT_REGISTRY
            )
            assert value["display"] == display

        assert answers[0]["result"] == answers[1]["result"]

    async def test_the_yaml_tab_reads_them(self, call: Call) -> None:
        file = stored_file("version-2-advanced")
        file["dashboard"]["display"] |= BOTH

        read = await call("read_dashboard_file", file=file, mode="advanced")

        assert BOTH.items() <= read["result"]["design"]["display"].items()

    @pytest.mark.parametrize(
        ("change", "message"),
        [
            ({"dithermode": "none"}, "display.dithermode is not a setting"),
            ({"refresh_mode": "fast"}, "display.refresh_mode is not a setting"),
            ({"refreshMode": "slow"}, "display.refreshMode must be one of full, fast,"),
            ({"ditherMode": None}, "display.ditherMode must be one of none, burkes,"),
        ],
    )
    async def test_the_yaml_tab_refuses_a_mistake(
        self, call: Call, change: dict[str, Any], message: str
    ) -> None:
        file = stored_file("version-2-advanced")
        file["dashboard"]["display"] |= change

        response = await call("read_dashboard_file", file=file, mode="advanced")

        assert response["error"]["code"] == "invalid_dashboard"
        assert response["error"]["message"].startswith(message)


class TestSending:
    @pytest.mark.parametrize("own_file", [True, False], ids=["core", "hacs"])
    @pytest.mark.parametrize("settings", OFFERED_BY_ALL)
    async def test_the_action_passes_them_to_every_display(  # noqa: PLR0913
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
        settings: dict[str, str],
        *,
        own_file: bool,
    ) -> None:
        if not own_file:
            offer(hass, HACS_FIELDS)
        kitchen = add_display(hass, "Kitchen")
        dashboard = await save(studio, **settings)

        response = await send(hass, dashboard["id"], hall, kitchen)

        assert response["results"] == {hall: UNCONFIRMED, kitchen: UNCONFIRMED}
        assert passed_on(core) == [{"rotation": 0, **as_action_data(settings)}] * 2

    @pytest.mark.parametrize("settings", ONLY_IN_HACS)
    async def test_what_only_hacs_has_goes_there(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        hacs: Uploads,
        hall: str,
        settings: dict[str, str],
    ) -> None:
        dashboard = await save(studio, deviceId=hall, **settings)

        await send(hass, dashboard["id"])

        assert passed_on(hacs) == [{"rotation": 0, **as_action_data(settings)}]

    async def test_what_is_not_offered_is_left_out_and_logged(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        settings = {"ditherMode": "dizzy", "refreshMode": "partial"}
        dashboard = await save(studio, **settings)
        caplog.clear()

        await send(hass, dashboard["id"], hall, kitchen)

        assert passed_on(core) == [{"rotation": 0}] * 2
        stored = studio.dashboards.get(dashboard["id"])
        assert stored is not None
        assert settings.items() <= stored["display"].items()
        lines = [record for record in caplog.records if "not offer" in record.message]
        assert [line.levelno for line in lines] == [logging.DEBUG] * 2
        assert "dizzy" in lines[0].message
        assert "partial" in lines[1].message

    async def test_each_of_the_two_is_judged_by_itself(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
    ) -> None:
        dashboard = await save(
            studio, deviceId=hall, ditherMode="stucki", refreshMode="partial"
        )

        await send(hass, dashboard["id"])

        assert passed_on(core) == [{"rotation": 0, "dither_mode": "stucki"}]

    async def test_the_editor_passes_the_same_also_for_a_draft(
        self, call: Call, hacs: Uploads, hall: str
    ) -> None:
        dashboard = {**design(deviceId=hall, **BOTH), "status": "draft"}

        assert (await call("send_to_device", dashboard=dashboard))["success"]

        assert passed_on(hacs) == [{"rotation": 0, **as_action_data(BOTH)}]

    async def test_without_them_nothing_is_asked_and_nothing_added(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
    ) -> None:
        # An action that offers nothing at all would show in the data.
        offer(hass, {"dither_mode": select([]), "refresh_mode": select([])})
        dashboard = await save(studio, deviceId=hall)

        await send(hass, dashboard["id"])

        assert core.calls[0].data == {
            "device_id": hall,
            "image": {
                "media_content_id": core.calls[0].data["image"]["media_content_id"],
                "media_content_type": "image/png",
            },
            "rotation": 0,
        }

    @pytest.mark.parametrize(
        ("fields", "expected"),
        [
            # An action without a description may take everything.
            ({}, as_action_data(BOTH)),
            # A setting that the action does not have would be refused.
            ({"device_id": {}}, {}),
            ({"device_id": {}, "refresh_mode": None}, {"refresh_mode": "fast"}),
            # The fields need not be in a section.
            (
                {"dither_mode": select(["atkinson"]), "refresh_mode": select(["full"])},
                {"dither_mode": "atkinson"},
            ),
            # Options can have labels.
            (
                {
                    "refresh_mode": select([{"value": "fast", "label": "Fast"}]),
                    "dither_mode": select([{"value": "none", "label": "atkinson"}]),
                },
                {"refresh_mode": "fast"},
            ),
            # A field that is no choice says nothing about its values.
            (
                {"more": {"fields": {"dither_mode": {"selector": {"text": None}}}}},
                {"dither_mode": "atkinson"},
            ),
            # What cannot be read says nothing, and the other field still counts.
            *(
                (
                    {
                        "dither_mode": {"selector": {"select": {"options": options}}},
                        "refresh_mode": select(["full"]),
                    },
                    {"dither_mode": "atkinson"},
                )
                for options in (None, 5, "burkes", [{"label": "Burkes"}], [None])
            ),
        ],
        ids=[
            *("nothing", "others", "plain", "top", "labels", "text"),
            *("null", "number", "word", "no-value", "null-option"),
        ],
    )
    async def test_other_descriptions_of_the_action(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
        fields: dict[str, Any],
        expected: dict[str, str],
    ) -> None:
        offer(hass, fields)
        dashboard = await save(studio, deviceId=hall, **BOTH)

        await send(hass, dashboard["id"])

        assert passed_on(core) == [{"rotation": 0, **expected}]

    @pytest.mark.usefixtures("action")
    @pytest.mark.parametrize("settings", [{}, BOTH])
    async def test_a_missing_action_is_the_error_it_was(
        self, call: Call, hall: str, settings: dict[str, str]
    ) -> None:
        response = await call(
            "send_to_device", dashboard=design(deviceId=hall, **settings)
        )

        assert response["error"]["code"] == "send_failed"
        assert '"Hall"' in response["error"]["message"]

    async def test_a_value_that_is_refused_all_the_same_fails_for_that_display_only(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
    ) -> None:
        kitchen = add_display(hass, "Kitchen")
        core.errors[hall] = vol.Invalid("must be one of a, b")
        dashboard = await save(studio, **BOTH)

        with pytest.raises(HomeAssistantError, match='"Hall"') as caught:
            await send(hass, dashboard["id"], hall, kitchen)

        assert "Kitchen" not in str(caught.value)
        assert core.displays == [hall, kitchen]

    async def test_a_broken_description_elsewhere_stops_no_send(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        """Home Assistant reads those of all integrations at once."""

        async def fail(_hass: HomeAssistant) -> None:
            raise AttributeError("'list' object has no attribute 'get'")

        monkeypatch.setattr(upload_settings, "async_get_all_descriptions", fail)
        kitchen = add_display(hass, "Kitchen")
        dashboard = await save(studio, **BOTH)
        caplog.clear()

        response = await send(hass, dashboard["id"], hall, kitchen)

        assert response["results"] == {hall: UNCONFIRMED, kitchen: UNCONFIRMED}
        assert passed_on(core) == [{"rotation": 0, **as_action_data(BOTH)}] * 2
        [line] = [
            record
            for record in caplog.records
            if record.levelno >= logging.WARNING and record.name == LOGGER.name
        ]
        assert "what OpenDisplay offers" in line.message
        assert line.exc_info is None

    async def test_another_sender_in_studio_can_pass_them(
        self, hass: HomeAssistant, core: Uploads, hall: str
    ) -> None:
        await devices.async_send_to_device(hass, hall, b"card")
        await devices.async_send_to_device(
            hass, hall, b"card", settings={"refresh_mode": "fast"}
        )

        assert passed_on(core) == [
            {"rotation": 0},
            {"rotation": 0, "refresh_mode": "fast"},
        ]

    @pytest.mark.usefixtures("action")
    async def test_home_assistant_reads_the_file_of_the_integration(
        self, hass: HomeAssistant
    ) -> None:
        # No display here: the tests replace the whole integration for one.
        Uploads(hass)

        offered = await upload_settings.async_offered_settings(hass)

        for settings in OFFERED_BY_ALL:
            for field, value in as_action_data(settings).items():
                assert value in offered[field]
        assert "partial" not in offered["refresh_mode"]


@pytest.mark.usefixtures("action")
class TestTheChoicesInTheEditor:
    """`list_devices` answers them, in the words of a dashboard."""

    @pytest.fixture
    def offered(
        self, call: Call
    ) -> Callable[[], Coroutine[Any, Any, dict[str, list[str]]]]:
        async def ask() -> dict[str, list[str]]:
            return (await call("list_devices"))["result"]["uploadSettings"]

        return ask

    @pytest.mark.usefixtures("core")
    async def test_home_assistant_does_not_offer_everything(self, offered: Any) -> None:
        assert await offered() == {
            "ditherMode": [mode for mode in DITHER_MODES if mode != "dizzy"],
            "refreshMode": ["full", "fast"],
        }

    @pytest.mark.usefixtures("hacs")
    async def test_the_one_from_hacs_does(self, offered: Any) -> None:
        assert await offered() == EVERYTHING

    async def test_everything_counts_as_offered_without_a_description(
        self, offered: Any
    ) -> None:
        assert await offered() == EVERYTHING

    async def test_a_field_that_the_action_lacks_has_no_choices(
        self, hass: HomeAssistant, offered: Any
    ) -> None:
        Uploads(hass)
        offer(hass, {"dither_mode": select(["none", "burkes"])})

        assert await offered() == {"ditherMode": ["none", "burkes"], "refreshMode": []}

    async def test_the_displays_are_listed_when_the_choices_cannot_be_read(
        self,
        hall: str,
        call: Call,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        async def fail(_hass: HomeAssistant) -> None:
            raise AttributeError("'list' object has no attribute 'get'")

        monkeypatch.setattr(upload_settings, "async_get_all_descriptions", fail)

        result = (await call("list_devices"))["result"]

        assert [device["id"] for device in result["devices"]] == [hall]
        assert result["uploadSettings"] == EVERYTHING


@pytest.mark.usefixtures("action", "watched")
@pytest.mark.usefixtures("unpaced")
class TestSkippingAPicture:
    @pytest.fixture
    def watched(self, hass: HomeAssistant) -> None:
        async_watch_other_senders(hass)

    async def test_another_setting_is_another_picture(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
    ) -> None:
        # The default chosen by hand counts too: Studio does not know the defaults.
        choices: list[dict[str, str]] = [
            {},
            {"ditherMode": "burkes"},
            {"ditherMode": "burkes", "refreshMode": "fast"},
            {"refreshMode": "fast"},
            {},
        ]
        pictures = []
        for settings in choices:
            dashboard = await save(studio, **settings)
            first = await send(hass, dashboard["id"], hall)
            pictures.append(core.pictures.pop(hall))
            second = await send(hass, dashboard["id"], hall)
            assert first["results"] == {hall: UNCONFIRMED}, settings
            assert second["results"] == {hall: UNCHANGED}, settings

        assert len(core.calls) == len(choices)
        assert len(set(pictures)) == 1

    async def test_a_setting_that_was_left_out_does_not_count(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        core: Uploads,
        hall: str,
    ) -> None:
        plain = await save(studio)
        partial = await save(studio, refreshMode="partial")

        assert (await send(hass, plain["id"], hall))["results"] == {hall: UNCONFIRMED}
        assert (await send(hass, partial["id"], hall))["results"] == {hall: UNCHANGED}
        assert len(core.calls) == 1

    @pytest.mark.usefixtures("core")
    async def test_a_send_from_the_editor_is_remembered_with_them(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, call: Call, hall: str
    ) -> None:
        dashboard = await save(studio, deviceId=hall, **BOTH)

        assert (await call("send_to_device", dashboard=dashboard))["success"]

        assert (await send(hass, dashboard["id"]))["results"] == {hall: UNCHANGED}


@pytest.mark.parametrize("for_device", [True, False])
async def test_no_pixel_changes(
    hass: HomeAssistant, studio: OpenDisplayStudioData, *, for_device: bool
) -> None:
    pictures = []
    for settings in ({}, BOTH):
        dashboard = await save(studio, **settings)
        rendered = await async_render_dashboard(hass, dashboard, for_device=for_device)
        pictures.append(
            (rendered.picture.png, await media_picture(hass, dashboard["id"]))
        )

    assert pictures[0] == pictures[1]
    assert hass.data[DOMAIN] is studio
