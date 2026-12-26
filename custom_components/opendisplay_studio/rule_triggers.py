"""Home Assistant's part of a rule: whether it takes the triggers, and what they use."""

from __future__ import annotations

import asyncio
import logging
from copy import deepcopy
from datetime import timedelta
from enum import Enum, auto
from typing import TYPE_CHECKING, Any, Final, Literal, NamedTuple

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HassJob, HomeAssistant, State, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.trigger import (
    async_extract_devices,
    async_extract_entities,
    async_initialize_triggers,
    async_validate_trigger_config,
)
from homeassistant.util import dt as dt_util

from .const import DOMAIN, LOGGER
from .rules import MAX_TRIGGERS, RuleRefusedError

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine, Iterable, Iterator
    from datetime import datetime

    from homeassistant.core import CALLBACK_TYPE

# How long Home Assistant has to check the triggers of a rule, which may load an
# integration, and then to listen to one.
CHECK_SECONDS: Final = 30
# Entities whose state is the time at which somebody pressed them last.
PRESSED_DOMAINS: Final = frozenset({"button", "event", "input_button"})
# From 2026.8 on triggers can be armed right before Home Assistant tells of its start,
# and one for the start hears that. Before, they were armed after it and told so.
_ADD_STARTUP_JOB: Final = "async_add_startup_job"
CAN_ARM_BEFORE_THE_START: Final = hasattr(HomeAssistant, _ADD_STARTUP_JOB)


@callback
def async_before_the_start(
    hass: HomeAssistant, begin: Callable[[], Coroutine[Any, Any, None]]
) -> CALLBACK_TYPE:
    """
    Call `begin` right before Home Assistant tells of its start.

    It works only if `CAN_ARM_BEFORE_THE_START`. Returns what cancels it.
    """
    # Looked up by its name, because the types of an older Home Assistant lack it.
    add_job: Callable[[HassJob[[], Coroutine[Any, Any, None]]], CALLBACK_TYPE] = (
        getattr(hass, _ADD_STARTUP_JOB)
    )
    return add_job(HassJob(begin))


