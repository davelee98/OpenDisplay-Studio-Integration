"""
Find what is wrong with an Inklet: errors, lost content and missing translations.

Every state of a package is drawn in all its languages, at sizes from the minimum to the
largest, and at those of its `preview.yml`. `widget_devkit check` prints the problems,
and the tests of the built-in Inklets expect none.
"""

from __future__ import annotations

import json
import logging
import re
import traceback
from collections.abc import Callable, Iterable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, replace
from datetime import datetime
from enum import Enum, auto
from functools import partial
from pathlib import Path
from typing import Any

from odl_renderer import colors  # type: ignore[import-untyped]
from odl_renderer.elements import patterns  # type: ignore[import-untyped]
from PIL import Image, ImageChops

from custom_components.opendisplay_studio.data_providers.resolver import HOME
from custom_components.opendisplay_studio.odl import Box, WidgetContext
from custom_components.opendisplay_studio.palette import PALETTE_COLORS
from custom_components.opendisplay_studio.render_warnings import (
    TOLERANCE,
    RenderWarning,
    WarningCode,
)
from custom_components.opendisplay_studio.sdk.changes import in_utc
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widget_fit import inside
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    COMMON_TRANSLATIONS,
    DEFAULT_LANGUAGE,
    LoadError,
    WidgetPackage,
    WidgetPackageError,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import (
    DEFAULT_CATEGORY,
    ManifestError,
    fields_with_data,
    is_awaiting_source,
)
from custom_components.opendisplay_studio.widgets.options import normalize_options
from custom_components.opendisplay_studio.widgets.origin import Origin
from scripts.widget_devkit.known_defects import KNOWN_DEFECTS, is_known
from scripts.widget_devkit.scenario import (
    DEFAULT_PALETTE,
    catalog_sizes,
    context_for,
    load_preview,
    load_states,
    picture_of,
    render_with_warnings,
    widget_folder,
)

type Size = tuple[int, int]

# How many sizes there are between the minimum and the default, on each axis.
STEPS = 3
# Room around the frame, to see what is drawn past its edges. There is more of it on the
# right and below, so that the middle of the display is not the middle of the frame.
MARGIN = 40
FAR_MARGIN = 240
NUMBER = re.compile(r"[+-]?\d+(\.\d+)?")
AXIS_OF_EDGE = {"left": "width", "right": "width", "top": "height", "bottom": "height"}
# The built-in Inklets may lack texts in these languages, and show them in English. An
# author who begins a language is told what it lacks.
UNFINISHED_LANGUAGES = frozenset({"pl"})


class Trouble(Enum):
    """What kind of problem a finding is about."""

    PACKAGE = auto()
    TRANSLATION = auto()
    ERROR = auto()
    CONTENT = auto()
    OUTSIDE = auto()
    DROPPED = auto()


@dataclass(frozen=True, slots=True)
class Place:
    """Where a problem happens."""

    state: str
    size: Size
    language: str


@dataclass(frozen=True, slots=True)
class Finding:
    """One problem in one place; a problem of the package itself has no place."""

    trouble: Trouble
    text: str
    axis: str = ""
    missing: int = 0
    """How many pixels the content lacks on the axis."""
    place: Place | None = None
    known: bool = False
    """Whether it is a known defect of a built-in, which is no problem here."""
    error: str = ""
    """An error without its numbers, which often differ with the size."""


@dataclass(frozen=True, slots=True)
class Packages:
    """The Inklets of one folder, loaded beside the built-in ones as Studio does."""

    root: Path
    registry: WidgetRegistry
    builtin: bool

    @property
    def ids(self) -> list[str]:
        """Return the ids of the Inklets in the folder."""
        return sorted(
            widget_id
            for widget_id in self.registry.widget_types
            if self.registry.package(widget_id).builtin == self.builtin
        )

    @property
    def broken(self) -> dict[str, Finding]:
        """Return the folders that Studio cannot load, and why."""
        return {
            error.folder: Finding(
                Trouble.PACKAGE, f"Studio cannot load this Inklet: {error.message}"
            )
            for error in self.registry.errors
            if error.builtin == self.builtin
        }

    def folder(self, widget_id: str) -> Path:
        """Return the folder of an Inklet."""
        return widget_folder(self.root, widget_id)


