"""
The entities of a dashboard file, and the user's own instead of them.

A file keeps the entities of whoever made it. Before an import, each is asked for once,
with everything that uses it, and so is each named slot of the file. A choice has to fit
all uses. The choices are applied to the file, so the dashboard starts with them.
"""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass, field
from typing import Any, Final

from .dashboard_files import DashboardFileError
from .entity_places import EntityPlaces
from .home_entities import HomeEntities
from .items import every_item
from .source_slots import SourceSlot
from .template_entities import TemplateEntities, TemplateReader
from .web_addresses import leaving_out

# The most different entities the user is asked for, and the characters of all templates
# that are read to find them. Nobody can judge more of them, and every one takes time to
# read. A larger file is imported with the entities it has.
MAX_ENTITIES: Final = 200
MAX_TEMPLATE_TEXT: Final = 512 * 1024


class _TooMany(Exception):  # noqa: N818  # not an error: it ends the walk
    """The file has more than the user can be asked for."""


class _Users:
    """
    The elements that use something.

    Names need not be unique, so each comes with the ids of the web addresses that
    leave the element out. Those that differ in neither are listed once.
    """

    def __init__(self) -> None:
        self._found: dict[tuple[str, tuple[str, ...]], None] = {}

    def add(self, item: dict[str, Any]) -> None:
        self._found[item["name"], leaving_out(item)] = None

    def report(self) -> list[dict[str, Any]]:
        return [
            {"name": name, "leftOutWith": list(addresses)}
            for name, addresses in self._found
        ]


@dataclass(slots=True)
class _Uses:
    """The elements with an entity, and the selectors it has to fit."""

    users: _Users = field(default_factory=_Users)
    configs: list[dict[str, Any]] = field(default_factory=list)


@dataclass(slots=True)
class _Template:
    entities: TemplateEntities
    users: _Users = field(default_factory=_Users)


