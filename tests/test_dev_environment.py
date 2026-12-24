"""Tests for the development environment with local layout and renderer checkouts."""

import os
import shutil
import subprocess
import sys
import sysconfig
from pathlib import Path

import pytest

from scripts import dev_environment
from scripts.dev_environment import (
    LIBRARIES,
    DevEnvironmentError,
    check_checkout,
    check_imports,
    main,
    remaining_requirements,
    revision_report,
)

ROOT = Path(__file__).parents[1]
# Stands in for pip, so that an installation needs no network. It installs editable
# checkouts through a .pth file and records the requirements it was given.
FAKE_PIP = """\
import pathlib, sys
site = pathlib.Path(__file__).parents[1]
arguments = sys.argv[1:]
requirements = pathlib.Path(arguments[arguments.index("-r") + 1]).read_text()
if "--no-deps" in arguments:
    (site / "homeassistant").mkdir()
    (site / "homeassistant" / "__init__.py").touch()
    sys.exit()
constraints = pathlib.Path(arguments[arguments.index("--constraint") + 1])
assert constraints == site / "homeassistant" / "package_constraints.txt"
paths = [
    path for option, path in zip(arguments, arguments[1:]) if option == "--editable"
]
(site / "local.pth").write_text("".join(f"{path}/src\\n" for path in paths))
(site / "requirements.txt").write_text(requirements)
"""


def _library(folder: Path, name: str) -> Path:
    folder.mkdir(parents=True)
    (folder / "pyproject.toml").write_text(
        f'[project]\nname = "{name}"\n', encoding="utf-8"
    )
    return folder


def _module(folder: Path, name: str) -> None:
    package = folder / LIBRARIES.get(name, name)
    package.mkdir(parents=True)
    (package / "__init__.py").write_text("ORIGIN = 'start'\n", encoding="utf-8")


def _git(folder: Path, *arguments: str) -> str:
    identity = ("-c", "user.name=Test", "-c", "user.email=test@example.invalid")
    result = subprocess.run(  # noqa: S603
        ["git", *identity, "-C", str(folder), *arguments],  # noqa: S607
        check=True,
        capture_output=True,
        encoding="utf-8",
    )
    return result.stdout.strip()


def _repository(folder: Path, name: str) -> Path:
    _library(folder, name)
    _module(folder / "src", name)
    _git(folder, "init", "--quiet", "--initial-branch=studio_v2")
    _git(folder, "add", ".")
    _git(folder, "commit", "--quiet", "--no-gpg-sign", "-m", "Start")
    return folder


def test_only_the_local_libraries_are_left_out_of_the_requirements() -> None:
    requirements = (
        "# odl-layout is pinned below\n"
        "pytest\n"
        "odl-layout==0.1.1\n"
        "ODL_Renderer[visual] >= 0.5.13 ; python_version > '3'\n"
        "odl-layout-tools==1\n"
        "ruff\n"
    )
    assert remaining_requirements(requirements, LIBRARIES) == (
        "# odl-layout is pinned below\npytest\nodl-layout-tools==1\nruff\n"
    )


def test_studio_requirements_lose_exactly_the_two_released_pins() -> None:
    released = (ROOT / "requirements_test.txt").read_text(encoding="utf-8")
    remaining = remaining_requirements(released, LIBRARIES)
    left_out = set(released.splitlines()) - set(remaining.splitlines())
    assert {line.split("==")[0] for line in left_out} == {"odl-layout", "odl-renderer"}


def test_checkout_of_the_expected_library_is_accepted(tmp_path) -> None:
    checkout = _library(tmp_path / "odl-layout-agent-1", "odl-layout")
    assert check_checkout("odl-layout", checkout) == checkout.resolve()


def test_missing_checkout_is_rejected(tmp_path) -> None:
    with pytest.raises(DevEnvironmentError, match="odl-layout: no pyproject"):
        check_checkout("odl-layout", tmp_path / "absent")


def test_swapped_checkouts_are_rejected(tmp_path) -> None:
    checkout = _library(tmp_path / "library", "odl-renderer")
    with pytest.raises(DevEnvironmentError, match="contains 'odl-renderer'"):
        check_checkout("odl-layout", checkout)


def test_import_from_the_checkout_is_accepted(tmp_path) -> None:
    module = tmp_path / "odl-layout" / "src" / "odl_layout" / "__init__.py"
    check_imports(
        {"odl-layout": module},
        {"odl-layout": tmp_path / "odl-layout"},
        tmp_path / "environment",
    )


def test_import_from_a_released_package_is_rejected(tmp_path) -> None:
    # An environment inside a checkout does not make its packages local.
    checkout = tmp_path / "odl-layout"
    environment = checkout / "environment"
    module = environment / "site-packages" / "odl_layout" / "__init__.py"
    with pytest.raises(DevEnvironmentError, match="odl-layout is imported from"):
        check_imports({"odl-layout": module}, {"odl-layout": checkout}, environment)


