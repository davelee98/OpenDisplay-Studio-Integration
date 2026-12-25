"""Tell when a job in a thread takes far too long, while it still runs."""

from __future__ import annotations

import asyncio
from contextlib import suppress
from functools import wraps
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable


def with_late_notice[**Arguments, Result](
    job: Callable[Arguments, Result], seconds: float, notify: Callable[[], None]
) -> Callable[Arguments, Result]:
    """
    Return `job` for a thread, and call `notify` if it still runs after `seconds`.

    Make it in the event loop, which calls `notify`. The time begins with the job, not
    while it waits for a render place. It ends with the job, not with its caller: a
    thread goes on when nobody waits for it any more.
    """
    loop = asyncio.get_running_loop()
    timer: asyncio.TimerHandle | None = None

    def start() -> None:
        nonlocal timer
        timer = loop.call_later(seconds, notify)

    def stop() -> None:
        if timer is not None:
            timer.cancel()

    @wraps(job)
    def run(*args: Arguments.args, **kwargs: Arguments.kwargs) -> Result:
        loop.call_soon_threadsafe(start)
        try:
            return job(*args, **kwargs)
        finally:
            # The loop is closed if Home Assistant stopped meanwhile.
            with suppress(RuntimeError):
                loop.call_soon_threadsafe(stop)

    return run
