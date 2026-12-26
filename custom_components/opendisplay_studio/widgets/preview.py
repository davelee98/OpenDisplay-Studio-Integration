"""The picture of a widget or a starter that a list shows, such as `preview.png`."""

from __future__ import annotations

from base64 import b64encode
from io import BytesIO
from pathlib import Path
from typing import Final

from PIL import Image

from custom_components.opendisplay_studio.const import LOGGER

PREVIEW_FILE: Final = "preview.png"
# Every picture is shown in the same area, so none may be larger than it.
MAX_PREVIEW_SIZE: Final = (400, 240)
MAX_PREVIEW_BYTES: Final = 200 * 1024


class PreviewError(ValueError):
    """A picture cannot be shown in a list; the message says why."""


def picture_url(data: bytes) -> str:
    """Return the content of a picture as a data URL, or raise `PreviewError`."""
    if len(data) > MAX_PREVIEW_BYTES:
        message = f"it is larger than {MAX_PREVIEW_BYTES // 1024} KB"
        raise PreviewError(message)
    try:
        # The file may be from a stranger, so no other reader of Pillow gets it.
        with Image.open(BytesIO(data), formats=["PNG"]) as image:
            size = image.size
    # Pillow has no common error for a damaged picture.
    except Exception as err:
        message = "it is not a PNG picture"
        raise PreviewError(message) from err
    if size[0] > MAX_PREVIEW_SIZE[0] or size[1] > MAX_PREVIEW_SIZE[1]:
        message = (
            f"it is larger than {MAX_PREVIEW_SIZE[0]} x {MAX_PREVIEW_SIZE[1]} pixels"
        )
        raise PreviewError(message)
    return "data:image/png;base64," + b64encode(data).decode("ascii")


def read_picture(path: Path) -> str | None:
    """
    Return a picture that a list shows as a data URL.

    There is none when the file is missing or does not fit the area it is shown in.
    Reads the disk: call it in an executor.
    """
    if not path.is_file():
        return None
    try:
        return picture_url(path.read_bytes())
    except PreviewError as err:
        LOGGER.warning("%s/%s is not used: %s", path.parent.name, path.name, err)
        return None


def read_preview(directory: Path) -> str | None:
    """Return the preview of the widget in `directory`; without one it still loads."""
    return read_picture(directory / PREVIEW_FILE)
