"""
What the built-in Inklets are known to lose in small frames.

The only list of exceptions, for the tests and for `widget_devkit check`. ROADMAP 9.14
repairs these: delete an entry together with its defect.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class KnownDefect:
    """What a built-in really loses in small frames. Its default size never has it."""

    states: frozenset[str]
    axis: str
    up_to: tuple[int, int]
    """The largest width and height with it."""

    def explains(self, state: str, size: tuple[int, int], axis: str) -> bool:
        """Return whether something lost on `axis` is this defect."""
        return (
            state in self.states
            and axis == self.axis
            and size[0] <= self.up_to[0]
            and size[1] <= self.up_to[1]
        )


def defect(states: str, axis: str, up_to: tuple[int, int]) -> KnownDefect:
    """Return the defect of the `states`, given as words of one text."""
    return KnownDefect(frozenset(states.split()), axis, up_to)


# The sizes hold with and without FriBidi, which changes the width of a text by some
# pixels.
KNOWN_DEFECTS: dict[str, list[KnownDefect]] = {
    # Only without FriBidi: the shortened German message is 5 px past the edge.
    "agenda": [defect("empty", "width", (300, 240))],
    "battery": [
        # The percentage is wider than the frame.
        defect("charged low half-polish", "width", (29, 100)),
        # So is the state in words, in German the longest: "Schwach".
        defect("binary-low", "width", (57, 100)),
        # The lower outline of the symbol is on the edge, at a height of 40 and 41 px.
        defect(
            "charged low half-polish binary-low binary-ok unavailable empty",
            "height",
            (200, 41),
        ),
    ],
    # The last lines of a description overlap: a word fits only by its measured width.
    "calendar": [
        defect("upcoming polish long-titles", "height", (800, 480)),
        # The bar of an event in the last week is cut off at the minimum height.
        defect("weeks", "height", (800, 140)),
        # Only without FriBidi: a time or the name of a day is 4 px past the edge.
        defect("weeks", "width", (240, 480)),
    ],
    # The unit is below the edge.
    "sensor-card": [defect("single", "height", (134, 90))],
    # The time of the update is too wide, or needs a second line below the edge.
    "sensor-chart": [
        defect("temperature week flat no-history", "width", (243, 225)),
        defect("temperature week flat no-history", "height", (223, 225)),
    ],
    # The value covers the name or is cut off.
    "sensor-list": [
        defect("alert-list", "width", (171, 200)),
        defect("polish-list", "width", (267, 200)),
    ],
    # Only without FriBidi: the name of a bin is 4 px too wide.
    "waste-collection": [defect("three-bins", "width", (275, 128))],
    # The temperatures of a day reach the edge or are cut off.
    "weather": [
        defect("daily", "width", (175, 200)),
        defect("hourly-details", "width", (171, 131)),
    ],
}


def is_known(widget_id: str, state: str, size: tuple[int, int], axis: str) -> bool:
    """Return whether a known defect explains what a built-in loses on `axis`."""
    return any(
        known.explains(state, size, axis) for known in KNOWN_DEFECTS.get(widget_id, [])
    )
