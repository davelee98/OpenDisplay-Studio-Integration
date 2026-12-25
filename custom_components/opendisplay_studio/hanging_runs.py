"""Keep code that never returns from stopping everything else that is drawn."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import TYPE_CHECKING, Final

from .const import LOGGER

if TYPE_CHECKING:
    from collections.abc import Callable

# When this many different Inklets hang, no Inklet begins to draw any more. Each one
# keeps a thread or two of the 64 that all of Home Assistant shares.
MOST_HANGING: Final = 4


class HangingRunError(RuntimeError):
    """A run did not end in time, or may not begin because of such runs."""


@dataclass(frozen=True, slots=True)
class RunLimit:
    """How long a run may take until it counts as one that never ends."""

    # Runs with the same name run the same code.
    code: str
    seconds: float
    # Called when the first run of this code hangs, not for others beside it.
    notify: Callable[[], None]


def hanging_error(limit: RunLimit) -> HangingRunError:
    """Return the reason, for the user, why code that hangs is not drawn."""
    message = (
        f"No result after {limit.seconds:g} s. It is drawn again when that run ends, "
        "when its updated code is loaded or after a restart of Home Assistant"
    )
    return HangingRunError(message)


class HangingRuns:
    """
    The runs that are past their limit and still go on.

    A thread cannot be stopped, so the only way to bound such runs is not to begin more
    of them. This remembers code, not packages: it outlives a reload of the packages,
    and so do the threads.
    """

    def __init__(self) -> None:
        """Know no such run yet."""
        self._runs: Counter[str] = Counter()

    def check(self, limit: RunLimit) -> None:
        """Raise `HangingRunError` if this code may not run now."""
        if limit.code in self._runs:
            raise hanging_error(limit)
        if len(self._runs) >= MOST_HANGING:
            message = (
                f"{len(self._runs)} other widgets do not end. No widget is drawn until "
                "one of them ends or Home Assistant restarts"
            )
            raise HangingRunError(message)

    def add(self, limit: RunLimit) -> None:
        """Note a run that did not end in time."""
        is_first = limit.code not in self._runs
        self._runs[limit.code] += 1
        if not is_first:
            return
        limit.notify()
        if len(self._runs) == MOST_HANGING:
            LOGGER.error(
                "%d different Inklets do not end. No Inklet is drawn until one of them "
                "ends or Home Assistant restarts",
                MOST_HANGING,
            )

    def remove(self, limit: RunLimit) -> None:
        """Forget a run that ended after all."""
        self._runs[limit.code] -= 1
        if not self._runs[limit.code]:
            del self._runs[limit.code]
