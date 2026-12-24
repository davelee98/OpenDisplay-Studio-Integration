"""
Use local `odl-layout`, `odl-taffy` and `odl-renderer` checkouts.

All three libraries are installed in editable mode beside the rest of
`requirements_test.txt`, so their released versions never replace the checkouts. Run

    python -m scripts.dev_environment

to create or update the environment. Run it again after editing, pulling or switching
to a branch with other Rust sources or dependencies. Python changes in a checkout need
no new run. `--check` installs nothing: it verifies which libraries the environment uses
and reports the revisions under test. It cannot detect an outdated native build.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import sysconfig
import tempfile
import tomllib
from collections.abc import Collection, Mapping, Sequence
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
STUDIO_PROJECT = ROOT / "pyproject.toml"
REQUIREMENTS = ROOT / "requirements_test.txt"
DEFAULT_ENVIRONMENT = ROOT / ".venv-dev"
# The distribution name of each local library and the module it provides.
LIBRARIES = {
    "odl-layout": "odl_layout",
    "odl-renderer": "odl_renderer",
    "odl-taffy": "odl_taffy",
}
REQUIREMENT_NAME = re.compile(r"\s*([A-Za-z0-9][A-Za-z0-9._-]*)")
PRINT_MODULE_FILES = """\
import importlib, json, sys
files = {name: importlib.import_module(name).__file__ for name in sys.argv[1:]}
print(json.dumps(files))
"""
# Never advise deleting: the folder may be an environment that others use.
USE_NEW_ENVIRONMENT = "Use a new --environment path"
PRINT_VERSION = "import json, sys; print(json.dumps(sys.version_info[:3]))"
# Finds Home Assistant without importing it, because its dependencies come later.
PRINT_CONSTRAINTS = """\
import importlib.util, pathlib
module = importlib.util.find_spec("homeassistant").origin
print(pathlib.Path(module).with_name("package_constraints.txt"))
"""


class DevEnvironmentError(RuntimeError):
    """The development environment cannot be created or is not usable."""


def remaining_requirements(requirements: str, local: Collection[str]) -> str:
    """Return the requirements without the libraries that come from a checkout."""
    return "".join(
        line
        for line in requirements.splitlines(keepends=True)
        if requirement_name(line) not in local
    )


def requirement_name(line: str) -> str | None:
    """Return the normalized name of the package on a line, if there is one."""
    match = REQUIREMENT_NAME.match(line)
    if match is None:
        return None
    return re.sub(r"[-_.]+", "-", match[1]).lower()


def check_checkout(name: str, path: Path) -> Path:
    """Return the resolved path of a checkout that contains the named library."""
    checkout = path.resolve()
    project_file = checkout / "pyproject.toml"
    if not project_file.is_file():
        message = f"{name}: no pyproject.toml in {checkout}"
        raise DevEnvironmentError(message)
    try:
        project = _project(project_file)
    except ValueError as err:
        message = f"{name}: cannot read {project_file}: {err}"
        raise DevEnvironmentError(message) from err
    if project.get("name") != name:
        message = f"{name}: {checkout} contains {project.get('name')!r}"
        raise DevEnvironmentError(message)
    return checkout


def _project(project_file: Path) -> dict[str, Any]:
    content = tomllib.loads(project_file.read_text(encoding="utf-8"))
    project: dict[str, Any] = content.get("project", {})
    return project


def _check_python_version(version: Sequence[int], owner: str, advice: str) -> None:
    """Raise when a Python is older than the one Studio requires."""
    required = _project(STUDIO_PROJECT)["requires-python"].removeprefix(">=")
    if tuple(version) < tuple(int(part) for part in required.split(".")):
        actual = ".".join(str(part) for part in version)
        message = (
            f"Python {required} or newer is required, "
            f"but {owner} uses {actual}. {advice}"
        )
        raise DevEnvironmentError(message)


def check_imports(
    files: Mapping[str, Path], checkouts: Mapping[str, Path], environment: Path
) -> None:
    """Raise unless every library is imported from its own checkout."""
    for name, checkout in checkouts.items():
        file = files[name].resolve()
        installed = file.is_relative_to(environment.resolve())
        if installed or not file.is_relative_to(checkout.resolve()):
            message = (
                f"{name} is imported from {file} instead of {checkout}. Run the script "
                "without --check with the same paths, and unset PYTHONPATH if it is set"
            )
            raise DevEnvironmentError(message)


def revision_report(repositories: Mapping[str, Path]) -> str:
    """Return the revision, branch and uncommitted changes of every repository."""
    lines: list[str] = []
    for name, path in repositories.items():
        # A copy without its own repository would report the one that surrounds it.
        if not (path / ".git").exists():
            message = f"{name}: {path} is not the root of a Git checkout"
            raise DevEnvironmentError(message)
        revision = git(name, path, "rev-parse", "HEAD").strip()
        branch = git(name, path, "branch", "--show-current").strip() or "detached"
        changes = git(name, path, "status", "--porcelain").splitlines()
        summary = "uncommitted changes" if changes else "no uncommitted changes"
        lines.append(f"{name} {revision} ({branch}): {summary}")
        lines.extend(f"  {change}" for change in changes)
    return "\n".join(lines) + "\n"


def git(name: str, path: Path, *arguments: str) -> str:
    """Return the output of a Git command in a checkout, which it must not change."""
    # Without the option, `git status` may rewrite the index of the checkout.
    command = ["git", "--no-optional-locks", "-C", str(path), *arguments]
    return run(command, f"{name}: Git cannot read {path}")


def run(
    command: Sequence[str], failure: str, *, capture: bool = True, cwd: Path = ROOT
) -> str:
    """Run a command and return its captured output; its errors go to the terminal."""
    try:
        result = subprocess.run(  # noqa: S603 - commands on the developer's own paths
            command,
            check=True,
            stdout=subprocess.PIPE if capture else None,
            encoding="utf-8",
            cwd=cwd,
        )
    except subprocess.CalledProcessError as err:
        raise DevEnvironmentError(failure) from err
    return result.stdout or ""


def environment_python(environment: Path) -> str:
    """Return the Python of a virtual environment that Studio can use."""
    # A folder with a Python may be a system installation, which must stay as it is.
    if not (environment / "pyvenv.cfg").is_file():
        message = f"{environment} is not a virtual environment. {USE_NEW_ENVIRONMENT}"
        raise DevEnvironmentError(message)
    scripts = sysconfig.get_path("scripts", "venv", {"base": str(environment)})
    python = shutil.which("python", path=scripts)
    if python is None:
        message = f"{environment} is incomplete. {USE_NEW_ENVIRONMENT}"
        raise DevEnvironmentError(message)
    failure = f"Python does not start, see above. {USE_NEW_ENVIRONMENT}"
    version = json.loads(run([python, "-I", "-c", PRINT_VERSION], failure))
    _check_python_version(version, str(environment), USE_NEW_ENVIRONMENT)
    return python


def create_environment(environment: Path) -> None:
    """Create a virtual environment with the Python that runs this script."""
    _check_python_version(sys.version_info[:3], "this script", "Run it with that one")
    # The command links to the interpreter where a copy would not run.
    run(
        [sys.executable, "-m", "venv", str(environment)],
        # The failed attempt leaves a partial folder behind.
        "Cannot create the environment. Fix the error above, then use a new "
        "--environment path",
        capture=False,  # venv explains some failures on its standard output
    )


def constraints_file(python: str, failure: str) -> str:
    """Return the file with the versions that the installed Home Assistant ships."""
    return run([python, "-I", "-c", PRINT_CONSTRAINTS], failure).strip()


def _install(python: str, checkouts: Mapping[str, Path]) -> None:
    failure = (
        "Installation failed, see above. "
        f"If the environment is damaged: {USE_NEW_ENVIRONMENT}"
    )
    # Isolated, because pip would count packages on PYTHONPATH as installed.
    pip_install = (python, "-I", "-m", "pip", "install")
    editables = [
        argument
        for checkout in checkouts.values()
        for argument in ("--editable", str(checkout))
    ]
    with tempfile.TemporaryDirectory() as folder:
        remaining = Path(folder) / "requirements.txt"
        remaining.write_text(
            remaining_requirements(REQUIREMENTS.read_text(encoding="utf-8"), checkouts),
            encoding="utf-8",
        )
        requirements = ("-r", str(remaining))
        # Home Assistant ships the versions it works with, so it has to be there first.
        # Otherwise pip picks newer packages that break Home Assistant's test plugin.
        run([*pip_install, "--no-deps", *requirements], failure, capture=False)
        constraints = constraints_file(python, failure)
        # One command, so that pip resolves the libraries' dependencies on each other
        # with the checkouts instead of with released versions.
        run(
            [*pip_install, "--constraint", constraints, *requirements, *editables],
            failure,
            capture=False,
        )


def _imported_files(python: str, *options: str) -> dict[str, Path]:
    modules: dict[str, str] = json.loads(
        run(
            [python, *options, "-c", PRINT_MODULE_FILES, *LIBRARIES.values()],
            "The libraries cannot be imported, see above. "
            "After --check, run the script without it to install the checkouts",
        )
    )
    return {name: Path(modules[module]) for name, module in LIBRARIES.items()}


def prepare(
    checkouts: Mapping[str, Path], environment: Path, *, install: bool = True
) -> str:
    """Install the checkouts when asked, verify them and return the revisions."""
    checkouts = {name: check_checkout(name, path) for name, path in checkouts.items()}
    environment = environment.resolve()
    repositories = {"Studio": ROOT, **checkouts}
    revision_report(repositories)  # fails before the slow installation
    is_new = not environment.exists() or not any(environment.iterdir())
    if is_new and not install:
        message = f"No environment in {environment} yet. Run the script without --check"
        raise DevEnvironmentError(message)
    if is_new:
        create_environment(environment)
    python = environment_python(environment)
    if install:
        _install(python, checkouts)
    # What the environment holds by itself, then what a test run gets: PYTHONPATH can
    # hide a released library, or put another checkout in front of the right one.
    check_imports(_imported_files(python, "-I"), checkouts, environment)
    check_imports(_imported_files(python), checkouts, environment)
    return revision_report(repositories)


def main(argv: list[str] | None = None) -> int:
    """Prepare or check the environment named on the command line."""
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    for name in LIBRARIES:
        parser.add_argument(
            f"--{name}",
            dest=name,
            type=Path,
            default=ROOT.parent / name,
            metavar="PATH",
            help=f"{name} checkout (default: ../{name} beside this repository)",
        )
    parser.add_argument(
        "--environment",
        type=Path,
        default=DEFAULT_ENVIRONMENT,
        metavar="PATH",
        help=f"virtual environment (default: {DEFAULT_ENVIRONMENT.name})",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="verify imports and report revisions without installing or rebuilding",
    )
    args = parser.parse_args(argv)
    checkouts = {name: getattr(args, name) for name in LIBRARIES}
    try:
        report = prepare(checkouts, args.environment, install=not args.check)
    except (DevEnvironmentError, OSError) as err:
        sys.stderr.write(f"Development environment failed: {err}\n")
        return 1
    sys.stdout.write(
        f"\nAll three libraries are imported from their checkouts.\n{report}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