class EntityQuestions:
    """What to ask about the entities of validated elements, and what the answers do."""

    def __init__(
        self,
        items: list[dict[str, Any]],
        slots: list[SourceSlot],
        places: EntityPlaces,
        home: HomeEntities,
    ) -> None:
        """Find the entities; the elements stay as they are."""
        self._places = places
        self._home = home
        self._slots = {slot.slot_id: slot for slot in slots}
        self._uses: dict[str, _Uses] = {}
        self._templates: dict[str, _Template] = {}
        self._reader = TemplateReader(home.domains)
        self._template_text = 0
        self._too_many = False
        # The names of the Inklets with a device, an area or the like.
        self._unclear_widgets = dict.fromkeys(
            item["name"] for item in every_item(items) if places.uses_other_things(item)
        )
        try:
            places.visit(items, self._note_entity, self._note_template)
        except _TooMany:
            self._too_many = True
            self._uses, self._templates, self._slots = {}, {}, {}

    def _use(self, entity_id: str, item: dict[str, Any]) -> _Uses:
        if entity_id not in self._uses and len(self._uses) == MAX_ENTITIES:
            raise _TooMany
        uses = self._uses.setdefault(entity_id, _Uses())
        uses.users.add(item)
        return uses

    def _note_entity(
        self, entity_id: str, config: dict[str, Any], item: dict[str, Any]
    ) -> str:
        uses = self._use(entity_id, item)
        if config and config not in uses.configs:
            uses.configs.append(config)
        return entity_id

    def _note_template(self, template: str, item: dict[str, Any]) -> str:
        if template not in self._templates:
            self._template_text += len(template)
            if self._template_text > MAX_TEMPLATE_TEXT:
                raise _TooMany
            self._templates[template] = _Template(self._reader.read(template))
        noted = self._templates[template]
        noted.users.add(item)
        for entity_id in noted.entities.found:
            self._use(entity_id, item)
        return template

    def report(self) -> dict[str, Any]:
        """
        Return what the panel asks.

        `offers` lists the entities each selector offers. The `fits` of a question are
        places in that list, and a choice has to be in all of them. Without one, every
        entity fits, but for an `unknownFilter`: then nobody can tell what does.

        With `tooMany` nothing is asked, and the file keeps its entities.
        """
        offers = _Offers(self._home)
        entities = [
            {
                "id": entity_id,
                "exists": self._home.exists(entity_id),
                "usedBy": uses.users.report(),
                **offers.fitting(uses.configs),
            }
            for entity_id, uses in self._uses.items()
        ]
        slots = [
            {
                "id": slot.slot_id,
                "label": slot.label,
                "max": slot.limit,
                "usedBy": list(dict.fromkeys(use.item_name for use in slot.uses)),
                **offers.fitting([use.config for use in slot.uses]),
            }
            for slot in self._slots.values()
        ]
        templates = [
            {
                "template": template,
                "usedBy": noted.users.report(),
                "entities": noted.entities.found,
                "unclear": noted.entities.unclear,
            }
            for template, noted in self._templates.items()
            if noted.entities.found or noted.entities.unclear
        ]
        return {
            "entities": sorted(entities, key=_exists),
            "slots": slots,
            "templates": templates,
            "offers": offers.lists,
            "unclearWidgets": list(self._unclear_widgets),
            "tooMany": self._too_many,
        }

    def applied(
        self,
        items: list[dict[str, Any]],
        entities: dict[str, str],
        slots: dict[str, list[str]],
    ) -> list[dict[str, Any]]:
        """
        Return the elements with the chosen entities, or refuse all choices.

        Everything is replaced at the same time, so two entities can change places.
        """
        self._check(entities, slots)
        result = deepcopy(items)

        def replace_in_template(template: str, _item: dict[str, Any]) -> str:
            read = self._templates[template].entities
            if not entities.keys() & set(read.found):
                return template
            return read.replaced(entities)

        self._places.visit(
            result,
            lambda entity_id, _config, _item: entities.get(entity_id, entity_id),
            replace_in_template,
        )
        for slot_id, chosen in slots.items():
            _fill(result, self._slots[slot_id], chosen)
        return result

    def _check(self, entities: dict[str, str], slots: dict[str, list[str]]) -> None:
        known_entities = entities.keys() <= self._uses.keys()
        if not known_entities or not slots.keys() <= self._slots.keys():
            raise DashboardFileError(
                "choice_not_in_file",
                "The file does not have an entity that was replaced; import it again",
            )
        for entity_id, chosen in entities.items():
            if chosen != entity_id:
                self._check_fits(chosen, self._uses[entity_id].configs)
        for slot_id, chosen_ids in slots.items():
            slot = self._slots[slot_id]
            if len(chosen_ids) > slot.limit:
                raise DashboardFileError(
                    "too_many_choices",
                    f"{slot.label} takes at most {slot.limit} entities",
                )
            for chosen in chosen_ids:
                self._check_fits(chosen, [use.config for use in slot.uses])

    def _check_fits(self, chosen: str, configs: list[dict[str, Any]]) -> None:
        if not self._home.exists(chosen):
            raise DashboardFileError(
                "entity_not_here", f"Home Assistant has no entity {chosen}"
            )
        if any(chosen not in (self._home.offered(one) or ()) for one in configs):
            raise DashboardFileError(
                "entity_does_not_fit", f"{chosen} does not fit everything that uses it"
            )


class _Offers:
    """The lists of entities several questions share."""

    def __init__(self, home: HomeEntities) -> None:
        self._home = home
        self._places: dict[frozenset[str], int] = {}

    def fitting(self, configs: list[dict[str, Any]]) -> dict[str, Any]:
        """Return the places of the lists for some selectors, or that one is unknown."""
        offered = [self._home.offered(config) for config in configs]
        known = [one for one in offered if one is not None]
        if len(known) < len(offered):
            return {"fits": [], "unknownFilter": True}
        places = {
            self._places.setdefault(one, len(self._places))
            for one in known
            if one != self._home.entity_ids
        }
        return {"fits": sorted(places), "unknownFilter": False}

    @property
    def lists(self) -> list[list[str]]:
        return [sorted(offered) for offered in self._places]


def _exists(entry: dict[str, Any]) -> bool:
    return bool(entry["exists"])


def _fill(items: list[dict[str, Any]], slot: SourceSlot, chosen: list[str]) -> None:
    """Put the chosen entities in every source of a slot."""
    widgets = {
        item["id"]: item["widget"]
        for item in every_item(items)
        if item["kind"] == "widget"
    }
    for use in slot.uses:
        widgets[use.item_id]["sources"][use.source_key] = [
            {"id": entity_id} for entity_id in chosen
        ]
