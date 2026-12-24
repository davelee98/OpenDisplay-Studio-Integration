"""
What the built-in Inklets are known to lose in small frames.

The only list of exceptions, for the tests and for `widget_devkit check`. Delete an
entry together with its defect.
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


# Empty since ROADMAP 9.14. The sizes of an entry have to hold with and without FriBidi,
# which changes the width of a text by some pixels.
KNOWN_DEFECTS: dict[str, list[KnownDefect]] = {}


def is_known(widget_id: str, state: str, size: tuple[int, int], axis: str) -> bool:
    """Return whether a known defect explains what a built-in loses on `axis`."""
    return any(
        known.explains(state, size, axis) for known in KNOWN_DEFECTS.get(widget_id, [])
    )
