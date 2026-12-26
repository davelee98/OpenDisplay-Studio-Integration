"""`widget_devkit check`: what an author of an Inklet reads about its problems."""

from __future__ import annotations

import json
import random
import shutil
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio import widgets
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)
from scripts.widget_devkit.__main__ import main
from scripts.widget_devkit.check import (
    Finding,
    Packages,
    Place,
    Trouble,
    check_widget,
    drawings_to_check,
    findings_of_drawing,
    load_packages,
    sizes_to_check,
)
from scripts.widget_devkit.known_defects import KNOWN_DEFECTS, defect, is_known
from scripts.widget_devkit.scenario import (
    context_for,
    load_states,
    widget_folder,
    with_options,
)

from .test_widgets import HELLO_MANIFEST, package

if TYPE_CHECKING:
    from collections.abc import Callable

    type Check = Callable[..., tuple[int, str]]

EXAMPLES = Path(__file__).parent.parent / "examples" / "widgets"
BUILT_IN = load_packages(BUILTIN_WIDGET_DIRECTORY)
TITLE = "section-title"
LABELS = {"name": "Hello", "description": "Says hello."}

STATES = """
default:
  name: Usual
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources: {}
  data: {}
"""

RENDERER = """
from opendisplay_studio.sdk import compose, text


def bar(height):
    return {{"type": "row", "background": "black", "children": [], "h": height}}


def render(context):
    box = context.box
    {body}


RENDERER = render
"""

FINE = "return [text('Hi', x=box.x, y=box.y)]"