async def async_checked(
    hass: HomeAssistant, triggers: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """
    Return the triggers as Home Assistant uses them, or raise `RuleRefusedError`.

    The given ones stay as they are, because they are what is stored.
    """
    checked = await async_validated(hass, triggers)
    if len(checked) > MAX_TRIGGERS:
        message = f"a rule can have at most {MAX_TRIGGERS} triggers"
        raise _refused(message)
    if not any(_is_on(trigger) for trigger in checked):
        raise _refused("a rule needs at least one trigger that is turned on")
    return checked


async def async_validated(
    hass: HomeAssistant, triggers: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Do the same, without the limits of a rule."""
    try:
        # A list inside the list becomes part of it.
        listed = cv.TRIGGER_SCHEMA(deepcopy(triggers))
        async with asyncio.timeout(CHECK_SECONDS):
            return list(await async_validate_trigger_config(hass, listed))
    except TimeoutError as err:
        raise _took_too_long() from err
    except Exception as err:
        # The library that checks has changed, and an integration can raise anything.
        raise _refused(_words_of(err)) from err


async def async_listen_to(
    hass: HomeAssistant,
    trigger: dict[str, Any],
    action: Callable[..., None],
    name: str,
    *,
    is_start: bool = False,
) -> CALLBACK_TYPE:
    """
    Call `action` each time that a checked trigger fires, and return what stops this.

    Raises `RuleRefusedError` if it does not work. One that is turned off never fires.
    `name` is that of the rule, for what the trigger itself logs. `is_start` says that
    Home Assistant has just started: before 2026.8 a trigger for that fires only then.
    """
    # Its variables are for the actions of an automation. Nobody would use them here,
    # and a template in them that fails would be logged each time.
    trigger = {key: value for key, value in trigger.items() if key != "variables"}
    errors: list[str] = []

    def note(level: int, message: str, exc_info: Any = None, **_options: Any) -> None:
        if level >= logging.ERROR:
            is_error = isinstance(exc_info, Exception)
            errors.append(_words_of(exc_info) if is_error else message)

    # From 2026.8 on it is deprecated, and the user would be told so.
    options: dict[str, Any] = (
        {} if CAN_ARM_BEFORE_THE_START else {"home_assistant_start": is_start}
    )
    arming = hass.async_create_background_task(
        async_initialize_triggers(
            hass, [trigger], action, DOMAIN, name, note, **options
        ),
        "Listen to a trigger of a rule",
    )
    if not (await asyncio.wait([arming], timeout=CHECK_SECONDS))[0]:
        # It is not cancelled, because one that works after all has to be stopped.
        arming.add_done_callback(_stop_late_one)
        raise _took_too_long()
    try:
        stop = arming.result()
    except Exception as err:
        raise _refused(_words_of(err)) from err
    if errors:
        raise _refused(errors[0])
    return stop or _nothing_to_stop


def _stop_late_one(arming: asyncio.Task[CALLBACK_TYPE | None]) -> None:
    """Listen no longer to a trigger that began to work after it was refused."""
    if arming.cancelled() or arming.exception() is not None:
        return
    stop_trigger(arming.result() or _nothing_to_stop)


def stop_trigger(stop: CALLBACK_TYPE) -> None:
    """End a trigger, whatever its integration raises."""
    try:
        stop()
    except Exception as err:  # noqa: BLE001 - an integration can raise anything
        LOGGER.warning("A trigger could not be ended: %s", type(err).__name__)


def _nothing_to_stop() -> None:
    """Do nothing, because no trigger is turned on."""


def press_in(variables: dict[str, Any]) -> Literal["pressed", "came_back"] | None:
    """
    Return whether somebody pressed a button or touched a display, if a trigger fired.

    The state of such an entity is the time of the last press. It is the same again when
    the entity comes back, and a trigger for any state fires then too. None if it was
    something else.
    """
    fired = variables.get("trigger")
    if not isinstance(fired, dict):
        return None
    entity_id = fired.get("entity_id")
    if not isinstance(entity_id, str) or entity_id.split(".")[0] not in PRESSED_DOMAINS:
        return None
    before, now = fired.get("from_state"), fired.get("to_state")
    if not isinstance(now, State):
        # A trigger that tells of no state was made for a press.
        return "came_back" if "to_state" in fired else "pressed"
    if before is None or before.state in (STATE_UNAVAILABLE, now.state):
        return "came_back"
    is_away = now.state in (STATE_UNAVAILABLE, STATE_UNKNOWN)
    return "came_back" if is_away else "pressed"


_AWAY: Final = frozenset({STATE_UNAVAILABLE, STATE_UNKNOWN})

# How long the end of a press belongs to it after the last news of it. That is long
# for a finger, but a press whose end got lost must not swallow another one.
_LONGEST_SILENCE: Final = timedelta(seconds=10)
# How soon after its end a button sums up what it was, such as `single_push`.
_SUMMARY_TIME: Final = timedelta(seconds=1)

# Integrations have no common words for a press, but they build them alike. The last
# part of such a word tells what happened, as in `press_start` or `short_release`.
_ENDS: Final = frozenset({"end", "release", "released"})
_PRESSED: Final = frozenset({"press", "pressed"})
# These are told again and again, but "long" and "hold" once.
_KEEPS_ON: Final = frozenset({"repeat", "move", "ongoing"})
_GOES_ON: Final = frozenset({"long", "hold"}) | _KEEPS_ON
# What goes down and up in a press. A volume does so too, or a finger that swipes.
_PRESSED_THINGS: Final = frozenset({"button", "btn", "key", "touch"})


class _Told(Enum):
    """What an event tells of a press."""

    BEGIN = auto()
    GOES_ON = auto()
    END = auto()
    # All of it at once, such as `double_press`. It may sum up a press that is over.
    WHOLE = auto()


def _told_by(kind: str, kinds: Iterable[str]) -> _Told:
    """Return what an event tells of a press, if its entity can tell of all `kinds`."""
    parts = kind.split("_")
    is_of_thing = len(parts) == 2 and parts[0] in _PRESSED_THINGS
    if parts[-1] in _ENDS or (is_of_thing and parts[1] == "up"):
        return _Told.END
    if not _GOES_ON.isdisjoint(parts):
        return _Told.GOES_ON
    if kind == "press_start" or (is_of_thing and parts[1] == "down"):
        return _Told.BEGIN
    # Many buttons tell only of a whole press and call it the same. Some of them tell of
    # the end of a long one alone.
    others = [frozenset(one.split("_")) for one in kinds]
    has_end = any(one & _ENDS and not one & _GOES_ON for one in others)
    return _Told.BEGIN if parts[-1] in _PRESSED and has_end else _Told.WHOLE


class _LastNews(NamedTuple):
    """What an entity told last of a press."""

    # Its state, which is the time of the event.
    state: str
    kind: str
    told: _Told
    # Whether an end has to come, because the begin was told, or that it keeps on.
    is_open: bool
    at: datetime


def _is_rest(news: _LastNews, last: _LastNews | None) -> bool:
    """Return whether news belong to the press of which an entity told last."""
    if last is None or news.told is _Told.BEGIN:
        return False
    silence = abs(news.at - last.at)
    if last.is_open:
        return silence < _LONGEST_SILENCE
    if news.told is _Told.END:
        if last.told is _Told.GOES_ON and not news.kind.startswith("short_"):
            # Its begin was not told, or the triggers leave it out.
            return silence < _LONGEST_SILENCE
        if last.kind == news.kind:
            return False
    return silence < _SUMMARY_TIME


class Steps:
    """
    Tells which times that a rule fires are a reason to move a list by one.

    To show a dashboard twice harms nobody, but a list would leave one out. What is
    known here is only of the triggers of one rule.
    """

    def __init__(self) -> None:
        """Have heard of no press."""
        # What each entity told these triggers last.
        self._last_news: dict[str, _LastNews] = {}

    def is_one(self, variables: dict[str, Any]) -> bool:
        """
        Return whether something happened, and not only the rest of it.

        An entity that comes back, or goes, is no reason. Nor is how a press goes on or
        ends, if the triggers heard of its begin. If they did not, it is a press of
        which nothing else was told, or what the user chose.
        """
        press, fired = press_in(variables), variables.get("trigger")
        if not isinstance(fired, dict):
            return press is None
        if press is None:
            return not _comes_or_goes(fired) and not _is_same_state(fired)
        now = fired.get("to_state")
        if press == "came_back":
            return False
        return not isinstance(now, State) or self._is_new_press(now)

    def _is_new_press(self, now: State) -> bool:
        kind = now.attributes.get("event_type")
        if not isinstance(kind, str):
            return True
        last = self._last_news.get(now.entity_id)
        if last is not None and last.state == now.state:
            # Another trigger of the rule told of it already.
            return False
        kinds = now.attributes.get("event_types")
        kinds = kinds if isinstance(kinds, list) else []
        told = _told_by(kind, kinds)
        is_open = told is _Told.BEGIN or (
            told is _Told.GOES_ON
            and not _KEEPS_ON.isdisjoint(kind.split("_"))
            and any(_told_by(one, ()) is _Told.END for one in kinds)
        )
        news = _LastNews(now.state, kind, told, is_open, dt_util.utcnow())
        is_rest = _is_rest(news, last)
        if is_rest and last is not None and told is not _Told.END:
            news = news._replace(is_open=last.is_open)
        self._last_news[now.entity_id] = news
        return not is_rest


def _is_same_state(fired: dict[str, Any]) -> bool:
    """
    Return whether a trigger for any state fired because of an attribute alone.

    A `state` trigger that names an attribute is meant for that. Other kinds of triggers
    know by themselves what they wait for.
    """
    before, now = fired.get("from_state"), fired.get("to_state")
    return (
        fired.get("platform") == "state"
        and fired.get("attribute") is None
        and isinstance(before, State)
        and isinstance(now, State)
        and before.state == now.state
    )


def _comes_or_goes(fired: dict[str, Any]) -> bool:
    """Return whether a trigger fired as an entity got its state, or lost it."""
    before, now = fired.get("from_state"), fired.get("to_state")
    if not isinstance(before, State):
        # Else it is no entity that fired.
        return isinstance(now, State)
    if not isinstance(now, State) or now.state in _AWAY:
        return True
    # A scene is unknown until somebody activates it for the first time.
    is_new_scene = now.domain == "scene" and before.state == STATE_UNKNOWN
    return before.state in _AWAY and not is_new_scene


def _words_of(error: Exception) -> str:
    return str(error) or type(error).__name__


def _took_too_long() -> RuleRefusedError:
    return _refused(f"Home Assistant did not answer within {CHECK_SECONDS} seconds")


def _refused(message: str) -> RuleRefusedError:
    return RuleRefusedError("invalid_trigger", message)


def _is_on(trigger: dict[str, Any]) -> bool:
    """Return False for one that is turned off. Nobody knows what a template says."""
    return trigger.get("enabled", True) is not False


def used_entities(checked: list[dict[str, Any]]) -> set[str]:
    """Return the entities in checked triggers, as an ID or as that of the registry."""
    return {
        entity_id
        for trigger in filter(_is_on, checked)
        # Home Assistant does not tell the entity of a device trigger.
        for entity_id in (*async_extract_entities(trigger), *_device_entity(trigger))
    }


def _device_entity(trigger: dict[str, Any]) -> list[str]:
    entity_id = trigger.get("entity_id")
    if _kind(trigger) == "device" and isinstance(entity_id, str):
        return [entity_id]
    return []


def _kind(trigger: dict[str, Any]) -> object:
    return trigger.get("trigger", trigger.get("platform"))


def uses_something_missing(hass: HomeAssistant, checked: list[dict[str, Any]]) -> bool:
    """Return whether an entity or a device in checked triggers is gone."""
    devices = [
        device_id
        for trigger in filter(_is_on, checked)
        for device_id in async_extract_devices(trigger)
    ]
    return _is_one_missing(hass, devices, used_entities(checked))


def names_something_missing(
    hass: HomeAssistant, triggers: list[dict[str, Any]]
) -> bool:
    """
    Return whether an entity or a device in refused triggers is gone.

    Home Assistant refuses the trigger of such a device, and an entity that is named by
    its ID in the registry, instead of ignoring them.
    """
    devices = [
        str(trigger.get("device_id"))
        for trigger in triggers
        if _kind(trigger) == "device"
    ]
    entities = [
        entity_id for trigger in triggers for entity_id in _raw_entities(trigger)
    ]
    return _is_one_missing(hass, devices, entities)


def _raw_entities(trigger: dict[str, Any]) -> Iterator[str]:
    """Return what stands where a trigger names its entities, in any of their forms."""
    for part in (trigger, trigger.get("options"), trigger.get("target")):
        named = part.get("entity_id") if isinstance(part, dict) else None
        for entity_id in named if isinstance(named, list) else [named]:
            if isinstance(entity_id, str):
                yield from (one.strip() for one in entity_id.split(","))


def _is_one_missing(
    hass: HomeAssistant, devices: Iterable[str], entities: Iterable[str]
) -> bool:
    known_devices, known_entities = dr.async_get(hass), er.async_get(hass)
    return any(
        known_devices.async_get(device_id) is None for device_id in devices
    ) or any(
        # One that was not set up yet is in the registry only.
        hass.states.get(entity_id) is None
        and known_entities.async_get(entity_id) is None
        for entity_id in entities
    )
