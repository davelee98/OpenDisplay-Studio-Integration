"""Studio knows every entity that a dashboard shows, also in plots and pictures."""

from __future__ import annotations

from types import SimpleNamespace
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.exceptions import HomeAssistantError

from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)

from .test_history import FETCH, plot_element, record
from .test_images import image_element, png, primitive_item
from .test_items import container, dashboard
from .test_widgets import HELLO_MANIFEST, package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine
    from pathlib import Path

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

CAMERA = "homeassistant.components.camera.async_get_image"
IMAGE = "homeassistant.components.image.async_get_image"
DRAWS_BOTH = """
def render(context):
    return [
        {
            "type": "plot",
            "x_start": 20,
            "y_start": 20,
            "x_end": 90,
            "y_end": 60,
            "data": [{"entity": "sensor.inside"}],
        },
        {
            "type": "dlimg",
            "url": "image.map",
            "x": 20,
            "y": 20,
            "xsize": 30,
            "ysize": 30,
        },
    ]


RENDERER = render
"""


def plot(*entities: str) -> dict[str, Any]:
    element = plot_element()
    [series] = element["data"]
    data = [{**series, "entity": entity} for entity in entities]
    return {**primitive_item({**element, "data": data}), "id": "plot"}


async def preview(call: Call, *items: dict[str, Any]) -> tuple[list[str], set[str]]:
    """Return the entities of a preview and the codes of its warnings."""
    response = await call("compose_preview", dashboard=dashboard(list(items)))
    assert response["success"], response
    result = response["result"]
    codes = {warning["code"] for warning in result["warnings"]}
    return result["dependencies"]["entities"], codes


async def test_the_entities_of_a_plot(call: Call) -> None:
    numbers = [record(50, "18"), record(5, "25")]
    history = {"sensor.one": numbers, "sensor.two": numbers}
    with patch(FETCH, return_value=history):
        found = await preview(call, plot("sensor.one", "sensor.two"))

    assert found == (["sensor.one", "sensor.two"], set())


@pytest.mark.parametrize(
    ("history", "warning"),
    [
        ({"return_value": {}}, "history_empty"),
        ({"return_value": None}, "recorder_not_running"),
        ({"side_effect": OSError("broken")}, "history_failed"),
    ],
)
async def test_a_plot_that_is_left_out_can_come_back(
    call: Call, history: dict[str, Any], warning: str
) -> None:
    with patch(FETCH, **history):
        found = await preview(call, container("box", [plot("sensor.new")]))

    assert found == (["sensor.new"], {warning})


@pytest.mark.parametrize(
    ("fetch", "entity_id"), [(CAMERA, "camera.door"), (IMAGE, "image.map")]
)
@pytest.mark.parametrize("fails", [False, True])
async def test_the_entity_of_a_picture(
    call: Call, fetch: str, entity_id: str, *, fails: bool
) -> None:
    answer = (
        {"side_effect": HomeAssistantError("asleep")}
        if fails
        else {"return_value": SimpleNamespace(content=png())}
    )
    with patch(fetch, **answer):
        found = await preview(call, primitive_item(image_element(entity_id)))

    assert found == ([entity_id], {"image_failed"} if fails else set())


async def test_the_entities_that_an_inklet_draws_by_itself(
    call: Call, studio: OpenDisplayStudioData, tmp_path: Path
) -> None:
    package(tmp_path, "both", HELLO_MANIFEST.format(widget_id="both"), DRAWS_BOTH)
    studio.widgets = WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, tmp_path)

    entities, _ = await preview(call, widget_item("both"))

    assert entities == ["image.map", "sensor.inside"]


async def test_what_is_hidden_or_not_an_entity_does_not_count(call: Call) -> None:
    file = primitive_item(image_element("/local/camera.door"))

    entities, _ = await preview(call, {**plot("sensor.one"), "hidden": True}, file)

    assert entities == []
