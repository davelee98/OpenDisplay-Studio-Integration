"""Record the machine and the installed packages of a job, whatever its result is."""

from __future__ import annotations

import argparse
import json
import os
import platform
from pathlib import Path
from typing import Final

from scripts.dev_environment import environment_python, run

MACHINE_FILE: Final = "machine.json"
UNKNOWN: Final = "not known"


def machine() -> dict[str, str]:
    """Return the runner image, the architecture and the Python of this job."""
    return {
        # GitHub sets these two on its own runners, and nothing else does.
        "runner image": os.environ.get("ImageOS", UNKNOWN),  # noqa: SIM112
        "runner image version": os.environ.get("ImageVersion", UNKNOWN),  # noqa: SIM112
        "system": platform.platform(),
        "architecture": platform.machine(),
        "python": platform.python_version(),
    }


def main(arguments: list[str] | None = None) -> None:
    """Write the record into the folder named on the command line."""
    parser = argparse.ArgumentParser(prog="integration.record")
    parser.add_argument("out", type=Path, help="folder to write the record to")
    parser.add_argument(
        "--environment", type=Path, action="append", default=[], dest="environments"
    )
    parsed = parser.parse_args(arguments)
    parsed.out.mkdir(parents=True, exist_ok=True)
    text = json.dumps(machine(), indent=1) + "\n"
    (parsed.out / MACHINE_FILE).write_text(text, encoding="utf-8")
    for environment in parsed.environments:
        if not environment.exists():
            continue  # an earlier step of the job failed
        packages = run(
            [environment_python(environment), "-I", "-m", "pip", "freeze", "--all"],
            f"{environment}: the packages cannot be listed",
        )
        target = parsed.out / f"pip-freeze-{environment.name}.txt"
        target.write_text(packages, encoding="utf-8")


if __name__ == "__main__":
    main()