class _Registry(WidgetRegistry):
    """The registry of Studio, which also tells an author where a package fails."""

    def _add(self, directory: Path, origin: Origin) -> None:
        try:
            super()._add(directory, origin)
        except SystemExit as error:
            text = _words(error, directory)
            self.errors.append(LoadError(directory.name, text, origin))

    def _report(
        self, folder: str, error: Any, files: dict[Path, str], origin: Origin
    ) -> None:
        super()._report(folder, error, files, origin)
        if isinstance(error, ManifestError | WidgetPackageError):
            return
        # The files are only known once the manifest is.
        text = f"widget.yml: {error}"
        if files:
            text = _words(error, next(iter(files)).parent)
        self.errors[-1] = replace(self.errors[-1], message=text)


def load_packages(root: Path) -> Packages:
    """Load the Inklets of `root`: the built-in ones, or somebody's own."""
    builtin = root.resolve() == BUILTIN_WIDGET_DIRECTORY.resolve()
    registry = _Registry.from_directories(
        BUILTIN_WIDGET_DIRECTORY, None if builtin else root
    )
    return Packages(root, registry, builtin)


@dataclass(frozen=True, slots=True)
class Report:
    """What the check of one Inklet found."""

    findings: list[Finding]
    sizes: tuple[Size, ...] = ()
    """The full list of sizes before any sampling in the built-in tests."""

    @property
    def problems(self) -> list[Finding]:
        """Return the findings without the known defects of the built-ins."""
        return [finding for finding in self.findings if not finding.known]


async def check_widget(
    packages: Packages, widget_id: str, *, sample: bool = False
) -> Report:
    """Look for everything that is wrong with an Inklet."""
    folder = packages.folder(widget_id)
    languages = own_languages(folder)
    to_finish = [
        language
        for language in languages
        if not (packages.builtin and language in UNFINISHED_LANGUAGES)
    ]
    findings = missing_translations(packages.registry.package(widget_id), to_finish)
    try:
        states = load_states(folder)
        palette = load_preview(folder).palette
        if palette not in PALETTE_COLORS:
            problem = (
                f"preview.yml names the palette {palette}, which does not exist. "
                f"Choose one of {', '.join(PALETTE_COLORS)}"
            )
            return Report([*findings, Finding(Trouble.PACKAGE, problem)])
        sizes = sizes_to_check(packages, widget_id)
        sampled = sizes_to_check(packages, widget_id, sample=True) if sample else None
        drawings = drawings_to_check(states, languages, widget_id, sizes, sampled)
    except Exception as error:  # noqa: BLE001 - whatever it is, the author reads it
        problem = f"states.yml or preview.yml cannot be read: {_words(error, folder)}"
        return Report([*findings, Finding(Trouble.PACKAGE, problem)])
    if not states:
        problem = "states.yml has no state, so nothing can be drawn"
        return Report([*findings, Finding(Trouble.PACKAGE, problem)])
    definition = packages.registry.definition(widget_id)
    findings += _wrong_options(definition, states)
    findings += _wrong_changes(packages, widget_id, states)
    for places in drawings:
        first = places[0]
        scenario = {**states[first.state], "language": first.language}
        drawn = await findings_of_drawing(
            packages, widget_id, scenario, first.size, palette
        )
        findings += [
            replace(
                finding,
                place=place,
                known=_is_known(packages, widget_id, finding, place),
            )
            for place in places
            for finding in drawn
        ]
    return Report(findings, sizes)


def _wrong_options(
    definition: dict[str, Any], states: dict[str, dict[str, Any]]
) -> list[Finding]:
    """Return the options of the states that Studio refuses in a dashboard."""
    findings = []
    for state_id, state in states.items():
        try:
            normalize_options(definition, state.get("options", {}))
        except DashboardValidationError as error:
            problem = str(error).removeprefix("widget.")
            text = f"states.yml, {state_id}: {problem}"
            findings.append(Finding(Trouble.PACKAGE, text))
    return findings


