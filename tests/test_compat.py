"""Studio does not start next to libraries that lack what it needs, and says so."""

from __future__ import annotations

import sys
from copy import deepcopy
from dataclasses import dataclass
from importlib import import_module
from typing import TYPE_CHECKING, Any

import odl_layout  # type: ignore[import-untyped]
import odl_renderer  # type: ignore[import-untyped]
import pytest
from homeassistant.setup import async_setup_component

from custom_components import opendisplay_studio
from custom_components.opendisplay_studio import compat
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.dashboards import STORAGE_KEY
from custom_components.opendisplay_studio.layout_rules import LAYOUT_MODES

from .test_broken_dashboards import store_records, stored
from .test_items import text

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import HomeAssistant

PACKAGE = "custom_components.opendisplay_studio"
SCHEMA = import_module("odl_layout.schema")


@dataclass
class OldTextMetrics:
    """What odl-renderer 0.5.13 measures."""

    width: int
    height: int
    lines: tuple[str, ...]


@dataclass
class OldLayoutReport:
    """What odl-layout 0.1.1 reports."""

    elements: list[dict[str, Any]]


def old_measure_text(value: str, *, truncate: bool = False) -> None:
    """Take no `exact_layout`, as in odl-renderer 0.5.19."""


def problem_after(change: Callable[[pytest.MonkeyPatch], None]) -> str:
    """Return the problem that the libraries have after a change."""
    with pytest.MonkeyPatch.context() as patch:
        change(patch)
        problem = compat.library_problem()
    assert problem is not None
    return problem


def test_the_installed_libraries_have_everything() -> None:
    assert compat.library_problem() is None


@pytest.mark.parametrize(
    ("name", "old"),
    [
        ("TextMetrics", None),
        ("TextMetrics", OldTextMetrics),
        ("measure_text", None),
        ("measure_text", old_measure_text),
    ],
)
def test_an_old_renderer_is_named_with_what_it_lacks(name: str, old: Any) -> None:
    def change(patch: pytest.MonkeyPatch) -> None:
        patch.setattr(odl_renderer, "__version__", "0.5.12")
        if old is None:
            patch.delattr(odl_renderer, name)
        else:
            patch.setattr(odl_renderer, name, old)

    problem = problem_after(change)

    assert "odl-renderer 0.5.12" in problem
    assert name in problem
    assert "odl-layout" not in problem


@pytest.mark.parametrize(
    "name", ["TextMeasurer", "layout_report", "resolve_layout", "MeasuredSize"]
)
def test_an_old_layout_library_is_named_with_what_it_lacks(name: str) -> None:
    def change(patch: pytest.MonkeyPatch) -> None:
        patch.setattr(odl_layout, "__version__", "0.1.1")
        patch.delattr(odl_layout, name)

    problem = problem_after(change)

    assert "odl-layout 0.1.1" in problem
    assert name in problem
    assert "odl-renderer" not in problem


def test_a_report_without_the_frames_that_are_too_small_is_not_enough() -> None:
    problem = problem_after(
        lambda patch: patch.setattr(odl_layout, "LayoutReport", OldLayoutReport)
    )

    assert "frame_overflows" in problem


def test_everything_that_is_missing_is_in_one_message() -> None:
    def change(patch: pytest.MonkeyPatch) -> None:
        patch.delattr(odl_layout, "TextMeasurer")
        patch.delattr(odl_layout, "resolve_layout")

    problem = problem_after(change)

    assert "TextMeasurer" in problem
    assert "resolve_layout" in problem


@pytest.mark.parametrize("version", ["0.9", "2.0"])
def test_a_layout_schema_that_studio_does_not_know_is_refused(version: str) -> None:
    problem = problem_after(
        lambda patch: patch.setattr(SCHEMA, "schema_version", lambda: version)
    )

    assert version in problem


@pytest.mark.parametrize(
    ("found", "needed", "fits"),
    [
        ("1.0", "1.0", True),
        ("1.10", "1.9", True),
        ("1.9", "1.10", False),
        ("2.0", "1.0", False),
        ("1.0", "2.0", False),
    ],
)
def test_a_layout_schema_may_only_have_additions(
    found: str, needed: str, *, fits: bool
) -> None:
    assert compat.schema_fits(found, needed) is fits


@pytest.mark.parametrize("missing", LAYOUT_MODES)
def test_every_layout_mode_has_to_work(missing: str) -> None:
    resolve_layout = odl_layout.resolve_layout

    def without_one(tree: dict[str, Any], *size: float, **options: Any) -> Any:
        if tree["display"] == missing:
            message = f"display {missing} is not supported yet"
            raise odl_layout.LayoutError(message)
        return resolve_layout(tree, *size, **options)

    problem = problem_after(
        lambda patch: patch.setattr(odl_layout, "resolve_layout", without_one)
    )

    assert f"display {missing} is not supported yet" in problem


