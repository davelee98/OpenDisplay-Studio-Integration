"""Tests for the development environment with local layout and renderer checkouts."""

import subprocess
from pathlib import Path

import pytest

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


def _library(folder: Path, name: str) -> Path:
    folder.mkdir(parents=True)
    (folder / "pyproject.toml").write_text(
        f'[project]\nname = "{name}"\n', encoding="utf-8"
    )
    return folder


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
    _git(folder, "init", "--quiet")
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
    assert {line.split("==")[0] for line in left_out} == set(LIBRARIES)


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
    (changed / "pyproject.toml").write_text("", encoding="utf-8")
    (changed / "new.py").write_text("", encoding="utf-8")

    report = revision_report({"odl-layout": clean, "odl-renderer": changed})

    assert report == (
        f"odl-layout {_git(clean, 'rev-parse', 'HEAD')}: no uncommitted changes\n"
        f"odl-renderer {_git(changed, 'rev-parse', 'HEAD')}: uncommitted changes\n"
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


def test_folder_that_is_no_environment_is_left_alone(tmp_path, capsys) -> None:
    layout = _repository(tmp_path / "layout", "odl-layout")
    renderer = _repository(tmp_path / "renderer", "odl-renderer")
    environment = tmp_path / "documents"
    environment.mkdir()
    (environment / "note.txt").write_text("keep", encoding="utf-8")
    arguments = [
        "--odl-layout",
        str(layout),
        "--odl-renderer",
        str(renderer),
        "--environment",
        str(environment),
    ]
    assert main(arguments) == 1
    assert "is not a virtual environment" in capsys.readouterr().err
    assert [entry.name for entry in environment.iterdir()] == ["note.txt"]