def _wrong_changes(
    packages: Packages, widget_id: str, states: dict[str, dict[str, Any]]
) -> list[Finding]:
    """Return what is wrong with the times that the package reports as next changes."""
    folder = packages.folder(widget_id)
    usual = packages.registry.definition(widget_id)["layout"]["defaultSize"]
    size = (usual["width"], usual["height"])
    findings = []
    for state_id, state in states.items():
        try:
            context = context_for(packages.registry, widget_id, state, size)
            hooks = list(_next_change_hooks(packages.registry, widget_id, context))
        except Exception:  # noqa: BLE001, S112 - drawing the state reports it
            continue
        for name, ask in hooks:
            try:
                problem = _wrong_change(ask(), context.now)
            except KeyboardInterrupt:
                raise
            except BaseException as error:  # noqa: BLE001 - the author reads it
                problem = _words(error, folder)
            if problem:
                text = f"{name}, state {state_id}: {problem}"
                findings.append(Finding(Trouble.PACKAGE, text))
    return findings


def _fresh_values(
    manifest: dict[str, Any], context: WidgetContext
) -> Iterator[tuple[str, str, Any]]:
    """
    Yield the provider, the source id and the value of each request of a state.

    What a source returned earlier is left out: it may be out of date by now.
    """
    wanted = {
        source["key"]: source["data"]
        for source in manifest["sources"]
        if "data" in source
    }
    wanted |= manifest["homeData"] | manifest["displayData"]
    for key, provider_name in wanted.items():
        # Data about the home or the display has no pick.
        picks = context.sources.get(key) or [{"id": HOME}]
        times = context.old_data.get(key) or [None] * len(picks)
        for pick, value, old in zip(
            picks, context.data.get(key, []), times, strict=False
        ):
            if old is None:
                yield provider_name, pick["id"], value
    for source in manifest["sources"]:
        key = source["key"]
        picks = context.sources.get(key, [])
        times = context.old_data.get(key) or [None] * len(picks)
        for name, provider_name in fields_with_data(source).items():
            for pick, values, old in zip(
                picks, context.field_data[key], times, strict=False
            ):
                if old is None and name in values:
                    yield provider_name, pick[name], values[name]


def _next_change_hooks(
    registry: WidgetRegistry, widget_id: str, context: WidgetContext
) -> Iterator[tuple[str, Callable[[], object]]]:
    """Yield the name of each function that Studio asks in this state, and the call."""
    package = registry.package(widget_id)
    manifest = package.manifest
    for provider_name, source_id, value in _fresh_values(manifest, context):
        provider = package.providers.get(provider_name)
        is_missing = isinstance(value, dict) and value.get("missing") is True
        if provider is not None and not is_missing:
            yield (
                f"{manifest['provider']}: next_change",
                partial(provider.next_change, source_id, value),
            )
    if package.next_change is not None and not is_awaiting_source(
        manifest, context.sources
    ):
        yield (
            f"{manifest['renderer']}: NEXT_CHANGE",
            partial(package.next_change, context),
        )


def _wrong_change(moment: Any, now: datetime) -> str | None:
    """Return why Studio cannot use a reported time, or None when it can."""
    if moment is None or in_utc(moment) > in_utc(now):
        return None
    return f"{moment} is not later than now in this state"


def own_languages(folder: Path) -> list[str]:
    """Return the languages that the package itself has translations for."""
    return sorted(path.stem for path in (folder / "translations").glob("*.json"))


def drawings_to_check(
    states: dict[str, dict[str, Any]],
    languages: list[str],
    widget_id: str,
    sizes: tuple[Size, ...],
    sampled: tuple[Size, ...] | None,
) -> list[list[Place]]:
    """Group identical inputs only in tests. Check each state's defects separately."""
    groups: dict[str, list[str]] = {}
    for name, state in states.items():
        key = name
        if sampled is not None:
            # The renderer never sees the name and we supply each language.
            key = json.dumps({**state, "name": "", "language": ""})
        groups.setdefault(key, []).append(name)

    defects = KNOWN_DEFECTS.get(widget_id, [])
    drawings: list[list[Place]] = []
    for names in groups.values():
        selected = sizes
        if sampled is not None and all(
            known.states.isdisjoint(names) for known in defects
        ):
            selected = sampled
        for size in selected:
            by_language: dict[str, list[Place]] = {}
            for name in names:
                for language in sorted({*languages, states[name]["language"]}):
                    by_language.setdefault(language, []).append(
                        Place(name, size, language)
                    )
            drawings.extend(by_language.values())
    return drawings


