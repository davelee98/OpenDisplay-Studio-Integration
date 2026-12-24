"""
Choose the Home Assistant versions to test with and print them as job outputs.

The oldest one is the version in `hacs.json`, the newest the latest stable release. The
tests also need `pytest-homeassistant-custom-component`, which is made for exactly one
Home Assistant version and can come out weeks later. Until then they run with the
newest stable version that it supports, and a warning names the gap.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Iterable, Mapping
from pathlib import Path
from typing import Any, Final
from urllib.request import urlopen

ROOT: Final = Path(__file__).resolve().parents[2]
TEST_PLUGIN: Final = "pytest-homeassistant-custom-component"
PLUGIN_REQUIREMENT: Final = re.compile(r"homeassistant\s*\(?==\s*([^\s;)]+)")
STABLE_VERSION: Final = re.compile(r"\d+(\.\d+)+")


def oldest_version() -> str:
    """Return the oldest Home Assistant version that Studio supports."""
    metadata = json.loads((ROOT / "hacs.json").read_text(encoding="utf-8"))
    return str(metadata["homeassistant"])


def _number(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split("."))


def stable_versions(project: Mapping[str, Any]) -> list[str]:
    """Return the stable releases of a PyPI project that can be used, newest first."""
    usable = [
        version
        for version, files in project["releases"].items()
        if STABLE_VERSION.fullmatch(version)
        and any(not file["yanked"] for file in files)
    ]
    return sorted(usable, key=_number, reverse=True)


def _pypi(path: str) -> dict[str, Any]:
    with urlopen(f"https://pypi.org/pypi/{path}/json", timeout=60) as response:
        project: dict[str, Any] = json.load(response)
    return project


def supported_version(requirements: Iterable[str]) -> str | None:
    """Return the stable Home Assistant version that a plugin release is made for."""
    for requirement in requirements:
        match = PLUGIN_REQUIREMENT.match(requirement)
        if match and STABLE_VERSION.fullmatch(match[1]):
            return match[1]
    return None


def newest_testable_version() -> str:
    """Return the newest stable version for which the test plugin exists."""
    for release in stable_versions(_pypi(TEST_PLUGIN)):
        requirements = _pypi(f"{TEST_PLUGIN}/{release}")["info"]["requires_dist"]
        version = supported_version(requirements)
        if version is not None:
            return version
    message = f"{TEST_PLUGIN} supports no stable Home Assistant version"
    raise ValueError(message)


def job_outputs(oldest: str, testable: str, latest: str) -> str:
    """Return the versions to test and the latest one in the form of job outputs."""
    # The two are the same when hacs.json names the newest version.
    tested = list(dict.fromkeys((oldest, testable)))
    return f"tested={json.dumps(tested)}\nlatest={latest}\n"


def main() -> None:
    """Print the outputs, and a warning when the tests cannot use the latest version."""
    latest = stable_versions(_pypi("homeassistant"))[0]
    testable = newest_testable_version()
    if testable != latest:
        sys.stderr.write(
            f"::warning::The latest stable Home Assistant is {latest}, but "
            f"{TEST_PLUGIN} supports {testable} at most. The test suite "
            f"runs with {testable}. With {latest} run only the comparison of legacy "
            "dashboards and the setup of Studio without and with a wheel of "
            "odl-layout.\n"
        )
    sys.stdout.write(job_outputs(oldest_version(), testable, latest))


if __name__ == "__main__":
    main()
