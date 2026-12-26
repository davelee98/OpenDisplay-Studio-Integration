"""The panel can store, read and delete the rules of a display. None does anything."""

from __future__ import annotations

import asyncio
from copy import deepcopy
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import pytest
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store

from custom_components.opendisplay_studio import rule_triggers
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.rule_changes import async_set_rule
from custom_components.opendisplay_studio.schedule_store import (
    SCHEDULES_KEY,
    ScheduleStore,
)

from . import test_display_commands as commands
from . import test_paced_sends as paced
from .test_send_dashboard import SMALL, Uploads, add_display, break_dashboard

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant

    from .test_display_commands import Panel
    from .test_paced_sends import Call, Home

home = paced.home
call = paced.call
panel = commands.panel

SET = "set_display_rule"
DELETE = "delete_display_rule"
SCHEDULE = "set_display_schedule"
VALIDATE = (
    "custom_components.opendisplay_studio.rule_triggers.async_validate_trigger_config"
)
WASHER = {"trigger": "state", "entity_id": ["binary_sensor.washer"], "to": ["off"]}
LAUNDRY: dict[str, Any] = {
    "name": "Laundry",
    "enabled": True,
    "triggers": [WASHER],
    "show": {"dashboardId": None},
    "forMinutes": 10,
    "until": None,
    "urgent": False,
}


@pytest.fixture
async def normal(home: Home, call: Call) -> dict[str, Any]:
    """The normal dashboard of the display."""
    home.hass.states.async_set("binary_sensor.washer", "on")
    dashboard = await home.save("Normal")
    changes = {"dashboardId": dashboard["id"], "automatic": False}
    assert (await call(SCHEDULE, device_id=home.hall, **changes))["success"]
    return dashboard


def displays(hass_storage: dict[str, Any]) -> dict[str, Any]:
    stored: dict[str, Any] = hass_storage[SCHEDULES_KEY]["data"]["displays"]
    return stored


def store_displays(hass_storage: dict[str, Any], entries: dict[str, Any]) -> None:
    hass_storage[SCHEDULES_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": SCHEDULES_KEY,
        "data": {"displays": deepcopy(entries)},
    }


async def told(home: Home, panel: Panel) -> list[dict[str, Any]]:
    """Return the rules of the display once the triggers were checked."""
    await home.settle()
    newest = await panel.newest()
    [hall] = [display for display in newest if display["deviceId"] == home.hall]
    rules: list[dict[str, Any]] = hall["rules"]
    return rules


