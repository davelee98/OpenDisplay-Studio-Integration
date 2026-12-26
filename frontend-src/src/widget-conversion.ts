/**
 * An Inklet becomes the elements that it draws now. The backend makes the group; this module
 * asks the user about it, says why there is none, and puts it in the dashboard.
 */

import { codeFrom, messageFrom } from "./error-message";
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

const hasType = (
  { primitive }: PrimitiveItem,
  type: PrimitiveItem["primitive"]["type"]
): boolean => primitive.type === type;

/** What the user is asked before the group takes the place of the Inklet. */
export const conversionQuestion = (
  group: ContainerItem
): { heading: string; body: string } => {
  const text = strings.conversion;
  const elements = allItems(group.children).filter(
    (item) => item.kind === "primitive"
  );
  const count = elements.length;
  const lines = elements.filter((item) => hasType(item, "line")).length;
  const isCurve = count > MANY_ELEMENTS && lines * 2 > count;
  const hasImage = elements.some((item) => hasType(item, "dlimg"));
  const sentences = [
    text.becomes(count),
    hasImage ? text.valuesWithImage : text.values,
    ...(isCurve ? [text.curve] : []),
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

/** Why the Inklet stays as it is, in the language of the user. */
export const conversionFailure = (
  error: unknown,
  name: string,
  primitives: PrimitiveDefinition[]
): string => {
  const text = strings.conversion;
  const details = detailsOf(error);
  const value = (key: string): string => details.get(key) ?? "";
  const other = (): string => messageFrom(error, text.failed(name));
  switch (codeFrom(error)) {
    case "sources_missing":
      return details.has("sources")
        ? text.sourcesGone(name, value("sources"))
        : text.sourcesMissing(name);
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
