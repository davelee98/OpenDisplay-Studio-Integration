"""The small pictures of the saved dashboards that the list of dashboards shows."""

from __future__ import annotations

import asyncio
from base64 import b64decode
from copy import deepcopy
from io import BytesIO
from os import urandom
from typing import TYPE_CHECKING, Any

import pytest
from PIL import Image

from custom_components.opendisplay_studio import thumbnails
from custom_components.opendisplay_studio.cache import RenderCache
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.rendering import OdlRenderError
from custom_components.opendisplay_studio.thumbnails import thumbnail_png
from custom_components.opendisplay_studio.widget_reload import async_reload_widgets

from .test_items import dashboard as dashboard_with
from .test_items import text
from .test_preview_sending import as_picture
from .test_rotation import SQUARE
from .test_widgets import widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]
    type Client = Any

ADDRESS = "data:image/png;base64,"


class Drawings:
    """Every picture that is drawn for the list, each held back until `go_on` is set."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self.names: list[str] = []
        self.running = 0
        self.most_at_once = 0
        self.begun = asyncio.Event()
        self.go_on = asyncio.Event()
        self.go_on.set()
        monkeypatch.setattr(thumbnails, "async_render_dashboard", self._async_render)

    async def _async_render(
        self, hass: HomeAssistant, dashboard: dict[str, Any], **options: Any
    ) -> Any:
        self.names.append(dashboard["name"])
        self.running += 1
        self.most_at_once = max(self.most_at_once, self.running)
        self.begun.set()
        try:
            rendered = await async_render_dashboard(hass, dashboard, **options)
            await self.go_on.wait()
            return rendered
        finally:
            self.running -= 1

    def hold(self) -> None:
        self.begun.clear()
        self.go_on.clear()


@pytest.fixture
def drawings(monkeypatch: pytest.MonkeyPatch) -> Drawings:
    return Drawings(monkeypatch)


def design(name: str = "Tree", **display: Any) -> dict[str, Any]:
    value = dashboard_with([deepcopy(SQUARE), text()])
    value["display"] |= display
    return {**value, "name": name}


async def created(call: Call, value: dict[str, Any]) -> dict[str, Any]:
    response = await call("create_dashboard", dashboard=value)
    dashboard: dict[str, Any] = response["result"]["dashboard"]
    return dashboard


async def saved(call: Call, dashboard: dict[str, Any], **changes: Any) -> None:
    response = await call(
        "update_dashboard",
        dashboard_id=dashboard["id"],
        dashboard={**dashboard, **changes},
    )
    assert response["success"], response


async def asked(call: Call, dashboard: dict[str, Any], *, draw: bool) -> dict[str, Any]:
    response = await call("dashboard_picture", dashboard_id=dashboard["id"], draw=draw)
    assert response["success"], response
    result: dict[str, Any] = response["result"]
    return result


def shown(answer: dict[str, Any]) -> Image.Image:
    assert answer["picture"].startswith(ADDRESS)
    return as_picture(b64decode(answer["picture"].removeprefix(ADDRESS)))


async def as_designed(hass: HomeAssistant, dashboard: dict[str, Any]) -> Image.Image:
    rendered = await async_render_dashboard(hass, dashboard, for_device=False)
    return as_picture(rendered.picture.png)


class TestThePicture:
    @pytest.mark.parametrize("media_as_designed", [False, True])
    @pytest.mark.parametrize(
        ("rotation", "size", "small"),
        [
            (0, (800, 480), (460, 276)),
            (90, (480, 800), (166, 276)),
            (180, (800, 480), (460, 276)),
            (270, (480, 800), (166, 276)),
        ],
    )
    async def test_is_the_design_upright_and_small(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        call: Call,
        rotation: int,
        size: tuple[int, int],
        small: tuple[int, int],
        media_as_designed: bool,  # noqa: FBT001
    ) -> None:
        width, height = size
        dashboard = await created(
            call,
            design(
                width=width,
                height=height,
                rotation=rotation,
                mediaAsDesigned=media_as_designed,
            ),
        )

        answer = await asked(call, dashboard, draw=True)

        whole = await as_designed(hass, dashboard)
        assert whole.size == size
        whole.thumbnail(small)
        picture = shown(answer)
        assert picture.size == small
        assert picture.tobytes() == whole.tobytes()

    async def test_of_a_small_display_is_not_enlarged(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        dashboard = await created(call, design(width=296, height=128))

        picture = shown(await asked(call, dashboard, draw=True))

        assert picture.size == (296, 128)
        assert picture.tobytes() == (await as_designed(hass, dashboard)).tobytes()

    async def test_asks_for_a_source_instead_of_showing_an_example(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        agenda = widget_item(
            "agenda", frame={"x": 0, "y": 0, "width": 300, "height": 200}
        )
        value = dashboard_with([agenda])
        value["display"] |= {"width": 300, "height": 200}
        dashboard = await created(call, value)

        picture = shown(await asked(call, dashboard, draw=True))

        with_example = await async_render_dashboard(
            hass, dashboard, for_device=False, examples=True
        )
        assert picture.tobytes() == (await as_designed(hass, dashboard)).tobytes()
        assert picture.tobytes() != as_picture(with_example.picture.png).tobytes()

    async def test_names_the_display_it_was_drawn_for(self, call: Call) -> None:
        dashboard = await created(call, design())
        first = await asked(call, dashboard, draw=True)
        turned = {"width": 480, "height": 800, "rotation": 90}
        await saved(call, dashboard, display={**dashboard["display"], **turned})
        second = await asked(call, dashboard, draw=True)

        assert first["display"] == {"width": 800, "height": 480, "rotation": 0}
        assert second["display"] == turned


class TestRefuses:
    async def test_an_unknown_dashboard(self, call: Call) -> None:
        for draw in (False, True):
            response = await call("dashboard_picture", dashboard_id="gone", draw=draw)
            assert response["error"]["code"] == "not_found"

    async def test_a_broken_one(
        self, call: Call, studio: OpenDisplayStudioData, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        dashboard = await created(call, design())
        await asked(call, dashboard, draw=True)
        monkeypatch.setattr(studio.dashboards, "get", lambda _dashboard_id: None)

        for draw in (False, True):
            response = await call(
                "dashboard_picture", dashboard_id=dashboard["id"], draw=draw
            )
            assert response["error"]["code"] == "not_found"

    async def test_everybody_but_administrators(
        self,
        studio: OpenDisplayStudioData,
        hass_ws_client: Callable[..., Coroutine[Any, Any, Client]],
        hass_read_only_access_token: str,
    ) -> None:
        assert studio.dashboards.list() == []
        client = await hass_ws_client(access_token=hass_read_only_access_token)
        await client.send_json_auto_id(
            {"type": "opendisplay_studio/dashboard_picture", "dashboard_id": "gone"}
        )
        assert (await client.receive_json())["error"]["code"] == "unauthorized"

    async def test_with_a_reason_when_it_cannot_be_drawn(
        self, call: Call, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        dashboard = await created(call, design())

        async def fail(*_args: Any, **_options: Any) -> None:
            raise OdlRenderError("no such font")

        with monkeypatch.context() as patch:
            patch.setattr(thumbnails, "async_render_dashboard", fail)
            response = await call(
                "dashboard_picture", dashboard_id=dashboard["id"], draw=True
            )

        assert response["error"] == {
            "code": "preview_failed",
            "message": "no such font",
        }
        # The next one can still be drawn.
        assert (await asked(call, dashboard, draw=True))["isCurrent"]


class TestDraws:
    async def test_only_when_asked_to(self, call: Call, drawings: Drawings) -> None:
        dashboard = await created(call, design())

        assert await asked(call, dashboard, draw=False) == {
            "picture": None,
            "display": None,
            "isCurrent": False,
        }
        assert drawings.names == []

        drawn = await asked(call, dashboard, draw=True)
        assert drawn["isCurrent"]
        assert await asked(call, dashboard, draw=False) == drawn
        assert await asked(call, dashboard, draw=True) == drawn
        assert drawings.names == ["Tree"]

    async def test_again_after_a_save(self, call: Call, drawings: Drawings) -> None:
        dashboard = await created(call, design())
        first = await asked(call, dashboard, draw=True)
        await saved(call, dashboard, items=[], name="Empty")

        assert await asked(call, dashboard, draw=False) == {
            **first,
            "isCurrent": False,
        }
        second = await asked(call, dashboard, draw=True)

        assert second["isCurrent"]
        assert second["picture"] != first["picture"]
        assert drawings.names == ["Tree", "Empty"]

    async def test_again_after_the_inklets_were_loaded_again(
        self, hass: HomeAssistant, call: Call, drawings: Drawings
    ) -> None:
        dashboard = await created(call, design())
        first = await asked(call, dashboard, draw=True)
        await async_reload_widgets(hass)

        assert await asked(call, dashboard, draw=False) == {
            **first,
            "isCurrent": False,
        }
        assert (await asked(call, dashboard, draw=True))["isCurrent"]
        assert len(drawings.names) == 2

    async def test_again_after_five_minutes(
        self, call: Call, drawings: Drawings, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        now = 1000.0
        monkeypatch.setattr(thumbnails, "monotonic", lambda: now)
        dashboard = await created(call, design())
        await asked(call, dashboard, draw=True)

        now += 299
        assert (await asked(call, dashboard, draw=True))["isCurrent"]
        assert len(drawings.names) == 1
        now += 1
        older = await asked(call, dashboard, draw=False)
        assert older["picture"] is not None
        assert not older["isCurrent"]
        assert (await asked(call, dashboard, draw=True))["isCurrent"]
        assert len(drawings.names) == 2

    @pytest.mark.parametrize(
        "changes", [{"width": 640}, {"height": 384}, {"rotation": 180}]
    )
    async def test_nothing_older_on_a_display_of_another_shape(
        self, call: Call, changes: dict[str, int]
    ) -> None:
        dashboard = await created(call, design())
        await asked(call, dashboard, draw=True)
        await saved(call, dashboard, display={**dashboard["display"], **changes})

        assert await asked(call, dashboard, draw=False) == {
            "picture": None,
            "display": None,
            "isCurrent": False,
        }
        assert (await asked(call, dashboard, draw=True))["isCurrent"]


@pytest.fixture
def ask_at_once(
    call: Call, hass_ws_client: Callable[..., Coroutine[Any, Any, Client]]
) -> Callable[[dict[str, Any]], Coroutine[Any, Any, dict[str, Any]]]:
    """Ask for a picture from a panel of its own, while others wait for theirs."""

    async def ask(dashboard: dict[str, Any]) -> dict[str, Any]:
        client = await hass_ws_client()
        await client.send_json_auto_id(
            {
                "type": "opendisplay_studio/dashboard_picture",
                "dashboard_id": dashboard["id"],
                "draw": True,
            }
        )
        response: dict[str, Any] = await client.receive_json()
        return response

    return ask


class TestSeveralPanels:
    async def test_draw_one_dashboard_only_once(
        self, call: Call, drawings: Drawings, ask_at_once: Any
    ) -> None:
        dashboard = await created(call, design())
        drawings.hold()
        answers = [asyncio.create_task(ask_at_once(dashboard)) for _ in range(2)]
        await drawings.begun.wait()
        await asyncio.sleep(0.05)
        drawings.go_on.set()

        first, second = await asyncio.gather(*answers)

        assert first["result"] == second["result"]
        assert first["result"]["isCurrent"]
        assert drawings.names == ["Tree"]

    async def test_never_draw_two_at_a_time_and_leave_a_place_to_the_editor(
        self, call: Call, drawings: Drawings, ask_at_once: Any
    ) -> None:
        dashboards = [await created(call, design(name)) for name in ("A", "B", "C")]
        drawings.hold()
        answers = [asyncio.create_task(ask_at_once(item)) for item in dashboards]
        await drawings.begun.wait()
        await asyncio.sleep(0.05)

        preview = await asyncio.wait_for(
            call("compose_preview", dashboard=design("Open")), 10
        )

        assert preview["success"]
        assert len(drawings.names) == 1
        drawings.go_on.set()
        assert all(answer["success"] for answer in await asyncio.gather(*answers))
        assert sorted(drawings.names) == ["A", "B", "C"]
        assert drawings.most_at_once == 1


class TestWhileItIsDrawn:
    async def test_a_deleted_dashboard_leaves_nothing_behind(
        self,
        call: Call,
        studio: OpenDisplayStudioData,
        drawings: Drawings,
        ask_at_once: Any,
    ) -> None:
        dashboard = await created(call, design())
        drawings.hold()
        answer = asyncio.create_task(ask_at_once(dashboard))
        await drawings.begun.wait()
        assert (await call("delete_dashboard", dashboard_id=dashboard["id"]))["success"]
        drawings.go_on.set()

        assert (await answer)["error"]["code"] == "not_found"
        assert studio.thumbnails.byte_count == 0

    async def test_a_save_makes_the_picture_an_older_one(
        self, call: Call, drawings: Drawings, ask_at_once: Any
    ) -> None:
        dashboard = await created(call, design())
        drawings.hold()
        answer = asyncio.create_task(ask_at_once(dashboard))
        await drawings.begun.wait()
        await saved(call, dashboard, name="Newer")
        drawings.go_on.set()

        result = (await answer)["result"]

        assert result["picture"] is not None
        assert not result["isCurrent"]
        assert not (await asked(call, dashboard, draw=False))["isCurrent"]

    async def test_a_reload_makes_the_picture_an_older_one(
        self, hass: HomeAssistant, call: Call, drawings: Drawings, ask_at_once: Any
    ) -> None:
        dashboard = await created(call, design())
        drawings.hold()
        answer = asyncio.create_task(ask_at_once(dashboard))
        await drawings.begun.wait()
        await async_reload_widgets(hass)
        drawings.go_on.set()

        assert not (await answer)["result"]["isCurrent"]


class TestMemory:
    async def test_a_hundred_pictures_leave_those_of_the_displays_alone(
        self, call: Call, studio: OpenDisplayStudioData
    ) -> None:
        studio.cache = RenderCache(ttl_seconds=300, max_items=1)
        token = studio.cache.put(b"for a display")
        value = design(width=64, height=64)
        for _ in range(100):
            await asked(call, await created(call, value), draw=True)

        assert studio.cache.get(token) == b"for a display"

    async def test_has_a_limit_and_drops_what_was_not_used_for_longest(
        self,
        call: Call,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        first, second, third = [
            await created(call, design(name)) for name in ("A", "B", "C")
        ]
        await asked(call, first, draw=True)
        one = studio.thumbnails.byte_count
        monkeypatch.setattr(thumbnails, "MAX_BYTES", 2 * one)
        await asked(call, second, draw=True)
        await asked(call, first, draw=False)
        await asked(call, third, draw=True)

        assert studio.thumbnails.byte_count == 2 * one
        assert (await asked(call, second, draw=False))["picture"] is None
        assert (await asked(call, first, draw=False))["isCurrent"]
        assert (await asked(call, third, draw=False))["isCurrent"]

    async def test_forgets_a_deleted_dashboard(
        self, call: Call, studio: OpenDisplayStudioData
    ) -> None:
        dashboard = await created(call, design())
        await asked(call, dashboard, draw=True)
        assert studio.thumbnails.byte_count > 0

        await call("delete_dashboard", dashboard_id=dashboard["id"])

        assert studio.thumbnails.byte_count == 0

    async def test_nothing_is_stored_or_counts_as_sent(
        self,
        hass: HomeAssistant,
        hass_storage: dict[str, Any],
        call: Call,
        studio: OpenDisplayStudioData,
    ) -> None:
        dashboard = await created(call, design(deviceId="test-device"))
        before = deepcopy(hass_storage)
        # Who listens has no copy, and is no picture.
        known = {**vars(studio.sent_pictures), "_listeners": None}
        sent = deepcopy(known)

        await asked(call, dashboard, draw=True)
        await hass.async_block_till_done()

        assert hass_storage == before
        assert {**vars(studio.sent_pictures), "_listeners": None} == sent
        assert hass.data[DOMAIN].dashboards.get(dashboard["id"]) == dashboard


def test_a_noisy_picture_stays_far_below_the_limit() -> None:
    noise = Image.frombytes("RGB", (960, 552), urandom(960 * 552 * 3))
    output = BytesIO()
    noise.save(output, format="PNG")

    assert len(thumbnail_png(output.getvalue())) * 20 < thumbnails.MAX_BYTES
