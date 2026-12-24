import { refusal } from "./dev-refusal";
import { allItems } from "./tree";
import type {
  EntityQuestion,
  EntityQuestions,
  ImportChoices,
  StudioItem,
  WidgetPick,
} from "./types";

/**
 * The harness's stand-in for `entity_choices.py`. Both pass the cases of
 * `tests/fixtures/entity_choices.json`. How a template is read is much simpler here, and of
 * a selector only the domain counts: the tests of the backend cover the rest.
 */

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

type Visit = (entityId: string, domains: string[]) => string;

const picksWith = (
  picks: WidgetPick[],
  source: MockSource | undefined,
  visit: Visit
): WidgetPick[] =>
  source && entitySelector(source)
    ? picks.map((pick) => ({ ...pick, id: visit(pick.id, domainsOf(source)) }))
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
  const note = (id: string, name: string, places: number[]): void => {
    const exists = home.entities.includes(id);
    const entry = found.get(id) ?? { id, exists, usedBy: [], fits: [] };
    entry.usedBy = [...new Set([...entry.usedBy, name])];
    entry.fits = [...new Set([...entry.fits, ...places])].sort();
    found.set(id, entry);
  };
  for (const item of allItems(items)) {
    for (const template of Object.values(item.expressions ?? {})) {
      const entities = entitiesIn(template);
      entities.forEach((id) => note(id, item.name, []));
      const unclear = MADE_UP.test(template);
      const known = templates.find((entry) => entry.template === template);
      if (known) known.usedBy.push(item.name);
      else if (unclear || entities.length > 0) {
        templates.push({ template, usedBy: [item.name], entities, unclear });
      }
    }
    visited(
      item,
      (id, domains) => {
        note(id, item.name, placesFor(domains));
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
    };
  });
  return { entities, slots: askedSlots, templates, offers };
};

/** Refuses the choices the backend refuses. */
export const checkedChoices = (
  asked: EntityQuestions,
  chosen: Chosen,
  filled: Filled,
  here: string[]
): void => {
  const check = (fits: number[], id: string): void => {
    if (!here.includes(id)) {
      throw refusal("entity_not_here", "Home Assistant has no such entity");
    }
    if (!fits.every((place) => asked.offers[place].includes(id))) {
      throw refusal("entity_does_not_fit", "The entity does not fit");
    }
  };
  const questionFor = <T extends { id: string }>(from: T[], id: string): T => {
    const question = from.find((entry) => entry.id === id);
    if (question) return question;
    throw refusal("choice_not_in_file", "The file does not have this");
  };
  for (const [id, own] of Object.entries(chosen)) {
    check(questionFor(asked.entities, id).fits, own);
  }
  for (const [id, own] of Object.entries(filled)) {
    const slot = questionFor(asked.slots, id);
    if (own.length > slot.max) {
      throw refusal("too_many_choices", "The slot takes fewer entities");
    }
    own.forEach((entity) => check(slot.fits, entity));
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
