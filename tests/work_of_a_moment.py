"""Tell when Home Assistant has done all that it can do before the clock goes on."""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Callable
    from concurrent.futures import Executor, Future

    from homeassistant.core import HomeAssistant


class WorkOfAMoment:
    """
    The jobs in threads and the callbacks of the loop that are not done yet.

    `async_block_till_done` waits for each task, so also for an upload that is to go on
    while the clock does. To wait for some milliseconds instead is not enough on a slow
    machine: a picture that is drawn later than the clock goes on is a step late.
    """

    def __init__(self, hass: HomeAssistant) -> None:
        self._loop = hass.loop
        # Those of a cancelled task go on in their thread.
        self._jobs: set[Future[Any]] = set()
        self._answers: set[asyncio.Future[Any]] = set()
        hass.loop.run_in_executor = self._run_in_executor  # type: ignore[method-assign]

    def _run_in_executor(
        self, executor: Executor | None, job: Callable[..., Any], *args: Any
    ) -> asyncio.Future[Any]:
        """Do what the loop does, and remember it."""
        executor = executor or self._loop._default_executor  # type: ignore[attr-defined]
        assert executor is not None
        future = executor.submit(job, *args)
        answer = asyncio.wrap_future(future, loop=self._loop)
        self._jobs.add(future)
        self._answers.add(answer)
        return answer

    async def wait(self) -> None:
        """Wait until only a timer or the test itself can bring anything new."""
        while True:
            await asyncio.sleep(0)
            if self._loop._ready:  # type: ignore[attr-defined]
                continue
            self._jobs = {one for one in self._jobs if not one.done()}
            self._answers = {one for one in self._answers if not one.done()}
            if not self._jobs and not self._answers:
                return
            jobs = {asyncio.wrap_future(one) for one in self._jobs}
            for one in jobs:
                # Else the loop logs an error that nobody asked for.
                one.add_done_callback(lambda job: job.cancelled() or job.exception())
            await asyncio.wait(
                jobs | self._answers, return_when=asyncio.FIRST_COMPLETED
            )