def sizes_to_check(
    packages: Packages, widget_id: str, *, sample: bool = False
) -> tuple[Size, ...]:
    """Return sizes from the minimum to the default, the large one and the preview's."""
    layout = packages.registry.definition(widget_id)["layout"]
    smallest, usual = layout["minSize"], layout["defaultSize"]
    widths, heights = (
        [
            smallest[side] + (usual[side] - smallest[side]) * step // STEPS
            for step in range(STEPS + 1)
        ]
        for side in ("width", "height")
    )
    grid = {(width, height) for width in widths for height in heights}
    if sample:
        corners = {
            (x, y) for x in (widths[0], widths[-1]) for y in (heights[0], heights[-1])
        }
        inner = {(x, y) for x in widths[1:-1] for y in heights[1:-1]}
        # Room status can switch to a row too early in a short frame.
        grid = corners | inner | {(widths[1], heights[0])}
    preview = load_preview(packages.folder(widget_id))
    return tuple(
        sorted(
            {
                *grid,
                *((size.width, size.height) for size in preview.sizes),
                catalog_sizes(packages.registry, widget_id)["large"],
            }
        )
    )


def missing_translations(
    package: WidgetPackage, languages: Iterable[str]
) -> list[Finding]:
    """Return the labels without English text, and what each language lacks of it."""
    english = _filled(package.translations[DEFAULT_LANGUAGE])
    missing = {DEFAULT_LANGUAGE: _labels(package.manifest) - english}
    for language in languages:
        if language != DEFAULT_LANGUAGE:
            missing[language] = english - _translated(package, language)
    return [
        _untranslated(language, key)
        for language, keys in missing.items()
        for key in sorted(keys)
    ]


def _filled(words: dict[str, Any]) -> set[str]:
    """Return the keys that have a text. An empty label is as bad as none."""
    return {
        key for key, word in words.items() if isinstance(word, str) and word.strip()
    }


def _translated(package: WidgetPackage, language: str) -> set[str]:
    """
    Return the keys that need no text in the package's file of `language`.

    A dialect such as `de-AT` falls back to its base. The words that all packages share
    are not the author's to translate, also where Studio shows them in English. But an
    empty text of the package would hide such a word.
    """
    base = language.split("-", maxsplit=1)[0]
    words = {**package.translations.get(base, {}), **package.translations[language]}
    path = COMMON_TRANSLATIONS / f"{DEFAULT_LANGUAGE}.json"
    shared: dict[str, str] = json.loads(path.read_text("utf-8"))
    return _filled(words) | (shared.keys() - words.keys())


def _untranslated(language: str, key: str) -> Finding:
    text = f"translations/{language}.json has no text for {key}"
    return Finding(Trouble.TRANSLATION, text)


def _labels(manifest: dict[str, Any]) -> set[str]:
    """Return the key of every label that the panel shows for an Inklet."""
    keys = {"name", "description"}
    # The default is not a word of the author's.
    if manifest["category"] != DEFAULT_CATEGORY:
        keys.add(f"categories.{manifest['category']}")
    for source in manifest["sources"]:
        prefix = f"sources.{source['key']}"
        keys |= {prefix, *(f"{prefix}.{extra['key']}" for extra in source["perSource"])}
    for section in manifest["options"]:
        keys.add(f"sections.{section['section']}")
        for option in section["fields"]:
            keys |= {f"options.{option['key']}", *_choice_labels(option)}
    return keys


def _choice_labels(option: dict[str, Any]) -> set[str]:
    """Return the keys of the choices of a select. A number is its own label."""
    config = option["selector"].get("select")
    choices = config.get("options", []) if isinstance(config, dict) else []
    return {
        f"options.{option['key']}.{choice}"
        for choice in choices
        if not NUMBER.fullmatch(str(choice))
    }


