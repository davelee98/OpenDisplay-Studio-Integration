"""
Stop with a clear message when the loaded libraries lack what Studio needs.

Home Assistant keeps one copy of a package for every integration, and whichever copy was
imported first stays in memory. The OpenDisplay integration from HACS pins an older
odl-renderer, so an old copy can be loaded although the versions in Studio's manifest
are right. That is why this asks the loaded libraries what they can do, and not for a
version.

Studio imports this module first of all that uses a library, and before it reads the
stored dashboards. So an old library never makes a good dashboard look broken.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import fields
from importlib import import_module
from inspect import signature
from types import ModuleType
from typing import Any, Final

from .layout_rules import LAYOUT_MODES, LAYOUT_SCHEMA_VERSION

# What Studio uses of odl-layout, beside what the functions below look at.
_LAYOUT_NAMES: Final = (
    "Constraints",
    "ContentSize",
    "LayoutError",
    "LayoutReport",
    "MeasuredSize",
    "TextMeasurer",
    "layout_report",
    "resolve_layout",
)
_TEXT_MEASURES: Final = frozenset({"ascent", "descent", "baseline"})


def library_problem() -> str | None:
    """Return which library does not load or fit and what to do, or None if both do."""
    # In this order, because an old renderer can stop the import of the layout library.
    return _problem_of("odl-renderer", _renderer_gaps) or _problem_of(
        "odl-layout", _layout_gaps
    )


def _problem_of(
    package: str, find_gaps: Callable[[ModuleType], list[str]]
) -> str | None:
    module, failure = _attempt(lambda: import_module(package.replace("-", "_")))
    if module is None:
        return (
            f"OpenDisplay Studio could not load {package} ({failure}). The package may "
            "be missing, damaged or not made for this computer. Update OpenDisplay "
            "Studio and Home Assistant, then restart Home Assistant. If that does not "
            "help, report a problem with this message. Your dashboards stay as they "
            "are."
        )
    gaps, failure = _attempt(lambda: find_gaps(module))
    missing = f"one that works ({failure})" if gaps is None else ", ".join(gaps)
    if not missing:
        return None
    # Not from the metadata: that is of the copy on the disk, which may be another one.
    loaded = f"{package} {getattr(module, '__version__', '')}".strip()
    return (
        f"OpenDisplay Studio does not work with the {loaded} that is loaded. "
        f"It needs {missing}. Home Assistant shares {package} between all "
        "integrations: update OpenDisplay Studio, and OpenDisplay from HACS if you "
        "use it, then restart Home Assistant. Your dashboards stay as they are."
    )


def _attempt[Result](action: Callable[[], Result]) -> tuple[Result | None, str]:
    """Return the result of `action`, or None and why there is none."""
    try:
        return action(), ""
    except KeyboardInterrupt, SystemExit:
        raise
    # An unknown library can fail in any way. A Rust panic is not even an `Exception`.
    except BaseException as err:  # noqa: BLE001
        return None, f"{type(err).__name__}: {err}".removesuffix(": ")


def _renderer_gaps(renderer: ModuleType) -> list[str]:
    missing = []
    metrics = getattr(renderer, "TextMetrics", None)
    if metrics is None or not _has_fields(metrics, _TEXT_MEASURES):
        missing.append("`TextMetrics` with the baseline of a text")
    measure_text = getattr(renderer, "measure_text", None)
    if measure_text is None or "exact_layout" not in signature(measure_text).parameters:
        missing.append("`measure_text` with `exact_layout`")
    return missing


def _layout_gaps(layout: ModuleType) -> list[str]:
    if missing := [f"`{name}`" for name in _LAYOUT_NAMES if not hasattr(layout, name)]:
        return missing
    if not _has_fields(layout.LayoutReport, {"frame_overflows"}):
        return ["`LayoutReport` with `frame_overflows`"]
    found = import_module("odl_layout.schema").schema_version()
    if not schema_fits(found, LAYOUT_SCHEMA_VERSION):
        return [f"layout schema {LAYOUT_SCHEMA_VERSION} and not {found}"]
    return [gap for mode in LAYOUT_MODES if (gap := _mode_gap(layout, mode))]


def _has_fields(record: Any, names: frozenset[str] | set[str]) -> bool:
    return names <= {field.name for field in fields(record)}


def schema_fits(found: str, needed: str) -> bool:
    """
    Return whether a library with the schema `found` knows everything in `needed`.

    A new minor version only adds to a schema. A new major one changes what is there.
    """
    major, minor = map(int, found.split("."))
    needed_major, needed_minor = map(int, needed.split("."))
    return major == needed_major and minor >= needed_minor


def _mode_gap(layout: ModuleType, mode: str) -> str | None:
    """Lay out one item with the native engine; return what went wrong, if anything."""
    tree: dict[str, Any] = {
        "type": "box",
        "id": "box",
        "display": mode,
        "children": [{"type": "item", "id": "item"}],
    }
    if mode != "flex":
        tree["columns"] = 1
    size = layout.MeasuredSize(10, 10, drawn=(10, 10))
    result, failure = _attempt(
        lambda: layout.resolve_layout(tree, 100, 100, measure=lambda *_: size)
    )
    if result is None:
        return f"`resolve_layout` for {mode} ({failure})"
    return None if "item" in result.boxes else f"`resolve_layout` for {mode}"


if problem := library_problem():
    raise ImportError(problem)
