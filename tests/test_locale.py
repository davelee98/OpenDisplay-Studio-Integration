"""Names of days and months and state words come from files, one per language."""

from __future__ import annotations

import ast
import json
from datetime import date
from pathlib import Path

import pytest

from custom_components.opendisplay_studio import sdk
from custom_components.opendisplay_studio.sdk import format_temperature, format_value
from custom_components.opendisplay_studio.sdk.locale import (
    DEFAULT_LANGUAGE,
    LOCALE_DIRECTORY,
    day_heading,
    locale,
    long_date,
    month_name,
    month_year,
    short_date,
    state_word,
    weekday_name,
)

WEDNESDAY = date(2026, 8, 12)
FILES = sorted(LOCALE_DIRECTORY.glob("*.json"))
ENGLISH = json.loads((LOCALE_DIRECTORY / f"{DEFAULT_LANGUAGE}.json").read_text("utf-8"))


def _shape(value: object) -> object:
    """Describe a nested structure by its keys and the lengths of its lists."""
    if isinstance(value, dict):
        return {key: _shape(item) for key, item in value.items()}
    if isinstance(value, list):
        return len(value)
    return None


def test_german_has_what_english_has() -> None:
    words = json.loads((LOCALE_DIRECTORY / "de.json").read_text("utf-8"))

    assert _shape(words) == _shape(ENGLISH)


@pytest.mark.parametrize("path", FILES, ids=lambda path: path.stem)
def test_every_language_has_only_words_that_english_has(path: Path) -> None:
    assert _shape(locale(path.stem)) == _shape(ENGLISH)


def test_a_word_that_polish_lacks_is_english(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    words = json.loads((LOCALE_DIRECTORY / "pl.json").read_text("utf-8"))
    del words["month"]["short"]
    del words["states"]
    (tmp_path / "pl.json").write_text(json.dumps(words), "utf-8")
    (tmp_path / "en.json").write_text(json.dumps(ENGLISH), "utf-8")
    monkeypatch.setattr(sdk.locale, "LOCALE_DIRECTORY", tmp_path)
    # Read anew here, and not kept for the tests that follow.
    monkeypatch.setattr(sdk.locale, "_read", sdk.locale._read.__wrapped__)

    assert day_heading(WEDNESDAY, "pl", "short") == "śr., 12 Aug"
    assert state_word("on", "pl") == state_word("on", "en")
    assert month_name(8, "pl", "of") == "sierpnia"


@pytest.mark.parametrize("path", FILES, ids=lambda path: path.stem)
def test_every_language_has_seven_weekdays_and_twelve_months(path: Path) -> None:
    words = locale(path.stem)

    assert len(words["weekday"]["short"]) == len(words["weekday"]["full"]) == 7
    assert all(len(forms) == 12 for forms in words["month"].values())


@pytest.mark.parametrize("path", FILES, ids=lambda path: path.stem)
def test_every_pattern_uses_only_fields_the_code_fills(path: Path) -> None:
    words = locale(path.stem)
    fields = {"weekday": "Wed", "day": 12, "month": "Aug", "year": 2026}

    for pattern in words["format"].values():
        assert pattern.format(**fields)


def test_english_names_a_day_in_three_styles() -> None:
    assert day_heading(WEDNESDAY, "en", "short") == "Wed, Aug 12"
    assert day_heading(WEDNESDAY, "en", "full") == "Wednesday, 12 August"
    assert day_heading(WEDNESDAY, "en", "numeric") == "12.08"


def test_polish_names_a_day_in_three_styles() -> None:
    assert day_heading(WEDNESDAY, "pl", "short") == "śr., 12 sie"
    assert day_heading(WEDNESDAY, "pl", "full") == "Środa, 12 sierpnia"
    assert day_heading(WEDNESDAY, "pl", "numeric") == "12.08"


def test_german_puts_a_dot_after_the_day() -> None:
    assert day_heading(WEDNESDAY, "de", "short") == "Mi, 12. Aug"
    assert day_heading(WEDNESDAY, "de", "full") == "Mittwoch, 12. August"


def test_dates_and_months_follow_the_pattern_of_the_language() -> None:
    assert short_date(date(2026, 9, 1), "en") == "Sep 1"
    assert short_date(date(2026, 9, 1), "pl") == "1 wrz"
    assert long_date(date(2026, 9, 28), "pl") == "28 września"
    assert long_date(date(2026, 9, 28), "de") == "28. September"
    assert month_year(date(2026, 10, 3), "pl") == "październik 2026"
    assert month_name(2, "pl", "of") == "lutego"
    assert month_name(2, "pl") == "luty"


def test_a_region_uses_the_language_and_an_unknown_language_english() -> None:
    assert weekday_name(WEDNESDAY, "pl-PL") == "śr."
    assert weekday_name(WEDNESDAY, "fr") == "Wed"
    assert locale("xx") == locale(DEFAULT_LANGUAGE)


def test_weekday_names_come_in_a_short_and_a_full_form() -> None:
    assert weekday_name(WEDNESDAY, "en", full=True) == "Wednesday"
    assert [weekday_name(date(2026, 8, 10 + n), "en") for n in range(7)] == [
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat",
        "Sun",
    ]


def test_state_words_are_translated_and_unknown_states_are_left_alone() -> None:
    assert state_word("on", "pl") == "Włączony"
    assert state_word("home", "de") == "Zuhause"
    assert state_word("not_a_state", "en") is None


def _every_name() -> set[str]:
    names: set[str] = set()
    for path in FILES:
        words = json.loads(path.read_text("utf-8"))
        for group in (*words["weekday"].values(), *words["month"].values()):
            names.update(name for name in group if len(name) > 3)
        names.update(words["states"].values())
    return names


def test_no_python_module_spells_out_a_day_a_month_or_a_state() -> None:
    root = Path(__file__).parent.parent / "custom_components" / "opendisplay_studio"
    names = _every_name()

    for path in root.rglob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        spelled = {
            node.value
            for node in ast.walk(tree)
            if isinstance(node, ast.Constant) and isinstance(node.value, str)
        } & names
        assert not spelled, f"{path.name}: {sorted(spelled)}"


@pytest.mark.parametrize(
    ("language", "sign"),
    [("de", ","), ("pl", ","), ("en", "."), ("de-AT", ","), ("fr", ".")],
)
def test_readings_follow_the_dashboard(language: str, sign: str) -> None:
    assert locale(language)["format"]["decimal"] == sign
    assert format_value("21.50", "", "auto", language) == f"21{sign}50"
    assert format_value("21.5", "", "1", language) == f"21{sign}5"
    assert format_value("21.5", "", "0", language) == "22"
    assert format_temperature(-0.01, "°", "1", language) == f"0{sign}0°"
    assert format_value("off", "Mr. Smith", "auto", language) == "Mr. Smith"
    for state in ("inf", "nan", "1e-5"):
        assert format_value(state, "", "auto", language) == state
    assert format_value("7e1234567", "", "1", language) == "7e1234567"
    assert format_value("21.5", "", "auto") == "21.5"


async def test_dashboard_languages_come_from_the_sdk(call) -> None:
    result = (await call("bootstrap"))["result"]
    assert result["dashboardLanguages"] == [path.stem for path in FILES]
