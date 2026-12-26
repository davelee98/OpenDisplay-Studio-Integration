"""Tell when Home Assistant has done all that it can do before the clock goes on."""

from __future__ import annotations

import asyncio
from threading import Timer
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Callable
    from concurrent.futures import Executor

    from homeassistant.core import HomeAssistant


WAIT_SECONDS = 60
MAX_ROUNDS = 1000


class WorkOfAMoment:
    """
    The jobs in threads and the callbacks of the loop that are not done yet.

    `async_block_till_done` waits for each task, so also for an upload that is to go on
    while the clock does. To wait for some milliseconds instead is not enough on a slow
    machine: a picture that is drawn later than the clock goes on is a step late.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        self._loop = hass.loop
        self._pending = 0
        self._idle = asyncio.Event()

    def run_in_executor(
        self, executor: Executor | None, job: Callable[..., Any], *args: Any
    ) -> asyncio.Future[Any]:
        """Count jobs without keeping their results, which can be whole images."""
        executor = executor or self._loop._default_executor  # type: ignore[attr-defined]
        assert executor is not None
        future = executor.submit(job, *args)
        answer = asyncio.wrap_future(future, loop=self._loop)
        self._pending += 1

        def answered(_answer: asyncio.Future[Any]) -> None:
            if future.done():
                self._finished()
            else:
                # Cancelling the caller cannot stop a thread that already started.
                future.add_done_callback(
                    lambda _: self._loop.call_soon_threadsafe(self._finished)
                )

        answer.add_done_callback(answered)
        return answer

    def _finished(self) -> None:
        self._pending -= 1
        if not self._pending:
            self._idle.set()

    async def wait(self) -> None:
        """Wait until only a timer or the test itself can bring anything new."""
        timer = None
        expired = False

        def expire() -> None:
            nonlocal expired
            expired = True
            self._idle.set()

        try:
            for _ in range(MAX_ROUNDS):
                await asyncio.sleep(0)
                if expired:
                    message = f"Timed out waiting for {self._pending} executor jobs"
                    raise TimeoutError(message)
                if self._loop._ready:  # type: ignore[attr-defined]
                    continue
                if not self._pending:
                    return
                if timer is None:
                    # The loop's own clock is frozen until this wait returns.
                    timer = Timer(
                        WAIT_SECONDS, self._loop.call_soon_threadsafe, (expire,)
                    )
                    timer.start()
                self._idle.clear()
                await self._idle.wait()
        finally:
            if timer is not None:
                timer.cancel()
                timer.join()
        message = f"Still running callbacks after {MAX_ROUNDS} rounds"
        raise TimeoutError(message)
