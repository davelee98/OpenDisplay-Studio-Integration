"""Write a comparison as a page that shows every changed fixture before and after."""

from __future__ import annotations

from collections.abc import Iterable
from html import escape
from typing import TYPE_CHECKING, Any

from PIL import Image

if TYPE_CHECKING:
    from scripts.render_comparison.compare import Comparison, Difference, IconChanges

REPORT_FILE = "report.html"
PICTURES = "pictures"
GAP = 12
GAP_COLOR = (160, 160, 160)

STYLE = """
body { font: 15px/1.5 system-ui, sans-serif; margin: 2rem; }
table { border-collapse: collapse; margin: 1rem 0; }
th, td { border: 1px solid #ccc; padding: 0.25rem 0.6rem; text-align: left; }
tr.changed { background: #fff1c9; }
img { image-rendering: pixelated; max-width: 100%; }
figure { margin: 1.5rem 0; }
"""


def side_by_side(pictures: list[Image.Image]) -> Image.Image:
    """Return the pictures next to each other with a gap between them."""
    width = sum(picture.width for picture in pictures) + GAP * (len(pictures) - 1)
    height = max(picture.height for picture in pictures)
    joined = Image.new("RGB", (width, height), GAP_COLOR)
    left = 0
    for picture in pictures:
        joined.paste(picture, (left, 0))
        left += picture.width + GAP
    return joined


def _row(cells: Iterable[Any], *, tag: str = "td", changed: bool = False) -> str:
    style = ' class="changed"' if changed else ""
    content = "".join(f"<{tag}>{escape(str(cell))}</{tag}>" for cell in cells)
    return f"<tr{style}>{content}</tr>"


def _environment_table(old: dict[str, Any], new: dict[str, Any]) -> list[str]:
    """Return every recorded input, marked where the two runs differ."""
    rows = [
        _row(
            (name, old.get(name, "none"), new.get(name, "none")),
            changed=old.get(name) != new.get(name),
        )
        for name in sorted(old.keys() | new.keys())
    ]
    header = _row(("Input", "Old", "New"), tag="th")
    return ["<table>", header, *rows, "</table>"]


def _icon_section(icons: IconChanges) -> list[str]:
    removed = escape(", ".join(icons.removed)) or "none"
    redrawn = escape(", ".join(icons.redrawn)) or "none"
    summary = f"{len(icons.redrawn)} names now draw another character"
    return [
        "<h2>Icon names</h2>",
        f"<p>{icons.added} names were added.</p>",
        f"<p>{len(icons.removed)} names no longer exist: {removed}.</p>",
        f"<details><summary>{summary}</summary><p>{redrawn}</p></details>",
    ]


def _elements_of(difference: Difference) -> str:
    counts = [
        f"{element_type} {pixels}"
        for element_type, pixels in difference.pixels_by_type.items()
    ]
    if difference.unexplained_pixels:
        counts.append(f"outside every element {difference.unexplained_pixels}")
    return ", ".join(counts)


def _difference_row(difference: Difference) -> str:
    return _row(
        (
            difference.name,
            difference.changed_pixels,
            f"{difference.share:.2%}",
            difference.largest_change,
            _elements_of(difference),
            "{} → {}".format(*difference.grey_pixels),
            ", ".join(difference.changed_output) or "none",
        )
    )


def _figure(difference: Difference) -> str:
    name = escape(difference.name)
    width, height = difference.new_size
    return (
        f'<figure><figcaption><a id="{name}"><strong>{name}</strong></a> '
        f"{width} by {height}, {difference.changed_pixels} pixels changed"
        f'</figcaption><img loading="lazy" src="{PICTURES}/{name}.png" '
        f'alt="{name}: old, new and difference"></figure>'
    )


def _missing_section(comparison: Comparison) -> list[str]:
    lines = []
    for run, names in (("old", comparison.only_old), ("new", comparison.only_new)):
        if names:
            lines.append(f"<p>Only in the {run} run: {escape(', '.join(names))}.</p>")
    return lines


def build_report(
    comparison: Comparison, old: dict[str, Any], new: dict[str, Any]
) -> str:
    """Return the page; its pictures are expected in the folder beside it."""
    differences = comparison.differences
    header = _row(
        (
            "Fixture",
            "Changed pixels",
            "Of the picture",
            "Largest change",
            "Changed pixels by element",
            "Grey or blended pixels",
            "Other changed output",
        ),
        tag="th",
    )
    drawn = [difference for difference in differences if difference.changed_pixels]
    lines = [
        "<!doctype html>",
        '<html lang="en"><head><meta charset="utf-8">',
        f"<title>Render comparison</title><style>{STYLE}</style></head><body>",
        "<h1>Render comparison</h1>",
        f"<p>{len(differences)} of {comparison.fixtures} fixtures differ.</p>",
        *_missing_section(comparison),
        "<h2>Differences</h2>",
        "<table>",
        header,
        *(_difference_row(difference) for difference in differences),
        "</table>",
        *_icon_section(comparison.icons),
        "<h2>Pictures</h2>",
        "<p>Old, new and difference. Changed pixels are red.</p>",
        *(_figure(difference) for difference in drawn),
        "<h2>Inputs</h2>",
        *_environment_table(old, new),
        "</body></html>",
    ]
    return "\n".join(lines) + "\n"
