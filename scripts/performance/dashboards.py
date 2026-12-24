"""
The dashboards to measure, and local data for them.

Three are fixtures of the render comparison. None of those has several Inklets or the
size of the largest display, so there is a full dashboard in two sizes. All use what
Studio can do without automatic layouts, so that they stay comparable once those exist.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING, Any, Final

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from PIL import Image

from tests.field_dashboards import item, on_display
from tests.legacy_dashboards import PLOTTED, PLOTTED_STATES, legacy_dashboards
from tests.test_v2_pipeline import kitchen_temperature

if TYPE_CHECKING:
    from homeassistant.util.json import JsonValueType

FIXTURES: Final = ("dashboards/kitchen", "primitives/dlimg", "primitives/plot")
SIZES: Final = ((800, 480), (1200, 1600))
WEATHER: Final = "weather.home"
CALENDARS: Final = ("calendar.family", "calendar.work")
CONDITIONS: Final = ("sunny", "rainy", "partlycloudy", "snowy", "cloudy")
SUMMARIES: Final = ("Zahnarzttermin", "Müll rausbringen", "Besprechung im Büro")
READINGS_PER_DAY: Final = 288
PHOTO: Final = "photo.jpg"
PHOTO_SIZE: Final = (1600, 1200)


def write_photo(config: Path) -> None:
    """Write a photo as large as many frames keep them into the folder of /local/."""
    red = Image.linear_gradient("L").resize(PHOTO_SIZE)
    green = Image.radial_gradient("L").resize(PHOTO_SIZE)
    path = config / "www" / PHOTO
    path.parent.mkdir(exist_ok=True)
    Image.merge("RGB", (red, green, red.rotate(180))).save(path, quality=90)


def _widget(
    item_id: str,
    widget_type: str,
    sources: dict[str, list[str]],
    frame: tuple[int, int, int, int],
    **options: Any,
) -> dict[str, Any]:
    entities = {
        key: [{"id": entity} for entity in chosen] for key, chosen in sources.items()
    }
    return {
        "id": item_id,
        "kind": "widget",
        "widget": {
            "type": widget_type,
            "version": "1.0.0",
            "sources": entities,
            "options": options,
        },
        "frame": dict(zip(("x", "y", "width", "height"), frame, strict=True)),
    }


def full_dashboard(width: int, height: int) -> dict[str, Any]:
    """Return a photo, a calendar, the weather, a history chart and repeated Inklets."""
    column, row = width // 4, height // 4
    sensors = list(PLOTTED_STATES)
    cards = [
        _widget(
            f"card-{index}",
            "sensor-card",
            {"entities": [sensors[index % 2]]},
            (index * column, 3 * row, column, row),
        )
        for index in range(4)
    ]
    items = [
        _widget(
            "calendar",
            "calendar",
            {"calendars": list(CALENDARS)},
            (0, 0, 2 * column, 2 * row),
            view="weeks",
        ),
        _widget(
            "weather",
            "weather",
            {"weather": [WEATHER]},
            (2 * column, 0, 2 * column, row),
        ),
        _widget(
            "chart",
            "sensor-chart",
            {"entities": [PLOTTED]},
            (2 * column, row, 2 * column, row),
        ),
        _widget(
            "list", "sensor-list", {"entities": sensors}, (0, 2 * row, 2 * column, row)
        ),
        item(
            "photo",
            "dlimg",
            url=f"/local/{PHOTO}",
            x=2 * column,
            y=2 * row,
            xsize=column,
            ysize=row,
        ),
        item(
            "greeting",
            "text",
            value="Schöne Grüße aus der Küche",
            x=3 * column + 10,
            y=2 * row + 10,
            size=20,
            max_width=column - 20,
        ),
        *cards,
    ]
    return {
        **on_display(items, width=width, height=height, palette="spectra6"),
        "language": "de",
    }


def dashboards_to_measure() -> dict[str, dict[str, Any]]:
    """Return every dashboard by name."""
    fixtures = legacy_dashboards()
    return {
        **{name: fixtures[name] for name in FIXTURES},
        **{
            f"full/{width}x{height}": full_dashboard(width, height)
            for width, height in SIZES
        },
    }


def recorded_history(entities: list[str]) -> dict[str, list[dict[str, str]]]:
    """Return a reading every five minutes of the last day, as a sensor has them."""
    first = datetime.now(UTC) - timedelta(days=1)
    return {
        entity: [
            {
                "state": f"{20 + (index * index) % 97 / 10}",
                "last_changed": (first + timedelta(minutes=5 * index)).isoformat(),
            }
            for index in range(READINGS_PER_DAY)
        ]
        for entity in entities
    }


def _forecast(now: datetime) -> list[JsonValueType]:
    return [
        {
            "datetime": (now + timedelta(days=day)).isoformat(),
            "condition": CONDITIONS[day % len(CONDITIONS)],
            "temperature": 18 + day,
            "templow": 9 + day,
        }
        for day in range(7)
    ]


def _events(now: datetime) -> list[JsonValueType]:
    return [
        {
            "start": (now + timedelta(days=day, hours=1)).isoformat(),
            "end": (now + timedelta(days=day, hours=2)).isoformat(),
            "summary": SUMMARIES[day % len(SUMMARIES)],
        }
        for day in range(-10, 20)
    ]


def add_local_data(hass: HomeAssistant) -> None:
    """Give Home Assistant the entities and the services that the dashboards read."""
    kitchen_temperature(hass)
    for entity in PLOTTED_STATES:
        name = {"friendly_name": "Wohnzimmer", "unit_of_measurement": "°C"}
        hass.states.async_set(entity, "21.4", name)
    hass.states.async_set(
        WEATHER,
        "sunny",
        {"temperature": 21, "humidity": 55, "friendly_name": "Zuhause"},
    )
    for calendar in CALENDARS:
        hass.states.async_set(calendar, "off", {"friendly_name": "Familie"})

    def answer(key: str, values: list[JsonValueType]) -> Any:
        async def respond(call: ServiceCall) -> dict[str, JsonValueType]:
            return {call.data["entity_id"]: {key: values}}

        return respond

    now = datetime.now(UTC)
    for domain, service, handler in (
        ("weather", "get_forecasts", answer("forecast", _forecast(now))),
        ("calendar", "get_events", answer("events", _events(now))),
    ):
        hass.services.async_register(
            domain, service, handler, supports_response=SupportsResponse.ONLY
        )