def test_import_from_another_checkout_is_rejected(tmp_path) -> None:
    module = tmp_path / "odl-layout-agent-1" / "src" / "odl_layout" / "__init__.py"
    with pytest.raises(DevEnvironmentError, match="odl-layout is imported from"):
        check_imports(
            {"odl-layout": module},
            {"odl-layout": tmp_path / "odl-layout"},
            tmp_path / "environment",
        )


def test_report_names_revision_and_uncommitted_changes(tmp_path) -> None:
    clean = _repository(tmp_path / "clean", "odl-layout")
    changed = _repository(tmp_path / "changed", "odl-renderer")
    _git(changed, "checkout", "--quiet", "--detach")
    (changed / "pyproject.toml").write_text("", encoding="utf-8")
    (changed / "new.py").write_text("", encoding="utf-8")

    report = revision_report({"odl-layout": clean, "odl-renderer": changed})

    assert report == (
        f"odl-layout {_git(clean, 'rev-parse', 'HEAD')} (studio_v2): "
        "no uncommitted changes\n"
        f"odl-renderer {_git(changed, 'rev-parse', 'HEAD')} (detached): "
        "uncommitted changes\n"
        "   M pyproject.toml\n"
        "  ?? new.py\n"
    )


def test_copy_without_its_own_repository_has_no_revision(tmp_path) -> None:
    # Git would otherwise report the revision of the repository around the copy.
    outer = _repository(tmp_path / "outer", "studio")
    copy = _library(outer / "build" / "odl-layout", "odl-layout")
    with pytest.raises(DevEnvironmentError, match="not the root of a Git checkout"):
        revision_report({"odl-layout": copy})


def test_wrong_path_stops_before_an_environment_is_created(tmp_path, capsys) -> None:
    environment = tmp_path / "environment"
    arguments = [
        "--odl-layout",
        str(tmp_path / "absent"),
        "--environment",
        str(environment),
    ]
    assert main(arguments) == 1
    assert "odl-layout: no pyproject.toml" in capsys.readouterr().err
    assert not environment.exists()


def test_invalid_project_file_is_reported(tmp_path, capsys) -> None:
    checkout = _library(tmp_path / "layout", "odl-layout")
    (checkout / "pyproject.toml").write_text("[project", encoding="utf-8")
    assert main(["--odl-layout", str(checkout)]) == 1
    assert "odl-layout: cannot read" in capsys.readouterr().err


@pytest.fixture
def workspace(tmp_path, monkeypatch) -> Path:
    """Three library checkouts, and a clean place for an environment."""
    monkeypatch.delenv("PYTHONPATH", raising=False)
    for name in LIBRARIES:
        _repository(tmp_path / name, name)
    return tmp_path


def _arguments(workspace: Path, *options: str) -> list[str]:
    checkouts = [
        argument
        for name in LIBRARIES
        for argument in (f"--{name}", str(workspace / name))
    ]
    return [*options, *checkouts, "--environment", str(workspace / "environment")]


def _site_packages(workspace: Path) -> Path:
    variables = {"base": str(workspace / "environment")}
    return Path(sysconfig.get_path("purelib", "venv", variables))


def _create_environment(workspace: Path) -> Path:
    """Create an environment without packages and return its site-packages."""
    environment = str(workspace / "environment")
    subprocess.run(  # noqa: S603
        [sys.executable, "-m", "venv", "--without-pip", environment], check=True
    )
    return _site_packages(workspace)


def _use_checkouts(workspace: Path, site_packages: Path) -> None:
    lines = [f"{workspace / name / 'src'}\n" for name in LIBRARIES]
    (site_packages / "local.pth").write_text("".join(lines), encoding="utf-8")


def _python(workspace: Path) -> str:
    variables = {"base": str(workspace / "environment")}
    scripts = sysconfig.get_path("scripts", "venv", variables)
    python = shutil.which("python", path=scripts)
    assert python is not None
    return python


def test_check_reports_checkouts_and_sees_edits(workspace, capsys) -> None:
    _use_checkouts(workspace, _create_environment(workspace))
    assert main(_arguments(workspace, "--check")) == 0
    layout = workspace / "odl-layout"
    revision = _git(layout, "rev-parse", "HEAD")
    output = capsys.readouterr().out
    assert "All three libraries are imported from their checkouts.\n" in output
    assert "odl-taffy " in output
    assert f"odl-layout {revision} (studio_v2): " in output

    source = layout / "src" / "odl_layout" / "__init__.py"
    source.write_text("ORIGIN = 'edited locally'\n", encoding="utf-8")

    result = subprocess.run(  # noqa: S603
        [_python(workspace), "-c", "import odl_layout; print(odl_layout.ORIGIN)"],
        check=True,
        capture_output=True,
        encoding="utf-8",
    )
    assert result.stdout == "edited locally\n"
    assert main(_arguments(workspace, "--check")) == 0
    assert "M src/odl_layout/__init__.py" in capsys.readouterr().out


def test_check_rejects_a_released_library(workspace, capsys) -> None:
    site_packages = _create_environment(workspace)
    _use_checkouts(workspace, site_packages)
    _module(site_packages, "odl-renderer")
    assert main(_arguments(workspace, "--check")) == 1
    error = capsys.readouterr().err
    assert "odl-renderer is imported from" in error
    assert "without --check with the same paths, and unset PYTHONPATH" in error


