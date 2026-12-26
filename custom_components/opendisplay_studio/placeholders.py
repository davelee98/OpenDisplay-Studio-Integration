"""What is drawn in the frame of an Inklet that cannot draw itself."""

from __future__ import annotations

from typing import Any, Final

from .odl import Box, rectangle, text
from .sdk.fitting import line_height, text_width, truncate

TEXT_SIZE: Final = 14
OUTLINE: Final = 1
# Empty space between the outline of the frame and the sides of the text.
PADDING: Final = 2
HATCH_STEP: Final = 12


def missing_widget_elements(box: Box, widget_type: str) -> list[dict[str, Any]]:
    """Draw a hatched frame naming a widget that is not installed."""
    return [
        _outline(box),
        *_hatching(box),
        *_centered_lines(box, [truncate(widget_type, _room(box), TEXT_SIZE)]),
    ]


def unloaded_picture_elements(box: Box, label: str) -> list[dict[str, Any]]:
    """Draw a gray box that says in one line why there is no picture in it."""
    return [
        rectangle(box, fill="light_gray", outline="black", width=OUTLINE),
        *_centered_lines(box, [truncate(label, _room(box), TEXT_SIZE)]),
    ]


def failed_widget_elements(
    box: Box, name: str, strings: dict[str, str]
) -> list[dict[str, Any]]:
    """
    Draw a frame that says in the language of the dashboard which widget failed.

    It uses nothing that the widget supplies except its strings, and those only as text.
    """
    sentence = str(strings.get("widget_failed", "{name}")).replace("{name}", name)
    most = (box.height - 2 * OUTLINE) // line_height(TEXT_SIZE)
    return [_outline(box), *_centered_lines(box, _broken(sentence, _room(box), most))]


def _room(box: Box) -> int:
    return box.width - 2 * (OUTLINE + PADDING)


def _outline(box: Box) -> dict[str, Any]:
    return rectangle(box, fill="white", outline="black", width=OUTLINE)


def _hatching(box: Box) -> list[dict[str, Any]]:
    lines = []
    for offset in range(HATCH_STEP, box.width + box.height, HATCH_STEP):
        start = (box.x + min(offset, box.width - 1), box.y + max(0, offset - box.width))
        end = (box.x + max(0, offset - box.height), box.y + min(offset, box.height - 1))
        lines.append(
            {
                "type": "line",
                "x_start": start[0],
                "y_start": start[1],
                "x_end": end[0],
                "y_end": end[1],
                "fill": "black",
                "width": 1,
            }
        )
    return lines


def _broken(sentence: str, width: int, most: int) -> list[str]:
    """Break a sentence between words into at most `most` lines; the last one is cut."""
    lines: list[str] = []
    words = sentence.split()
    while words and len(lines) < most - 1:
        count = 1
        while (
            count < len(words)
            and text_width(" ".join(words[: count + 1]), TEXT_SIZE) <= width
        ):
            count += 1
        lines.append(truncate(" ".join(words[:count]), width, TEXT_SIZE))
        words = words[count:]
    if words and most > 0:
        lines.append(truncate(" ".join(words), width, TEXT_SIZE))
    return lines


def _centered_lines(box: Box, lines: list[str]) -> list[dict[str, Any]]:
    """Return the lines in the middle of the box, without those too large for it."""
    height = line_height(TEXT_SIZE)
    if height * len(lines) > box.height:
        return []
    first = box.y + box.height // 2 - (len(lines) - 1) * height // 2
    return [
        text(
            line,
            x=box.x + box.width // 2,
            y=first + position * height,
            size=TEXT_SIZE,
            anchor="mm",
        )
        for position, line in enumerate(lines)
        if text_width(line, TEXT_SIZE) <= box.width
    ]
