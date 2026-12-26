"""
Draw the landscape behind the test dashboard of community mockup 02.

It is a picture of our own, made only from the shapes below, because the drawing in the
mockup is not ours. It has only black and white dots, so no display changes it. Run

    python -m scripts.community_landscape

after changing a shape. A test fails until the picture is right.
"""

from __future__ import annotations

from pathlib import Path
from typing import Final

from PIL import Image, ImageDraw

type Point = tuple[int, int]

LANDSCAPE_FILE: Final = Path("tests/fixtures/community_dashboard/landscape.png")
SIZE: Final = (586, 250)
BLACK, WHITE = 0, 1

# The order in which the dots of a square of 4 x 4 pixels turn black.
DOT_ORDER: Final = (
    (0, 8, 2, 10),
    (12, 4, 14, 6),
    (3, 11, 1, 9),
    (15, 7, 13, 5),
)

# Each peak: its top, how far its foot is to the left and to the right, and its height.
# The middle stays low, because the weather stands in front of it.
FAR_PEAKS: Final = (
    ((30, 114), 120, 110, 110),
    ((150, 98), 130, 84, 120),
    ((562, 144), 90, 110, 70),
)
NEAR_PEAKS: Final = (
    ((92, 132), 110, 130, 90),
    ((184, 168), 90, 110, 46),
    ((480, 183), 110, 120, 40),
)
# The line of each hill, from the left edge to the right one.
FAR_HILL: Final = ((0, 182), (140, 194), (300, 203), (450, 198), (586, 184))
NEAR_HILL: Final = ((0, 200), (160, 210), (320, 214), (470, 210), (586, 196))
# Each fir: the middle of its foot and its height.
FIRS: Final = (
    ((18, 214), 104),
    ((52, 216), 74),
    ((82, 218), 50),
    ((522, 218), 34),
    ((544, 216), 48),
    ((570, 212), 74),
)


def _dots(blacks: int) -> Image.Image:
    """Return the picture filled with `blacks` of 16 black dots."""
    square = Image.new("1", (4, 4), WHITE)
    for y, row in enumerate(DOT_ORDER):
        for x, turn in enumerate(row):
            if turn < blacks:
                square.putpixel((x, y), BLACK)
    dots = Image.new("1", SIZE)
    for y in range(0, SIZE[1], 4):
        for x in range(0, SIZE[0], 4):
            dots.paste(square, (x, y))
    return dots


def _fill(picture: Image.Image, outline: list[Point], blacks: int) -> None:
    """Fill a shape with dots; it covers what is behind it."""
    shape = Image.new("1", SIZE)
    ImageDraw.Draw(shape).polygon(outline, fill=1)
    picture.paste(_dots(blacks), mask=shape)


def _draw_peak(
    picture: Image.Image,
    peak: tuple[Point, int, int, int],
    light: int,
    shade: int,
) -> None:
    """Draw a mountain with the light on its left side."""
    (x, y), left, right, height = peak
    foot = y + height
    ridge = [(x, y), (x + 8, y + height // 4), (x - 6, y + height // 2), (x + 4, foot)]
    left_foot, right_foot = (x - left, foot), (x + right, foot)
    _fill(picture, [left_foot, *ridge], light)
    _fill(picture, [*ridge, right_foot], shade)
    slopes = [left_foot, (x, y), right_foot]
    ImageDraw.Draw(picture).line(slopes, fill=BLACK)


def _draw_hill(picture: Image.Image, line: tuple[Point, ...], blacks: int) -> None:
    """Fill everything under a line."""
    width, height = SIZE
    _fill(picture, [*line, (width, height), (0, height)], blacks)


def _draw_fir(picture: Image.Image, foot: Point, height: int) -> None:
    """Draw a black fir: a trunk and four branches, each wider than the one above."""
    draw = ImageDraw.Draw(picture)
    x, y = foot
    top = y - height
    draw.rectangle((x - 1, top, x + 1, y + 6), fill=BLACK)
    for level in range(1, 5):
        bottom = top + height * level // 4
        half = height * level // 16
        tip = bottom - height * 3 // 8
        draw.polygon([(x, tip), (x - half, bottom), (x + half, bottom)], fill=BLACK)


def draw_landscape() -> Image.Image:
    """Return the landscape: white sky, mountains, two hills and firs at both sides."""
    picture = Image.new("1", SIZE, WHITE)
    for peak in FAR_PEAKS:
        _draw_peak(picture, peak, light=0, shade=1)
    for peak in NEAR_PEAKS:
        _draw_peak(picture, peak, light=0, shade=3)
    _draw_hill(picture, FAR_HILL, blacks=1)
    _draw_hill(picture, NEAR_HILL, blacks=5)
    for foot, height in FIRS:
        _draw_fir(picture, foot, height)
    return picture


def main() -> None:
    """Write the picture."""
    draw_landscape().save(LANDSCAPE_FILE, optimize=True)


if __name__ == "__main__":
    main()
