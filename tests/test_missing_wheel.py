"""The checks of the test that starts Home Assistant without a wheel of odl-layout."""

from __future__ import annotations

import json
import os
import sys
import time
from http import HTTPStatus
from pathlib import Path
from typing import Any

import pytest
import requests

from scripts.dev_environment import DevEnvironmentError
from scripts.integration.missing_wheel import (
    EXPLANATION,
    failed_start_problems,
    installation_seconds,
    package_index,
    require_version,
    run_with_limit,
    rust_programs,
    working_start_problems,
)


def message(seconds: float, text: str, logger: str = "util.package") -> dict[str, Any]:
    return {"seconds": seconds, "text": text, "logger": f"homeassistant.{logger}"}


def failed_start(**changes: Any) -> dict[str, Any]:
    """Return a start in which only Studio failed, as it should."""
    return {
        "home assistant": "RUNNING",
        "recovery mode": False,
        "studio": ["not_loaded"],
        "picture size": 0,
        "native engine": None,
        "odl-layout": "0.1.2",
        "notifications": ["Could not be set up: opendisplay_studio"],
        "messages": [
            message(1, "Attempting install of pyotp==2.10.0"),
            message(2, "Attempting install of odl-layout==999.0.0"),
            message(3, f"Unable to install package odl-layout==999.0.0: {EXPLANATION}"),
            message(3, "Attempting install of odl-layout==999.0.0"),
            message(4.5, "Requirements not found: ['odl-layout==999.0.0']", "setup"),
        ],
        **changes,
    }


@pytest.mark.usefixtures("socket_enabled")
def test_the_index_offers_the_files_of_one_package(tmp_path: Path) -> None:
    (tmp_path / "odl_layout-1-py3-none-any.whl").write_bytes(b"wheel")
    (tmp_path / "odl_renderer-1-py3-none-any.whl").touch()

    with package_index(tmp_path) as address:
        files = address.removesuffix("simple") + "files"
        page = requests.get(f"{address}/odl-layout/", timeout=5)
        file = requests.get(f"{files}/odl_layout-1-py3-none-any.whl", timeout=5)
        missing = requests.get(f"{address}/pillow/", timeout=5)

    assert page.text.count("<a ") == 1
    assert 'href="/files/odl_layout-1-py3-none-any.whl"' in page.text
    assert file.content == b"wheel"
    assert missing.status_code == HTTPStatus.NOT_FOUND


def test_only_the_version_of_the_layout_library_changes(tmp_path: Path) -> None:
    manifest = tmp_path / "custom_components/opendisplay_studio/manifest.json"
    manifest.parent.mkdir(parents=True)
    requirements = ["odl-layout==0.1.1", "odl-renderer>=0.5.13"]
    manifest.write_text(json.dumps({"version": "1", "requirements": requirements}))

    require_version(tmp_path, "2")

    assert json.loads(manifest.read_text()) == {
        "version": "1",
        "requirements": ["odl-layout==2", "odl-renderer>=0.5.13"],
    }


def test_the_time_covers_every_attempt_to_install_the_library() -> None:
    assert installation_seconds(failed_start()["messages"]) == (2, 2.5)
    assert installation_seconds([message(1, "Setting up http", "setup")]) == (0, 0.0)


def test_a_failure_that_only_stops_studio_is_fine() -> None:
    assert failed_start_problems(failed_start(), "0.1.2") == []


@pytest.mark.parametrize(
    ("changes", "problem"),
    [
        ({"home assistant": "STOPPING"}, "not running"),
        ({"recovery mode": True}, "recovery mode"),
        ({"studio": ["loaded"]}, "set up without its library"),
        ({"messages": []}, "does not explain"),
        ({"notifications": []}, "not told"),
        ({"odl-layout": None}, "odl-layout None is installed"),
        (
            {
                "messages": [
                    message(0, "Attempting install of odl-layout==999.0.0"),
                    message(90, f"odl-layout==999.0.0: {EXPLANATION}"),
                ]
            },
            "took 90 seconds",
        ),
    ],
)
def test_a_failure_that_does_more_harm_is_reported(
    changes: dict[str, Any], problem: str
) -> None:
    (found,) = failed_start_problems(failed_start(**changes), "0.1.2")

    assert problem in found


def test_a_start_with_the_wheel_has_to_draw_the_stored_dashboard() -> None:
    working = {
        "studio": ["loaded"],
        "picture size": 600,
        "native engine": "loaded",
        "odl-layout": "2",
    }

    assert working_start_problems(working, "2") == []
    assert len(working_start_problems({**working, "picture size": 0}, "2")) == 1
    assert len(working_start_problems(failed_start(), "2")) == 4


def test_a_wheel_with_a_broken_native_engine_is_reported() -> None:
    state = {
        "studio": ["loaded"],
        "picture size": 600,
        "native engine": "ImportError: invalid ELF header",
        "odl-layout": "2",
    }

    (problem,) = working_start_problems(state, "2")

    assert "invalid ELF header" in problem


def test_a_start_that_hangs_is_stopped_with_its_children_and_keeps_its_log(
    tmp_path: Path,
) -> None:
    log = tmp_path / "start.log"
    code = (
        "import subprocess, sys, time\n"
        "child = subprocess.Popen(['sleep', '60'])\n"
        "print(child.pid, flush=True)\n"
        "time.sleep(60)\n"
    )

    with pytest.raises(DevEnvironmentError, match="stopped after 2 seconds"):
        run_with_limit([sys.executable, "-c", code], os.environ, log, 2)

    child = Path("/proc", log.read_text().strip())
    # The system needs a moment to clear away a process whose parent is gone.
    deadline = time.monotonic() + 5
    while child.exists() and time.monotonic() < deadline:
        time.sleep(0.05)
    assert not child.exists()


def test_a_start_that_fails_names_its_log(tmp_path: Path) -> None:
    log = tmp_path / "start.log"

    with pytest.raises(DevEnvironmentError, match=r"code 3, see .*start\.log"):
        run_with_limit([sys.executable, "-c", "exit(3)"], os.environ, log, 60)


def test_a_downloaded_rust_toolchain_is_found(tmp_path: Path) -> None:
    assert rust_programs(tmp_path) == []
    program = tmp_path / ".cache/rust/bin/cargo"
    program.parent.mkdir(parents=True)
    program.touch()

    assert rust_programs(tmp_path) == [".cache/rust/bin/cargo"]
