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

# The most different entities a file may have, and the characters of all its templates.
# Nobody can judge more of them, and every one takes time to read.
MAX_ENTITIES: Final = 200
MAX_TEMPLATE_TEXT: Final = 512 * 1024


@dataclass(slots=True)
class _Uses:
    """The names of the elements with an entity, and the selectors it has to fit."""

    names: dict[str, None] = field(default_factory=dict)
    configs: list[dict[str, Any]] = field(default_factory=list)


@dataclass(slots=True)
class _Template:
    entities: TemplateEntities
    names: dict[str, None] = field(default_factory=dict)


def _too_many() -> DashboardFileError:
    return DashboardFileError(
        "too_many_entities",
        f"The file has more than {MAX_ENTITIES} entities or too many templates",
    )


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
        places.visit(items, self._note_entity, self._note_template)

    def _use(self, entity_id: str, name: str) -> _Uses:
        if entity_id not in self._uses and len(self._uses) == MAX_ENTITIES:
            raise _too_many()
        uses = self._uses.setdefault(entity_id, _Uses())
        uses.names[name] = None
        return uses

    def _note_entity(self, entity_id: str, config: dict[str, Any], name: str) -> str:
        uses = self._use(entity_id, name)
        if config and config not in uses.configs:
            uses.configs.append(config)
        return entity_id

    def _note_template(self, template: str, name: str) -> str:
        if template not in self._templates:
            self._template_text += len(template)
            if self._template_text > MAX_TEMPLATE_TEXT:
                raise _too_many()
            self._templates[template] = _Template(self._reader.read(template))
        noted = self._templates[template]
        noted.names[name] = None
        for entity_id in noted.entities.found:
            self._use(entity_id, name)
        return template

    def report(self) -> dict[str, Any]:
        """
        Return what the panel asks.

        `offers` lists the entities each selector offers. The `fits` of a question are
        places in that list, and a choice has to be in all of them. Without one, every
        entity fits.
        """
        offers = _Offers(self._home)
        entities = [
            {
                "id": entity_id,
                "exists": self._home.exists(entity_id),
                "usedBy": list(uses.names),
                "fits": offers.places(uses.configs),
            }
            for entity_id, uses in self._uses.items()
        ]
        slots = [
            {
                "id": slot.slot_id,
                "label": slot.label,
                "max": slot.limit,
                "usedBy": list(dict.fromkeys(use.item_name for use in slot.uses)),
                "fits": offers.places([use.config for use in slot.uses]),
            }
            for slot in self._slots.values()
        ]
        templates = [
            {
                "template": template,
                "usedBy": list(noted.names),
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

        def replace_in_template(template: str, _name: str) -> str:
            read = self._templates[template].entities
            if not entities.keys() & set(read.found):
                return template
            return read.replaced(entities)

        self._places.visit(
            result,
            lambda entity_id, _config, _name: entities.get(entity_id, entity_id),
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
        if any(chosen not in self._home.offered(config) for config in configs):
            raise DashboardFileError(
                "entity_does_not_fit", f"{chosen} does not fit everything that uses it"
            )


class _Offers:
    """The lists of entities several questions share."""

    def __init__(self, home: HomeEntities) -> None:
        self._home = home
        self._places: dict[frozenset[str], int] = {}

    def places(self, configs: list[dict[str, Any]]) -> list[int]:
        """Return the places of the lists for some selectors, each once."""
        offered = {self._home.offered(config) for config in configs}
        return sorted(
            self._places.setdefault(one, len(self._places))
            for one in offered - {self._home.entity_ids}
        )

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
