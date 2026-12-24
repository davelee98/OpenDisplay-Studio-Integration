"""
Create a clean environment for one Home Assistant version and one pair of libraries.

The rest comes from `requirements_test.txt`, but where Home Assistant ships a package,
its own version replaces the one in that file. The libraries are the wheels in a folder,
or with `--baseline` the released ones that draw the approved legacy dashboards.
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
from collections.abc import Collection
from pathlib import Path
from typing import Final

from scripts.dev_environment import (
    LIBRARIES,
    REQUIREMENTS,
    DevEnvironmentError,
    constraints_file,
    create_environment,
    environment_python,
    remaining_requirements,
    requirement_name,
    run,
)
from scripts.integration.home_assistant import TEST_PLUGIN
from scripts.integration.wheels import file_hash, find_wheel
from scripts.render_comparison import APPROVED_RENDERER

HOME_ASSISTANT: Final = "homeassistant"
# Comes with the test plugin otherwise. The comparison stops the clock with it.
CLOCK_LIBRARY: Final = "freezegun"
FAILURE: Final = "Installation failed, see above"
# Prints the hash of the file that each library named on the command line came from.
PRINT_SOURCES: Final = """\
import importlib.metadata, json, sys
def source(name):
    text = importlib.metadata.distribution(name).read_text("direct_url.json") or "{}"
    return json.loads(text).get("archive_info", {}).get("hashes", {}).get("sha256")
print(json.dumps({name: source(name) for name in sys.argv[1:]}))
"""


def _names(requirements: str) -> set[str]:
    return {name for line in requirements.splitlines() if (name := _name(line))}


def _name(line: str) -> str | None:
    return None if line.startswith("#") else requirement_name(line)


def shared_requirements(
    requirements: str, home_assistant: str, constraints: str, *, test_plugin: bool
) -> str:
    """
    Return the test requirements for another Home Assistant version.

    A package that Home Assistant ships loses its version here and gets it from the
    constraints. The libraries under test are left out.
    """
    shipped = _names(constraints)
    left_out = {*LIBRARIES, HOME_ASSISTANT}
    added = [f"{HOME_ASSISTANT}=={home_assistant}"]
    if not test_plugin:
        left_out.add(TEST_PLUGIN)
        added.append(CLOCK_LIBRARY)
    lines = [
        requirement_name(line) or "" if _name(line) in shipped else line
        for line in remaining_requirements(requirements, left_out).splitlines()
    ]
    return "\n".join([*added, *lines]) + "\n"


def released_pin(requirements: str, name: str) -> str:
    """Return the line of the test requirements that pins a library."""
    return next(line for line in requirements.splitlines() if _name(line) == name)


def _check_wheels(python: str, wheels: Collection[Path]) -> None:
    """Raise unless each library was installed from its wheel and not from PyPI."""
    installed = json.loads(
        run([python, "-I", "-c", PRINT_SOURCES, *LIBRARIES], FAILURE)
    )
    if sorted(installed.values(), key=str) != sorted(map(file_hash, wheels)):
        message = f"The libraries were not installed from the wheels: {installed}"
        raise DevEnvironmentError(message)


def create(
    environment: Path, home_assistant: str, wheels: Path | None, *, test_plugin: bool
) -> None:
    """Create the environment; without `wheels` it holds the approved baseline."""
    if environment.exists():
        message = f"{environment} already exists, so it may not be clean"
        raise DevEnvironmentError(message)
    requirements = REQUIREMENTS.read_text(encoding="utf-8")
    if wheels is None:
        files = []
        libraries = [
            released_pin(requirements, "odl-layout"),
            f"odl-renderer=={APPROVED_RENDERER}",
        ]
    else:
        files = [find_wheel(wheels, name).resolve() for name in LIBRARIES]
        libraries = [str(file) for file in files]
    create_environment(environment)
    python = environment_python(environment)
    pip_install = (python, "-I", "-m", "pip", "install")
    # Home Assistant comes first, because it holds the versions of the rest.
    run(
        [*pip_install, "--no-deps", f"{HOME_ASSISTANT}=={home_assistant}"],
        FAILURE,
        capture=False,
    )
    constraints = constraints_file(python, FAILURE)
    with tempfile.TemporaryDirectory() as folder:
        shared = Path(folder) / "requirements.txt"
        shared.write_text(
            shared_requirements(
                requirements,
                home_assistant,
                Path(constraints).read_text(encoding="utf-8"),
                test_plugin=test_plugin,
            ),
            encoding="utf-8",
        )
        sources = ("--constraint", constraints, "-r", str(shared), *libraries)
        run([*pip_install, *sources], FAILURE, capture=False)
    run([python, "-I", "-m", "pip", "check"], FAILURE, capture=False)
    if files:
        _check_wheels(python, files)


def main(arguments: list[str] | None = None) -> int:
    """Create the environment described on the command line."""
    parser = argparse.ArgumentParser(prog="integration.environment")
    parser.add_argument("environment", type=Path, help="folder that must not exist yet")
    parser.add_argument("--home-assistant", required=True, metavar="VERSION")
    libraries = parser.add_mutually_exclusive_group(required=True)
    libraries.add_argument("--wheels", type=Path, help="folder with the built wheels")
    libraries.add_argument(
        "--baseline",
        action="store_true",
        help=f"install the approved renderer {APPROVED_RENDERER} instead",
    )
    parser.add_argument(
        "--without-test-plugin",
        action="store_true",
        help=f"for a Home Assistant version that {TEST_PLUGIN} does not support",
    )
    parsed = parser.parse_args(arguments)
    try:
        create(
            parsed.environment,
            parsed.home_assistant,
            parsed.wheels,
            test_plugin=not parsed.without_test_plugin,
        )
    except DevEnvironmentError as err:
        sys.stderr.write(f"The environment is not usable: {err}\n")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