@pytest.fixture
def check(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> Check:
    """Check one package whose renderer has the given body."""

    def run(body: str = FINE, **files: Any) -> tuple[int, str]:
        folder = package(
            tmp_path,
            "hello",
            HELLO_MANIFEST.format(widget_id="hello"),
            RENDERER.format(body=body),
        )
        (folder / "states.yml").write_text(files.get("states", STATES), "utf-8")
        if "preview" in files:
            (folder / "preview.yml").write_text(files["preview"], "utf-8")
        for language, words in files.get("words", {"en": LABELS}).items():
            path = folder / "translations" / f"{language}.json"
            path.write_text(json.dumps(words), "utf-8")
        for name, content in files.get("replaced", {}).items():
            (folder / name).write_text(content, "utf-8")
        return checked(tmp_path, capsys)

    return run


def checked(
    root: Path, capsys: pytest.CaptureFixture[str], *arguments: str
) -> tuple[int, str]:
    """Return the exit code of the command and what it says."""
    code = main(["check", "--root", str(root), *arguments])
    return code, capsys.readouterr().out


def test_an_inklet_without_a_problem_passes(check: Check) -> None:
    code, output = check()

    assert code == 0
    assert "No problems found" in output


def test_the_example_package_passes(capsys: pytest.CaptureFixture[str]) -> None:
    code, output = checked(EXAMPLES, capsys)

    assert (code, "No problems found" in output) == (0, True)


def test_a_text_that_is_cut_off_is_found(check: Check) -> None:
    code, output = check(
        "word = {'type': 'text', 'value': 'Good morning!', 'size': 24, 'w': 160}\n"
        "    return compose(context, {'type': 'row', 'children': [word]})",
        words={"en": LABELS, "de": LABELS},
    )

    assert code == 1
    assert "The content needs more width than the frame has" in output
    # It fits at the default size of 200 x 100, but not at the minimum of 100 x 50.
    places = next(line for line in output.splitlines() if "default:" in line)
    assert "100 x 50" in places
    assert "200 x 100" not in places
    assert "in de, en" in places


def test_a_text_past_the_edge_that_no_layout_knows_of_is_found(check: Check) -> None:
    code, output = check("return [text('Good morning!', x=box.x, y=box.y, size=20)]")

    assert code == 1
    assert "past the right edge of the frame" in output
    assert "100 x 50" in output


def with_next_change(body: str) -> dict[str, str]:
    """Return a renderer that is fine and also tells when it changes."""
    code = f"""
from datetime import datetime, timedelta


def next_change(context):
    {body}


NEXT_CHANGE = next_change
"""
    return {"renderer.py": code + RENDERER.format(body=FINE)}


def test_a_next_change_that_studio_can_use_passes(check: Check) -> None:
    hook = with_next_change("return context.now + timedelta(hours=1)")

    assert check(replaced=hook)[0] == 0
    assert check(replaced=with_next_change("return None"))[0] == 0


@pytest.mark.parametrize(
    ("body", "problem"),
    [
        ("return 'soon'", "a next change must be a datetime, not str"),
        ("return datetime(2027, 1, 1)", "a next change needs a time zone"),
        ("return context.now", "2026-09-30 08:30:00+02:00 is not later than now"),
        ("return 1 / 0", "ZeroDivisionError: division by zero (renderer.py, line 6)"),
        ("raise SystemExit", "it calls sys.exit()"),
        ("from asyncio import CancelledError; raise CancelledError", "CancelledError"),
    ],
)
def test_a_wrong_next_change_is_found(check: Check, body: str, problem: str) -> None:
    code, output = check(replaced=with_next_change(body))

    assert code == 1
    assert "renderer.py: NEXT_CHANGE, state default: " in output
    assert problem in output


def test_a_check_can_still_be_stopped(check: Check) -> None:
    with pytest.raises(KeyboardInterrupt):
        check(replaced=with_next_change("raise KeyboardInterrupt"))


PROVIDER = """
from opendisplay_studio.data_providers import DataProvider


class Pages(DataProvider):
    name = "pages"

    async def async_fetch(self, hass, source_id, params, language):
        return {}

    def next_change(self, source_id, value):
        return value["until"]


PROVIDER = Pages()
"""
HOME_PROVIDER = "provider: provider.py\nhomeData:\n  page: hello:pages\n"


@pytest.mark.parametrize(
    ("data", "old", "problem"),
    [
        ('until: "2026-09-30T08:31:00+02:00"', "null", None),
        ('until: "2026-09-30T08:29:00+02:00"', "null", "is not later than now"),
        # A text that is no time stays one, as in packages that use the key for words.
        ('until: "9 pm"', "null", "must be a datetime, not str"),
        ("title: None", "null", "KeyError: 'until'"),
        # Old data may be out of date by now, and a missing source is never asked.
        (
            'until: "2026-09-30T08:29:00+02:00"',
            '"2026-09-30T08:00:00+02:00"',
            None,
        ),
        ("missing: true", "null", None),
    ],
)
def test_the_next_change_of_a_provider_is_checked(
    check: Check, data: str, old: str, problem: str | None
) -> None:
    states = STATES.replace(
        "data: {}", f"data: {{page: [{{{data}}}]}}\n  old_data: {{page: [{old}]}}"
    )
    manifest = HELLO_MANIFEST.format(widget_id="hello") + HOME_PROVIDER

    code, output = check(
        states=states, replaced={"provider.py": PROVIDER, "widget.yml": manifest}
    )

    assert code == (1 if problem else 0), output
    if problem:
        assert "provider.py: next_change, state default: " in output
        assert problem in output


@pytest.mark.parametrize(
    ("edge", "x", "y"),
    [
        ("left", "box.x", "box.y + 20"),
        ("top", "box.x + 20", "box.y"),
        ("right", "box.right", "box.y + 20"),
        ("bottom", "box.x + 20", "box.bottom"),
    ],
)
def test_the_edge_is_named(check: Check, edge: str, x: str, y: str) -> None:
    code, output = check(f"return [text('H', x={x}, y={y}, size=30, anchor='mm')]")

    assert code == 1
    assert f"past the {edge} edge" in output
    assert output.count("edge of the frame") == 1


def test_a_part_that_starts_outside_the_frame_is_found(check: Check) -> None:
    code, output = check("return [text('Hi', x=box.x - 20, y=box.y)]")

    assert code == 1
    assert "starts outside the frame, so it is not drawn" in output


def test_an_error_names_the_line_of_the_renderer(check: Check) -> None:
    code, output = check("return [text(context.data['room'][0], x=0, y=0)]")

    assert code == 1
    assert "KeyError: 'room' (renderer.py, line 11)" in output
    assert "default: every size" in output


def test_what_the_renderer_library_leaves_out_is_a_problem(check: Check) -> None:
    code, output = check(
        "return [{'type': 'icon', 'value': 'mdi:no-such-icon', 'size': 20,"
        " 'x': box.x, 'y': box.y}]"
    )

    assert code == 1
    assert "no-such-icon" in output


def test_only_the_state_with_the_error_is_named(check: Check) -> None:
    german = STATES.replace("default:", "german:").replace(
        "language: en", "language: de"
    )

    _, output = check(
        "return [] if context.language == 'en' else [1 // 0]",
        states=STATES + german,
        words={"en": LABELS},
    )

    assert "ZeroDivisionError" in output
    assert "german: every size in de" in output
    assert "default:" not in output


def test_a_package_that_does_not_load_is_a_problem(
    check: Check, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    check()
    (tmp_path / "hello" / "renderer.py").write_text("RENDERER = None", "utf-8")

    for arguments in ([], ["--widget", "hello"]):
        code, output = checked(tmp_path, capsys, *arguments)
        assert code == 1
        assert "renderer.py must export RENDERER" in output


def test_an_inklet_for_a_newer_studio_is_a_problem(
    check: Check, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(widgets, "INTEGRATION_VERSION", "0.4.0")
    manifest = HELLO_MANIFEST.format(widget_id="hello") + "minStudioVersion: 0.5.0\n"

    code, output = check(replaced={"widget.yml": manifest})

    assert code == 1
    assert "needs OpenDisplay Studio 0.5.0 or newer; this is 0.4.0" in output


def test_a_label_without_english_text_is_a_problem(check: Check) -> None:
    code, output = check(words={"en": {"name": "Hello"}})

    assert code == 1
    assert "translations/en.json has no text for description" in output


def test_a_text_that_one_language_lacks_is_a_problem(check: Check) -> None:
    code, output = check(words={"en": LABELS, "de": {"name": "Hallo"}})

    assert code == 1
    assert "translations/de.json has no text for description" in output


def test_a_dialect_only_needs_what_differs(check: Check) -> None:
    words = {"en": LABELS, "de": LABELS, "de-AT": {"name": "Servus"}}

    assert check(words=words)[0] == 0


def test_a_language_without_the_shared_words_needs_only_its_own(check: Check) -> None:
    code, output = check(words={"en": LABELS, "fr": {"name": "Bonjour"}})

    assert code == 1
    assert "translations/fr.json has no text for description" in output
    assert output.count("has no text for") == 1


def test_a_text_that_the_renderer_asks_for_in_vain_is_a_problem(check: Check) -> None:
    code, output = check("return [text(context.t('hi'), x=box.x, y=box.y)]")

    assert code == 1
    assert "translations/en.json has no text for runtime.hi" in output
    assert "default: every size" in output


@pytest.mark.parametrize("states", ["", "default: [", "default: {language: en}"])
def test_states_that_cannot_be_used_are_a_problem(check: Check, states: str) -> None:
    code, output = check(states=states)

    assert code == 1
    assert "states.yml" in output


def test_below_the_minimum_only_an_error_is_a_problem(check: Check) -> None:
    preview = "sizes: [{name: tiny, width: 30, height: 20}]"
    word = "text('Good', x=box.x, y=box.y, size=30)"

    assert check(f"return [{word}]", preview=preview)[0] == 0
    code, output = check(f"return [{word}, 1 // (box.width - 30)]", preview=preview)

    assert code == 1
    assert "default: 30 x 20" in output


def test_nothing_to_check_is_not_a_success(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert checked(tmp_path, capsys)[0] == 2
    code, output = checked(EXAMPLES, capsys, "--widget", "unknown")

    assert code == 2
    assert "unknown" in output
    assert "hello-world" in output


@pytest.mark.parametrize("place", ["renderer.py", "render"])
def test_an_inklet_that_exits_is_a_problem_and_the_next_is_checked(
    check: Check, tmp_path: Path, capsys: pytest.CaptureFixture[str], place: str
) -> None:
    check("return [1 // 0]")
    renderer = RENDERER.format(body="raise SystemExit")
    if place == "renderer.py":
        renderer = "import sys\nsys.exit()"
    package(tmp_path, "exits", HELLO_MANIFEST.format(widget_id="exits"), renderer)
    (tmp_path / "exits" / "states.yml").write_text(STATES, "utf-8")

    code, output = checked(tmp_path, capsys)

    assert code == 1
    assert "sys.exit()" in output
    assert "(renderer.py, line " in output
    assert "ZeroDivisionError" in output


def test_ctrl_c_still_ends_the_command(check: Check) -> None:
    with pytest.raises(KeyboardInterrupt):
        check("raise KeyboardInterrupt")


RECTANGLE = """{
    'type': 'rectangle', 'fill': 'rde',
    'x_start': box.x, 'y_start': box.y, 'x_end': box.x + 20, 'y_end': box.y + 20,
}"""


@pytest.mark.parametrize(
    "element", ["text('Hi', x=box.x, y=box.y, color='rde')", RECTANGLE]
)
def test_a_wrong_color_is_found_in_every_size_and_inklet(
    check: Check, tmp_path: Path, capsys: pytest.CaptureFixture[str], element: str
) -> None:
    check(f"return [{element}]")
    shutil.copytree(tmp_path / "hello", tmp_path / "again")
    manifest = HELLO_MANIFEST.format(widget_id="again")
    (tmp_path / "again" / "widget.yml").write_text(manifest, "utf-8")

    _, output = checked(tmp_path, capsys)

    assert output.count("'rde'") == 2
    assert output.count("default: every size in en") == 2


@pytest.mark.parametrize("empty", ["", " ", None])
def test_an_empty_text_is_a_missing_translation(
    check: Check, empty: str | None
) -> None:
    german = {**LABELS, "description": empty}
    code, output = check(words={"en": {**LABELS, "name": empty}, "de": german})

    assert code == 1
    assert "translations/en.json has no text for name" in output
    assert "translations/de.json has no text for description" in output


def test_a_text_that_is_empty_on_purpose_in_every_language_passes(check: Check) -> None:
    words = {**LABELS, "runtime.unit": ""}

    assert check(words={"en": words, "de": words})[0] == 0


OPTIONS = """
category: Pictures
options:
  - section: looks
    fields:
      - key: style
        label: Style
        default: big_one
        selector: { select: { options: [big_one, small, "2", "1.5"] } }
"""


def test_choices_and_the_category_need_a_label(check: Check) -> None:
    manifest = HELLO_MANIFEST.format(widget_id="hello") + OPTIONS

    code, output = check(replaced={"widget.yml": manifest})

    assert code == 1
    missing = {
        line.split("for ")[1] for line in output.splitlines() if "has no text" in line
    }
    assert missing == {
        "categories.Pictures.",
        "options.style.",
        "options.style.big_one.",
        "options.style.small.",
        "sections.looks.",
    }


@pytest.mark.parametrize(
    ("position", "edge"),
    [
        ("x=context.display.width // 2, y=box.y + 9", "right"),
        ("x=box.x + 20, y=context.display.height // 2", "bottom"),
    ],
)
def test_centring_on_the_display_is_found(
    check: Check, position: str, edge: str
) -> None:
    code, output = check(f"return [text('H', {position}, size=12, anchor='mm')]")

    assert code == 1
    assert "starts outside the frame" in output or f"past the {edge} edge" in output


def test_the_name_is_shown_before_the_inklet_is_drawn(
    check: Check, capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(KeyboardInterrupt):
        check("raise KeyboardInterrupt")

    assert capsys.readouterr().out == "hello\n"


@pytest.mark.parametrize(
    ("body", "returned"),
    [("box.width", "nothing"), ("return {'type': 'text'}", "a dict")],
)
def test_a_renderer_that_returns_no_list_is_told_so(
    check: Check, body: str, returned: str
) -> None:
    code, output = check(body)

    assert code == 1
    assert f"render() returned {returned}; it must return a list of elements" in output


@pytest.mark.parametrize(
    ("file", "content", "said"),
    [
        ("renderer.py", "\nRENDERER = rendr", "NameError: name 'rendr' is not"),
        ("renderer.py", "\nRENDERER = rendr", "(renderer.py, line 2)"),
        ("renderer.py", "\nRENDERER = {}['a']", "KeyError: 'a' (renderer.py, line 2)"),
        ("renderer.py", "\nRENDERER = (", "(renderer.py, line 2)"),
        ("translations/de.json", "{", "translations/de.json"),
        ("widget.yml", "api: [", "widget.yml"),
    ],
)
def test_a_package_that_does_not_load_says_where(
    check: Check, file: str, content: str, said: str
) -> None:
    code, output = check(replaced={file: content})

    assert code == 1
    assert said in output


def test_a_wrong_palette_is_named(check: Check) -> None:
    code, output = check(preview="palette: bvw")

    assert code == 1
    assert "preview.yml names the palette bvw, which does not exist" in output
    assert "states.yml" not in output


def test_the_folder_name_is_accepted_too(capsys: pytest.CaptureFixture[str]) -> None:
    code, output = checked(EXAMPLES, capsys, "--widget", "hello_world")

    assert code == 0
    assert "hello-world" in output


def test_an_error_with_the_size_in_it_is_one_line(check: Check) -> None:
    code, output = check("raise ValueError(f'{box.width} is too narrow')")

    assert code == 1
    assert output.count("is too narrow") == 1
    assert "default: every size in en" in output


def test_an_option_that_does_not_exist_is_a_problem(check: Check) -> None:
    code, output = check(states=STATES.replace("options: {}", "options: {whoo: 1}"))

    assert code == 1
    assert "states.yml, default: options.whoo is not an option of hello" in output


def test_an_id_that_a_built_in_inklet_has_is_a_problem(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    shutil.copytree(BUILTIN_WIDGET_DIRECTORY / "gauge", tmp_path / "gauge")

    code, output = checked(tmp_path, capsys)

    assert code == 1
    assert "already installed" in output


def test_sampling_keeps_the_warning_cases_and_all_extra_sizes() -> None:
    full = set(sizes_to_check(BUILT_IN, "sensor-card"))
    sample = set(sizes_to_check(BUILT_IN, "sensor-card", sample=True))
    grid = {(w, h) for w in (120, 173, 226, 280) for h in (80, 106, 133, 160)}
    assert grid <= full
    assert {(560, 320), (800, 480)} <= full
    assert sample == (full - grid) | {
        (120, 80),
        (120, 160),
        (280, 80),
        (280, 160),
        (173, 106),
        (173, 133),
        (226, 106),
        (226, 133),
        (173, 80),
    }


def test_sampling_keeps_every_size_for_equivalent_states_with_a_defect(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(KNOWN_DEFECTS, "x", [defect("two", "width", (90, 60))])
    states = {
        "one": {"name": "First", "language": "en"},
        "two": {"name": "Second", "language": "de"},
        "other": {"language": "en", "options": {"showName": False}},
    }
    sizes = ((80, 60), (90, 60))
    languages = ["de", "en"]
    sample = drawings_to_check(states, languages, "x", sizes, sizes[:1])
    assert sample == [
        [Place(name, size, language) for name in ("one", "two")]
        for size in sizes
        for language in languages
    ] + [[Place("other", sizes[0], language)] for language in languages]
    full = drawings_to_check(states, languages, "x", sizes, None)
    assert full == [
        [Place(name, size, language)]
        for name in states
        for size in sizes
        for language in languages
    ]


@pytest.mark.parametrize("widget_id", BUILT_IN.ids)
async def test_built_in_inklets_lose_nothing(widget_id: str) -> None:
    report = await check_widget(BUILT_IN, widget_id, sample=True)

    assert report.problems == []


def title_without_texts(root: Path, language: str) -> Packages:
    """Return the built-in Section title without its texts in a language."""
    folder = root / "section_title"
    shutil.copytree(widget_folder(BUILTIN_WIDGET_DIRECTORY, TITLE), folder)
    path = folder / "translations" / f"{language}.json"
    texts = json.loads(path.read_text("utf-8"))
    for key in ("name", "runtime.title"):
        del texts[key]
    path.write_text(json.dumps(texts), "utf-8")
    return Packages(root, WidgetRegistry.from_directories(root), builtin=True)


async def test_a_built_in_inklet_shows_english_for_a_missing_polish_text(
    tmp_path: Path,
) -> None:
    packages = title_without_texts(tmp_path, "pl")
    state = load_states(tmp_path / "section_title")["with-icon"]
    state |= {"language": "pl", "options": {**state["options"], "text": ""}}
    context = context_for(packages.registry, TITLE, state, (200, 40))

    shown = [
        element["value"]
        for element in packages.registry.renderer(TITLE)(context)
        if element["type"] == "text"
    ]

    assert packages.registry.definitions("pl")[0]["name"] == "Section title"
    assert shown == ["Title"]
    assert (await check_widget(packages, TITLE, sample=True)).problems == []


async def test_a_built_in_inklet_needs_every_german_text(tmp_path: Path) -> None:
    packages = title_without_texts(tmp_path, "de")

    problems = (await check_widget(packages, TITLE, sample=True)).problems

    assert [problem.text for problem in problems] == [
        "translations/de.json has no text for name",
        "translations/de.json has no text for runtime.title",
    ]


@pytest.mark.parametrize("empty", ["", " "])
def test_an_empty_text_over_a_shared_one_is_missing(check: Check, empty: str) -> None:
    # It hides the text of Studio, so the user would see nothing.
    english = {**LABELS, "runtime.picture_not_loaded": "Later"}
    german = {**LABELS, "runtime.picture_not_loaded": empty}

    code, output = check(words={"en": english, "de": german})

    assert code == 1
    assert "translations/de.json has no text for runtime.picture_not_loaded" in output


def test_a_known_defect_covers_its_state_axis_and_sizes_only(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setitem(KNOWN_DEFECTS, "x", [defect("one two", "width", (90, 60))])

    assert is_known("x", "two", (90, 60), "width")
    assert not is_known("x", "three", (90, 60), "width")
    assert not is_known("x", "two", (90, 60), "height")
    assert not is_known("x", "two", (91, 60), "width")
    assert not is_known("y", "two", (90, 60), "width")


async def built_in_findings(
    widget_id: str,
    state: str,
    size: tuple[int, int],
    options: dict[str, Any],
    language: str = "en",
) -> list[Finding]:
    folder = widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_id)
    scenario = with_options(load_states(folder)[state], options)
    return await findings_of_drawing(
        BUILT_IN, widget_id, {**scenario, "language": language}, size
    )


@pytest.mark.parametrize(
    ("widget_id", "state", "language", "size"),
    [
        ("agenda", "empty", "de", (300, 240)),
        ("battery", "binary-low", "de", (35, 60)),
        ("battery", "binary-low", "de", (51, 95)),
        ("battery", "charged", "en", (24, 60)),
        ("battery", "charged", "en", (113, 40)),
        ("battery", "charged", "en", (117, 41)),
        ("battery", "charged", "en", (120, 40)),
        ("calendar", "long-titles", "en", (800, 310)),
        ("calendar", "polish", "pl", (560, 470)),
        ("calendar", "weeks", "en", (240, 480)),
        ("calendar", "weeks", "en", (800, 140)),
        ("hourly-weather-chart", "no-hourly-forecast", "pl", (217, 128)),
        ("sensor-card", "single", "en", (120, 82)),
        ("sensor-card", "single", "en", (120, 90)),
        ("sensor-chart", "temperature", "pl", (200, 225)),
        ("sensor-chart", "temperature", "pl", (250, 437)),
        ("sensor-list", "alert-list", "en", (166, 170)),
        ("sensor-list", "polish-list", "pl", (180, 200)),
        ("waste-collection", "three-bins", "en", (274, 110)),
        ("weather", "daily", "en", (160, 175)),
        ("weather", "hourly-details", "en", (162, 110)),
        ("weather", "hourly-details", "de", (160, 200)),
        ("weather", "hourly-details", "pl", (235, 188)),
        ("weather", "hourly-details", "pl", (400, 480)),
    ],
)
async def test_sizes_that_once_lost_something_lose_nothing(
    widget_id: str, state: str, language: str, size: tuple[int, int]
) -> None:
    assert await built_in_findings(widget_id, state, size, {}, language) == []


async def test_weather_fits_a_twelve_hour_label_in_a_narrow_row() -> None:
    assert (
        await built_in_findings(
            "weather", "hourly-details", (160, 200), {"use24h": False}, "de"
        )
        == []
    )


SIZES_AT_RANDOM = 4


@pytest.mark.parametrize("widget_id", BUILT_IN.ids)
async def test_sizes_between_the_checked_ones_lose_nothing(widget_id: str) -> None:
    """The sizes are picked at random and are the same in every run."""
    layout = BUILT_IN.registry.definition(widget_id)["layout"]
    smallest, usual = layout["minSize"], layout["defaultSize"]
    chance = random.Random(widget_id)  # noqa: S311 - only picks sizes
    sizes = [
        tuple(chance.randint(smallest[side], usual[side]) for side in smallest)
        for _ in range(SIZES_AT_RANDOM)
    ]
    found = {
        (state, size, language): findings
        for state in load_states(widget_folder(BUILTIN_WIDGET_DIRECTORY, widget_id))
        for size in sizes
        for language in ("en", "de", "pl")
        if (findings := await built_in_findings(widget_id, state, size, {}, language))
    }

    assert found == {}


@pytest.mark.parametrize(
    ("widget_id", "state", "size", "options", "axis"),
    [
        ("battery", "charged", (24, 60), {"percentagePlacement": "inside"}, "width"),
        ("agenda", "one-event", (180, 90), {"font": "IBMPlexMono-Medium.ttf"}, "width"),
        ("calendar", "upcoming", (240, 140), {"textSize": 100}, "width"),
        ("calendar", "upcoming", (240, 140), {"textSize": 100}, "height"),
        ("calendar", "long-titles", (240, 140), {"textSize": 100}, "height"),
        # Rows without lines between them overlap.
        (
            "school-timetable",
            "seven-days",
            (507, 345),
            {"showGrid": False, "use24h": False},
            "height",
        ),
        ("agenda", "one-event", (360, 240), {"textSize": 60}, "width"),
        ("calendar", "upcoming", (800, 480), {"textSize": 60}, "height"),
    ],
)
async def test_a_built_in_inklet_that_loses_something_is_found(
    widget_id: str,
    state: str,
    size: tuple[int, int],
    options: dict[str, Any],
    axis: str,
) -> None:
    findings = await built_in_findings(widget_id, state, size, options)

    assert (Trouble.CONTENT, axis) in {(f.trouble, f.axis) for f in findings}
