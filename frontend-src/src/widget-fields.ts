import { PALETTE_COLORS } from "./display-profiles";
import { ACCENT } from "./palettes";
import { strings } from "./strings";
import { withOffsets } from "./tree";
import type {
  Dashboard,
  WidgetItem,
  StudioItem,
  PaletteId,
  WidgetOptionSection,
  PrimitiveField,
  WidgetDefinition,
  WidgetFieldDefinition,
  WidgetOptions,
  WidgetPick,
  WidgetSourceDefinition,
  WidgetValue,
} from "./types";

const COLOR_SELECTOR = "opendisplay_color";
const RANGES_SELECTOR = "opendisplay_ranges";
const FONT_SELECTOR = "opendisplay_font";
const ATTRIBUTE_SELECTOR = "attribute";
const STATE_SELECTOR = "state";
/** Attributes that the backend refuses to show, and others that say nothing on a picture. */
const HIDDEN_ATTRIBUTES = [
  "access_token",
  "entity_picture",
  "entity_picture_local",
  "friendly_name",
  "icon",
  "supported_features",
  "unit_of_measurement",
];

/** Whether a field chooses one of the attributes of the entity that is picked. */
const choosesAttribute = ({ selector }: WidgetFieldDefinition): boolean =>
  ATTRIBUTE_SELECTOR in selector;

/**
 * What a list of attributes or states reads from the pick: the entity they belong to. The list
 * of states has the values of the attribute when the pick shows one instead of its state.
 */
export const pickContext = (
  field: WidgetFieldDefinition,
  pick: WidgetPick | undefined
): Record<string, string> | undefined => {
  if (!pick) return undefined;
  if (choosesAttribute(field)) return { filter_entity: "id" };
  if (!(STATE_SELECTOR in field.selector)) return undefined;
  return pick.attribute
    ? { filter_entity: "id", filter_attribute: "attribute" }
    : { filter_entity: "id" };
};

/**
 * A field's selector as `ha-form` understands it: the palette colour picker is ours,
 * so it becomes a plain select of the colours the display can show. The list of
 * attributes leaves out those that make no sense on a picture.
 */
export const formSelector = (
  selector: Record<string, unknown>,
  palette: PaletteId
): Record<string, unknown> => {
  if (ATTRIBUTE_SELECTOR in selector) {
    const raw = selector[ATTRIBUTE_SELECTOR];
    const config = isRecord(raw) ? raw : {};
    const hidden: unknown = config.hide_attributes;
    return {
      attribute: {
        ...config,
        hide_attributes: [
          ...HIDDEN_ATTRIBUTES,
          ...(Array.isArray(hidden) ? hidden : []),
        ],
      },
    };
  }
  if (!(COLOR_SELECTOR in selector)) return selector;
  return { select: { options: [...PALETTE_COLORS[palette], ACCENT] } };
};

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** The options of a `select` selector: plain values, or `{ value, label }` pairs. */
const selectOptions = (
  config: Record<string, unknown>
): { options: string[]; labels: Record<string, string> } => {
  const raw = Array.isArray(config.options) ? config.options : [];
  const labels: Record<string, string> = {};
  const options = raw.flatMap((entry: unknown) => {
    if (typeof entry === "string") return [entry];
    if (!isRecord(entry) || typeof entry.value !== "string") return [];
    if (typeof entry.label === "string") labels[entry.value] = entry.label;
    return [entry.value];
  });
  return { options, labels };
};

const numberLimit = (value: unknown): number | undefined =>
  typeof value === "number" ? value : undefined;

/**
 * A widget field described like a field of a primitive, so a widget is edited with the same
 * controls. Fields that need Home Assistant's own pickers (entities, devices, areas) have
 * no such description and keep `ha-form`.
 */
export const widgetFieldAsPrimitive = (
  field: WidgetFieldDefinition
): PrimitiveField | undefined => {
  const base = {
    key: field.key,
    label: field.label,
    section: "appearance" as const,
    default: field.default ?? undefined,
    optional: field.optional ? true : undefined,
    placeholder: field.optional ? strings.common.auto : undefined,
  };
  const { selector } = field;
  if ("boolean" in selector) return { ...base, shape: "boolean" };
  if (COLOR_SELECTOR in selector) {
    // An optional color may be left unset, which the widget reads as automatic.
    return field.optional
      ? {
          ...base,
          shape: "color",
          nullable: true,
          emptyLabel: strings.common.auto,
        }
      : { ...base, shape: "color" };
  }
  if (FONT_SELECTOR in selector) return { ...base, shape: "font" };
  const ranges = selector[RANGES_SELECTOR];
  if (isRecord(ranges)) {
    return { ...base, shape: "ranges", max: numberLimit(ranges.max) };
  }
  const number = selector.number;
  if (isRecord(number)) {
    return {
      ...base,
      shape: "number",
      min: numberLimit(number.min),
      max: numberLimit(number.max),
      // `step: any` is how a selector asks for a fraction.
      decimal: number.step === "any" ? true : undefined,
      unit:
        typeof number.unit_of_measurement === "string"
          ? number.unit_of_measurement
          : undefined,
    };
  }
  const select = selector.select;
  if (isRecord(select) && select.multiple !== true) {
    const { options, labels } = selectOptions(select);
    return { ...base, shape: "enum", options, optionLabels: labels };
  }
  const text = selector.text;
  if (isRecord(text)) {
    return { ...base, shape: text.multiline === true ? "text" : "string" };
  }
  return undefined;
};