@pytest.mark.usefixtures("normal")
class TestAChange:
    async def test_a_new_one_gets_an_id_and_is_told(
        self, home: Home, call: Call, panel: Panel
    ) -> None:
        [hall] = await panel.subscribe()
        assert hall["rules"] == []

        rule = (await call(SET, device_id=home.hall, rule=LAUNDRY))["result"]["rule"]

        assert rule == {**LAUNDRY, "id": rule["id"]}
        assert len(rule["id"]) == 32
        assert await told(home, panel) == [rule]

    async def test_it_is_changed_in_its_place_and_deleted(
        self,
        home: Home,
        call: Call,
        panel: Panel,
        hass_storage: dict[str, Any],
    ) -> None:
        before = deepcopy(displays(hass_storage))
        await panel.subscribe()
        rules = [
            (await call(SET, device_id=home.hall, rule={**LAUNDRY, "name": name}))[
                "result"
            ]["rule"]
            for name in ("One", "Two")
        ]
        one = {**rules[0], "enabled": False}

        assert (await call(SET, device_id=home.hall, rule=one))["success"]
        assert await told(home, panel) == [one, rules[1]]
        answer = await call(DELETE, device_id=home.hall, rule_id=one["id"])
        assert (answer["success"], answer["result"]) == (True, None)
        assert await told(home, panel) == [rules[1]]
        await call(DELETE, device_id=home.hall, rule_id=rules[1]["id"])

        assert await told(home, panel) == []
        assert displays(hass_storage) == before

    async def test_the_triggers_are_stored_exactly_as_they_came(
        self, hass: HomeAssistant, home: Home, call: Call, hass_storage: dict[str, Any]
    ) -> None:
        """Home Assistant makes times, templates and lists of these."""
        triggers = [
            {"trigger": "time", "at": "06:00:00", "weekday": "mon"},
            {"platform": "state", "entity_id": "light.a", "for": {"minutes": 5}},
            {"trigger": "template", "value_template": "{{ is_state('a.b', 'on') }}"},
            {"trigger": "sun", "event": "sunset", "offset": 0, "enabled": False},
        ]
        rule = {**LAUNDRY, "triggers": deepcopy(triggers)}

        answer = await call(SET, device_id=home.hall, rule=rule)

        assert answer["result"]["rule"]["triggers"] == triggers
        assert displays(hass_storage)[home.hall]["rules"][0]["triggers"] == triggers
        again = ScheduleStore(hass)
        await again.async_load()
        schedule = again.get(home.hall)
        assert schedule is not None
        assert schedule.rules[0].as_dict() == answer["result"]["rule"]  # type: ignore[union-attr]

    async def test_a_change_of_the_schedule_keeps_the_rules(
        self, home: Home, call: Call, hass_storage: dict[str, Any]
    ) -> None:
        await call(SET, device_id=home.hall, rule=LAUNDRY)
        rules = deepcopy(displays(hass_storage)[home.hall]["rules"])

        answer = await call(SCHEDULE, device_id=home.hall, minimumMinutes=30)

        assert "rules" not in answer["result"]["schedule"]
        assert displays(hass_storage)[home.hall]["rules"] == rules
        assert displays(hass_storage)[home.hall]["minimumMinutes"] == 30

    async def test_two_changes_at_once_are_both_kept(self, home: Home) -> None:
        rules = await asyncio.gather(
            *(
                async_set_rule(home.hass, home.hall, {**LAUNDRY, "name": name})
                for name in ("One", "Two")
            )
        )

        schedule = home.studio.schedules.get(home.hall)
        assert schedule is not None
        assert schedule.rules == tuple(rules)

    async def test_nothing_happens_when_it_fires(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        uploads = Uploads(hass)
        home.studio.auto_refresh.start()
        await call(SET, device_id=home.hall, rule={**LAUNDRY, "urgent": True})

        hass.states.async_set("binary_sensor.washer", "off")
        await home.until(1)

        assert uploads.displays == []
        home.studio.auto_refresh.stop()

    async def test_the_same_dashboard_and_triggers_are_not_checked_again(
        self, home: Home, call: Call
    ) -> None:
        """So the user can turn off a rule that does not work any more."""
        other = await home.save("Other")
        rule = {**LAUNDRY, "show": {"dashboardId": other["id"]}}
        rule = (await call(SET, device_id=home.hall, rule=rule))["result"]["rule"]
        await home.studio.dashboards.async_update(
            other["id"], {**other, "status": "draft"}
        )
        with patch(VALIDATE, side_effect=HomeAssistantError("the integration is gone")):
            off = {**rule, "enabled": False}
            assert (await call(SET, device_id=home.hall, rule=off))["success"]
            new = {**off, "triggers": [{**WASHER, "to": ["on"]}]}
            answer = await call(SET, device_id=home.hall, rule=new)
        assert answer["error"]["code"] == "invalid_trigger"
        assert "the integration is gone" in answer["error"]["message"]
        copy = {**rule, "id": None}
        answer = await call(SET, device_id=home.hall, rule=copy)
        assert answer["error"]["code"] == "dashboard_draft"

    @pytest.mark.parametrize(
        ("triggers", "message"),
        [
            ([], "at least one trigger"),
            ([{**WASHER, "enabled": False}], "at least one trigger"),
            ([{**WASHER, "enabled": "off"}], "at least one trigger"),
            ([{"trigger": "time", "at": ""}], ""),
            ([{"trigger": "nothing_like_this"}], "nothing_like_this"),
            ([{"to": "off"}], ""),
            ([{"trigger": "event.nothing"}], "event.nothing"),
            # A list inside the list counts as what is in it.
            ([{"triggers": [WASHER] * 11}], "at most 10"),
            (
                [
                    {
                        "trigger": "device",
                        "device_id": "gone",
                        "domain": "light",
                        "type": "turned_on",
                    }
                ],
                "gone",
            ),
        ],
    )
    async def test_triggers_that_home_assistant_does_not_take(
        self,
        home: Home,
        call: Call,
        triggers: list[dict[str, Any]],
        message: str,
    ) -> None:
        rule = {**LAUNDRY, "triggers": triggers}

        answer = await call(SET, device_id=home.hall, rule=rule)

        assert answer["error"]["code"] == "invalid_trigger"
        assert answer["error"]["message"]
        assert message in answer["error"]["message"]

    @pytest.mark.parametrize(
        ("case", "code"),
        [
            ("display", "display_unknown"),
            ("size", "display_size"),
            ("missing", "dashboard_unknown"),
            ("draft", "dashboard_draft"),
            ("broken", "dashboard_broken"),
            ("away", "display_unavailable"),
            ("value", "invalid_rule"),
            ("no object", "invalid_rule"),
            ("no normal one", "no_normal_dashboard"),
            ("id", "rule_unknown"),
            ("many", "too_many_rules"),
        ],
    )
    async def test_one_that_is_refused(  # noqa: PLR0913, PLR0917
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        hass_storage: dict[str, Any],
        case: str,
        code: str,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        other = await home.save("Other")
        rule: Any = {**LAUNDRY, "show": {"dashboardId": other["id"]}}
        device_id = home.hall
        if case == "display":
            device_id = "nowhere"
        elif case == "size":
            small = await home.save("Small", width=SMALL[0], height=SMALL[1])
            small["display"]["deviceId"] = None
            await home.studio.dashboards.async_update(small["id"], small)
            rule["show"] = {"dashboardId": small["id"]}
        elif case == "missing":
            rule["show"] = {"dashboardId": "nothing"}
        elif case == "draft":
            draft = {**other, "status": "draft"}
            await home.studio.dashboards.async_update(other["id"], draft)
        elif case == "broken":
            break_dashboard(home.studio, monkeypatch)
        elif case == "away":
            device_id = add_display(hass, "Attic", loaded=False)
        elif case == "value":
            rule["forMinutes"] = 0
        elif case == "no object":
            rule = "Laundry"
        elif case == "no normal one":
            changes = {"dashboardId": None, "automatic": False}
            await call(SCHEDULE, device_id=home.hall, **changes)
        elif case == "id":
            rule["id"] = "nothing"
        elif case == "many":
            for _ in range(20):
                assert (await call(SET, device_id=home.hall, rule=rule))["success"]
        stored = deepcopy(displays(hass_storage))

        answer = await call(SET, device_id=device_id, rule=rule)

        assert answer["error"]["code"] == code
        assert answer["error"]["message"]
        assert displays(hass_storage) == stored

    async def test_a_display_that_never_had_a_schedule(
        self, hass: HomeAssistant, home: Home, call: Call
    ) -> None:
        attic = add_display(hass, "Attic")

        answer = await call(SET, device_id=attic, rule=LAUNDRY)

        assert answer["error"]["code"] == "no_normal_dashboard"
        assert home.studio.schedules.get(attic) is None

    async def test_one_that_is_not_there_cannot_be_deleted(
        self, home: Home, call: Call
    ) -> None:
        for device_id, code in (
            (home.hall, "rule_unknown"),
            ("nowhere", "display_unknown"),
        ):
            answer = await call(DELETE, device_id=device_id, rule_id="nothing")
            assert answer["error"]["code"] == code

    async def test_a_file_that_cannot_be_written(
        self, home: Home, call: Call, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        async def fail(_store: Store[Any], _data: Any) -> None:
            raise OSError("the disk is full")

        monkeypatch.setattr(Store, "async_save", fail)

        answer = await call(SET, device_id=home.hall, rule=LAUNDRY)

        assert answer["error"]["code"] == "save_unconfirmed"
        schedule = home.studio.schedules.get(home.hall)
        assert schedule is not None
        assert schedule.rules == ()


@pytest.mark.usefixtures("home")
@pytest.mark.parametrize(
    ("command", "fields"), [(SET, {"rule": LAUNDRY}), (DELETE, {"rule_id": "9c1e"})]
)
async def test_only_for_administrators(
    hass_ws_client: Callable[..., Coroutine[Any, Any, Any]],
    hass_read_only_access_token: str,
    command: str,
    fields: dict[str, Any],
) -> None:
    client = await hass_ws_client(access_token=hass_read_only_access_token)

    await client.send_json_auto_id(
        {"type": f"{DOMAIN}/{command}", "device_id": "hall", **fields}
    )

    assert (await client.receive_json())["error"]["code"] == "unauthorized"


class TestTheFile:
    # What a later version, a hand or a damaged disk may have left.
    DAMAGED: tuple[Any, ...] = (
        {"id": "b", "name": "Later", "show": {"move": "next"}, "extra": {"z": 1}},
        "nonsense",
    )

    async def load(
        self, home: Home, hass_storage: dict[str, Any], **changes: Any
    ) -> dict[str, Any]:
        normal = await home.save("Normal")
        good = {**LAUNDRY, "id": "good"}
        entry = {
            "dashboardId": normal["id"],
            "automatic": True,
            "minimumMinutes": None,
            "longestMinutes": None,
            "quietHours": None,
            "rules": [self.DAMAGED[0], good, self.DAMAGED[1]],
            **changes,
        }
        store_displays(hass_storage, {home.hall: entry})
        await home.studio.schedules.async_load()
        return entry

    async def test_a_damaged_rule_is_kept_and_told(
        self,
        home: Home,
        call: Call,
        panel: Panel,
        hass_storage: dict[str, Any],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        home.hass.states.async_set("binary_sensor.washer", "on")
        await self.load(home, hass_storage)
        assert caplog.text.count("A rule cannot be used and is kept unchanged") == 2
        assert home.hall in home.studio.schedules.automatic()
        [hall] = await panel.subscribe()
        assert "error" not in hall
        first, good, last = hall["rules"]
        assert (first["name"], first["problem"]) == ("Later", "invalid_rule")
        assert (last["name"], last["problem"]) == (None, "invalid_rule")
        assert "problem" not in good

        await call(SCHEDULE, device_id=home.hall, minimumMinutes=30)
        await call(SET, device_id=home.hall, rule={**good, "name": "Washer"})
        await call(SET, device_id=home.hall, rule=LAUNDRY)

        rules = displays(hass_storage)[home.hall]["rules"]
        assert (rules[0], rules[2]) == self.DAMAGED
        assert [rules[1]["name"], rules[3]["name"]] == ["Washer", "Laundry"]
        # Only the user can take it out.
        await call(DELETE, device_id=home.hall, rule_id=first["id"])
        rules = displays(hass_storage)[home.hall]["rules"]
        assert [rules[0]["name"], rules[1]] == ["Washer", "nonsense"]

    async def test_an_end_in_other_digits_stops_nothing(
        self, home: Home, hass_storage: dict[str, Any]
    ) -> None:
        rule = {**LAUNDRY, "id": "a", "forMinutes": None, "until": "0\u0669:00"}

        await self.load(home, hass_storage, rules=[rule])

        schedule = home.studio.schedules.get(home.hall)
        assert schedule is not None
        [damaged] = schedule.rules
        assert damaged.name == "Laundry"

    async def test_rules_that_are_no_list_stay_beside_a_new_one(
        self, home: Home, call: Call, hass_storage: dict[str, Any]
    ) -> None:
        await self.load(home, hass_storage, rules={"a": 1})

        await call(SET, device_id=home.hall, rule=LAUNDRY)

        first, second = displays(hass_storage)[home.hall]["rules"]
        assert (first, second["name"]) == ({"a": 1}, "Laundry")

    async def test_the_rules_beside_a_damaged_schedule_are_not_lost(
        self, home: Home, call: Call, hass_storage: dict[str, Any], panel: Panel
    ) -> None:
        entry = await self.load(home, hass_storage, longestMinutes="often")
        [hall] = await panel.subscribe()
        assert "longestMinutes" in hall["error"]
        assert hall["rules"] == []
        answer = await call(SET, device_id=home.hall, rule=LAUNDRY)
        assert answer["error"]["code"] == "no_normal_dashboard"
        assert displays(hass_storage)[home.hall] == entry

        await call(SCHEDULE, device_id=home.hall, dashboardId=entry["dashboardId"])

        assert displays(hass_storage)[home.hall] == {**entry, "longestMinutes": None}


@pytest.mark.usefixtures("normal")
class TestTheProblems:
    async def add(self, home: Home, call: Call, **changes: Any) -> dict[str, Any]:
        rule = {**LAUNDRY, **changes}
        answer = await call(SET, device_id=home.hall, rule=rule)
        added: dict[str, Any] = answer["result"]["rule"]
        return added

    async def open_without_a_problem(self, home: Home, panel: Panel) -> None:
        """Nothing more is told once the triggers were checked."""
        [hall] = await panel.subscribe()
        [rule] = hall["rules"]
        assert "problem" not in rule
        await home.settle()
        assert await panel.newest() == []

    async def problem(self, home: Home, panel: Panel) -> str | None:
        [rule] = await told(home, panel)
        return rule.get("problem")

    async def test_an_entity_that_goes_and_comes_back(
        self, hass: HomeAssistant, home: Home, call: Call, panel: Panel
    ) -> None:
        registry = er.async_get(hass)
        door = registry.async_get_or_create("binary_sensor", "test", "door").entity_id
        off = {**WASHER, "entity_id": "light.gone", "enabled": False}
        await self.add(home, call, triggers=[{**WASHER, "entity_id": door}, off])
        await self.open_without_a_problem(home, panel)

        registry.async_remove(door)
        assert await self.problem(home, panel) == "trigger_missing"

        registry.async_get_or_create("binary_sensor", "test", "door")
        assert await self.problem(home, panel) is None

    async def test_nothing_is_missing_while_home_assistant_starts(
        self, hass: HomeAssistant, home: Home, call: Call, panel: Panel
    ) -> None:
        await self.add(home, call, triggers=[{**WASHER, "entity_id": "light.late"}])
        hass.set_state(CoreState.starting)
        await self.open_without_a_problem(home, panel)

        hass.set_state(CoreState.running)
        hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)

        assert await self.problem(home, panel) == "trigger_missing"

    async def test_an_entity_whose_state_goes_later(
        self, hass: HomeAssistant, home: Home, call: Call, panel: Panel
    ) -> None:
        """Its integration takes a moment to clean up."""
        registry = er.async_get(hass)
        door = registry.async_get_or_create("binary_sensor", "test", "door").entity_id
        hass.states.async_set(door, "on")
        await self.add(home, call, triggers=[{**WASHER, "entity_id": door}])
        await self.open_without_a_problem(home, panel)
        registry.async_remove(door)
        await home.settle()
        assert await panel.newest() == []

        hass.states.async_remove(door)
        assert await self.problem(home, panel) == "trigger_missing"

        hass.states.async_set(door, "on")
        assert await self.problem(home, panel) is None

    @pytest.mark.parametrize("kind", ["device", "state"])
    async def test_an_entity_by_its_registry_id(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        panel: Panel,
        kind: str,
    ) -> None:
        """The device stays, and its entity gets another name and is removed."""
        registry = er.async_get(hass)
        lamp = registry.async_get_or_create(
            "light", "test", "lamp", device_id=home.hall
        )
        device = {
            "trigger": "device",
            "device_id": home.hall,
            "domain": "light",
            "entity_id": lamp.id,
            "type": "turned_on",
        }
        state = {"trigger": "state", "entity_id": [lamp.id]}
        await self.add(home, call, triggers=[device if kind == "device" else state])
        await self.open_without_a_problem(home, panel)
        registry.async_update_entity(lamp.entity_id, new_entity_id="light.other")
        await home.settle()
        assert await panel.newest() == []

        registry.async_remove("light.other")

        assert await self.problem(home, panel) == "trigger_missing"
        await panel.subscribe()
        assert await self.problem(home, panel) == "trigger_missing"

    @pytest.mark.parametrize("kind", ["event", "device"])
    async def test_a_device_that_is_gone(
        self,
        hass: HomeAssistant,
        home: Home,
        call: Call,
        panel: Panel,
        kind: str,
    ) -> None:
        registry = dr.async_get(hass)
        [entry] = hass.config_entries.async_entries("opendisplay")
        button = registry.async_get_or_create(
            config_entry_id=entry.entry_id, identifiers={("opendisplay", "button")}
        ).id
        light = er.async_get(hass).async_get_or_create(
            "light", "test", "lamp", device_id=button
        )
        hass.states.async_set(light.entity_id, "off")
        event = {"event_type": "pressed", "event_data": {"device_id": button}}
        device = {
            "device_id": button,
            "domain": "light",
            "entity_id": light.id,
            "type": "turned_on",
        }
        trigger = {"trigger": kind, **(event if kind == "event" else device)}
        await self.add(home, call, triggers=[trigger])
        await self.open_without_a_problem(home, panel)

        registry.async_remove_device(button)

        assert await self.problem(home, panel) == "trigger_missing"
        # Home Assistant refuses a device trigger by now, for the same reason.
        await panel.subscribe()
        assert await self.problem(home, panel) == "trigger_missing"

    async def test_triggers_that_are_refused_since(
        self, home: Home, call: Call, panel: Panel
    ) -> None:
        """An integration can be gone, or raise anything."""
        await self.add(home, call)
        with patch(VALIDATE, side_effect=KeyError("entity_id")):
            await panel.subscribe()
            assert await self.problem(home, panel) == "invalid_trigger"

        # It is loaded again.
        await self.add(home, call, name="Second")
        first, second = await told(home, panel)
        assert "problem" not in first
        assert "problem" not in second

    async def test_a_check_that_never_ends(
        self,
        home: Home,
        call: Call,
        panel: Panel,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """It holds up neither the user nor the other rules."""
        await self.add(home, call)
        await self.add(home, call, triggers=[{"trigger": "sun", "event": "sunset"}])
        monkeypatch.setattr(rule_triggers, "CHECK_SECONDS", 0)
        validate = rule_triggers.async_validate_trigger_config

        async def hang(hass: HomeAssistant, triggers: list[Any]) -> list[Any]:
            if triggers[0]["platform"] == "state":
                await asyncio.Event().wait()
            return await validate(hass, triggers)

        monkeypatch.setattr(rule_triggers, "async_validate_trigger_config", hang)
        answer = await call(SET, device_id=home.hall, rule=LAUNDRY)
        assert answer["error"]["code"] == "invalid_trigger"
        assert "did not answer within" in answer["error"]["message"]

        await panel.subscribe()

        first, second = await told(home, panel)
        assert first["problem"] == "invalid_trigger"
        assert second["problem"] == "trigger_missing"

    async def test_no_normal_dashboard_to_show(
        self, home: Home, call: Call, panel: Panel
    ) -> None:
        await self.add(home, call)
        await self.open_without_a_problem(home, panel)

        await call(SCHEDULE, device_id=home.hall, dashboardId=None)

        assert await self.problem(home, panel) == "no_normal_dashboard"

    async def test_a_dashboard_that_is_broken(
        self,
        home: Home,
        call: Call,
        panel: Panel,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        other = await home.save("Other")
        await self.add(home, call, show={"dashboardId": other["id"]})
        await self.open_without_a_problem(home, panel)

        break_dashboard(home.studio, monkeypatch)

        assert await self.problem(home, panel) == "dashboard_broken"

    @pytest.mark.parametrize(
        ("changes", "problem"),
        [
            ({"status": "draft"}, "dashboard_draft"),
            ({"width": 296, "height": 128, "deviceId": None}, "display_size"),
            (None, "dashboard_unknown"),
        ],
    )
    async def test_a_dashboard_that_cannot_be_shown(
        self,
        home: Home,
        call: Call,
        panel: Panel,
        changes: dict[str, Any] | None,
        problem: str,
    ) -> None:
        other = await home.save("Other")
        await self.add(home, call, show={"dashboardId": other["id"]})
        await self.open_without_a_problem(home, panel)

        dashboards = home.studio.dashboards
        if changes is None:
            await dashboards.async_delete(other["id"])
        elif "status" in changes:
            await dashboards.async_update(other["id"], {**other, **changes})
        else:
            display = {**other["display"], **changes}
            await dashboards.async_update(other["id"], {**other, "display": display})

        assert await self.problem(home, panel) == problem

    async def test_nothing_is_checked_after_the_panel_was_closed(
        self, hass: HomeAssistant, home: Home, call: Call, panel: Panel
    ) -> None:
        event = er.EVENT_ENTITY_REGISTRY_UPDATED
        listeners = hass.bus.async_listeners()[event]
        await panel.subscribe()
        assert hass.bus.async_listeners()[event] == listeners + 1
        await panel.client.send_json_auto_id(
            {"type": "unsubscribe_events", "subscription": 1}
        )
        assert (await panel.client.receive_json())["success"]

        await self.add(home, call)

        assert await panel.newest() == []
        assert hass.bus.async_listeners()[event] == listeners
