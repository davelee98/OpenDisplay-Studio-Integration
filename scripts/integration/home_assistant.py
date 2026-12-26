"""
Choose the Home Assistant version to test with and print it as a job output.

It is the newest stable one that `pytest-homeassistant-custom-component` supports. Each
release of that plugin is made for exactly one version and can come out weeks later than
that. Until then a warning names the gap. The jobs that do not need the plugin use the
latest stable release, which is the second output.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Iterable, Mapping
from typing import Any, Final
from urllib.request import urlopen

TEST_PLUGIN: Final = "pytest-homeassistant-custom-component"
PLUGIN_REQUIREMENT: Final = re.compile(r"homeassistant\s*\(?==\s*([^\s;)]+)")
STABLE_VERSION: Final = re.compile(r"\d+(\.\d+)+")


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


def _published(project: Mapping[str, Any], version: str) -> str:
    return min(str(file["upload_time"]) for file in project["releases"][version])


def newest_testable_version(home_assistant: Mapping[str, Any]) -> str:
    """Return the newest stable version for which the test plugin exists."""
    plugin = _pypi(TEST_PLUGIN)
    best = None
    better = stable_versions(home_assistant)
    # A later release of the plugin can be for an older Home Assistant.
    for release in stable_versions(plugin):
        published = _published(plugin, release)
        # It cannot be for one that came out after it. This saves hundreds of requests.
        if all(_published(home_assistant, one) > published for one in better):
            continue
        requirements = _pypi(f"{TEST_PLUGIN}/{release}")["info"]["requires_dist"]
        version = supported_version(requirements)
        if version in better:
            best = version
            better = better[: better.index(version)]
    if best is None:
        message = f"{TEST_PLUGIN} supports no stable Home Assistant version"
        raise ValueError(message)
    return best


def main() -> None:
    """Print the outputs, and a warning when the tests cannot use the latest version."""
    home_assistant = _pypi("homeassistant")
    latest = stable_versions(home_assistant)[0]
    tested = newest_testable_version(home_assistant)
    if tested != latest:
        sys.stderr.write(
            f"::warning::The latest stable Home Assistant is {latest}, but "
            f"{TEST_PLUGIN} supports {tested} at most, so the test "
            "suite runs with that. Only the setup without a wheel and the comparison "
            f"of legacy dashboards run with {latest}.\n"
        )
    sys.stdout.write(f"tested={tested}\nlatest={latest}\n")


if __name__ == "__main__":
    main()
