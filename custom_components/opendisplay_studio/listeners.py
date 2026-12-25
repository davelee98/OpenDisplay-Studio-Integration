"""Functions that want to hear of a change, whatever happens in the others."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from .const import LOGGER

if TYPE_CHECKING:
    from collections.abc import Callable

    from homeassistant.core import CALLBACK_TYPE


@dataclass(slots=True)
class Listeners[*Arguments]:
    """The functions to call at each change."""

    # What is logged when one of them fails.
    failure: str
    _listeners: list[Callable[[*Arguments], None]] = field(default_factory=list)

    def add(self, listener: Callable[[*Arguments], None]) -> CALLBACK_TYPE:
        """Call `listener` from now on, and return what stops this."""
        self._listeners.append(listener)

        def stop() -> None:
            self._listeners.remove(listener)

        return stop

    def tell(self, *arguments: *Arguments) -> None:
        """Call them all. One that fails disturbs neither the others nor the caller."""
        for listener in list(self._listeners):
            try:
                listener(*arguments)
            except Exception:  # noqa: BLE001
                LOGGER.exception(self.failure)