def test_a_native_engine_that_fails_is_reported() -> None:
    def broken(*_arguments: Any) -> None:
        raise SystemError("the engine is broken")

    native = import_module("odl_layout._native")

    problem = problem_after(lambda patch: patch.setattr(native, "compute", broken))

    assert "the engine is broken" in problem


class RustPanic(BaseException):
    """A panic of the native engine, which is not an `Exception` either."""


def failing_import(name: str, error: BaseException) -> Callable[[str], Any]:
    """Return an `import_module` that fails for one library."""

    def load(wanted: str) -> Any:
        if wanted == name:
            raise error
        return import_module(wanted)

    return load


@pytest.mark.parametrize("package", ["odl-renderer", "odl-layout"])
@pytest.mark.parametrize(
    ("error", "reason"),
    [
        (ModuleNotFoundError("No module named 'x'"), "No module named 'x'"),
        (OSError("file too short"), "OSError: file too short"),
        (RuntimeError(), "RuntimeError"),
        (RustPanic("it panicked"), "it panicked"),
    ],
)
def test_a_library_that_does_not_load_is_named_with_what_to_do(
    package: str, error: BaseException, reason: str
) -> None:
    load = failing_import(package.replace("-", "_"), error)

    problem = problem_after(lambda patch: patch.setattr(compat, "import_module", load))

    assert f"could not load {package}" in problem
    assert reason in problem
    assert "()" not in problem
    assert "that is loaded" not in problem
    assert "OpenDisplay from HACS" not in problem
    assert "not made for this computer" in problem


@pytest.mark.parametrize("name", ["resolve_layout", "MeasuredSize"])
def test_a_panic_while_the_library_is_tried_is_reported(name: str) -> None:
    def panic(*_arguments: Any, **_options: Any) -> None:
        raise RustPanic("it panicked")

    problem = problem_after(lambda patch: patch.setattr(odl_layout, name, panic))

    assert "odl-layout" in problem
    assert "it panicked" in problem


@pytest.mark.parametrize("stop", [KeyboardInterrupt, SystemExit])
def test_a_request_to_stop_is_not_taken_for_a_problem(
    stop: type[BaseException], monkeypatch: pytest.MonkeyPatch
) -> None:
    def stopped(*_arguments: Any, **_options: Any) -> None:
        raise stop

    with monkeypatch.context() as patch:
        patch.setattr(odl_layout, "resolve_layout", stopped)
        with pytest.raises(stop):
            compat.library_problem()
    monkeypatch.setattr(compat, "import_module", failing_import("odl_renderer", stop()))
    with pytest.raises(stop):
        compat.library_problem()


@pytest.mark.parametrize("name", ["odl_renderer", "odl_layout"])
def test_studio_is_not_imported_without_a_library(
    name: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    # None in `sys.modules` makes the import fail.
    monkeypatch.setitem(sys.modules, name, None)
    monkeypatch.delitem(sys.modules, compat.__name__)

    with pytest.raises(ImportError, match=f"could not load {name.replace('_', '-')}"):
        import_module(compat.__name__)


@pytest.mark.usefixtures("enable_custom_integrations")
async def test_an_old_library_stops_the_setup_and_leaves_the_dashboards_alone(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    store_records(
        hass_storage, stored("hall", [text()]), {**stored("den", []), "status": "draft"}
    )
    before = deepcopy(hass_storage[STORAGE_KEY])

    with monkeypatch.context() as patch:
        # As after a restart in which another integration loaded an old library first.
        # Nothing else is imported before the check that could fail without a message.
        for name in list(sys.modules):
            if name == PACKAGE or name.startswith(f"{PACKAGE}."):
                patch.delitem(sys.modules, name)
        patch.delattr(odl_layout, "resolve_layout")
        assert not await async_setup_component(hass, DOMAIN, {})
        for name in list(sys.modules):
            if name.startswith(f"{PACKAGE}."):
                del sys.modules[name]

    assert DOMAIN not in hass.data
    assert "resolve_layout" in caplog.text
    assert "restart Home Assistant" in caplog.text
    assert hass_storage[STORAGE_KEY] == before

    # Home Assistant tries a failed integration again only after a restart.
    assert await opendisplay_studio.async_setup(hass, {})
    await hass.async_block_till_done()
    dashboards = hass.data[DOMAIN].dashboards
    assert dashboards.broken() == []
    assert {entry["name"]: entry["status"] for entry in dashboards.list()} == {
        "Den": "draft",
        "Hall": "ready",
    }
    assert hass_storage[STORAGE_KEY] == before
