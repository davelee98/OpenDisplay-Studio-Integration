"""Write a comparison as a page that shows every changed fixture before and after."""

from __future__ import annotations

from collections.abc import Iterable
from html import escape
from typing import TYPE_CHECKING, Any

from PIL import Image

if TYPE_CHECKING:
    from scripts.render_comparison.compare import Comparison, Difference
    from scripts.render_comparison.icon_set import IconChanges

REPORT_FILE = "report.html"
PICTURES = "pictures"
REMOVED_ICONS = "icon-names-removed.png"
OTHER_ICONS = "icon-names-with-another-icon.png"
NEW_DRAWINGS = "icon-names-with-a-new-drawing.png"
AREAS_OVERLAP = (
    "The area of an element is the box around it, and boxes overlap: the frame of a "
    "widget covers everything in it, so one pixel may count for several types. "
    "Whether a change is only in the icons shows in the column without icons, for "
    "which both versions drew the fixture again with its icons left out."
)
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


def _contact_sheet(title: str, file_name: str, names: list[str]) -> list[str]:
    heading = f"<h3>{title}: {len(names)}</h3>"
    if not names:
        return [heading]
    return [
        heading,
        f"<p>{escape(', '.join(names))}</p>",
        f'<img loading="lazy" src="{PICTURES}/{file_name}" alt="{title}">',
    ]


def _icon_section(icons: IconChanges) -> list[str]:
    explanation = "In each pair the old icon is on the left, the new one on the right."
    return [
        "<h2>Icon names</h2>",
        f"<p>{icons.added} names were added. {explanation}</p>",
        *_contact_sheet("Names that no longer exist", REMOVED_ICONS, icons.removed),
        *_contact_sheet(
            "Names that now draw another icon", OTHER_ICONS, icons.other_character
        ),
        *_contact_sheet(
            "Same icon, new drawing in the font", NEW_DRAWINGS, icons.other_drawing
        ),
    ]


def _elements_of(difference: Difference) -> str:
    return ", ".join(
        f"{element_type} {pixels}"
        for element_type, pixels in difference.pixels_by_type.items()
    )


def _difference_row(difference: Difference) -> str:
    return _row(
        (
            difference.name,
            difference.changed_pixels,
            f"{difference.share:.2%}",
            difference.largest_change,
            difference.changed_without_icons,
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


def _summary_section(comparison: Comparison) -> list[str]:
    """Return what keeps the runs from being the same, and the names behind it."""
    if not comparison.summary:
        return ["<p>The two runs are the same.</p>"]
    details = (
        ("Fixtures only in the old run", comparison.only_old),
        ("Fixtures only in the new run", comparison.only_new),
        ("Other inputs that differ", comparison.changed_inputs),
    )
    return [
        "<ul>",
        *(f"<li>{escape(line)}</li>" for line in comparison.summary),
        "</ul>",
        *(
            f"<p>{title}: {escape(', '.join(names))}.</p>"
            for title, names in details
            if names
        ),
    ]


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
            "Changed when drawn without icons",
            "Changed pixels in the area of each type",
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
        f"<p>Compared: {escape(', '.join(comparison.versions))}.</p>",
        *_summary_section(comparison),
        "<h2>Differences</h2>",
        f"<p>{AREAS_OVERLAP}</p>",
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
