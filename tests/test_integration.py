"""The combined workflow tests what it says: these versions, wheels and results."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest
import yaml

from scripts import dev_environment
from scripts.dev_environment import LIBRARIES, REQUIREMENTS, DevEnvironmentError
from scripts.integration import (
    environment,
    home_assistant,
    record,
    suite_parts,
    wheels,
)
from scripts.integration.environment import shared_requirements
from scripts.integration.skipped_tests import main as refuse_skipped_tests

RUST_VERSION = wheels._rust_version

WORKFLOWS = Path(__file__).parents[1] / ".github/workflows"
COVERAGE = [
    "--cov=custom_components.opendisplay_studio",
    "--cov-report=term-missing",
]
CONSTRAINTS = """\
# Packages that Home Assistant ships
habluetooth==7.2.1
home-assistant-frontend==20261125.7
PyTurboJPEG==1.8.3
"""


def release(day: str = "", *, yanked: bool = False) -> list[dict[str, Any]]:
    return [{"yanked": yanked, "upload_time": day}]


def requirement_lines(text: str) -> list[str]:
    return [line for line in text.splitlines() if not line.startswith("#")]


def test_only_usable_stable_releases_count_and_the_newest_comes_first() -> None:
    project = {
        "releases": {
            "2026.9.4": release(),
            "2026.10.0": release(),
            "2026.11.0b2": release(),
            "2026.12.0": release(yanked=True),
            "2026.12.1": [],
        }
    }

    assert home_assistant.stable_versions(project) == ["2026.10.0", "2026.9.4"]


@pytest.mark.parametrize(
    ("requirement", "version"),
    [
        ("homeassistant==2026.10.4", "2026.10.4"),
        ("homeassistant (==2026.9.0)", "2026.9.0"),
        ("homeassistant==2026.11.0b2", None),
        ("aiohasupervisor==0.6.0", None),
    ],
)
def test_a_plugin_release_is_made_for_one_stable_version(
    requirement: str, version: str | None
) -> None:
    assert home_assistant.supported_version(["pytest==9.0.3", requirement]) == version


@pytest.fixture
def published(monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """
    Stand in for PyPI: the plugin came out for 2026.10.4, and then for others.

    Those are a beta, a version that was withdrawn, and an older one.
    """
    plugin = home_assistant.TEST_PLUGIN
    made_for = {
        "0.13.9": "2026.10.4",
        "0.13.10": "2026.11.0b1",
        "0.13.11": "2026.11.0",
        "0.13.12": "2026.9.4",
    }
    versions = {
        "2026.9.4": release("2026-10-01"),
        "2026.10.4": release("2026-10-20"),
        "2026.11.0": release("2026-11-04", yanked=True),
        "2026.12.3": release("2026-12-20"),
    }
    # The one for 2026.9.4 comes last, as late as one for 2026.12.3 could.
    days = ("2026-10-21", "2026-10-29", "2026-11-05", "2026-12-21")
    pages = {
        "homeassistant": {"releases": versions},
        plugin: {"releases": dict(zip(made_for, map(release, days), strict=True))},
    }
    for number, version in made_for.items():
        requirement = f"homeassistant=={version}"
        pages[f"{plugin}/{number}"] = {"info": {"requires_dist": [requirement]}}
    monkeypatch.setattr(home_assistant, "_pypi", pages.__getitem__)
    return pages


def test_the_tests_use_the_newest_version_the_plugin_supports_and_say_so(
    published: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    home_assistant.main()

    output = capsys.readouterr()
    assert output.out == "tested=2026.10.4\nlatest=2026.12.3\n"
    assert output.err.startswith("::warning::The latest stable Home Assistant is")
    assert "supports 2026.10.4 at most" in output.err


def test_there_is_no_warning_when_the_plugin_supports_the_latest_version(
    published: dict[str, Any], capsys: pytest.CaptureFixture[str]
) -> None:
    del published["homeassistant"]["releases"]["2026.12.3"]

    home_assistant.main()

    output = capsys.readouterr()
    assert output.out == "tested=2026.10.4\nlatest=2026.10.4\n"
    assert output.err == ""


def test_home_assistant_decides_the_versions_of_what_it_ships() -> None:
    lines = requirement_lines(
        shared_requirements(
            REQUIREMENTS.read_text(encoding="utf-8"),
            "2026.12.3",
            CONSTRAINTS,
            ["py-opendisplay==8.3.1"],
            test_plugin=True,
        )
    )

    assert "homeassistant==2026.12.3" in lines
    assert {"habluetooth", "home-assistant-frontend", "pyturbojpeg"} < set(lines)
    assert home_assistant.TEST_PLUGIN in lines
    assert "pytest-xdist" in lines
    uploads = [line for line in lines if line.startswith("py-opendisplay")]
    assert uploads == ["py-opendisplay==8.3.1"]
    assert not [
        line for line in lines if line.startswith(("odl-", "homeassistant==2026.10"))
    ]


def test_without_the_test_plugin_its_clock_library_stays() -> None:
    lines = requirement_lines(
        shared_requirements(
            "pytest\npytest-homeassistant-custom-component\nruff==0.17.8\n",
            "2026.12.3",
            CONSTRAINTS,
            [],
            test_plugin=False,
        )
    )

    assert lines == [
        "homeassistant==2026.12.3",
        "freezegun",
        "pytest",
        "ruff==0.17.8",
    ]


def test_an_environment_that_exists_is_not_clean(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    arguments = [str(tmp_path), "--home-assistant", "2026.10.4", "--baseline"]

    assert environment.main(arguments) == 1
    assert "may not be clean" in capsys.readouterr().err


def test_a_library_that_did_not_come_from_its_wheel_is_refused(tmp_path: Path) -> None:
    # The tests run with released libraries or checkouts, never with these files.
    files = [tmp_path / f"{module}-1-py3-none-any.whl" for module in LIBRARIES.values()]
    for file in files:
        file.write_text(file.name, encoding="utf-8")

    with pytest.raises(DevEnvironmentError, match="not installed from the wheels"):
        environment._check_wheels(sys.executable, files)


def _checkout(folder: Path, name: str) -> Path:
    """Write a library whose build system needs no download."""
    folder.mkdir()
    (folder / "pyproject.toml").write_text(
        f'[project]\nname = "{name}"\nversion = "1"\n', encoding="utf-8"
    )
    return folder


@pytest.fixture
def checkouts(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict[str, Path]:
    monkeypatch.setattr(wheels, "git", lambda name, *_: f"commit of {name}\n")
    monkeypatch.setattr(wheels, "_rust_version", lambda _: "rustc 1.100.1")
    return {name: _checkout(tmp_path / name, name) for name in LIBRARIES}


def test_a_build_records_its_revisions_and_the_hash_of_each_wheel(
    checkouts: dict[str, Path], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def build(command: list[str], *_: str, **__: bool) -> str:
        name = Path(command[-1]).name
        (tmp_path / "out" / f"{LIBRARIES[name]}-1-py3-none-any.whl").write_bytes(b"abc")
        return ""

    monkeypatch.setattr(wheels, "run", build)
    monkeypatch.setenv("PULL_REQUEST_HEAD", "head")

    wheels.build_wheels(checkouts, tmp_path / "out")

    build_file = wheels.load_build(tmp_path / "out")
    assert build_file.revisions == {
        "studio": "commit of studio",
        "odl-taffy": "commit of odl-taffy",
        "odl-layout": "commit of odl-layout",
        "odl-renderer": "commit of odl-renderer",
        "studio pull request": "head",
    }
    assert set(build_file.wheels) == set(LIBRARIES)
    assert build_file.wheels["odl-layout"].startswith("ba7816bf")


def test_a_failed_build_keeps_its_revisions(
    checkouts: dict[str, Path], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*_: Any, **__: Any) -> str:
        raise DevEnvironmentError("the wheel cannot be built")

    monkeypatch.setattr(wheels, "run", fail)
    monkeypatch.delenv("PULL_REQUEST_HEAD", raising=False)

    with pytest.raises(DevEnvironmentError):
        wheels.build_wheels(checkouts, tmp_path / "out")

    build = wheels.load_build(tmp_path / "out")
    assert set(build.revisions) == {"studio", *LIBRARIES}
    assert build.rust == "rustc 1.100.1"
    assert build.wheels == {}


def test_the_rust_version_is_the_one_for_the_layout_library(
    checkouts: dict[str, Path], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Like rustup, this program chooses the version by the folder it starts in.
    rustc = tmp_path / "rustc"
    rustc.write_text("#!/bin/sh\ncat rust-version\n", encoding="utf-8")
    rustc.chmod(0o755)
    monkeypatch.setenv("PATH", str(tmp_path), prepend=os.pathsep)
    (checkouts["odl-taffy"] / "rust-version").write_text("rustc 1.2.3\n")

    assert RUST_VERSION(checkouts["odl-taffy"]) == "rustc 1.2.3"


def test_two_wheels_of_one_library_are_refused(tmp_path: Path) -> None:
    for version in ("1", "2"):
        (tmp_path / f"odl_layout-{version}-py3-none-any.whl").touch()

    with pytest.raises(DevEnvironmentError, match="expected one wheel"):
        wheels.find_wheel(tmp_path, "odl-layout")


def test_the_machine_is_recorded_also_when_nothing_was_installed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ImageOS", "ubuntu24")
    out = tmp_path / "results"

    record.main([str(out), "--environment", str(tmp_path / "absent")])

    machine = json.loads((out / record.MACHINE_FILE).read_text("utf-8"))
    assert machine["runner image"] == "ubuntu24"
    assert [path.name for path in out.iterdir()] == [record.MACHINE_FILE]


def test_the_packages_of_each_environment_are_recorded(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(record, "environment_python", lambda _: sys.executable)
    monkeypatch.setattr(record, "run", lambda *_: "pytest==9.0.3\n")
    folder = tmp_path / "candidate"
    folder.mkdir()

    record.main([str(tmp_path / "results"), "--environment", str(folder)])

    packages = tmp_path / "results/pip-freeze-candidate.txt"
    assert packages.read_text("utf-8") == "pytest==9.0.3\n"


@pytest.mark.parametrize(
    ("result", "code"),
    [("", 0), ('<skipped message="odl-layout has no schema"/>', 1)],
)
def test_a_skipped_test_fails_the_run(
    result: str, code: int, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    results = tmp_path / "pytest.xml"
    results.write_text(
        "<testsuites><testsuite>"
        f'<testcase classname="tests.test_schema" name="test_a">{result}</testcase>'
        "</testsuite></testsuites>",
        encoding="utf-8",
    )

    assert refuse_skipped_tests([str(results)]) == code
    assert ("test_a: odl-layout has no schema" in capsys.readouterr().err) == bool(code)


def _workflow(name: str) -> dict[Any, Any]:
    content: dict[Any, Any] = yaml.safe_load(
        (WORKFLOWS / name).read_text(encoding="utf-8")
    )
    # YAML reads the key `on` as true.
    return {**content, "on": content[True]}


@pytest.mark.parametrize("workflow", ["validate.yml", "integration.yml"])
@pytest.mark.parametrize("event", ["push", "pull_request"])
def test_only_documentation_skips_checks(workflow: str, event: str) -> None:
    trigger = _workflow(workflow)["on"][event] or {}
    ignored = trigger.get("paths-ignore", [])
    docs = [
        "README.md",
        "docs/inklet-spec.md",
        "docs/design/a.png",
        "docs/a.sha256",
        "docs/images/gallery.webp",
        ".claude/skills/ha-frontend-lit/SKILL.md",
        "LICENSE",
        "licenses/home-assistant-frontend-LICENSE.md",
    ]
    checked = [
        "docs/widgets/README.md",
        "custom_components/opendisplay_studio/widgets/clock/about.md",
        "frontend-src/CLAUDE.md",
        ".gitattributes",
        ".gitignore",
        ".github/workflows/validate.yml",
        "scripts/dev_environment.py",
    ]
    for name in docs + checked:
        assert any(Path(name).full_match(pattern) for pattern in ignored) == (
            name in docs
        )


@pytest.mark.parametrize("name", ["integration", "validate"])
def test_only_a_new_push_to_a_pull_request_cancels_a_run(name: str) -> None:
    assert _workflow(f"{name}.yml")["concurrency"] == {
        "group": f"{name}-${{{{ github.event.pull_request.number || github.run_id }}}}",
        "cancel-in-progress": True,
    }


def test_the_checks_select_all_libraries_and_only_read() -> None:
    workflow = _workflow("integration.yml")

    assert workflow["on"]["push"]["branches"] == ["studio_v2"]
    assert workflow["on"]["pull_request"]["branches"] == ["studio_v2"]
    checkouts = [step.get("with", {}) for step in workflow["jobs"]["build"]["steps"]]
    sources = {
        entry["repository"]: entry["ref"]
        for entry in checkouts
        if "repository" in entry
    }
    assert sources == {f"OpenDisplay/{name}": "studio_v2" for name in LIBRARIES}
    assert workflow["permissions"] == {"contents": "read"}
    assert not [job for job in workflow["jobs"].values() if "permissions" in job]
    text = (WORKFLOWS / "integration.yml").read_text(encoding="utf-8")
    assert "secrets." not in text


def _position(steps: list[dict[str, Any]], text: str) -> int:
    return next(i for i, step in enumerate(steps) if text in step.get("run", ""))


@pytest.mark.parametrize(
    ("job", "module"),
    [
        ("build", "scripts.integration.wheels"),
        ("missing-wheel", "scripts.integration.missing_wheel"),
    ],
)
def test_the_layout_library_is_built_with_the_rust_version_it_asks_for(
    job: str, module: str
) -> None:
    steps = _workflow("integration.yml")["jobs"][job]["steps"]
    install = _position(steps, "rustup toolchain install")

    assert steps[install]["working-directory"] == "build/libraries/odl-taffy"
    assert install < _position(steps, module)


def test_the_constraints_are_found_without_importing_home_assistant(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Home Assistant imports packages that are not installed yet at that point.
    package = tmp_path / "homeassistant"
    package.mkdir()
    (package / "__init__.py").write_text("import not_installed\n", encoding="utf-8")
    code = f"import sys; sys.path.insert(0, {str(tmp_path)!r})\n"
    monkeypatch.setattr(
        dev_environment, "PRINT_CONSTRAINTS", code + dev_environment.PRINT_CONSTRAINTS
    )

    found = dev_environment.constraints_file(sys.executable, "not found")

    assert found == str(package / "package_constraints.txt")


def test_validate_shares_frontend_dependencies() -> None:
    jobs = _workflow("validate.yml")["jobs"]
    installs = [
        name
        for name, job in jobs.items()
        for step in job["steps"]
        if "npm ci" in step.get("run", "")
    ]
    assert installs == ["frontend-install"]
    assert jobs["frontend"]["needs"] == "frontend-install"
    browser = jobs["editor-e2e"]
    assert browser["needs"] == "frontend-install"
    assert browser["strategy"]["fail-fast"] is False
    assert browser["strategy"]["matrix"]["shard"] == [1, 2, 3, 4]
    shard = "--shard=${{ matrix.shard }}/${{ strategy.job-total }}"
    command = f"npm run test:e2e -- {shard}"
    assert any(step.get("run") == command for step in browser["steps"])


def test_only_branch_ci_uses_pinned_development_libraries() -> None:
    steps = _workflow("validate.yml")["jobs"]["quality"]["steps"]
    pin = steps[_position(steps, "remaining_requirements")]
    assert pin["if"] == "github.ref_type != 'tag'"
    assert set(pin["env"]) == {"LAYOUT_REVISION", "RENDERER_REVISION"}
    for revision in pin["env"].values():
        assert len(revision) == 40
        assert int(revision, 16) > 0
    release = steps[_position(steps, "pip install -r requirements_test.txt")]
    assert release["if"] == "github.ref_type == 'tag'"


def test_a_release_measures_the_coverage_too() -> None:
    release = _workflow("release.yml")["jobs"]
    assert release["validation"] == {"uses": "./.github/workflows/validate.yml"}
    assert "validation" in release["release"]["needs"]
    validate = _workflow("validate.yml")
    assert "workflow_call" in validate["on"]
    steps = validate["jobs"]["quality"]["steps"]

    assert steps[_position(steps, "pytest --")]["run"].split() == ["pytest", *COVERAGE]


def test_home_assistant_files_are_private_to_each_test(hass, tmp_path: Path) -> None:
    assert Path(hass.config.path()).is_relative_to(tmp_path)


def test_two_jobs_share_the_suite_and_the_other_checks_run_once() -> None:
    jobs = _workflow("integration.yml")["jobs"]
    first, second = jobs["tests-1"], jobs["tests-2"]
    assert first == {**second, "name": "Tests (1/2)", "env": {"PART": 1}}
    assert second["name"] == "Tests (2/2)"
    assert second["env"] == {"PART": 2}
    steps = first["steps"]
    assert steps[0]["with"]["ref"] == "${{ needs.build.outputs.studio }}"
    install = steps[_position(steps, "scripts.integration.environment")]
    assert install["env"]["HOME_ASSISTANT"] == "${{ needs.build.outputs.tested }}"
    # Also after another check failed.
    ready = "!cancelled() && steps.install.outcome == 'success' }}"
    for check in (
        "ruff check .",
        "ruff format --check .",
        "mypy custom_components",
        "scripts.layout_schema --check",
    ):
        condition = steps[_position(steps, check)]["if"]
        assert condition == f"${{{{ env.PART == '1' && {ready}"
    test = steps[_position(steps, "python -m pytest")]
    assert test["if"] == f"${{{{ {ready}"
    assert 'scripts.integration.suite_parts "$PART"' in test["run"]
    assert "pytest $selection -n 4 --dist worksteal" in test["run"]
    report = "build/results/pytest.xml"
    options = {"--basetemp=build/pytest", f"--junitxml={report}", *COVERAGE}
    assert options <= set(test["run"].split())
    guard = steps[_position(steps, "scripts.integration.skipped_tests")]
    assert report in guard["run"]
    assert guard["if"] == "${{ !cancelled() && steps.test.outcome == 'success' }}"
    artifact = steps[-1]["with"]
    assert artifact["name"] == "tests-${{ env.PART }}"
    assert "build/pytest/**/golden-*.png" in artifact["path"]


def test_each_file_that_pytest_finds_runs_in_exactly_one_job(
    capsys: pytest.CaptureFixture[str],
) -> None:
    selections = []
    for part in ("1", "2"):
        suite_parts.main([part])
        selections.append(capsys.readouterr().out.split())

    first, second = selections
    # Without a path pytest runs the whole suite, here except what the first job runs.
    assert first
    assert second == [f"--ignore={path}" for path in first]
    assert all((WORKFLOWS.parents[1] / path).exists() for path in first)


@pytest.mark.skipif(sys.platform == "win32", reason="GitHub runs it with a Unix shell")
@pytest.mark.parametrize("result", ["success", "failure", "cancelled", "skipped"])
def test_the_final_check_passes_only_when_every_other_job_succeeded(
    result: str,
) -> None:
    jobs = _workflow("integration.yml")["jobs"]
    checks = jobs.pop("checks")
    # The scripts that merge pull requests know the name.
    assert checks["name"] == "Checks"
    # Otherwise it is skipped after a failure, which GitHub counts as passed.
    assert checks["if"] == "${{ always() }}"
    assert set(checks["needs"]) == set(jobs)
    [step] = checks["steps"]
    assert step["env"] == {"RESULTS": "${{ join(needs.*.result, ' ') }}"}

    ended = subprocess.run(  # noqa: S603
        ["/bin/sh", "-e", "-c", step["run"]],
        env={"RESULTS": f"success {result} success"},
        check=False,
    )

    assert (ended.returncode == 0) == (result == "success")
