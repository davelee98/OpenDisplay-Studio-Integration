"""
Write the list of the Python files that Studio ships.

The problem report names files and Inklets only when they are on this list, because a
user can add files of their own to the folder of the integration, with a name of a
person in them. Run

    python -m scripts.shipped_files

after adding, renaming or removing a Python file of the integration. A test fails until
the list is right.
"""

from __future__ import annotations

import json

from custom_components.opendisplay_studio.safe_values import (
    PACKAGE_FOLDER,
    SHIPPED_LIST,
)

COMMAND = "python -m scripts.shipped_files"


def render() -> str:
    """Return the list for the files that are in the folder now."""
    files = sorted(
        path.relative_to(PACKAGE_FOLDER).as_posix()
        for path in PACKAGE_FOLDER.rglob("*.py")
    )
    return json.dumps(files, indent=2) + "\n"


def main() -> None:
    """Write the list."""
    SHIPPED_LIST.write_text(render(), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
