"""Constants for OpenDisplay Studio."""

from __future__ import annotations

import logging
from datetime import timedelta
from typing import Final

DOMAIN = "opendisplay_studio"
NAME = "OpenDisplay Studio"
INTEGRATION_VERSION = "0.3.0"

DEFAULT_WIDTH = 800
DEFAULT_HEIGHT = 480
RENDER_CACHE_TTL_SECONDS = 300
RENDER_CACHE_MAX_ITEMS = 32
RENDER_HTTP_PATH = "/api/opendisplay_studio/render/{token}.png"
RENDER_CONCURRENCY = 2
# How long one source of a picture may take before it counts as failed.
DATA_TIMEOUT_SECONDS: Final = 10
# Attributes with a secret that opens a picture. They change by themselves, and Studio
# never shows them: a dashboard can be exported, and a picture can be seen by anybody.
HIDDEN_ATTRIBUTES: Final = frozenset(
    {"access_token", "entity_picture", "entity_picture_local"}
)
# The clock can jump, and Home Assistant sets its timers only once. So nothing waits for
# longer than this without a look at the clock.
LONGEST_TIMER: Final = timedelta(minutes=15)

PANEL_URL_PATH = "opendisplay-studio"
PANEL_STATIC_URL = "/opendisplay_studio_frontend"
PANEL_WEB_COMPONENT = "ods-app"
STORAGE_KEY = f"{DOMAIN}.dashboards"
STORAGE_VERSION = 1
SCHEMA_VERSION = 1

# What `opendisplay.upload_image` can be told about dithering and refreshing, in its own
# words. A dashboard may have all of them, whichever OpenDisplay is installed. The types
# `DitherMode` and `RefreshMode` of the panel have the same values.
DITHER_MODES: Final = (
    "none",
    "burkes",
    "ordered",
    "floyd_steinberg",
    "atkinson",
    "stucki",
    "sierra",
    "sierra_lite",
    "jarvis_judice_ninke",
    "dizzy",
)
REFRESH_MODES: Final = ("full", "fast", "partial")
# The values of each display setting that is left out while the user has not chosen one.
OPTIONAL_DISPLAY_CHOICES: Final = {
    "ditherMode": DITHER_MODES,
    "refreshMode": REFRESH_MODES,
}

LOGGER = logging.getLogger(__package__)

# Media Source identifiers of the form `sent-<token>` name a picture the editor sent.
SENT_PREFIX = "sent-"

# Events of OpenDisplay from HACS about a picture that waited for a sleeping display.
# The second also comes when OpenDisplay gives up before the time is over.
EVENT_CONTENT_DELIVERED: Final = "opendisplay_content_delivered"
EVENT_CONTENT_EXPIRED: Final = "opendisplay_content_expired"
