"""Measure every dashboard in new processes and print a table."""

from __future__ import annotations

import argparse
import json
import os
import platform
import sys
from collections.abc import Sequence
from pathlib import Path
from statistics import median, quantiles
from typing import Any, Final

from scripts.dev_environment import DevEnvironmentError, environment_python, run
from scripts.integration.missing_wheel import run_with_limit, write_configuration

NAMES: Final = (
    "dashboards/kitchen",
    "primitives/dlimg",
    "primitives/plot",
    "full/800x480",
    "full/1200x1600",
)
WARM_DRAWINGS: Final = 30
SHOWN_PARTS: Final = ("data", "compile", "draw", "encode", "other")
# One drawing at a time never waits, so the queue is only in the JSON.
PARTS: Final = (*SHOWN_PARTS, "queue")
# Long enough for a busy computer; one that hangs must not block the others for hours.
LIMIT_SECONDS: Final = 300
PACKAGES: Final = ("homeassistant", "odl-layout", "odl-renderer", "pillow")


def percentile_95(values: Sequence[float]) -> float:
    """Return the time that 95 % of the drawings stay below."""
    return quantiles(values, n=20, method="inclusive")[-1]


def summary(runs: Sequence[dict[str, Any]]) -> dict[str, Any]:
    """Return the numbers of one dashboard over all its processes."""
    cold = [run["cold"]["total"] for run in runs]
    drawings = [drawing for run in runs for drawing in run["warm"]]
    warm = [drawing["total"] for drawing in drawings]
    of_each_run = [median(drawing["total"] for drawing in run["warm"]) for run in runs]
    return {
        "cold": median(cold),
        "cold range": (min(cold), max(cold)),
        "warm": median(warm),
        "warm p95": percentile_95(warm),
        # How much the computer disturbs the numbers: the same work in another process.
        "warm range": (min(of_each_run), max(of_each_run)),
        "parts": {
            part: median(drawing[part] for drawing in drawings) for part in PARTS
        },
        "memory before": median(run["memory before"] for run in runs),
        "peak memory": max(run["peak memory"] for run in runs),
    }


def table(summaries: dict[str, dict[str, Any]]) -> str:
    """Return the summaries as a Markdown table, in milliseconds and MiB."""
    header = f"Cold | Warm | Warm p95 | {' / '.join(SHOWN_PARTS)}"
    lines = [
        f"| Dashboard | {header} | Memory before / peak |",
        "|---|---|---|---|---|---|",
    ]
    for name, found in summaries.items():
        cold, warm = (
            f"{found[key]:.1f} ({low:.1f} to {high:.1f})"
            for key, (low, high) in (
                ("cold", found["cold range"]),
                ("warm", found["warm range"]),
            )
        )
        parts = " / ".join(f"{found['parts'][part]:.1f}" for part in SHOWN_PARTS)
        memory = f"{found['memory before']:.0f} / {found['peak memory']:.0f}"
        lines.append(
            f"| `{name}` | {cold} | {warm} | {found['warm p95']:.1f} | {parts} "
            f"| {memory} |"
        )
    return "\n".join(lines)


def _processor() -> str:
    for line in Path("/proc/cpuinfo").read_text(encoding="utf-8").splitlines():
        if line.startswith("model name"):
            return line.partition(":")[2].strip()
    return platform.machine()


def _conditions(python: str, runs: Sequence[dict[str, Any]]) -> dict[str, Any]:
    code = (
        "from importlib.metadata import version;"
        f"print(*(f'{{name}} {{version(name)}}' for name in {PACKAGES}), sep=', ')"
    )
    loads = [run[key] for run in runs for key in ("load before", "load after")]
    return {
        "processor": f"{_processor()}, {os.cpu_count()} threads",
        "system": platform.platform(),
        "python": platform.python_version(),
        "packages": run([python, "-c", code], "The versions cannot be read").strip(),
        "processes": len(runs),
        "load (lowest, median, highest)": (min(loads), median(loads), max(loads)),
    }


def measure_all(python: str, work: Path, repeats: int) -> dict[str, Any]:
    """Measure every dashboard in `repeats` new processes."""
    config = work / "config"
    config.mkdir(parents=True)
    write_configuration(config)
    runs: dict[str, list[dict[str, Any]]] = {name: [] for name in NAMES}
    # The dashboards take turns, so that a busy minute does not hit only one of them.
    for number in range(repeats):
        for name in NAMES:
            out = work / f"{name.replace('/', '-')}-{number}.json"
            command = [python, "-m", "scripts.performance.measure", str(config), name]
            command += [str(out), "--warm", str(WARM_DRAWINGS)]
            run_with_limit(command, os.environ, out.with_suffix(".log"), LIMIT_SECONDS)
            runs[name].append(json.loads(out.read_text(encoding="utf-8")))
            # Studio is added again by each process.
            for stored in (config / ".storage").glob("core.config_entries*"):
                stored.unlink()
    everything = [found for of_one in runs.values() for found in of_one]
    return {
        "conditions": _conditions(python, everything),
        "dashboards": {name: summary(of_one) for name, of_one in runs.items()},
    }


def main(arguments: list[str] | None = None) -> int:
    """Measure with the environment on the command line."""
    parser = argparse.ArgumentParser(prog="performance")
    parser.add_argument("environment", type=Path)
    parser.add_argument("work", type=Path, help="folder that must not exist yet")
    parser.add_argument("--repeats", type=int, default=10, help="processes for each")
    parsed = parser.parse_args(arguments)
    try:
        python = environment_python(parsed.environment.resolve())
        result = measure_all(python, parsed.work.resolve(), parsed.repeats)
    except (DevEnvironmentError, OSError) as err:
        sys.stderr.write(f"{err}\n")
        return 1
    text = json.dumps(result, indent=1) + "\n"
    (parsed.work / "summary.json").write_text(text, encoding="utf-8")
    sys.stdout.write(f"{json.dumps(result['conditions'], indent=1)}\n")
    sys.stdout.write(f"{table(result['dashboards'])}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