const isWidgetValue = (value: unknown): value is WidgetValue =>
  typeof value === "string" ||
  typeof value === "number" ||
  typeof value === "boolean" ||
  // A list of ids, or a list of colored ranges.
  Array.isArray(value);

/** The value a new widget starts with for a field: its default, else a neutral one. */
export const fieldDefault = (
  field: WidgetFieldDefinition
): WidgetValue | null => {
  if (field.default !== undefined) return field.default;
  if (field.optional) return null;
  if ("boolean" in field.selector) return false;
  if ("number" in field.selector) return 0;
  return "";
};

export const optionDefaults = (definition: WidgetDefinition): WidgetOptions =>
  Object.fromEntries(
    definition.options
      .flatMap((section) => section.fields)
      .map((field) => [field.key, fieldDefault(field)])
  );

/** What `ha-form` reported for the options, kept to the options the widget declares. */
export const optionsFromForm = (
  values: Record<string, unknown>,
  definition: WidgetDefinition
): WidgetOptions => {
  const known = new Set(
    definition.options.flatMap((section) =>
      section.fields.map((field) => field.key)
    )
  );
  return Object.fromEntries(
    Object.entries(values).filter(
      (entry): entry is [string, WidgetValue] =>
        known.has(entry[0]) && isWidgetValue(entry[1])
    )
  );
};

/** A source picks several things when its selector says `multiple`, otherwise one. */
export const isMultiple = (source: WidgetSourceDefinition): boolean =>
  Object.values(source.selector).some(
    (config) =>
      typeof config === "object" && config !== null && "multiple" in config
  );

export const idsFromPicks = (
  source: WidgetSourceDefinition,
  picks: WidgetPick[]
): string | string[] => {
  const ids = picks.map((pick) => pick.id);
  return isMultiple(source) ? ids : (ids[0] ?? "");
};

/**
 * The picks for the ids the user chose. A thing that stays picked keeps its
 * per-source fields (label, colour); the order is the order of the ids. One thing that takes
 * the place of another takes its fields too: they say what the place is for. Only an attribute
 * belongs to the entity that was there.
 */
export const picksFromIds = (
  source: WidgetSourceDefinition,
  previous: WidgetPick[],
  chosen: unknown
): WidgetPick[] => {
  const ids = (Array.isArray(chosen) ? chosen : [chosen]).filter(
    (id): id is string => typeof id === "string" && id !== ""
  );
  const changed = previous.filter((pick, index) => pick.id !== ids[index]);
  const replaced =
    ids.length === previous.length && changed.length === 1
      ? changed[0]
      : undefined;
  const attributes = source.perSource
    .filter(choosesAttribute)
    .map((field) => field.key);
  const kept = Object.fromEntries(
    Object.entries(replaced ?? {}).filter(([key]) => !attributes.includes(key))
  );
  return ids.map(
    (id) => previous.find((pick) => pick.id === id) ?? { ...kept, id }
  );
};

/** Replaces one per-source field of one pick; an empty text clears the field. */
export const withPickFields = (
  picks: WidgetPick[],
  pickId: string,
  values: Record<string, unknown>,
  source: WidgetSourceDefinition
): WidgetPick[] => {
  const fieldKeys = new Set(source.perSource.map((field) => field.key));
  return picks.map((pick) => {
    if (pick.id !== pickId) return pick;
    const next: WidgetPick = { id: pick.id };
    const merged = { ...pick, ...values };
    for (const key of fieldKeys) {
      const value = merged[key];
      if (
        (typeof value === "string" && value !== "") ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        next[key] = value;
      }
    }
    return next;
  });
};

/**
 * The keys of the options that matter with these values; the others keep their values but are
 * not shown. An option also goes away with the one that it needs. A dashboard clock overrides
 * every local switch, including in user packages.
 */
export const shownOptions = (
  sections: WidgetOptionSection[],
  values: WidgetOptions,
  timeFormat?: Dashboard["timeFormat"]
): Set<string> => {
  const fields = new Map(
    sections.flatMap((section) =>
      section.fields.map((field) => [field.key, field])
    )
  );
  const isShown = (field: WidgetFieldDefinition): boolean => {
    if (timeFormat && field.key === "use24h") return false;
    return Object.entries(field.showWhen ?? {}).every(([key, wanted]) => {
      const needed = fields.get(key);
      const value = values[key] ?? needed?.default;
      return (
        needed !== undefined &&
        isShown(needed) &&
        wanted.some((one) => one === value)
      );
    });
  };
  return new Set(
    [...fields.values()].filter(isShown).map((field) => field.key)
  );
};

/** Whether an Inklet still needs a source that the user has not picked. */
export const isAwaitingSource = (
  { widget }: WidgetItem,
  definition: WidgetDefinition
): boolean =>
  definition.sources.some(
    ({ key, required }) => required && !widget.sources[key]?.length
  );

/** The device receives the source prompt even if the editor has an example. */
export const widgetsAwaitingSources = (
  items: StudioItem[],
  definitions: WidgetDefinition[]
): WidgetItem[] =>
  withOffsets(items).flatMap(({ item, concealed }) => {
    if (concealed || item.kind !== "widget") return [];
    const definition = definitions.find(({ id }) => id === item.widget.type);
    return definition && isAwaitingSource(item, definition) ? [item] : [];
  });
