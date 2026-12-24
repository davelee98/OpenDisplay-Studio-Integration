import { refusal } from "./dev-refusal";
import { allItems } from "./tree";
import { leavingOut } from "./dev-web-addresses";
import type {
  ElementUse,
  EntityQuestion,
  EntityQuestions,
  ImportChoices,
  SlotQuestion,
  StudioItem,
  WidgetPick,
} from "./types";

/**
 * The harness's stand-in for `entity_choices.py`. Both pass the cases of
 * `tests/fixtures/entity_choices.json`. How a template is read is much simpler here, and of
 * a selector only the domain counts: the tests of the backend cover the rest.
 */

/** The most different entities the backend asks for; `entity_choices.py` has it. */
export const MAX_ENTITIES = 200;

export interface MockSource {
  key: string;
  selector: Record<string, unknown>;
  max: number;
}

/** A slot as a file has it. */
export interface RawSlot {
  id: string;
  label: string;
  fills: Array<{ item: string; source: string }>;
}

interface MockHome {
  sources: Record<string, MockSource[]>;
  entities: string[];
}

interface EntitySelector {
  multiple?: boolean;
  filter?: { domain?: string | string[] };
}

type Chosen = ImportChoices["entities"];
type Filled = ImportChoices["slots"];

const NUMBERS = ["sensor", "input_number", "number", "counter"];
const PICTURES = ["camera", "image"];
const NAMED_AS_TEXT =
  /\b(?:states|state_attr|is_state|has_value)\(\s*(['"])([a-z0-9_]+\.[a-z0-9_]+)\1\s*[,)]/g;
const NAMED_AS_PATH = /\bstates\.([a-z0-9_]+\.[a-z0-9_]+)/g;
const MADE_UP = /['"][a-z_]+\.['"]\s*~/;

const domainOf = (entityId: string): string => entityId.split(".")[0];

const entitySelector = (source: MockSource): EntitySelector | undefined =>
  source.selector.entity as EntitySelector | undefined;

/** Selectors of the built-in widgets that choose nothing of a home. */
const SAME_IN_EVERY_HOME = ["boolean", "number", "select", "text"];

/** What the harness knows of a selector for entities; the backend knows more. */
const hasUnknownFilter = (source: MockSource): boolean =>
  Object.keys(entitySelector(source)?.filter ?? {}).some(
    (key) => key !== "domain"
  );

/** Whether a widget has a device, an area or the like in a source. */
const usesOtherThings = (item: StudioItem, home: MockHome): boolean =>
  item.kind === "widget" &&
  (home.sources[item.widget.type] ?? []).some(
    ({ key, selector }) =>
      (item.widget.sources[key]?.length ?? 0) > 0 &&
      !("entity" in selector) &&
      !SAME_IN_EVERY_HOME.some((kind) => kind in selector)
  );

const useBy = (item: StudioItem): ElementUse => ({
  name: item.name,
  leftOutWith: leavingOut(item),
});

/** The uses with one more, unless it says the same as another. */
const withUse = (uses: ElementUse[], use: ElementUse): ElementUse[] => {
  const same = JSON.stringify(use);
  return uses.some((other) => JSON.stringify(other) === same)
    ? uses
    : [...uses, use];
};

/** The domains a selector is for; none when it takes any entity. */
const domainsOf = (source: MockSource): string[] =>
  [entitySelector(source)?.filter?.domain ?? []].flat();

const entitiesIn = (template: string): string[] => {
  const texts = [...template.matchAll(NAMED_AS_TEXT)].map((match) => match[2]);
  const paths = [...template.matchAll(NAMED_AS_PATH)].map((match) => match[1]);
  return [...new Set([...texts, ...paths])];
};

const templateWith = (template: string, chosen: Chosen): string =>
  template
    .replace(NAMED_AS_TEXT, (found: string, _quote: string, id: string) =>
      found.replace(id, chosen[id] ?? id)
    )
    .replace(
      NAMED_AS_PATH,
      (_found: string, id: string) => `states.${chosen[id] ?? id}`
    );

type Visit = (
  entityId: string,
  domains: string[],
  unknownFilter?: boolean
) => string;

const picksWith = (
  picks: WidgetPick[],
  source: MockSource | undefined,
  visit: Visit
): WidgetPick[] =>
  source && entitySelector(source)
    ? picks.map((pick) => ({
        ...pick,
        id: visit(pick.id, domainsOf(source), hasUnknownFilter(source)),
      }))
    : picks;

/** An element with what `visit` makes of each entity in its fields. */
const visited = (
  item: StudioItem,
  visit: Visit,
  home: MockHome
): StudioItem => {
  if (item.kind === "container") return item;
  if (item.kind === "widget") {
    const known = home.sources[item.widget.type] ?? [];
    const sources = Object.fromEntries(
      Object.entries(item.widget.sources).map(([key, picks]) => {
        const source = known.find((entry) => entry.key === key);
        return [key, picksWith(picks, source, visit)];
      })
    );
    return { ...item, widget: { ...item.widget, sources } };
  }
  const { primitive } = item;
  if (primitive.type === "plot") {
    const series = primitive.data as Array<Record<string, unknown>>;
    const data = series.map((line) => ({
      ...line,
      entity: visit(String(line.entity), NUMBERS),
    }));
    return { ...item, primitive: { ...primitive, data } } as StudioItem;
  }
  if (
    primitive.type === "dlimg" &&
    PICTURES.includes(domainOf(primitive.url))
  ) {
    const url = visit(primitive.url, PICTURES);
    return { ...item, primitive: { ...primitive, url } };
  }
  return item;
};

const withPlaceIn = (offers: string[][], offered: string[]): number => {
  const same = JSON.stringify(offered);
  const place = offers.findIndex((other) => JSON.stringify(other) === same);
  return place === -1 ? offers.push(offered) - 1 : place;
};

/** What the backend asks about validated elements and the slots of their file. */
export const askedEntities = (
  items: StudioItem[],
  slots: RawSlot[],
  home: MockHome
): EntityQuestions => {
  const offers: string[][] = [];
  const found = new Map<string, EntityQuestion>();
  const templates: EntityQuestions["templates"] = [];
  const placesFor = (domains: string[]): number[] => {
    if (domains.length === 0) return [];
    const offered = home.entities
      .filter((id) => domains.includes(domainOf(id)))
      .sort();
    return [withPlaceIn(offers, offered)];
  };
  const note = (
    id: string,
    item: StudioItem,
    places: number[],
    unknownFilter = false
  ): void => {
    const entry = found.get(id) ?? {
      id,
      exists: home.entities.includes(id),
      usedBy: [],
      fits: [],
      unknownFilter: false,
    };
    entry.usedBy = withUse(entry.usedBy, useBy(item));
    entry.fits = [...new Set([...entry.fits, ...places])].sort();
    entry.unknownFilter ||= unknownFilter;
    found.set(id, entry);
  };
  for (const item of allItems(items)) {
    for (const template of Object.values(item.expressions ?? {})) {
      const entities = entitiesIn(template);
      entities.forEach((id) => note(id, item, []));
      const unclear = MADE_UP.test(template);
      const known = templates.find((entry) => entry.template === template);
      if (known) known.usedBy = withUse(known.usedBy, useBy(item));
      else if (unclear || entities.length > 0) {
        templates.push({ template, usedBy: [useBy(item)], entities, unclear });
      }
    }
    visited(
      item,
      (id, domains, unknownFilter) => {
        note(id, item, placesFor(domains), unknownFilter);
        return id;
      },
      home
    );
  }
  const entities = [...found.values()].sort(
    (a, b) => Number(a.exists) - Number(b.exists)
  );
  const names = new Map(allItems(items).map((item) => [item.id, item]));
  const askedSlots = slots.map(({ id, label, fills }) => {
    const uses = fills.flatMap(({ item: itemId, source: key }) => {
      const item = names.get(itemId);
      if (item?.kind !== "widget") return [];
      const source = home.sources[item.widget.type]?.find(
        (entry) => entry.key === key
      );
      return source ? [{ name: item.name, source }] : [];
    });
    const limits = uses.map(({ source }) =>
      "multiple" in (entitySelector(source) ?? {}) ? source.max : 1
    );
    return {
      id,
      label,
      max: Math.min(...limits),
      usedBy: uses.map(({ name }) => name),
      fits: [
        ...new Set(uses.flatMap(({ source }) => placesFor(domainsOf(source)))),
      ],
      unknownFilter: uses.some(({ source }) => hasUnknownFilter(source)),
    };
  });
  const unclearWidgets = [
    ...new Set(
      allItems(items)
        .filter((item) => usesOtherThings(item, home))
        .map(({ name }) => name)
    ),
  ];
  const nothing = { entities: [], slots: [], templates: [], offers: [] };
  if (found.size > MAX_ENTITIES) {
    return { ...nothing, unclearWidgets, tooMany: true };
  }
  return {
    entities,
    slots: askedSlots,
    templates,
    offers,
    unclearWidgets,
    tooMany: false,
  };
};

/** Refuses the choices the backend refuses. */
export const checkedChoices = (
  asked: EntityQuestions,
  chosen: Chosen,
  filled: Filled,
  here: string[]
): void => {
  const check = (
    { fits, unknownFilter }: EntityQuestion | SlotQuestion,
    id: string
  ): void => {
    if (!here.includes(id)) {
      throw refusal("entity_not_here", "Home Assistant has no such entity");
    }
    if (
      unknownFilter ||
      !fits.every((place) => asked.offers[place].includes(id))
    ) {
      throw refusal("entity_does_not_fit", "The entity does not fit");
    }
  };
  const questionFor = <T extends { id: string }>(from: T[], id: string): T => {
    const question = from.find((entry) => entry.id === id);
    if (question) return question;
    throw refusal("choice_not_in_file", "The file does not have this");
  };
  for (const [id, own] of Object.entries(chosen)) {
    check(questionFor(asked.entities, id), own);
  }
  for (const [id, own] of Object.entries(filled)) {
    const slot = questionFor(asked.slots, id);
    if (own.length > slot.max) {
      throw refusal("too_many_choices", "The slot takes fewer entities");
    }
    own.forEach((entity) => check(slot, entity));
  }
};

/** The elements with the entities the user chose, all replaced at the same time. */
export const withChosenEntities = (
  items: StudioItem[],
  slots: RawSlot[],
  chosen: Chosen,
  filled: Filled,
  home: MockHome
): StudioItem[] => {
  const apply = (item: StudioItem): StudioItem => {
    if (item.kind === "container") {
      return withTemplates({ ...item, children: item.children.map(apply) });
    }
    const next = visited(item, (id) => chosen[id] ?? id, home);
    if (next.kind !== "widget") return withTemplates(next);
    const sources = { ...next.widget.sources };
    for (const { id, fills } of slots) {
      const own = filled[id] ?? [];
      for (const { source } of fills.filter((use) => use.item === item.id)) {
        sources[source] = own.map((entity) => ({ id: entity }));
      }
    }
    return withTemplates({ ...next, widget: { ...next.widget, sources } });
  };
  const withTemplates = (item: StudioItem): StudioItem => {
    if (!item.expressions) return item;
    const expressions = Object.fromEntries(
      Object.entries(item.expressions).map(([key, template]) => [
        key,
        templateWith(template, chosen),
      ])
    );
    return { ...item, expressions };
  };
  return items.map(apply);
};
