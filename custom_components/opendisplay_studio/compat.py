"""Fail with a clear message when another integration has loaded an old odl-renderer."""

from __future__ import annotations

from importlib import import_module
from importlib.metadata import PackageNotFoundError, version
from inspect import signature

import odl_renderer  # type: ignore[import-untyped]

MINIMUM_RENDERER = "0.5.13"


def renderer_problem() -> str | None:
    """
    Return what is wrong with the loaded odl-renderer, or None when it is new enough.

    Home Assistant keeps one copy of a package for every integration. The OpenDisplay
    integration from HACS pins an older odl-renderer, and whichever copy was imported
    first stays in memory, so the layout library of Studio can find itself next to a
    renderer without `TextMetrics`, which first shipped in 0.5.13.
    """
    if hasattr(odl_renderer, "TextMetrics"):
        return None
    try:
        installed = version("odl-renderer")
    except PackageNotFoundError:
        installed = "an unknown version"
    return (
        f"OpenDisplay Studio needs odl-renderer {MINIMUM_RENDERER} or newer, "
        f"but {installed} is loaded. The OpenDisplay integration from HACS pins an "
        "older odl-renderer and shares it with every integration: update it to a "
        f"version that uses odl-renderer {MINIMUM_RENDERER} or newer, "
        "then restart Home Assistant."
    )


def supports_exact_text() -> bool:
    """
    Return whether the loaded libraries can measure text exactly as it is drawn.

    Studio works without it, so it is checked where it is used and not at setup.
    `odl-layout` must have the measurer and `odl-renderer` the layout it asks for; a
    release number says little, because another integration may have loaded either one.
    """
    # Imported here because it fails next to a renderer that `renderer_problem` names.
    layout = import_module("odl_layout")
    return (
        hasattr(layout, "TextMeasurer")
        and "exact_layout" in signature(odl_renderer.measure_text).parameters
    )


def supports_overflow_report() -> bool:
    """Return whether the loaded odl-layout says which drawn content does not fit."""
    return hasattr(import_module("odl_layout"), "FrameOverflow")


if problem := renderer_problem():
    raise ImportError(problem)
