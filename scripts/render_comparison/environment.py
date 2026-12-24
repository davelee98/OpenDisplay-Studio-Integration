"""The versions, fonts and platform a run was drawn with."""

from __future__ import annotations

import platform
from hashlib import sha256
from importlib.metadata import distributions

from PIL import features

from custom_components.opendisplay_studio.fonts import (
    FONT_EXTENSIONS,
    RENDERER_FOLDER,
    STUDIO_FOLDER,
)

# Libraries inside Pillow that shape and draw text.
TEXT_LIBRARIES = ("freetype2", "raqm", "fribidi", "harfbuzz")
FONT_FOLDERS = {"odl-renderer": RENDERER_FOLDER, "studio": STUDIO_FOLDER}


def _package_versions() -> dict[str, str]:
    return {
        f"package {package.metadata['Name'].lower()}": package.version
        for package in distributions()
    }


def _text_library_versions() -> dict[str, str]:
    return {
        f"text library {name}": str(features.version(name) or "not available")
        for name in TEXT_LIBRARIES
    }


def _font_hashes() -> dict[str, str]:
    return {
        f"{owner} font {path.name}": sha256(path.read_bytes()).hexdigest()
        for owner, folder in FONT_FOLDERS.items()
        for path in folder.iterdir()
        if path.suffix in FONT_EXTENSIONS
    }


def describe_environment(fixed_inputs: dict[str, str]) -> dict[str, str]:
    """Return everything that may change a picture, beside the inputs of the run."""
    return {
        "platform": platform.platform(),
        "machine": platform.machine(),
        "python": platform.python_version(),
        **_text_library_versions(),
        **_font_hashes(),
        **_package_versions(),
        **fixed_inputs,
    }
