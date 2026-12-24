"""
Set up a virtual environment that uses local `odl-layout` and `odl-renderer` checkouts.

Both libraries are installed in editable mode beside the rest of
`requirements_test.txt`, so their released versions never replace the checkouts. Run

    python -m scripts.dev_environment

to create or update the environment, and again after changing Rust sources. Python
changes in a checkout need no new run. `--check` installs nothing: it verifies which
libraries the environment uses and reports the revisions under test.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import sysconfig
import tomllib
from collections.abc import Collection, Mapping
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REQUIREMENTS = ROOT / "requirements_test.txt"
DEFAULT_ENVIRONMENT = ROOT / ".venv-dev"
# The distribution name of each local library and the module it provides.
LIBRARIES = {"odl-layout": "odl_layout", "odl-renderer": "odl_renderer"}
REQUIREMENT_NAME = re.compile(r"\s*([A-Za-z0-9][A-Za-z0-9._-]*)")
PRINT_MODULE_FILES = """\
import importlib, json, sys
files = {name: importlib.import_module(name).__file__ for name in sys.argv[1:]}
print(json.dumps(files))
"""
PRINT_CONSTRAINTS = """\
import homeassistant, pathlib
print(pathlib.Path(homeassistant.__file__).with_name("package_constraints.txt"))
"""


class DevEnvironmentError(RuntimeError):
    """The development environment cannot be created or is not usable."""


def remaining_requirements(requirements: str, local: Collection[str]) -> str:
    """Return the requirements without the libraries that come from a checkout."""
    return "".join(
        line
        for line in requirements.splitlines(keepends=True)
        if _requirement_name(line) not in local
    )


def _requirement_name(line: str) -> str | None:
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
    project = tomllib.loads(project_file.read_text(encoding="utf-8")).get("project", {})
    if project.get("name") != name:
        message = f"{name}: {checkout} contains {project.get('name')!r}"
        raise DevEnvironmentError(message)
    return checkout


def check_imports(
    files: Mapping[str, Path], checkouts: Mapping[str, Path], environment: Path
) -> None:
    """Raise unless every library is imported from its own checkout."""
    for name, checkout in checkouts.items():
        file = files[name].resolve()
        installed = file.is_relative_to(environment.resolve())
        if installed or not file.is_relative_to(checkout.resolve()):
            message = f"{name} is imported from {file} instead of {checkout}"
            raise DevEnvironmentError(message)


def revision_report(repositories: Mapping[str, Path]) -> str:
    """Return the revision and the uncommitted changes of every repository."""
    lines: list[str] = []
    for name, path in repositories.items():
        revision = _revision(name, path)
        changes = _run("git", "-C", str(path), "status", "--porcelain").splitlines()
        summary = "uncommitted changes" if changes else "no uncommitted changes"
        lines.append(f"{name} {revision}: {summary}")
        lines.extend(f"  {change}" for change in changes)
    return "\n".join(lines) + "\n"


def _revision(name: str, path: Path) -> str:
    # A copy without its own repository would report the one that surrounds it.
    if not (path / ".git").exists():
        message = f"{name}: {path} is not the root of a Git checkout"
        raise DevEnvironmentError(message)
    return _run("git", "-C", str(path), "rev-parse", "HEAD").strip()


def _run(*command: str) -> str:
    """Run a command and return its output; its errors go to the terminal."""
    result = subprocess.run(  # noqa: S603 - fixed commands on the developer's own paths
        command, check=True, stdout=subprocess.PIPE, encoding="utf-8", cwd=ROOT
    )
    return result.stdout


def _environment_python(environment: Path) -> str | None:
    scripts = sysconfig.get_path("scripts", "venv", {"base": str(environment)})
    return shutil.which("python", path=scripts)


def _create_environment(environment: Path) -> None:
    if environment.exists() and any(environment.iterdir()):
        message = f"{environment} is not a virtual environment and is not empty"
        raise DevEnvironmentError(message)
    # The command links to the interpreter where a copy would not run.
    _run(sys.executable, "-m", "venv", str(environment))


def _install(python: str, environment: Path, checkouts: Mapping[str, Path]) -> None:
    remaining = environment / "remaining-requirements.txt"
    remaining.write_text(
        remaining_requirements(REQUIREMENTS.read_text(encoding="utf-8"), checkouts),
        encoding="utf-8",
    )
    requirements = ("-r", str(remaining))
    editables = [
        argument
        for checkout in checkouts.values()
        for argument in ("--editable", str(checkout))
    ]
    # Home Assistant ships the versions it works with, so it has to be there first.
    # Without them pip picks newer packages that Home Assistant's test plugin breaks on.
    _pip_install(python, "--no-deps", *requirements)
    constraints = _run(python, "-c", PRINT_CONSTRAINTS).strip()
    # One command, so that pip resolves the libraries' dependencies on each other
    # with the checkouts instead of with released versions.
    _pip_install(python, "--constraint", constraints, *requirements, *editables)


def _pip_install(python: str, *arguments: str) -> None:
    subprocess.run(  # noqa: S603 - the developer chooses which checkouts to install
        [python, "-m", "pip", "install", *arguments], check=True
    )


def _imported_files(python: str) -> dict[str, Path]:
    modules: dict[str, str] = json.loads(
        _run(python, "-c", PRINT_MODULE_FILES, *LIBRARIES.values())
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
    python = _environment_python(environment)
    if python is None and install:
        _create_environment(environment)
        python = _environment_python(environment)
    if python is None:
        message = f"no virtual environment in {environment}"
        raise DevEnvironmentError(message)
    if install:
        _install(python, environment, checkouts)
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
        help="verify and report without installing anything",
    )
    args = parser.parse_args(argv)
    checkouts = {name: getattr(args, name) for name in LIBRARIES}
    try:
        report = prepare(checkouts, args.environment, install=not args.check)
    except (DevEnvironmentError, OSError, subprocess.CalledProcessError) as err:
        sys.stderr.write(f"Development environment failed: {err}\n")
        return 1
    sys.stdout.write(f"\nBoth libraries are imported from their checkouts.\n{report}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
