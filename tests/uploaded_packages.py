"""Packages of Inklets as ZIP files, whose code leaves a trace if anything runs it."""

from __future__ import annotations

from io import BytesIO
from typing import TYPE_CHECKING
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from PIL import Image

if TYPE_CHECKING:
    from collections.abc import Mapping
    from pathlib import Path

FOLDER = "washing_machine/"
WIDGET_ID = "washing-machine"
MANIFEST = """\
api: 1
id: washing-machine
name: Washing machine
version: 1.2.0
description: Shows what the machine does
icon: mdi:washing-machine
author: Jane Doe
layout:
  defaultSize: {width: 200, height: 100}
  minSize: {width: 100, height: 50}
provider: provider.py
"""


def picture(size: tuple[int, int] = (20, 10), picture_format: str = "PNG") -> bytes:
    """Return a picture as the file `preview.png` holds it."""
    output = BytesIO()
    Image.new("RGB", size, "white").save(output, format=picture_format)
    return output.getvalue()


def code_that_leaves(trace: Path) -> str:
    """Return Python that writes a file as soon as it runs."""
    return f"from pathlib import Path\nPath({str(trace)!r}).write_text('ran')\n"


def package_files(
    trace: Path | None = None, manifest: str = MANIFEST
) -> dict[str, str | bytes]:
    """Return the files of a whole package, by their path in its folder."""
    code = "" if trace is None else code_that_leaves(trace)
    return {
        "widget.yml": manifest,
        "renderer.py": code + "RENDERER = list\n",
        "provider.py": code + "PROVIDER = None\n",
        "migrations.py": code + "MIGRATIONS = {}\n",
        "translations/en.json": "{}",
        "preview.png": picture(),
    }


def zipped(
    files: Mapping[str, str | bytes], folder: str = FOLDER, method: int = ZIP_DEFLATED
) -> bytes:
    """Return a ZIP file with `files` in `folder`."""
    output = BytesIO()
    with ZipFile(output, "w", method) as archive:
        for name, content in files.items():
            archive.writestr(folder + name, content)
    return output.getvalue()


def zipped_entries(entries: list[tuple[ZipInfo | str, str | bytes]]) -> bytes:
    """Return a ZIP file with a whole package, and these entries as they are."""
    output = BytesIO(zipped(package_files()))
    with ZipFile(output, "a", ZIP_DEFLATED) as archive:
        for entry, content in entries:
            archive.writestr(entry, content)
    return output.getvalue()


def write_package(directory: Path, files: Mapping[str, str | bytes]) -> None:
    """Put a package on the disk, as an administrator who copies it does."""
    for name, content in files.items():
        path = directory / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content.encode() if isinstance(content, str) else content)
