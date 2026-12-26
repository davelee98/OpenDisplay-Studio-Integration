"""Rules that fire too often, while the user changes them and the clock jumps."""

from __future__ import annotations

import random
from dataclasses import dataclass, replace
from typing import TYPE_CHECKING

import pytest

from custom_components.opendisplay_studio import rule_limit

from . import test_running_rules as rules
from .test_paced_sends import at
from .test_running_rules import HOUR, QUIET, button_of

if TYPE_CHECKING:
    from .test_running_rules import Wall
    from .test_send_dashboard import Uploads

home = rules.home
call = rules.call
kept = rules.kept
wall = rules.wall
uploads = rules.uploads


@dataclass
class Start:
    """When a rule fired, and how many things had happened before that."""

    rule: str
    minute: float
    number: int
    # The same for the last time that it fired, if it only lasts longer since.
    last_number: int = 0

    @property
    def order(self) -> tuple[float, int]:
        """After the clock went back, several have the same minute."""
        return self.minute, max(self.number, self.last_number)


class Story:
    """
    G and H take turns, and L shows its dashboard for a while.

    Everything that is sent gets there, and no content is refreshed. So the display
    shows the right thing after each step, whichever way it came about.
    """

    def __init__(self, wall: Wall, uploads: Uploads, seed: int) -> None:
        self.wall = wall
        self.uploads = uploads
        self.dice = random.Random(seed)  # noqa: S311
        self.minutes = self.dice.choice([3, 10, 40])
        self.number = 0
        # What runs, and the last start that the limit kept back.
        self.stays: Start | None = None
        self.ends: Start | None = None
        self.ignored: Start | None = None
        self.ignored_until = 0.0
        self.target = "N"
        self.shown = "N"
        self.person_number = 0

    async def begin(self) -> None:
        await self.wall.show_normal(quietHours=QUIET, longestMinutes=24 * HOUR)
        for name in "GHL":
            self.wall.hass.states.async_set(button_of(name), "unknown")
            minutes = self.minutes if name == "L" else None
            await self.wall.add(name, minutes, is_urgent=True)
        self.wall.dashboards["X"] = await self.wall.kept.save("X")
        assert self.uploads.displays == [self.wall.hall]

    @property
    def minute(self) -> float:
        return self.wall.kept.minute

    def newest(self) -> Start | None:
        running = [one for one in (self.stays, self.ends) if one is not None]
        return max(running, key=lambda one: one.order, default=None)

    def follow(self) -> None:
        """Note what the display gets because another rule is the newest one."""
        newest = self.newest()
        target = newest.rule if newest else "N"
        if target == self.target:
            return
        self.show(target, newest.number if newest else 0)

    def show(self, target: str, number: int) -> None:
        """Note what is drawn now, unless a person sent something later."""
        self.target = target
        if self.shown != "X" or number > self.person_number:
            self.shown = target

    def end_what_is_over(self) -> None:
        if self.ends and round(self.ends.minute + self.minutes, 1) <= self.minute:
            self.ends = None
            self.follow()

    def make_up(self) -> None:
        if self.ignored and self.ignored_until <= self.minute:
            start, self.ignored = self.ignored, None
            self.stays = start
            if self.newest() is start:
                self.show(start.rule, start.number)

    async def until(self, minute: float) -> None:
        """Let the time pass in steps, as the timers do."""
        while self.minute < minute:
            await self.wall.kept.until(round(min(self.minute + 0.5, minute), 1))
            self.end_what_is_over()
            self.make_up()

    async def check(self) -> None:
        await self.wall.home.settle()
        assert self.wall.target == self.target
        picture = self.uploads.pictures[self.wall.hall]
        assert picture == await self.wall.picture(self.shown)

    async def go_on(self) -> None:
        await self.until(self.minute + self.dice.choice([0.5, 0.5, 1, 2, 5, 12]))
        await self.check()
        steps = {
            self._fire: 50,
            self._press: 3,
            self._person: 6,
            self._rename: 10,
            self._turn_off_and_on: 3,
            self._change_triggers: 3,
            self._end_all: 2,
            self._go_ahead: 14,
            self._go_back: 9,
        }
        [step] = self.dice.choices(list(steps), list(steps.values()))
        await step()
        await self.check()

    async def _fire(self) -> None:
        name = self.dice.choice("GGHHLL")
        self.number += 1
        key = (self.wall.hall, self.wall.rules[name].id)
        limit = self.wall.studio.running_rules.limit
        is_limited = limit._ends_at(key) is not None
        await self.wall.fire(name)
        newest = self.newest()
        if newest and newest.rule == name and self.minute - newest.minute < HOUR:
            newest.minute, newest.last_number = self.minute, self.number
            self.ignored = None if name != "L" else self.ignored
        elif not is_limited:
            self.note_start(name)
        elif name != "L":
            self.ignored = Start(name, self.minute, self.number)
            until = limit.ignored_until(key)
            assert until is not None
            self.ignored_until = (until - at(0)).total_seconds() / 60

    def note_start(self, name: str) -> None:
        start = Start(name, self.minute, self.number)
        if name == "L":
            self.ends = start
        else:
            self.stays, self.ignored = start, None
        self.target = self.shown = name

    async def _press(self) -> None:
        name = self.dice.choice("GHL")
        self.number += 1
        await self.wall.fire(name, is_press=True)
        self.note_start(name)

    async def _person(self) -> None:
        self.number += 1
        self.person_number, self.shown = self.number, "X"
        await self.wall.send("X")

    async def _rename(self) -> None:
        """It stays the same rule."""
        name = self.dice.choice("GHL")
        rule = self.wall.rules[name]
        self.wall.rules[name] = replace(rule, name=f"{rule.name}!")
        await self.wall.change(name, is_enabled=True)

    def forget(self, name: str) -> None:
        if self.ignored and self.ignored.rule == name:
            self.ignored = None

    async def _turn_off_and_on(self) -> None:
        name = self.dice.choice("GH")
        await self.wall.change(name, is_enabled=False)
        await self.wall.change(name, is_enabled=True)
        self.forget(name)
        if self.stays and self.stays.rule == name:
            self.stays = None
            self.follow()

    async def _change_triggers(self) -> None:
        """What runs goes on, but what was ignored came from another trigger."""
        name = self.dice.choice("GH")
        rule = self.wall.rules[name]
        self.wall.rules[name] = replace(rule, triggers=[*rule.triggers, OTHER])
        await self.wall.change(name, is_enabled=True)
        self.forget(name)

    async def _end_all(self) -> None:
        has_run = self.newest() is not None
        self.wall.studio.running_rules.end_all(self.wall.hall)
        self.stays = self.ends = self.ignored = None
        if has_run:
            self.target = self.shown = "N"

    async def _go_ahead(self) -> None:
        """Let a rule fire before the timers that are due."""
        self._set_clock(round(self.minute + self.dice.choice([5, 30]), 1))
        self.end_what_is_over()
        await self._fire()
        # An ignored start that is due now is made up for by then.
        await self.until(round(self.minute + 0.1, 1))

    async def _go_back(self) -> None:
        """Let a rule fire right after the clock went back. All else began by then."""
        self._set_clock(round(max(1, self.minute - self.dice.choice([5, 30])), 1))
        self.wall.studio.running_rules.look_again(self.wall.hall)
        if self.ends and self.ignored and self.ignored.minute > self.minute:
            # Studio does not know any more that L fired again after that start.
            self.ends.last_number = 0
        for one in (self.stays, self.ends, self.ignored):
            if one is not None:
                one.minute = min(one.minute, self.minute)
        # What fires now comes later than that, if only by a moment.
        self._set_clock(round(self.minute + 0.1, 1))
        await self._fire()

    def _set_clock(self, minute: float) -> None:
        self.wall.home.clock.move_to(at(minute))
        self.wall.kept.minute = minute


OTHER = {"trigger": "event", "event_type": "test_other"}


@pytest.mark.parametrize("seed", range(30))
async def test_the_display_ends_up_right(
    wall: Wall, uploads: Uploads, monkeypatch: pytest.MonkeyPatch, seed: int
) -> None:
    monkeypatch.setattr(rule_limit, "MOST_CHANGES", 2 + seed % 3)
    story = Story(wall, uploads, seed)
    await story.begin()
    for _ in range(60):
        await story.go_on()
    await story.until(story.minute + 2 * HOUR)
    await story.check()
    assert story.ignored is None