class _Strings(dict[str, str]):
    """The strings of a renderer, which remember what was asked for in vain."""

    def __init__(self, strings: dict[str, str]) -> None:
        super().__init__(strings)
        self.missing: set[str] = set()

    def get(self, key: str, default: Any = None) -> Any:
        """Return a string. `WidgetContext.t` falls back to the key itself."""
        if key not in self and default == key:
            self.missing.add(key)
        return super().get(key, default)


class _Messages(logging.Handler):
    """Keep the warnings and errors that a library logs, each once and in order."""

    def __init__(self) -> None:
        super().__init__(logging.WARNING)
        self.texts: dict[str, None] = {}

    def emit(self, record: logging.LogRecord) -> None:
        """Keep one message."""
        self.texts[record.getMessage()] = None


@contextmanager
def _messages_of(library: str) -> Iterator[_Messages]:
    """Collect what `library` logs while the block runs, instead of showing it."""
    logger = logging.getLogger(library)
    messages = _Messages()
    propagate = logger.propagate
    logger.addHandler(messages)
    logger.propagate = False
    try:
        yield messages
    finally:
        logger.removeHandler(messages)
        logger.propagate = propagate


def _forget_warned_names() -> None:
    """Let `odl-renderer` warn again: it does so once for each wrong name."""
    colors._warned_color_tokens.clear()  # noqa: SLF001 - there is no public way
    patterns._warned_types.clear()  # noqa: SLF001


class _NoListError(Exception):
    """A renderer did not return a list; the message says so in plain words."""


def _returning_a_list(
    renderer: Callable[[WidgetContext], Any],
) -> Callable[[WidgetContext], Any]:
    """Return `renderer`, with an error for the usual slips in what it returns."""

    def render(context: WidgetContext) -> Any:
        elements = renderer(context)
        if elements is None or isinstance(elements, dict | str):
            what = "nothing" if elements is None else f"a {type(elements).__name__}"
            message = f"render() returned {what}; it must return a list of elements"
            raise _NoListError(message)
        return elements

    return render


async def findings_of_drawing(
    packages: Packages,
    widget_id: str,
    scenario: dict[str, Any],
    size: Size,
    palette: str = DEFAULT_PALETTE,
) -> list[Finding]:
    """
    Draw an Inklet once, as on a larger display, and return what is wrong.

    An Inklet promises nothing below its minimum size, except to draw without an error.
    """
    folder = packages.folder(widget_id)
    try:
        context = _with_margin(
            context_for(packages.registry, widget_id, scenario, size, palette)
        )
    except Exception as error:  # noqa: BLE001 - whatever it is, the author reads it
        problem = f"The state in states.yml cannot be used: {_words(error, folder)}"
        return [Finding(Trouble.ERROR, problem)]
    strings = _Strings(context.strings)
    minimum = packages.registry.definition(widget_id)["layout"]["minSize"]
    try:
        # The log of the layout library says less than the overflows do.
        with _messages_of("odl_layout"):
            elements, warnings = render_with_warnings(
                replace(context, strings=strings),
                _returning_a_list(packages.registry.renderer(widget_id)),
                widget_id,
                minimum,
            )
        drawn = [element for element in elements if inside(context.box, element)]
        _forget_warned_names()
        with _messages_of("odl_renderer") as messages:
            canvas = (context.display.width, context.display.height)
            picture = await picture_of(context, drawn, canvas)
    except (Exception, SystemExit) as error:  # noqa: BLE001 - see above
        problem = f"It cannot be drawn: {_words(error, folder)}"
        return [_error(problem, folder, error)]
    findings = [
        *(
            _untranslated(DEFAULT_LANGUAGE, f"runtime.{key}")
            for key in sorted(strings.missing)
        ),
        *(
            Finding(Trouble.ERROR, f"A part is not drawn as meant: {message}")
            for message in messages.texts
        ),
    ]
    if size[0] < minimum["width"] or size[1] < minimum["height"]:
        return findings
    return [*findings, *_lost(warnings, _edges_crossed(picture))]