def test_python_path_does_not_hide_released_libraries(
    workspace, capsys, monkeypatch
) -> None:
    site_packages = _create_environment(workspace)
    for name in LIBRARIES:
        _module(site_packages, name)
    sources = [str(workspace / name / "src") for name in LIBRARIES]
    monkeypatch.setenv("PYTHONPATH", os.pathsep.join(sources))
    assert main(_arguments(workspace, "--check")) == 1
    assert "odl-layout is imported from" in capsys.readouterr().err


def test_python_path_to_another_checkout_is_rejected(
    workspace, capsys, monkeypatch
) -> None:
    _use_checkouts(workspace, _create_environment(workspace))
    other = _repository(workspace / "odl-layout-agent-1", "odl-layout")
    monkeypatch.setenv("PYTHONPATH", str(other / "src"))
    assert main(_arguments(workspace, "--check")) == 1
    assert "odl-layout is imported from" in capsys.readouterr().err


def test_run_installs_checkouts_and_remaining_requirements(workspace) -> None:
    site_packages = _create_environment(workspace)
    (site_packages / "pip").mkdir()
    (site_packages / "pip" / "__main__.py").write_text(FAKE_PIP, encoding="utf-8")

    assert main(_arguments(workspace)) == 0

    released = (ROOT / "requirements_test.txt").read_text(encoding="utf-8")
    installed = (site_packages / "requirements.txt").read_text(encoding="utf-8")
    assert installed == remaining_requirements(released, LIBRARIES)


def test_failed_creation_shows_its_cause(workspace, capfd, monkeypatch) -> None:
    # Debian's venv explains on standard output that python3-venv is missing.
    fake = workspace / "fake"
    fake.mkdir()
    (fake / "venv.py").write_text(
        "print('install python3-venv')\nraise SystemExit(1)\n", encoding="utf-8"
    )
    monkeypatch.setenv("PYTHONPATH", str(fake))
    assert main(_arguments(workspace)) == 1
    output, error = capfd.readouterr()
    assert "install python3-venv" in output
    assert "Fix the error above, then use a new --environment path" in error


def test_failed_installation_never_advises_deleting(workspace, capsys) -> None:
    _create_environment(workspace)  # without pip, as after an interrupted creation
    assert main(_arguments(workspace)) == 1
    error = capsys.readouterr().err
    assert "Installation failed, see above" in error
    assert "Use a new --environment path" in error
    assert "delete" not in error.lower()


def test_failed_import_points_to_the_installation(workspace, capsys) -> None:
    _create_environment(workspace)
    assert main(_arguments(workspace, "--check")) == 1
    error = capsys.readouterr().err
    assert "cannot be imported, see above" in error
    assert "run the script without it to install" in error


def test_check_before_the_first_setup_says_what_to_run(workspace, capsys) -> None:
    assert main(_arguments(workspace, "--check")) == 1
    error = capsys.readouterr().err
    assert f"No environment in {workspace / 'environment'} yet" in error
    assert "Run the script without --check" in error
    assert not (workspace / "environment").exists()


def test_folder_with_a_python_is_not_an_environment(workspace, capsys) -> None:
    # Such as /usr/local or a Conda installation.
    site_packages = _create_environment(workspace)
    _use_checkouts(workspace, site_packages)
    (workspace / "environment" / "pyvenv.cfg").unlink()
    before = sorted((workspace / "environment").rglob("*"))
    assert main(_arguments(workspace)) == 1
    assert "is not a virtual environment" in capsys.readouterr().err
    assert sorted((workspace / "environment").rglob("*")) == before


def test_environment_without_python_is_incomplete(workspace, capsys) -> None:
    (workspace / "environment").mkdir()
    (workspace / "environment" / "pyvenv.cfg").touch()
    assert main(_arguments(workspace)) == 1
    assert "is incomplete. Use a new --environment path" in capsys.readouterr().err


@pytest.fixture
def newer_python_required(tmp_path, monkeypatch) -> None:
    project = tmp_path / "studio.toml"
    project.write_text('[project]\nrequires-python = ">=99.1"\n', encoding="utf-8")
    monkeypatch.setattr(dev_environment, "STUDIO_PROJECT", project)


@pytest.mark.usefixtures("newer_python_required")
def test_old_python_creates_no_environment(workspace, capsys) -> None:
    assert main(_arguments(workspace)) == 1
    error = capsys.readouterr().err
    assert "Python 99.1 or newer is required, but this script uses" in error
    assert not (workspace / "environment").exists()


@pytest.mark.usefixtures("newer_python_required")
def test_environment_with_old_python_is_not_reused(workspace, capsys) -> None:
    _use_checkouts(workspace, _create_environment(workspace))
    assert main(_arguments(workspace, "--check")) == 1
    error = capsys.readouterr().err
    assert "Python 99.1 or newer is required" in error
    assert str(workspace / "environment") in error
    assert "Use a new --environment path" in error
