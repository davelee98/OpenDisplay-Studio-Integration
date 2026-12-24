"""
Build a wheel of each library and record what the run is made of.

`build.json` beside the wheels holds the three revisions, the Rust version and the hash
of every wheel. It is first written before the build, so a failed build has it too.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from collections.abc import Mapping
from dataclasses import asdict, dataclass, field
from hashlib import sha256
from pathlib import Path
from typing import Final

from scripts.dev_environment import (
    LIBRARIES,
    ROOT,
    DevEnvironmentError,
    check_checkout,
    git,
    run,
)

BUILD_FILE: Final = "build.json"


@dataclass(slots=True)
class Build:
    """The sources and the results of one build of the libraries."""

    revisions: dict[str, str]
    rust: str
    # The SHA-256 hash of each wheel by the name of its library.
    wheels: dict[str, str] = field(default_factory=dict)

    def save(self, folder: Path) -> None:
        """Write the build beside its wheels."""
        text = json.dumps(asdict(self), indent=1) + "\n"
        (folder / BUILD_FILE).write_text(text, encoding="utf-8")


def load_build(folder: Path) -> Build:
    """Read the build whose wheels are in `folder`."""
    return Build(**json.loads((folder / BUILD_FILE).read_text(encoding="utf-8")))


def find_wheel(folder: Path, name: str) -> Path:
    """Return the only wheel of a library in the folder."""
    wheels = sorted(folder.glob(f"{LIBRARIES[name]}-*.whl"))
    if len(wheels) != 1:
        message = f"{name}: expected one wheel in {folder}, found {len(wheels)}"
        raise DevEnvironmentError(message)
    return wheels[0]


def file_hash(path: Path) -> str:
    """Return the SHA-256 hash of a file."""
    return sha256(path.read_bytes()).hexdigest()


def _rust_version(checkout: Path) -> str:
    """Return the Rust version that rustup selects for the sources in `checkout`."""
    # Only a layout library with a native engine needs Rust.
    if shutil.which("rustc") is None:
        return "not installed"
    failure = "Rust does not start, see above"
    return run(["rustc", "--version"], failure, cwd=checkout).strip()


def build_wheels(checkouts: Mapping[str, Path], out: Path) -> Build:
    """Build every library with the build system that its own project names."""
    checkouts = {name: check_checkout(name, path) for name, path in checkouts.items()}
    out.mkdir(parents=True, exist_ok=True)
    revisions = {
        name: git(name, path, "rev-parse", "HEAD").strip()
        for name, path in {"studio": ROOT, **checkouts}.items()
    }
    if head := os.environ.get("PULL_REQUEST_HEAD"):
        revisions["studio pull request"] = head
    build = Build(revisions, _rust_version(checkouts["odl-layout"]))
    build.save(out)
    for name, checkout in checkouts.items():
        pip_wheel = (sys.executable, "-I", "-m", "pip", "wheel", "--no-deps")
        run(
            [*pip_wheel, "--wheel-dir", str(out.resolve()), str(checkout)],
            f"{name}: the wheel cannot be built, see above",
            capture=False,
        )
        build.wheels[name] = file_hash(find_wheel(out, name))
    build.save(out)
    return build


def main(arguments: list[str] | None = None) -> int:
    """Build the wheels of the checkouts named on the command line."""
    parser = argparse.ArgumentParser(prog="integration.wheels")
    parser.add_argument("out", type=Path, help="new folder to write the wheels to")
    for name in LIBRARIES:
        parser.add_argument(f"--{name}", dest=name, type=Path, required=True)
    parsed = parser.parse_args(arguments)
    try:
        build = build_wheels(
            {name: getattr(parsed, name) for name in LIBRARIES}, parsed.out
        )
    except DevEnvironmentError as err:
        sys.stderr.write(f"Building failed: {err}\n")
        return 1
    sys.stdout.write(json.dumps(asdict(build), indent=1) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