def _error(problem: str, folder: Path, error: BaseException) -> Finding:
    """Return an error that counts as the same one if only its numbers differ."""
    alike = re.sub(r"\d+", "#", problem) + _line_of(error, folder)
    return Finding(Trouble.ERROR, problem, error=alike)


def _words(error: BaseException, folder: Path) -> str:
    """Say what the error is and where in the files of the package it happened."""
    if isinstance(error, _NoListError):
        return str(error)
    if isinstance(error, json.JSONDecodeError) and (name := _json_file(error, folder)):
        return f"{name} is no valid JSON: {error}"
    place = _line_of(error, folder)
    if isinstance(error, SystemExit):
        return f"it calls sys.exit(), which would stop Home Assistant{place}"
    return f"{type(error).__name__}: {error}{place}"


def _line_of(error: BaseException, folder: Path) -> str:
    """Return the last line of the package that the error came through."""
    lines = [
        f" ({Path(frame.filename).name}, line {frame.lineno})"
        for frame in traceback.extract_tb(error.__traceback__)
        if Path(frame.filename).resolve().is_relative_to(folder.resolve())
    ]
    return lines[-1] if lines else ""


def _json_file(error: json.JSONDecodeError, folder: Path) -> str | None:
    """Return the translation that the error is about."""
    for path in (folder / "translations").glob("*.json"):
        if path.read_text("utf-8") == error.doc:
            return f"translations/{path.name}"
    return None


def _with_margin(context: WidgetContext) -> WidgetContext:
    """Put the frame on a display that is larger, with room on each side."""
    box = Box(MARGIN, MARGIN, context.box.width, context.box.height)
    display = replace(
        context.display,
        width=box.right + FAR_MARGIN,
        height=box.bottom + FAR_MARGIN,
    )
    return replace(context, box=box, display=display)


def _edges_crossed(picture: Image.Image) -> list[str]:
    """Return the edges of the frame that something is drawn past."""
    drawn = ImageChops.invert(picture.convert("L")).getbbox()
    if drawn is None:
        return []
    left, top, right, bottom = drawn
    past = {
        "left": MARGIN - left,
        "top": MARGIN - top,
        "right": right - (picture.width - FAR_MARGIN),
        "bottom": bottom - (picture.height - FAR_MARGIN),
    }
    return [edge for edge, pixels in past.items() if pixels > TOLERANCE]


def _lost(warnings: Iterable[RenderWarning], edges: Iterable[str]) -> list[Finding]:
    """
    Return what the frame has no room for.

    Content that is too large for an axis also crosses its edges, so it is said once.
    """
    findings = []
    for warning in warnings:
        shortage = warning.shortage
        if warning.code is WarningCode.CONTENT_OVERFLOW and shortage:
            text = (
                f"The content needs more {shortage.axis} than the frame has, "
                "so a part is cut off or covered"
            )
            findings.append(
                Finding(Trouble.CONTENT, text, shortage.axis, shortage.excess)
            )
        elif warning.code is WarningCode.ELEMENTS_DROPPED:
            text = "A part starts outside the frame, so it is not drawn"
            findings.append(Finding(Trouble.DROPPED, text))
    too_large = {finding.axis for finding in findings}
    for edge in edges:
        axis = AXIS_OF_EDGE[edge]
        if axis not in too_large:
            text = (
                f"Something is drawn past the {edge} edge of the frame, "
                "where it is cut off or covers what is beside it"
            )
            findings.append(Finding(Trouble.OUTSIDE, text, axis))
    return findings


def _is_known(
    packages: Packages, widget_id: str, finding: Finding, place: Place
) -> bool:
    """Return whether it is a known defect of a built-in. Its default size has none."""
    usual = packages.registry.definition(widget_id)["layout"]["defaultSize"]
    return (
        packages.builtin
        and finding.trouble in {Trouble.CONTENT, Trouble.OUTSIDE}
        and place.size != (usual["width"], usual["height"])
        and is_known(widget_id, place.state, place.size, finding.axis)
    )
