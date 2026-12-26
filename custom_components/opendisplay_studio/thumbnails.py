"""Small pictures of the saved dashboards, for the list of dashboards."""

from __future__ import annotations

import asyncio
from collections import OrderedDict
from dataclasses import dataclass
from io import BytesIO
from time import monotonic
from typing import TYPE_CHECKING, Any, Final
from weakref import ReferenceType, ref

from PIL import Image

from .const import DOMAIN
from .delivery import async_render_dashboard, picture_traits

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .dashboards import Dashboard
    from .delivery import PictureTraits
    from .widgets import WidgetRegistry

# A card draws a display in 240 x 92. This is sharp on fine screens, a tall one too.
THUMBNAIL_SIZE: Final = (480, 276)
MAX_BYTES: Final = 8 * 1024 * 1024
# How long the data in a picture counts as that of today.
MAX_AGE_SECONDS: Final = 300


def thumbnail_png(png: bytes) -> bytes:
    """Return a picture that fits the card; one that already does keeps its size."""
    output = BytesIO()
    with Image.open(BytesIO(png)) as image:
        small = image.convert("RGB")
    small.thumbnail(THUMBNAIL_SIZE)
    small.save(output, format="PNG", optimize=True)
    return output.getvalue()


def _shape(dashboard: Dashboard) -> dict[str, int]:
    display = dashboard["display"]
    return {key: display[key] for key in ("width", "height", "rotation")}


@dataclass(frozen=True, slots=True)
class Thumbnail:
    """The picture of a dashboard, and what it was drawn from."""

    png: bytes
    updated_at: Any
    shape: dict[str, int]
    # Weak, because a reload replaces the registry and its packages can go.
    registry: ReferenceType[WidgetRegistry]
    drawn_at: float
    # What the display changed about it then.
    traits: PictureTraits

    def is_current(self, hass: HomeAssistant, dashboard: Dashboard) -> bool:
        """Return whether drawing the dashboard again would be a waste."""
        registry = hass.data[DOMAIN].widgets
        device_id = dashboard["display"]["deviceId"]
        return (
            self.updated_at == dashboard.get("updatedAt")
            and self.traits == picture_traits(hass, dashboard, device_id)
            and self.registry() is registry
            and monotonic() - self.drawn_at < MAX_AGE_SECONDS
        )


class Thumbnails:
    """
    Draws the saved dashboards one at a time and keeps the pictures in memory.

    They have no place in the `RenderCache`: a long list would drop the pictures that
    displays are about to fetch from it.
    """

    def __init__(self) -> None:
        """Know no picture yet."""
        # The one that was not used for longest comes first.
        self._kept: OrderedDict[str, Thumbnail] = OrderedDict()
        # However many panels ask, a render place stays free for editors and displays.
        self._drawing = asyncio.Lock()

    @property
    def byte_count(self) -> int:
        """How much memory the pictures take."""
        return sum(len(thumbnail.png) for thumbnail in self._kept.values())

    def find(self, dashboard: Dashboard) -> Thumbnail | None:
        """Return the picture there is, also an older one if the display is the same."""
        thumbnail = self._kept.get(dashboard["id"])
        if thumbnail is None or thumbnail.shape != _shape(dashboard):
            return None
        self._kept.move_to_end(dashboard["id"])
        return thumbnail

    def forget(self, dashboard_id: str) -> None:
        """Drop the picture of a dashboard that is gone."""
        self._kept.pop(dashboard_id, None)

    async def async_draw(self, hass: HomeAssistant, dashboard_id: str) -> None:
        """Draw a saved dashboard as designed, unless its picture is current."""
        async with self._drawing:
            data = hass.data[DOMAIN]
            # While this waited, it may have changed or another panel may have drawn it.
            dashboard = data.dashboards.get(dashboard_id)
            if dashboard is None:
                return
            registry = data.widgets
            known = self.find(dashboard)
            if known is not None and known.is_current(hass, dashboard):
                return
            started = monotonic()
            rendered = await async_render_dashboard(hass, dashboard, for_device=False)
            png = await data.renderer.async_run_job(thumbnail_png, rendered.picture.png)
            if data.dashboards.get(dashboard_id) is None:
                return
            self._keep(
                dashboard_id,
                Thumbnail(
                    png,
                    dashboard.get("updatedAt"),
                    _shape(dashboard),
                    ref(registry),
                    started,
                    rendered.traits,
                ),
            )

    async def async_shrink(self, hass: HomeAssistant, png: bytes) -> bytes:
        """Return a small copy of a picture that somebody else keeps."""
        async with self._drawing:
            renderer = hass.data[DOMAIN].renderer
            small: bytes = await renderer.async_run_job(thumbnail_png, png)
            return small

    def _keep(self, dashboard_id: str, thumbnail: Thumbnail) -> None:
        self._kept[dashboard_id] = thumbnail
        self._kept.move_to_end(dashboard_id)
        while self.byte_count > MAX_BYTES:
            self._kept.popitem(last=False)
