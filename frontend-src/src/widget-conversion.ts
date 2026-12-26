/**
 * An Inklet becomes the elements that it draws now. The backend makes the group; this module
 * asks the user about it, says why there is none, and puts it in the dashboard.
 */

import { codeFrom, isUnanswered, messageFrom } from "./error-message";
import { VISIBLE_KEY } from "./expressions";
import { strings } from "./strings";
import { allItems, isContainer } from "./tree";
import type {
  ContainerItem,
  PrimitiveDefinition,
  PrimitiveItem,
  StudioItem,
} from "./types";

/** From here on the list of the elements is too long to be read in one look. */
const MANY_ELEMENTS = 50;
/** So many lines that go on from each other are a curve and not a corner or a frame. */
const LINES_OF_CURVE = 10;

const hasType = (
  { primitive }: PrimitiveItem,
  type: PrimitiveItem["primitive"]["type"]
): boolean => primitive.type === type;

/** Whether lines go on where the one before them ends. The marks of a scale never do. */
const hasCurve = (elements: PrimitiveItem[]): boolean => {
  const lines = elements.flatMap(({ primitive }) =>
    primitive.type === "line" ? [primitive] : []
  );
  const joined = lines.filter((line, index) => {
    const before = lines[index - 1];
    return (
      before !== undefined &&
      before.x_end === line.x_start &&
      before.y_end === line.y_start
    );
  });
  return joined.length >= LINES_OF_CURVE;
};

/** What the user is asked before the group takes the place of the Inklet. */
export const conversionQuestion = (
  group: ContainerItem
): { heading: string; body: string } => {
  const text = strings.conversion;
  const elements = allItems(group.children).filter(
    (item) => item.kind === "primitive"
  );
  const count = elements.length;
  const isLongCurve = count > MANY_ELEMENTS && hasCurve(elements);
  const hasImage = elements.some((item) => hasType(item, "dlimg"));
  const sentences = [
    text.becomes(count),
    hasImage ? text.valuesWithImage : text.values,
    ...(isLongCurve ? [text.curve] : []),
    ...(group.expressions?.[VISIBLE_KEY] ? [text.keepsTemplate] : []),
    text.canUndo,
  ];
  return { heading: text.title(group.name), body: sentences.join(" ") };
};

/** The values the backend sends for the sentence, which the panel writes in its language. */
const detailsOf = (error: unknown): Map<string, string> => {
  if (typeof error !== "object" || error === null) return new Map();
  const details: unknown = Reflect.get(error, "translation_placeholders");
  if (typeof details !== "object" || details === null) return new Map();
  return new Map(
    Object.entries(details).map(([key, value]) => [key, String(value)])
  );
};

/** Why an element of the Inklet cannot be stored, or nothing for a reason that is new. */
const notStorable = (
  details: Map<string, string>,
  primitives: PrimitiveDefinition[]
): string | undefined => {
  const text = strings.conversion.reasons;
  const value = (key: string): string => details.get(key) ?? "";
  const definition = primitives.find(({ type }) => type === value("element"));
  const type = definition?.name ?? value("element");
  const key = value("field");
  const field =
    definition?.fields.find((candidate) => candidate.key === key)?.label ?? key;
  switch (details.get("reason")) {
    case "out_of_range":
      return text.outOfRange(
        type,
        field,
        value("value"),
        value("minimum"),
        value("maximum")
      );
    case "invalid_field":
      return text.invalidField(type, field);
    case "unknown_type":
      return text.unknownType(type);
    case "looks_different":
      return type ? text.elementLooksDifferent(type) : text.looksDifferent;
    case "cannot_be_drawn":
      return text.cannotBeDrawn(type);
    case "live_data":
      return text.liveData;
    case "template":
      return text.template;
    case "too_deep":
      return text.tooDeep(value("maximum"));
    case "other_layout":
      return text.otherLayout;
    case "invalid_dashboard":
      return text.invalidDashboard;
    default:
      return undefined;
  }
};

const ENTITY_ID = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/** The sources that are gone and have a name the user knows; not the id of a device. */
const knownSources = (sources: string): string =>
  sources
    .split(", ")
    .filter((source) => ENTITY_ID.test(source))
    .join(", ");

const missingSources = (name: string, sources: string | undefined): string => {
  const text = strings.conversion;
  if (sources === undefined) return text.sourcesMissing(name);
  const known = knownSources(sources);
  return known ? text.sourcesGone(name, known) : text.oneSourceGone(name);
};

/** Why the Inklet stays as it is, in the language of the user. */
export const conversionFailure = (
  error: unknown,
  name: string,
  primitives: PrimitiveDefinition[]
): string => {
  const text = strings.conversion;
  if (isUnanswered(error)) return text.noAnswer(name);
  const details = detailsOf(error);
  const value = (key: string): string => details.get(key) ?? "";
  const other = (): string => messageFrom(error, text.failed(name));
  switch (codeFrom(error)) {
    case "sources_missing":
      return missingSources(name, details.get("sources"));
    case "nothing_to_convert":
      return text.nothing(name);
    case "too_many_elements":
      return text.tooMany(name, value("count"), value("room"));
    case "too_slow":
      return text.tooSlow(name, value("seconds"));
    case "cannot_be_stored": {
      const reason = notStorable(details, primitives);
      return reason ? text.notStorable(name, reason) : other();
    }
    default:
      return other();
  }
};

/** Puts the group in the place of the Inklet that has the same id. */
export const replaceWithGroup = (
  items: StudioItem[],
  group: ContainerItem
): void => {
  const index = items.findIndex(({ id }) => id === group.id);
  if (index >= 0) {
    items[index] = group;
    return;
  }
  for (const item of items) {
    if (isContainer(item)) replaceWithGroup(item.children, group);
  }
};
