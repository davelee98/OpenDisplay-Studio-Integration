"""
Test what a user meets when `odl-taffy` has no wheel for the computer.

A real Home Assistant starts with a copy of Studio that needs a version of the library
from a local package index. That index first has only the source distribution and a
wheel for another platform, and later the right wheel as well. The version is not on
PyPI, and Home Assistant gets no other index, so nothing else can be installed instead.
Only the first start uses PyPI, where a new Home Assistant gets its own packages. Rust
is hidden from Home Assistant, as in its container.

`environment` is one made by `environment.py` without the test plugin. It is changed:
the library is upgraded and removed in it. `work` must not exist yet. It keeps the
messages of every start in `results`.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import threading
import tomllib
from collections.abc import Iterator, Mapping, Sequence
from contextlib import contextmanager
from functools import partial
from hashlib import sha256
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Final

from scripts.dev_environment import (
    ROOT,
    DevEnvironmentError,
    check_checkout,
    constraints_file,
    environment_python,
    requirement_name,
    run,
)
from scripts.integration.wheels import find_wheel

LIBRARY: Final = "odl-layout"
NEW_VERSION: Final = "999.0.0"
DOMAIN: Final = "opendisplay_studio"
START: Final = Path(__file__).with_name("home_assistant_start.py")
SYSTEM_PATH: Final = "/usr/bin:/bin"
RUST_PROGRAMS: Final = ("cargo", "rustc", "rustup", "rustup-init")
# What the build backend of the library says without Rust.
EXPLANATION: Final = "odl-taffy has to be built from source here"
# Home Assistant tries three times. Compiling, or downloading Rust, takes far longer.
MAXIMUM_SECONDS: Final = 60
# A start takes seconds. One that hangs has to stop long before the job does, because a
# job that runs out of time uploads no logs.
START_LIMIT_SECONDS: Final = 300
FAILURE: Final = "The test cannot be prepared, see above"


class _Index(BaseHTTPRequestHandler):
    """Serve a folder of packages in the form that installers ask for."""

    def __init__(self, folder: Path, *arguments: Any) -> None:
        self.folder = folder
        super().__init__(*arguments)

    def do_GET(self) -> None:
        """Answer with a list of files or with one of them."""
        kind, _, name = self.path.strip("/").partition("/")
        files = {file.name: file for file in self.folder.iterdir()}
        if kind == "files" and name in files:
            self._answer(files[name].read_bytes(), "application/octet-stream")
            return
        links = [
            f'<a href="/files/{file}">{file}</a>'
            for file in sorted(files)
            if requirement_name(file.partition("-")[0]) == name
        ]
        if kind == "simple" and links:
            self._answer("\n".join(links).encode(), "text/html")
        else:
            self.send_error(HTTPStatus.NOT_FOUND)

    def _answer(self, content: bytes, content_type: str) -> None:
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(content)

    do_HEAD = do_GET  # noqa: N815

    def log_message(self, *_: Any) -> None:
        """Keep the output short."""


@contextmanager
def package_index(folder: Path) -> Iterator[str]:
    """Serve the packages in `folder` and give the address of the index."""
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(_Index, folder))
    thread = threading.Thread(target=server.serve_forever)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/simple"
    finally:
        server.shutdown()
        thread.join()
        server.server_close()


def _build_new_version(
    python: str, checkout: Path, work: Path, library: str
) -> tuple[Path, Path]:
    """Build the library under a version that nobody has published."""
    sources = work / library / "sources"
    clone = ["git", "-c", "advice.detachedHead=false", "clone", "--quiet"]
    run([*clone, str(checkout), str(sources)], FAILURE)
    project_file = sources / "pyproject.toml"
    text, count = re.subn(
        r'(?m)^version = ".*"$',
        f'version = "{NEW_VERSION}"',
        project_file.read_text(encoding="utf-8"),
        count=1,
    )
    if not count:
        message = f"{library}: no version in {checkout / 'pyproject.toml'}"
        raise DevEnvironmentError(message)
    if library == LIBRARY:
        # Exercise a real transitive install. Only layout is in the Studio manifest.
        text, count = re.subn(
            r'"odl-taffy==[^"]+"', f'"odl-taffy=={NEW_VERSION}"', text
        )
        if count != 1:
            raise DevEnvironmentError("Expected one pinned odl-taffy dependency")
    project_file.write_text(text, encoding="utf-8")
    out = work / library / "new-version"
    build = [python, "-I", "-m", "uv", "build", "--sdist", "--wheel"]
    run([*build, "--out-dir", str(out)], FAILURE, capture=False, cwd=sources)
    return next(out.glob("*.tar.gz")), find_wheel(out, library)


def _fill_index(
    python: str, index: Path, source: Path, wheel: Path, dependencies: tuple[Path, Path]
) -> None:
    """Put everything in the index that the installation needs, but not the wheel."""
    project_file = source.parents[1] / "sources/pyproject.toml"
    project = tomllib.loads(project_file.read_text(encoding="utf-8"))
    run(
        [
            *(python, "-I", "-m", "pip", "download", "--only-binary", ":all:"),
            *("--constraint", constraints_file(python, FAILURE)),
            *("--dest", str(index), str(wheel), *map(str, dependencies)),
            # An installer gets the build system before it can see that Rust is missing.
            *project["build-system"]["requires"],
        ],
        FAILURE,
        capture=False,
    )
    (index / wheel.name).unlink()
    shutil.copy(source, index)
    platform = "macosx_11_0_x86_64"
    shutil.copy(wheel, index / f"{wheel.stem.rpartition('-')[0]}-{platform}.whl")


def write_configuration(config: Path) -> None:
    """Write the configuration of a Home Assistant that nobody else can reach."""
    with socket.socket() as unused:
        unused.bind(("127.0.0.1", 0))
        port = unused.getsockname()[1]
    # Neither a Home Assistant that runs here nor the network gets to see this one.
    (config / "configuration.yaml").write_text(
        f"http:\n  server_host: 127.0.0.1\n  server_port: {port}\n", encoding="utf-8"
    )


def require_version(config: Path, version: str) -> None:
    """Let the copy of Studio need one version of the library, as an update does."""
    manifest = config / "custom_components" / DOMAIN / "manifest.json"
    content = json.loads(manifest.read_text(encoding="utf-8"))
    content["requirements"] = [
        f"{LIBRARY}=={version}" if requirement_name(entry) == LIBRARY else entry
        for entry in content["requirements"]
    ]
    manifest.write_text(json.dumps(content, indent=2) + "\n", encoding="utf-8")


def rust_programs(folder: Path) -> list[str]:
    """Return the programs of a Rust toolchain anywhere in `folder`."""
    return sorted(
        str(path.relative_to(folder))
        for name in RUST_PROGRAMS
        for path in folder.rglob(name)
        if path.is_file()
    )


def installation_seconds(messages: Sequence[dict[str, Any]]) -> tuple[int, float]:
    """Return how often Home Assistant tried to install the library, and how long."""
    texts = [
        message
        for message in messages
        if f"{LIBRARY}==" in message["text"]
        and message["logger"].startswith("homeassistant.")
    ]
    attempts = [
        message for message in texts if message["text"].startswith("Attempting install")
    ]
    if not attempts:
        return 0, 0.0
    return len(attempts), round(texts[-1]["seconds"] - attempts[0]["seconds"], 2)


def run_with_limit(
    command: Sequence[str],
    variables: Mapping[str, str],
    log: Path,
    seconds: float,
) -> None:
    """Run a command with its output in `log`; stop it when it takes too long."""
    with log.open("wb") as output:
        process = subprocess.Popen(  # noqa: S603 - our own script
            command,
            env=variables,
            cwd=ROOT,
            stdout=output,
            stderr=subprocess.STDOUT,
            # A group of its own, so that an installer it started stops with it.
            start_new_session=True,
        )
        try:
            code = process.wait(timeout=seconds)
        except subprocess.TimeoutExpired as err:
            message = f"stopped after {seconds} seconds, see {log}"
            raise DevEnvironmentError(message) from err
        finally:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()
    if code:
        message = f"ended with code {code}, see {log}"
        raise DevEnvironmentError(message)


def failed_start_problems(state: dict[str, Any], installed: str | None) -> list[str]:
    """Return what is wrong with a start that lacks the wheel."""
    texts = "\n".join(message["text"] for message in state["messages"])
    _, seconds = installation_seconds(state["messages"])
    checks = {
        "Home Assistant is not running": state["home assistant"] == "RUNNING",
        "Home Assistant is in recovery mode": not state["recovery mode"],
        "Studio is set up without its library": "loaded" not in state["studio"],
        "the log does not explain the missing wheel": EXPLANATION in texts,
        "the user is not told that Studio failed": any(
            DOMAIN in text for text in state["notifications"]
        ),
        f"the failure took {seconds} seconds": seconds < MAXIMUM_SECONDS,
        f"odl-taffy {state['odl-taffy']} is installed": state["odl-taffy"] == installed,
    }
    return [problem for problem, passed in checks.items() if not passed]


def working_start_problems(state: dict[str, Any], installed: str) -> list[str]:
    """Return what is wrong with a start that has everything."""
    checks = {
        f"Studio is {state['studio']}": state["studio"] == ["loaded"],
        "the stored dashboard is not drawn": state["picture size"] > 0,
        f"the native engine does not load: {state['native engine']}": (
            state["native engine"] == "loaded"
        ),
        f"odl-taffy {state['odl-taffy']} is installed": state["odl-taffy"] == installed,
    }
    return [problem for problem, passed in checks.items() if not passed]


class MissingWheelTest:
    """The starts of one Home Assistant, and what was found."""

    def __init__(self, python: str, work: Path, wheel: Path, address: str) -> None:
        """Prepare for starts in `work` with the index at `address`."""
        self.python = python
        self.config = work / "config"
        self.results = work / "results"
        self.index = work / "index"
        self.wheel = wheel
        self.home = work / "home"
        self.dashboards = self.config / f".storage/{DOMAIN}.dashboards"
        self.stored: str | None = None
        self.problems: list[str] = []
        self.report: dict[str, Any] = {}
        # Nothing of the person who runs this: no settings, caches or Rust.
        self.variables = {
            "PATH": f"{Path(python).parent}:{SYSTEM_PATH}",
            "HOME": str(self.home),
            "TMPDIR": str(self.home / "tmp"),
            "LANG": "C.UTF-8",
            # As in the container of Home Assistant.
            "UV_NO_CACHE": "true",
        }
        self.address = address
        (self.home / "tmp").mkdir(parents=True)
        self.results.mkdir()

    def start(self, name: str, *steps: str) -> list[dict[str, Any]]:
        """Start Home Assistant and return the state of Studio after each step."""
        result = self.results / f"{name}.json"
        paths = (START, self.config, result, self.wheel, self.index)
        command = [self.python, "-I", *map(str, paths), *steps]
        log = self.results / f"{name}.log"
        try:
            run_with_limit(command, self.variables, log, START_LIMIT_SECONDS)
        except DevEnvironmentError as err:
            message = f"{name}: Home Assistant {err}"
            raise DevEnvironmentError(message) from err
        states: list[dict[str, Any]] = json.loads(result.read_text(encoding="utf-8"))
        return states

    def check(self, name: str, state: dict[str, Any], problems: list[str]) -> None:
        """Note the problems of a start, also changed dashboards."""
        stored = sha256(self.dashboards.read_bytes()).hexdigest()
        self.stored = self.stored or stored
        if stored != self.stored:
            problems = [*problems, "the stored dashboards changed"]
        self.problems += [f"{name}: {problem}" for problem in problems]
        self.report[name] = {
            "studio": state["studio"],
            "odl-taffy": state["odl-taffy"],
            "problems": problems,
        }

    def without_wheel(self, name: str, installed: str | None) -> None:
        """Start without the wheel, then add it and see what makes Studio work."""
        steps = ("add-wheel", "reload", "check-configuration", "reload")
        first, *later = self.start(name, *steps)
        self.check(name, first, failed_start_problems(first, installed))
        attempts, seconds = installation_seconds(first["messages"])
        # Only for the report: it would be good news if a reload were enough one day.
        self.report[name] |= {
            "installation attempts": attempts,
            "seconds until it failed": seconds,
            "a reload is enough": "loaded" in later[-1]["studio"],
        }

    def use_local_index(self) -> None:
        """Offer Home Assistant no other packages than those in the local index."""
        self.variables["UV_DEFAULT_INDEX"] = self.address

    def with_wheel(self, name: str, installed: str, *steps: str) -> None:
        """Start with everything that Studio needs."""
        state = self.start(name, *steps)[-1]
        self.check(name, state, working_start_problems(state, installed))

    def take_all_starts(self, old_version: str, old_binding: str) -> None:
        """Take a user from an older version and from none to the new one."""
        require_version(self.config, old_version)
        self.with_wheel("1-older-version", old_binding, "add-studio")
        self.use_local_index()
        require_version(self.config, NEW_VERSION)
        self.without_wheel("2-upgrade-without-wheel", old_binding)
        self.with_wheel("3-upgrade-with-wheel", NEW_VERSION)
        _uninstall(self.python)
        (self.index / self.wheel.name).unlink()
        self.without_wheel("4-installation-without-wheel", None)
        self.with_wheel("5-installation-with-wheel", NEW_VERSION)

    def save_report(self) -> None:
        """Write and print what was found, also after a start that did not finish."""
        report = {"starts": self.report, "problems": self.problems}
        text = json.dumps(report, indent=1) + "\n"
        (self.results / "missing-wheel.json").write_text(text, encoding="utf-8")
        sys.stdout.write(text)


def _uninstall(python: str) -> None:
    run(
        [python, "-I", "-m", "pip", "uninstall", "--yes", LIBRARY, "odl-taffy"], FAILURE
    )


def run_test(
    environment: Path, work: Path, checkout: Path, binding: Path, wheels: Path
) -> list[str]:
    """Take a user through all the starts and return the problems."""
    if shutil.which("cargo", path=SYSTEM_PATH):
        message = f"Rust in {SYSTEM_PATH} cannot be hidden from Home Assistant"
        raise DevEnvironmentError(message)
    python = environment_python(environment.resolve())
    work = work.resolve()
    work.mkdir(parents=True)
    index = work / "index"
    source, wheel = _build_new_version(
        python, check_checkout("odl-taffy", binding), work, "odl-taffy"
    )
    _, layout = _build_new_version(
        python, check_checkout(LIBRARY, checkout), work, LIBRARY
    )
    renderer = find_wheel(wheels, "odl-renderer").resolve()
    _fill_index(python, index, source, wheel, (renderer, layout))
    studio = Path("custom_components") / DOMAIN
    shutil.copytree(ROOT / studio, work / "config" / studio)
    write_configuration(work / "config")
    old_version = find_wheel(wheels, LIBRARY).name.split("-")[1]
    with package_index(index) as address:
        test = MissingWheelTest(python, work, wheel, address)
        try:
            test.take_all_starts(
                old_version, find_wheel(wheels, "odl-taffy").name.split("-")[1]
            )
        except DevEnvironmentError as err:
            # The logs of all starts so far are in the results.
            test.problems.append(str(err))
    if programs := rust_programs(test.home):
        test.problems.append(f"Rust was downloaded: {', '.join(programs)}")
    test.save_report()
    return test.problems


def main(arguments: list[str] | None = None) -> int:
    """Run the test with the paths on the command line."""
    parser = argparse.ArgumentParser(prog="integration.missing_wheel")
    parser.add_argument("environment", type=Path, help="environment to change")
    parser.add_argument("work", type=Path, help="folder that must not exist yet")
    parser.add_argument("--odl-taffy", type=Path, required=True)
    parser.add_argument("--wheels", type=Path, required=True, help="the built wheels")
    parser.add_argument(f"--{LIBRARY}", dest="checkout", type=Path, required=True)
    parsed = parser.parse_args(arguments)
    try:
        problems = run_test(
            parsed.environment,
            parsed.work,
            parsed.checkout,
            parsed.odl_taffy,
            parsed.wheels,
        )
    except (DevEnvironmentError, OSError) as err:
        problems = [str(err)]
    for problem in problems:
        sys.stderr.write(f"{problem}\n")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
