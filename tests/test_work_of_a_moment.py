"""The simulated clock only waits for work that can finish now."""

from __future__ import annotations

import asyncio
import threading
import weakref
from typing import TYPE_CHECKING

import pytest
from PIL import Image

from . import test_paced_sends as paced
from . import work_of_a_moment

if TYPE_CHECKING:
    from .test_paced_sends import Home

home = paced.home


async def test_normal_settle_releases_finished_drawings(home: Home) -> None:
    pictures = []
    for _ in range(3):
        image = await asyncio.to_thread(Image.new, "RGBA", (8, 8))
        pictures.append(weakref.ref(image))
        del image
    await home.settle()

    assert [picture() for picture in pictures] == [None, None, None]


async def test_a_callback_that_keeps_going_fails_the_wait(
    home: Home, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(work_of_a_moment, "MAX_ROUNDS", 5)
    remaining = 10

    def again() -> None:
        nonlocal remaining
        remaining -= 1
        if remaining > 0:
            home.hass.loop.call_soon(again)

    again()
    try:
        with pytest.raises(TimeoutError, match="callbacks"):
            await home.settle_beside_uploads()
    finally:
        remaining = 0


@pytest.mark.parametrize("cancel", [False, True])
async def test_a_held_thread_fails_even_with_the_clock_frozen(
    home: Home, monkeypatch: pytest.MonkeyPatch, *, cancel: bool
) -> None:
    release = threading.Event()
    started = asyncio.Event()

    def hold() -> None:
        home.hass.loop.call_soon_threadsafe(started.set)
        release.wait(5)

    job = home.hass.async_add_executor_job(hold)
    try:
        await started.wait()
        if cancel:
            job.cancel()
        with monkeypatch.context() as short_wait:
            short_wait.setattr(work_of_a_moment, "WAIT_SECONDS", 0.05)
            with pytest.raises(TimeoutError, match="executor"):
                await home.settle_beside_uploads()
    finally:
        release.set()
        await home.settle_beside_uploads()
